import { Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config/index.js';
import { prisma } from '../config/database.js';
import { AuthenticatedRequest, JwtPayload } from '../types/index.js';
import { errorResponse } from '../utils/index.js';

export async function authenticate(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      errorResponse(res, 'Authentication required', 401);
      return;
    }

    const token = authHeader.substring(7);

    const decoded = jwt.verify(token, config.jwt.secret) as JwtPayload;

    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        isActive: true,
      },
    });

    if (!user || !user.isActive) {
      errorResponse(res, 'User not found or inactive', 401);
      return;
    }

    req.user = {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    };

    next();
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      errorResponse(res, 'Invalid token', 401);
      return;
    }
    errorResponse(res, 'Authentication failed', 401);
  }
}

export async function requireWorkspace(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const workspaceId = req.headers['x-workspace-id'] as string;

    if (!workspaceId) {
      errorResponse(res, 'Workspace ID required', 400);
      return;
    }

    if (!req.user) {
      errorResponse(res, 'Authentication required', 401);
      return;
    }

    const membership = await prisma.workspaceMember.findUnique({
      where: {
        userId_workspaceId: {
          userId: req.user.id,
          workspaceId,
        },
      },
      include: {
        workspace: true,
      },
    });

    if (!membership || !membership.workspace.isActive) {
      errorResponse(res, 'Workspace access denied', 403);
      return;
    }

    req.workspace = membership.workspace;
    next();
  } catch (error) {
    errorResponse(res, 'Workspace validation failed', 500);
  }
}

export function requireRole(...roles: string[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      errorResponse(res, 'Authentication required', 401);
      return;
    }

    if (!roles.includes(req.user.role)) {
      errorResponse(res, 'Insufficient permissions', 403);
      return;
    }

    next();
  };
}

export function generateToken(userId: string, email: string): string {
  return jwt.sign(
    { userId, email } as JwtPayload,
    config.jwt.secret,
    { expiresIn: config.jwt.expiresIn }
  );
}
