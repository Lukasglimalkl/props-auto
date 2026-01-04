import { Router } from 'express';
import authRoutes from './auth.routes.js';
import workspaceRoutes from './workspace.routes.js';
import nicheRoutes from './niche.routes.js';
import leadRoutes from './lead.routes.js';
import campaignRoutes from './campaign.routes.js';
import webhookRoutes from './webhook.routes.js';

const router = Router();

// Health check
router.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// API routes
router.use('/auth', authRoutes);
router.use('/workspaces', workspaceRoutes);
router.use('/niches', nicheRoutes);
router.use('/leads', leadRoutes);
router.use('/campaigns', campaignRoutes);
router.use('/webhooks', webhookRoutes);

export default router;
