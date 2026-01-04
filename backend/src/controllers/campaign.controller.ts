import { Response } from 'express';
import { z } from 'zod';
import { CampaignStatus, Prisma } from '@prisma/client';
import { prisma } from '../config/database.js';
import { AuthenticatedRequest } from '../types/index.js';
import { successResponse, errorResponse, paginatedResponse } from '../utils/index.js';
import { scrapeQueue } from '../queues/index.js';

const createCampaignSchema = z.object({
  name: z.string().min(2).max(100),
  nicheId: z.string().uuid(),
  city: z.string().min(2),
  state: z.string().optional(),
  country: z.string().default('BR'),
  aiPromptTemplate: z.string().optional(),
  messageTemplate: z.string().optional(),
  settings: z.record(z.unknown()).optional(),
});

const updateCampaignSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  status: z.nativeEnum(CampaignStatus).optional(),
  aiPromptTemplate: z.string().optional(),
  messageTemplate: z.string().optional(),
  settings: z.record(z.unknown()).optional(),
});

const startScrapingSchema = z.object({
  limit: z.number().min(1).max(500).default(100),
});

export async function createCampaign(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  try {
    const parsed = createCampaignSchema.safeParse(req.body);

    if (!parsed.success) {
      errorResponse(res, parsed.error.errors[0].message, 400);
      return;
    }

    const { nicheId, ...data } = parsed.data;

    // Verify niche belongs to workspace
    const niche = await prisma.niche.findFirst({
      where: {
        id: nicheId,
        workspaceId: req.workspace!.id,
      },
    });

    if (!niche) {
      errorResponse(res, 'Niche not found', 404);
      return;
    }

    const campaign = await prisma.campaign.create({
      data: {
        ...data,
        workspaceId: req.workspace!.id,
        nicheId,
      },
      include: {
        niche: { select: { id: true, name: true, keywords: true } },
      },
    });

    successResponse(res, campaign, 'Campaign created', 201);
  } catch (error) {
    console.error('Create campaign error:', error);
    errorResponse(res, 'Failed to create campaign', 500);
  }
}

export async function listCampaigns(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const status = req.query.status as CampaignStatus | undefined;

    const where: Prisma.CampaignWhereInput = {
      workspaceId: req.workspace!.id,
      ...(status && { status }),
    };

    const [campaigns, total] = await Promise.all([
      prisma.campaign.findMany({
        where,
        include: {
          niche: { select: { id: true, name: true } },
          _count: { select: { leads: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.campaign.count({ where }),
    ]);

    paginatedResponse(res, campaigns, total, page, limit);
  } catch (error) {
    console.error('List campaigns error:', error);
    errorResponse(res, 'Failed to list campaigns', 500);
  }
}

export async function getCampaign(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  try {
    const { id } = req.params;

    const campaign = await prisma.campaign.findFirst({
      where: {
        id,
        workspaceId: req.workspace!.id,
      },
      include: {
        niche: true,
        leads: {
          select: {
            id: true,
            businessName: true,
            status: true,
            temperature: true,
            createdAt: true,
          },
          orderBy: { createdAt: 'desc' },
          take: 100,
        },
        _count: {
          select: { leads: true },
        },
      },
    });

    if (!campaign) {
      errorResponse(res, 'Campaign not found', 404);
      return;
    }

    successResponse(res, campaign);
  } catch (error) {
    console.error('Get campaign error:', error);
    errorResponse(res, 'Failed to get campaign', 500);
  }
}

export async function updateCampaign(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  try {
    const { id } = req.params;
    const parsed = updateCampaignSchema.safeParse(req.body);

    if (!parsed.success) {
      errorResponse(res, parsed.error.errors[0].message, 400);
      return;
    }

    const existingCampaign = await prisma.campaign.findFirst({
      where: {
        id,
        workspaceId: req.workspace!.id,
      },
    });

    if (!existingCampaign) {
      errorResponse(res, 'Campaign not found', 404);
      return;
    }

    const campaign = await prisma.campaign.update({
      where: { id },
      data: parsed.data,
      include: {
        niche: { select: { id: true, name: true } },
      },
    });

    successResponse(res, campaign, 'Campaign updated');
  } catch (error) {
    console.error('Update campaign error:', error);
    errorResponse(res, 'Failed to update campaign', 500);
  }
}

export async function deleteCampaign(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  try {
    const { id } = req.params;

    const campaign = await prisma.campaign.findFirst({
      where: {
        id,
        workspaceId: req.workspace!.id,
      },
    });

    if (!campaign) {
      errorResponse(res, 'Campaign not found', 404);
      return;
    }

    await prisma.campaign.delete({ where: { id } });

    successResponse(res, null, 'Campaign deleted');
  } catch (error) {
    console.error('Delete campaign error:', error);
    errorResponse(res, 'Failed to delete campaign', 500);
  }
}

export async function startScraping(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  try {
    const { id } = req.params;
    const parsed = startScrapingSchema.safeParse(req.body);

    if (!parsed.success) {
      errorResponse(res, parsed.error.errors[0].message, 400);
      return;
    }

    const campaign = await prisma.campaign.findFirst({
      where: {
        id,
        workspaceId: req.workspace!.id,
      },
      include: {
        niche: true,
      },
    });

    if (!campaign) {
      errorResponse(res, 'Campaign not found', 404);
      return;
    }

    if (campaign.status === 'SCRAPING') {
      errorResponse(res, 'Scraping already in progress', 400);
      return;
    }

    // Update campaign status
    await prisma.campaign.update({
      where: { id },
      data: { status: 'SCRAPING' },
    });

    // Build search query from niche keywords
    const query = campaign.niche.keywords.length > 0
      ? campaign.niche.keywords.join(' OR ')
      : campaign.niche.name;

    // Queue the scraping job
    await scrapeQueue.add('scrape-google-maps', {
      campaignId: campaign.id,
      workspaceId: req.workspace!.id,
      query,
      city: campaign.city,
      country: campaign.country,
      limit: parsed.data.limit,
    });

    successResponse(res, { message: 'Scraping started' }, 'Scraping job queued');
  } catch (error) {
    console.error('Start scraping error:', error);
    errorResponse(res, 'Failed to start scraping', 500);
  }
}

export async function getCampaignStats(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  try {
    const { id } = req.params;

    const campaign = await prisma.campaign.findFirst({
      where: {
        id,
        workspaceId: req.workspace!.id,
      },
    });

    if (!campaign) {
      errorResponse(res, 'Campaign not found', 404);
      return;
    }

    const [leadStats, temperatureStats, messageStats] = await Promise.all([
      prisma.lead.groupBy({
        by: ['status'],
        where: { campaignId: id },
        _count: true,
      }),

      prisma.lead.groupBy({
        by: ['temperature'],
        where: { campaignId: id },
        _count: true,
      }),

      prisma.lead.aggregate({
        where: { campaignId: id },
        _sum: {
          messagesSent: true,
          messagesReceived: true,
        },
      }),
    ]);

    successResponse(res, {
      leadsByStatus: Object.fromEntries(
        leadStats.map((s) => [s.status, s._count])
      ),
      leadsByTemperature: Object.fromEntries(
        temperatureStats.map((t) => [t.temperature, t._count])
      ),
      totalMessagesSent: messageStats._sum.messagesSent || 0,
      totalMessagesReceived: messageStats._sum.messagesReceived || 0,
    });
  } catch (error) {
    console.error('Get campaign stats error:', error);
    errorResponse(res, 'Failed to get stats', 500);
  }
}
