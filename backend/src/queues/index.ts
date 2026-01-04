import { Queue, Worker, Job } from 'bullmq';
import { redis } from '../config/redis.js';
import { prisma } from '../config/database.js';
import { outscraperService } from '../services/outscraper.service.js';
import { evolutionService } from '../services/evolution.service.js';
import { aiService } from '../services/ai.service.js';
import { ScrapeJobData, MessageJobData, AIProcessJobData } from '../types/index.js';
import { formatPhoneForWhatsApp } from '../utils/index.js';

// Queue Definitions
export const scrapeQueue = new Queue<ScrapeJobData>('scrape', {
  connection: redis,
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: 'exponential',
      delay: 5000,
    },
    removeOnComplete: 100,
    removeOnFail: 50,
  },
});

export const messageQueue = new Queue<MessageJobData>('message', {
  connection: redis,
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: 'exponential',
      delay: 2000,
    },
    removeOnComplete: 100,
    removeOnFail: 50,
  },
});

export const aiProcessQueue = new Queue<AIProcessJobData>('ai-process', {
  connection: redis,
  defaultJobOptions: {
    attempts: 2,
    backoff: {
      type: 'fixed',
      delay: 1000,
    },
    removeOnComplete: 100,
    removeOnFail: 50,
  },
});

// Scrape Worker
export const scrapeWorker = new Worker<ScrapeJobData>(
  'scrape',
  async (job: Job<ScrapeJobData>) => {
    const { campaignId, workspaceId, query, city, country, limit } = job.data;

    console.log(`[Scrape Worker] Starting job for campaign ${campaignId}`);

    try {
      // Scrape Google Maps
      const places = await outscraperService.scrapeGoogleMaps(query, city, country, limit);

      console.log(`[Scrape Worker] Found ${places.length} places`);

      // Get campaign with niche
      const campaign = await prisma.campaign.findUnique({
        where: { id: campaignId },
        include: { niche: true },
      });

      if (!campaign) {
        throw new Error('Campaign not found');
      }

      // Transform and save leads
      let savedCount = 0;

      for (const place of places) {
        // Skip if no phone number
        if (!place.phone) continue;

        // Check if lead already exists
        const existingLead = await prisma.lead.findUnique({
          where: { googlePlaceId: place.place_id },
        });

        if (existingLead) continue;

        // Transform to lead format
        const leadData = outscraperService.transformToLead(place, country === 'BR' ? '55' : '1');

        // Only save if we have a valid WhatsApp number
        if (!leadData.whatsappNumber) continue;

        await prisma.lead.create({
          data: {
            ...leadData,
            workspaceId,
            nicheId: campaign.nicheId,
            campaignId,
          },
        });

        savedCount++;
      }

      // Update campaign status
      await prisma.campaign.update({
        where: { id: campaignId },
        data: {
          status: 'SCRAPED',
          scrapedAt: new Date(),
          totalScraped: savedCount,
        },
      });

      console.log(`[Scrape Worker] Saved ${savedCount} leads for campaign ${campaignId}`);

      return { savedCount, totalFound: places.length };
    } catch (error) {
      console.error(`[Scrape Worker] Error:`, error);

      // Update campaign status to indicate failure
      await prisma.campaign.update({
        where: { id: campaignId },
        data: { status: 'DRAFT' },
      });

      throw error;
    }
  },
  {
    connection: redis,
    concurrency: 2,
  }
);

// Message Worker
export const messageWorker = new Worker<MessageJobData>(
  'message',
  async (job: Job<MessageJobData>) => {
    const { conversationId, leadId, message, isInitial } = job.data;

    console.log(`[Message Worker] Sending message for lead ${leadId}`);

    try {
      // Get lead with workspace
      const lead = await prisma.lead.findUnique({
        where: { id: leadId },
        include: {
          workspace: {
            include: {
              integrations: {
                where: { type: 'WHATSAPP_EVOLUTION', isActive: true },
              },
            },
          },
        },
      });

      if (!lead || !lead.whatsappNumber) {
        throw new Error('Lead not found or no WhatsApp number');
      }

      const integration = lead.workspace.integrations[0];
      if (!integration) {
        throw new Error('WhatsApp integration not configured');
      }

      const instanceName = (integration.config as { instanceName?: string })?.instanceName;
      if (!instanceName) {
        throw new Error('WhatsApp instance not configured');
      }

      // Send message via Evolution API
      const result = await evolutionService.sendTextMessage(
        instanceName,
        lead.whatsappNumber,
        message
      );

      // Get or create conversation
      let conversation = await prisma.conversation.findFirst({
        where: { id: conversationId },
      });

      if (!conversation) {
        conversation = await prisma.conversation.create({
          data: {
            leadId,
            channel: 'WHATSAPP',
            status: 'ACTIVE',
          },
        });
      }

      // Save message
      await prisma.message.create({
        data: {
          conversationId: conversation.id,
          content: message,
          direction: 'OUTBOUND',
          type: 'TEXT',
          status: 'SENT',
          isAiGenerated: !isInitial, // Initial messages are generated but marked separately
          whatsappMessageId: result.key.id,
          sentAt: new Date(),
        },
      });

      // Update lead
      await prisma.lead.update({
        where: { id: leadId },
        data: {
          messagesSent: { increment: 1 },
          lastContactAt: new Date(),
          status: lead.status === 'NEW' ? 'CONTACTED' : lead.status,
        },
      });

      // Update conversation
      await prisma.conversation.update({
        where: { id: conversation.id },
        data: { lastMessageAt: new Date() },
      });

      console.log(`[Message Worker] Message sent successfully`);

      return { success: true, messageId: result.key.id };
    } catch (error) {
      console.error(`[Message Worker] Error:`, error);
      throw error;
    }
  },
  {
    connection: redis,
    concurrency: 5,
    limiter: {
      max: 10,
      duration: 1000, // Max 10 messages per second
    },
  }
);

