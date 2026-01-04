import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../config/database.js';
import { generateToken } from '../middleware/auth.js';
import { successResponse, errorResponse, generateSlug } from '../utils/index.js';
import { AuthenticatedRequest } from '../types/index.js';

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  name: z.string().min(2),
  workspaceName: z.string().min(2).optional(),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string(),
});

export async function register(req: Request, res: Response): Promise<void> {
  try {
    const parsed = registerSchema.safeParse(req.body);

    if (!parsed.success) {
      errorResponse(res, parsed.error.errors[0].message, 400);
      return;
    }

    const { email, password, name, workspaceName } = parsed.data;

    // Check if user exists
    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      errorResponse(res, 'Email already registered', 400);
      return;
    }

    // Hash password
    const passwordHash = await bcrypt.hash(password, 12);

    // Create user and optionally a workspace
    const result = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email,
          passwordHash,
          name,
        },
      });

      let workspace = null;

      if (workspaceName) {
        const slug = generateSlug(workspaceName);

        workspace = await tx.workspace.create({
          data: {
            name: workspaceName,
            slug: `${slug}-${Date.now()}`,
            members: {
              create: {
                userId: user.id,
                role: 'OWNER',
              },
            },
          },
        });
      }

      return { user, workspace };
    });

    const token = generateToken(result.user.id, result.user.email);

    successResponse(res, {
      user: {
        id: result.user.id,
        email: result.user.email,
        name: result.user.name,
      },
      workspace: result.workspace ? {
        id: result.workspace.id,
        name: result.workspace.name,
        slug: result.workspace.slug,
      } : null,
      token,
    }, 'Registration successful', 201);
  } catch (error) {
    console.error('Registration error:', error);
    errorResponse(res, 'Registration failed', 500);
  }
}

export async function login(req: Request, res: Response): Promise<void> {
  try {
    const parsed = loginSchema.safeParse(req.body);

    if (!parsed.success) {
      errorResponse(res, parsed.error.errors[0].message, 400);
      return;
    }

    const { email, password } = parsed.data;

    const user = await prisma.user.findUnique({
      where: { email },
      include: {
        workspaces: {
          include: {
            workspace: {
              select: {
                id: true,
                name: true,
                slug: true,
              },
            },
          },
        },
      },
    });

    if (!user) {
      errorResponse(res, 'Invalid credentials', 401);
      return;
    }

    const isValidPassword = await bcrypt.compare(password, user.passwordHash);

    if (!isValidPassword) {
      errorResponse(res, 'Invalid credentials', 401);
      return;
    }

    if (!user.isActive) {
      errorResponse(res, 'Account is deactivated', 401);
      return;
    }

    // Update last login
    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    const token = generateToken(user.id, user.email);

    successResponse(res, {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
      workspaces: user.workspaces.map((m) => ({
        id: m.workspace.id,
        name: m.workspace.name,
        slug: m.workspace.slug,
        role: m.role,
      })),
      token,
    });
  } catch (error) {
    console.error('Login error:', error);
    errorResponse(res, 'Login failed', 500);
  }
}

export async function me(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        createdAt: true,
        workspaces: {
          include: {
            workspace: {
              select: {
                id: true,
                name: true,
                slug: true,
                plan: true,
              },
            },
          },
        },
      },
    });

    if (!user) {
      errorResponse(res, 'User not found', 404);
      return;
    }

    successResponse(res, {
      ...user,
      workspaces: user.workspaces.map((m) => ({
        ...m.workspace,
        role: m.role,
      })),
    });
  } catch (error) {
    console.error('Get me error:', error);
    errorResponse(res, 'Failed to get user', 500);
  }
}
