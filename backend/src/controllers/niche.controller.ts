import { Response } from 'express';
import { z } from 'zod';
import { prisma } from '../config/database.js';
import { AuthenticatedRequest } from '../types/index.js';
import { successResponse, errorResponse } from '../utils/index.js';

const createNicheSchema = z.object({
  name: z.string().min(2).max(100),
  description: z.string().optional(),
  keywords: z.array(z.string()).default([]),
});

const updateNicheSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  description: z.string().optional(),
  keywords: z.array(z.string()).optional(),
  isActive: z.boolean().optional(),
});

export async function createNiche(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  try {
    const parsed = createNicheSchema.safeParse(req.body);

    if (!parsed.success) {
      errorResponse(res, parsed.error.errors[0].message, 400);
      return;
    }

    const existingNiche = await prisma.niche.findFirst({
      where: {
        workspaceId: req.workspace!.id,
        name: parsed.data.name,
      },
    });

    if (existingNiche) {
      errorResponse(res, 'Niche with this name already exists', 400);
      return;
    }

    const niche = await prisma.niche.create({
      data: {
        ...parsed.data,
        workspaceId: req.workspace!.id,
      },
    });

    successResponse(res, niche, 'Niche created', 201);
  } catch (error) {
    console.error('Create niche error:', error);
    errorResponse(res, 'Failed to create niche', 500);
  }
}

export async function listNiches(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  try {
    const niches = await prisma.niche.findMany({
      where: {
        workspaceId: req.workspace!.id,
      },
      include: {
        _count: {
          select: { leads: true, campaigns: true },
        },
      },
      orderBy: { name: 'asc' },
    });

    successResponse(res, niches);
  } catch (error) {
    console.error('List niches error:', error);
    errorResponse(res, 'Failed to list niches', 500);
  }
}

export async function getNiche(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  try {
    const { id } = req.params;

    const niche = await prisma.niche.findFirst({
      where: {
        id,
        workspaceId: req.workspace!.id,
      },
      include: {
        campaigns: {
          select: {
            id: true,
            name: true,
            city: true,
            status: true,
            totalScraped: true,
            createdAt: true,
          },
          orderBy: { createdAt: 'desc' },
        },
        _count: {
          select: { leads: true, campaigns: true },
        },
      },
    });

    if (!niche) {
      errorResponse(res, 'Niche not found', 404);
      return;
    }

    successResponse(res, niche);
  } catch (error) {
    console.error('Get niche error:', error);
    errorResponse(res, 'Failed to get niche', 500);
  }
}

export async function updateNiche(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  try {
    const { id } = req.params;
    const parsed = updateNicheSchema.safeParse(req.body);

    if (!parsed.success) {
      errorResponse(res, parsed.error.errors[0].message, 400);
      return;
    }

    const existingNiche = await prisma.niche.findFirst({
      where: {
        id,
        workspaceId: req.workspace!.id,
      },
    });

    if (!existingNiche) {
      errorResponse(res, 'Niche not found', 404);
      return;
    }

    // Check for duplicate name
    if (parsed.data.name && parsed.data.name !== existingNiche.name) {
      const duplicate = await prisma.niche.findFirst({
        where: {
          workspaceId: req.workspace!.id,
          name: parsed.data.name,
          NOT: { id },
        },
      });

      if (duplicate) {
        errorResponse(res, 'Niche with this name already exists', 400);
        return;
      }
    }

    const niche = await prisma.niche.update({
      where: { id },
      data: parsed.data,
    });

    successResponse(res, niche, 'Niche updated');
  } catch (error) {
    console.error('Update niche error:', error);
    errorResponse(res, 'Failed to update niche', 500);
  }
}

export async function deleteNiche(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  try {
    const { id } = req.params;

    const niche = await prisma.niche.findFirst({
      where: {
        id,
        workspaceId: req.workspace!.id,
      },
      include: {
        _count: {
          select: { leads: true, campaigns: true },
        },
      },
    });

    if (!niche) {
      errorResponse(res, 'Niche not found', 404);
      return;
    }

    if (niche._count.leads > 0 || niche._count.campaigns > 0) {
      errorResponse(
        res,
        'Cannot delete niche with existing leads or campaigns',
        400
      );
      return;
    }

    await prisma.niche.delete({ where: { id } });

    successResponse(res, null, 'Niche deleted');
  } catch (error) {
    console.error('Delete niche error:', error);
    errorResponse(res, 'Failed to delete niche', 500);
  }
}
