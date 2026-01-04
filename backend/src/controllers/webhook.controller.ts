import { Request, Response } from 'express';
import { prisma } from '../config/database.js';
import { aiProcessQueue } from '../queues/index.js';
import { EvolutionWebhookPayload } from '../types/index.js';
import { successResponse } from '../utils/index.js';

export async function handleEvolutionWebhook(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const payload = req.body as EvolutionWebhookPayload;

    console.log(`[Webhook] Received event: ${payload.event}`);

    // Only process incoming messages
    if (payload.event !== 'messages.upsert') {
      successResponse(res, { received: true });
      return;
    }

    const message = payload.data;

    // Skip outgoing messages
    if (message.key.fromMe) {
      successResponse(res, { received: true });
      return;
    }

    // Extract message content
    let content = '';
    let messageType = 'TEXT';

    if (message.message?.conversation) {
      content = message.message.conversation;
    } else if (message.message?.extendedTextMessage?.text) {
      content = message.message.extendedTextMessage.text;
    } else if (message.message?.imageMessage) {
      content = message.message.imageMessage.caption || '[Imagem]';
      messageType = 'IMAGE';
    } else {
      // Unknown message type, skip
      successResponse(res, { received: true });
      return;
    }

    // Extract phone number from remoteJid
    const remoteJid = message.key.remoteJid;
    const phoneNumber = remoteJid.split('@')[0];

    console.log(`[Webhook] Incoming message from ${phoneNumber}: ${content.substring(0, 50)}...`);

    // Find lead by WhatsApp number
    const lead = await prisma.lead.findFirst({
      where: {
        whatsappNumber: phoneNumber,
      },
      include: {
        conversations: {
          where: { channel: 'WHATSAPP', status: { not: 'CLOSED' } },
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
    });

    if (!lead) {
      console.log(`[Webhook] No lead found for ${phoneNumber}`);
      successResponse(res, { received: true, leadFound: false });
      return;
    }

    // Get or create conversation
    let conversation = lead.conversations[0];

    if (!conversation) {
      conversation = await prisma.conversation.create({
        data: {
          leadId: lead.id,
          channel: 'WHATSAPP',
          status: 'ACTIVE',
          aiEnabled: true,
        },
      });
    }

    // Check for duplicate message
    const existingMessage = await prisma.message.findUnique({
      where: { whatsappMessageId: message.key.id },
    });

    if (existingMessage) {
      console.log(`[Webhook] Duplicate message ${message.key.id}, skipping`);
      successResponse(res, { received: true, duplicate: true });
      return;
    }

    // Save incoming message
    const savedMessage = await prisma.message.create({
      data: {
        conversationId: conversation.id,
        content,
        direction: 'INBOUND',
        type: messageType as 'TEXT' | 'IMAGE',
        status: 'DELIVERED',
        whatsappMessageId: message.key.id,
        deliveredAt: new Date(message.messageTimestamp * 1000),
      },
    });

    // Update lead and conversation
    await Promise.all([
      prisma.lead.update({
        where: { id: lead.id },
        data: {
          messagesReceived: { increment: 1 },
          lastContactAt: new Date(),
          status: lead.status === 'CONTACTED' ? 'ENGAGED' : lead.status,
        },
      }),
      prisma.conversation.update({
        where: { id: conversation.id },
        data: {
          lastMessageAt: new Date(),
          status: 'WAITING_RESPONSE',
        },
      }),
    ]);

    // Queue AI processing if enabled
    if (conversation.aiEnabled) {
      await aiProcessQueue.add(
        'process-incoming',
        {
          conversationId: conversation.id,
          messageId: savedMessage.id,
          incomingMessage: content,
        },
        {
          delay: 1000, // Small delay to seem more natural
        }
      );
    }

    successResponse(res, { received: true, processed: true });
  } catch (error) {
    console.error('[Webhook] Error processing:', error);
    // Return 200 to prevent retries from Evolution API
    successResponse(res, { received: true, error: true });
  }
}

export async function handleMessageStatusWebhook(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const { event, data } = req.body;

    if (event !== 'messages.update') {
      successResponse(res, { received: true });
      return;
    }

    const { key, update } = data;

    if (!key?.id || !update?.status) {
      successResponse(res, { received: true });
      return;
    }

    // Map Evolution status to our status
    const statusMap: Record<number, 'SENT' | 'DELIVERED' | 'READ'> = {
      1: 'SENT',
      2: 'DELIVERED',
      3: 'READ',
    };

    const newStatus = statusMap[update.status];

    if (!newStatus) {
      successResponse(res, { received: true });
      return;
    }

    // Update message status
    const updateData: Record<string, Date | string> = { status: newStatus };

    if (newStatus === 'DELIVERED') {
      updateData.deliveredAt = new Date();
    } else if (newStatus === 'READ') {
      updateData.readAt = new Date();
    }

    await prisma.message.updateMany({
      where: { whatsappMessageId: key.id },
      data: updateData,
    });

    successResponse(res, { received: true, updated: true });
  } catch (error) {
    console.error('[Webhook] Status update error:', error);
    successResponse(res, { received: true, error: true });
  }
}
