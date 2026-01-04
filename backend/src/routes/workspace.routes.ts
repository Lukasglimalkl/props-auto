import { Router } from 'express';
import {
  createWorkspace,
  getWorkspace,
  updateWorkspace,
  getWorkspaceStats,
  inviteMember,
  removeMember,
} from '../controllers/workspace.controller.js';
import { authenticate, requireWorkspace } from '../middleware/auth.js';

const router = Router();

// All routes require authentication
router.use(authenticate);

// Workspace management
router.post('/', createWorkspace);
router.get('/current', requireWorkspace, getWorkspace);
router.patch('/current', requireWorkspace, updateWorkspace);
router.get('/current/stats', requireWorkspace, getWorkspaceStats);

// Member management
router.post('/current/members', requireWorkspace, inviteMember);
router.delete('/current/members/:memberId', requireWorkspace, removeMember);

export default router;
