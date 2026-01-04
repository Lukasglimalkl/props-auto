import { Response } from 'express';
import { z } from 'zod';
import { prisma } from '../config/database.js';
import { AuthenticatedRequest } from '../types/index.js';
import { successResponse, errorResponse, generateSlug } from '../utils/index.js';

const createWorkspaceSchema = z.object({
  name: z.string().min(2).max(100),
});

const updateWorkspaceSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  settings: z.record(z.unknown()).optional(),
});

const inviteMemberSchema = z.object({
  email: z.string().email(),
  role: z.enum(['ADMIN', 'MEMBER']).default('MEMBER'),
});

export async function createWorkspace(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  try {
    const parsed = createWorkspaceSchema.safeParse(req.body);

    if (!parsed.success) {
      errorResponse(res, parsed.error.errors[0].message, 400);
      return;
    }

    const { name } = parsed.data;
    const slug = `${generateSlug(name)}-${Date.now()}`;

    const workspace = await prisma.workspace.create({
      data: {
        name,
        slug,
        members: {
          create: {
            userId: req.user!.id,
            role: 'OWNER',
          },
        },
      },
    });

    successResponse(res, workspace, 'Workspace created', 201);
  } catch (error) {
    console.error('Create workspace error:', error);
    errorResponse(res, 'Failed to create workspace', 500);
  }
}

export async function getWorkspace(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  try {
    const workspace = await prisma.workspace.findUnique({
      where: { id: req.workspace!.id },
      include: {
        members: {
          include: {
            user: {
              select: {
                id: true,
                email: true,
                name: true,
              },
            },
          },
        },
        _count: {
          select: {
            leads: true,
            niches: true,
            campaigns: true,
          },
        },
      },
    });

    successResponse(res, workspace);
  } catch (error) {
    console.error('Get workspace error:', error);
    errorResponse(res, 'Failed to get workspace', 500);
  }
}

export async function updateWorkspace(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  try {
    const parsed = updateWorkspaceSchema.safeParse(req.body);

    if (!parsed.success) {
      errorResponse(res, parsed.error.errors[0].message, 400);
      return;
    }

    const workspace = await prisma.workspace.update({
      where: { id: req.workspace!.id },
      data: parsed.data,
    });

    successResponse(res, workspace, 'Workspace updated');
  } catch (error) {
    console.error('Update workspace error:', error);
    errorResponse(res, 'Failed to update workspace', 500);
  }
}

export async function getWorkspaceStats(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  try {
    const workspaceId = req.workspace!.id;

    const [
      totalLeads,
      leadsByStatus,
      leadsByTemperature,
      recentConversations,
      dailyStats,
    ] = await Promise.all([
      prisma.lead.count({ where: { workspaceId } }),

      prisma.lead.groupBy({
        by: ['status'],
        where: { workspaceId },
        _count: true,
      }),

      prisma.lead.groupBy({
        by: ['temperature'],
        where: { workspaceId },
        _count: true,
      }),

      prisma.conversation.count({
        where: {
          lead: { workspaceId },
          lastMessageAt: {
            gte: new Date(Date.now() - 24 * 60 * 60 * 1000),
          },
        },
      }),

      prisma.dailyStats.findMany({
        where: {
          workspaceId,
          date: {
            gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
          },
        },
        orderBy: { date: 'asc' },
      }),
    ]);

    successResponse(res, {
      totalLeads,
      leadsByStatus: Object.fromEntries(
        leadsByStatus.map((s) => [s.status, s._count])
      ),
      leadsByTemperature: Object.fromEntries(
        leadsByTemperature.map((t) => [t.temperature, t._count])
      ),
      activeConversations: recentConversations,
      dailyStats,
    });
  } catch (error) {
    console.error('Get workspace stats error:', error);
    errorResponse(res, 'Failed to get stats', 500);
  }
}

export async function inviteMember(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  try {
    const parsed = inviteMemberSchema.safeParse(req.body);

    if (!parsed.success) {
      errorResponse(res, parsed.error.errors[0].message, 400);
      return;
    }

    const { email, role } = parsed.data;

    const user = await prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      errorResponse(res, 'User not found. They must register first.', 404);
      return;
    }

    const existingMember = await prisma.workspaceMember.findUnique({
      where: {
        userId_workspaceId: {
          userId: user.id,
          workspaceId: req.workspace!.id,
        },
      },
    });

    if (existingMember) {
      errorResponse(res, 'User is already a member', 400);
      return;
    }

    const member = await prisma.workspaceMember.create({
      data: {
        userId: user.id,
        workspaceId: req.workspace!.id,
        role,
      },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            name: true,
          },
        },
      },
    });

    successResponse(res, member, 'Member invited', 201);
  } catch (error) {
    console.error('Invite member error:', error);
    errorResponse(res, 'Failed to invite member', 500);
  }
}

export async function removeMember(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  try {
    const { memberId } = req.params;

    const member = await prisma.workspaceMember.findFirst({
      where: {
        id: memberId,
        workspaceId: req.workspace!.id,
      },
    });

    if (!member) {
      errorResponse(res, 'Member not found', 404);
      return;
    }

    if (member.role === 'OWNER') {
      errorResponse(res, 'Cannot remove workspace owner', 400);
      return;
    }

    await prisma.workspaceMember.delete({
      where: { id: memberId },
    });

    successResponse(res, null, 'Member removed');
  } catch (error) {
    console.error('Remove member error:', error);
    errorResponse(res, 'Failed to remove member', 500);
  }
}
