import { Response } from 'express';
import { z } from 'zod';
import { LeadStatus, LeadTemperature, Prisma } from '@prisma/client';
import { prisma } from '../config/database.js';
import { AuthenticatedRequest } from '../types/index.js';
import { successResponse, errorResponse, paginatedResponse } from '../utils/index.js';

const updateLeadSchema = z.object({
  status: z.nativeEnum(LeadStatus).optional(),
  temperature: z.nativeEnum(LeadTemperature).optional(),
  priority: z.number().min(0).max(100).optional(),
  tags: z.array(z.string()).optional(),
  notes: z.string().optional(),
  assignedToId: z.string().uuid().nullable().optional(),
  callScheduledAt: z.string().datetime().nullable().optional(),
  nextFollowUpAt: z.string().datetime().nullable().optional(),
});

const listLeadsSchema = z.object({
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(100).default(20),
  status: z.nativeEnum(LeadStatus).optional(),
  temperature: z.nativeEnum(LeadTemperature).optional(),
  nicheId: z.string().uuid().optional(),
  campaignId: z.string().uuid().optional(),
  search: z.string().optional(),
  sortBy: z.enum(['createdAt', 'updatedAt', 'businessName', 'priority', 'qualificationScore']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export async function listLeads(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  try {
    const parsed = listLeadsSchema.safeParse(req.query);

    if (!parsed.success) {
      errorResponse(res, parsed.error.errors[0].message, 400);
      return;
    }

    const { page, limit, status, temperature, nicheId, campaignId, search, sortBy, sortOrder } = parsed.data;

    const where: Prisma.LeadWhereInput = {
      workspaceId: req.workspace!.id,
      ...(status && { status }),
      ...(temperature && { temperature }),
      ...(nicheId && { nicheId }),
      ...(campaignId && { campaignId }),
      ...(search && {
        OR: [
          { businessName: { contains: search, mode: 'insensitive' } },
          { phone: { contains: search } },
          { email: { contains: search, mode: 'insensitive' } },
          { city: { contains: search, mode: 'insensitive' } },
        ],
      }),
    };

    const [leads, total] = await Promise.all([
      prisma.lead.findMany({
        where,
        include: {
          niche: { select: { id: true, name: true } },
          campaign: { select: { id: true, name: true } },
          assignedTo: { select: { id: true, name: true, email: true } },
          _count: { select: { conversations: true } },
        },
        orderBy: { [sortBy]: sortOrder },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.lead.count({ where }),
    ]);

    paginatedResponse(res, leads, total, page, limit);
  } catch (error) {
    console.error('List leads error:', error);
    errorResponse(res, 'Failed to list leads', 500);
  }
}

export async function getLead(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  try {
    const { id } = req.params;

    const lead = await prisma.lead.findFirst({
      where: {
        id,
        workspaceId: req.workspace!.id,
      },
      include: {
        niche: true,
        campaign: true,
        createdBy: { select: { id: true, name: true, email: true } },
        assignedTo: { select: { id: true, name: true, email: true } },
        conversations: {
          include: {
            messages: {
              orderBy: { createdAt: 'desc' },
              take: 50,
            },
          },
          orderBy: { lastMessageAt: 'desc' },
        },
      },
    });

    if (!lead) {
      errorResponse(res, 'Lead not found', 404);
      return;
    }

    successResponse(res, lead);
  } catch (error) {
    console.error('Get lead error:', error);
    errorResponse(res, 'Failed to get lead', 500);
  }
}

export async function updateLead(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  try {
    const { id } = req.params;
    const parsed = updateLeadSchema.safeParse(req.body);

    if (!parsed.success) {
      errorResponse(res, parsed.error.errors[0].message, 400);
      return;
    }

    const existingLead = await prisma.lead.findFirst({
      where: {
        id,
        workspaceId: req.workspace!.id,
      },
    });

    if (!existingLead) {
      errorResponse(res, 'Lead not found', 404);
      return;
    }

    const updateData: Prisma.LeadUpdateInput = {};

    if (parsed.data.status) updateData.status = parsed.data.status;
    if (parsed.data.temperature) updateData.temperature = parsed.data.temperature;
    if (parsed.data.priority !== undefined) updateData.priority = parsed.data.priority;
    if (parsed.data.tags) updateData.tags = parsed.data.tags;
    if (parsed.data.notes !== undefined) updateData.notes = parsed.data.notes;
    if (parsed.data.assignedToId !== undefined) {
      updateData.assignedTo = parsed.data.assignedToId
        ? { connect: { id: parsed.data.assignedToId } }
        : { disconnect: true };
    }
    if (parsed.data.callScheduledAt !== undefined) {
      updateData.callScheduledAt = parsed.data.callScheduledAt
        ? new Date(parsed.data.callScheduledAt)
        : null;
      if (parsed.data.callScheduledAt) {
        updateData.status = 'CALL_SCHEDULED';
      }
    }
    if (parsed.data.nextFollowUpAt !== undefined) {
      updateData.nextFollowUpAt = parsed.data.nextFollowUpAt
        ? new Date(parsed.data.nextFollowUpAt)
        : null;
    }

    const lead = await prisma.lead.update({
      where: { id },
      data: updateData,
      include: {
        niche: { select: { id: true, name: true } },
        assignedTo: { select: { id: true, name: true, email: true } },
      },
    });

    successResponse(res, lead, 'Lead updated');
  } catch (error) {
    console.error('Update lead error:', error);
    errorResponse(res, 'Failed to update lead', 500);
  }
}

export async function deleteLead(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  try {
    const { id } = req.params;

    const lead = await prisma.lead.findFirst({
      where: {
        id,
        workspaceId: req.workspace!.id,
      },
    });

    if (!lead) {
      errorResponse(res, 'Lead not found', 404);
      return;
    }

    await prisma.lead.delete({ where: { id } });

    successResponse(res, null, 'Lead deleted');
  } catch (error) {
    console.error('Delete lead error:', error);
    errorResponse(res, 'Failed to delete lead', 500);
  }
}

export async function bulkUpdateLeads(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  try {
    const { leadIds, updates } = req.body;

    if (!Array.isArray(leadIds) || leadIds.length === 0) {
      errorResponse(res, 'Lead IDs required', 400);
      return;
    }

    const parsed = updateLeadSchema.safeParse(updates);

    if (!parsed.success) {
      errorResponse(res, parsed.error.errors[0].message, 400);
      return;
    }

    const result = await prisma.lead.updateMany({
      where: {
        id: { in: leadIds },
        workspaceId: req.workspace!.id,
      },
      data: parsed.data,
    });

    successResponse(res, { updated: result.count }, 'Leads updated');
  } catch (error) {
    console.error('Bulk update leads error:', error);
    errorResponse(res, 'Failed to update leads', 500);
  }
}

export async function getLeadConversation(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  try {
    const { id } = req.params;

    const lead = await prisma.lead.findFirst({
      where: {
        id,
        workspaceId: req.workspace!.id,
      },
    });

    if (!lead) {
      errorResponse(res, 'Lead not found', 404);
      return;
    }

    const conversations = await prisma.conversation.findMany({
      where: { leadId: id },
      include: {
        messages: {
          orderBy: { createdAt: 'asc' },
        },
      },
      orderBy: { lastMessageAt: 'desc' },
    });

    successResponse(res, conversations);
  } catch (error) {
    console.error('Get lead conversation error:', error);
    errorResponse(res, 'Failed to get conversation', 500);
  }
}
