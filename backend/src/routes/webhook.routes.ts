import { Router } from 'express';
import {
  handleEvolutionWebhook,
  handleMessageStatusWebhook,
} from '../controllers/webhook.controller.js';

const router = Router();

// Evolution API webhooks (no auth required - validated by Evolution API)
router.post('/evolution', handleEvolutionWebhook);
router.post('/evolution/status', handleMessageStatusWebhook);

export default router;