// AI Process Worker
export const aiProcessWorker = new Worker<AIProcessJobData>(
  'ai-process',
  async (job: Job<AIProcessJobData>) => {
    const { conversationId, messageId, incomingMessage } = job.data;

    console.log(`[AI Worker] Processing message for conversation ${conversationId}`);

    try {
      // Get conversation with lead and messages
      const conversation = await prisma.conversation.findUnique({
        where: { id: conversationId },
        include: {
          lead: {
            include: {
              niche: true,
              workspace: {
                include: {
                  integrations: {
                    where: { type: 'WHATSAPP_EVOLUTION', isActive: true },
                  },
                },
              },
            },
          },
          messages: {
            orderBy: { createdAt: 'asc' },
            take: 20, // Last 20 messages for context
          },
        },
      });

      if (!conversation || !conversation.aiEnabled) {
        console.log(`[AI Worker] AI disabled for conversation ${conversationId}`);
        return { skipped: true };
      }

      const { lead } = conversation;

      // Build conversation history
      const history = conversation.messages.map((m) => ({
        role: m.direction === 'INBOUND' ? 'user' : 'assistant',
        content: m.content,
      }));

      // Add the new incoming message
      history.push({ role: 'user', content: incomingMessage });

      // Generate AI response
      const aiContext = {
        businessName: lead.businessName,
        niche: lead.niche?.name || 'negócios',
        conversationHistory: history,
        leadTemperature: lead.temperature,
        messageCount: conversation.messages.length,
      };

      const aiResponse = await aiService.generateResponse(aiContext);

      // Update the incoming message with sentiment analysis
      await prisma.message.update({
        where: { id: messageId },
        data: {
          sentiment: aiResponse.analysis.sentiment,
          intentDetected: aiResponse.analysis.intent,
          aiConfidence: aiResponse.analysis.confidence,
        },
      });

      // Check if we should close the conversation
      if (aiResponse.analysis.shouldClose) {
        await prisma.conversation.update({
          where: { id: conversationId },
          data: { status: 'CLOSED', aiEnabled: false },
        });

        console.log(`[AI Worker] Conversation closed due to hostile/close intent`);
      }

      // Classify lead temperature
      const classification = await aiService.classifyLeadTemperature(
        history,
        lead.qualificationScore || 0
      );

      // Update lead temperature and score
      await prisma.lead.update({
        where: { id: lead.id },
        data: {
          temperature: classification.temperature,
          qualificationScore: classification.score,
          qualificationData: { reasons: classification.reasons },
          status: classification.temperature === 'HOT' ? 'QUALIFIED' : lead.status,
        },
      });

      // If not closing, queue the response message
      if (!aiResponse.analysis.shouldClose && aiResponse.message) {
        await messageQueue.add(
          'send-ai-response',
          {
            conversationId,
            leadId: lead.id,
            message: aiResponse.message,
            isInitial: false,
          },
          {
            delay: 2000 + Math.random() * 3000, // 2-5 second delay for natural feel
          }
        );
      }

      console.log(`[AI Worker] Processed successfully. Temperature: ${classification.temperature}`);

      return {
        response: aiResponse.message,
        analysis: aiResponse.analysis,
        temperature: classification.temperature,
        score: classification.score,
      };
    } catch (error) {
      console.error(`[AI Worker] Error:`, error);
      throw error;
    }
  },
  {
    connection: redis,
    concurrency: 3,
  }
);

// Error handlers
scrapeWorker.on('failed', (job, err) => {
  console.error(`[Scrape Worker] Job ${job?.id} failed:`, err.message);
});

messageWorker.on('failed', (job, err) => {
  console.error(`[Message Worker] Job ${job?.id} failed:`, err.message);
});

aiProcessWorker.on('failed', (job, err) => {
  console.error(`[AI Worker] Job ${job?.id} failed:`, err.message);
});

// Graceful shutdown
export async function closeQueues(): Promise<void> {
  await Promise.all([
    scrapeWorker.close(),
    messageWorker.close(),
    aiProcessWorker.close(),
    scrapeQueue.close(),
    messageQueue.close(),
    aiProcessQueue.close(),
  ]);
  console.log('All queues closed');
}
