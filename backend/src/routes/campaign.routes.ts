import { Router } from 'express';
import {
  createCampaign,
  listCampaigns,
  getCampaign,
  updateCampaign,
  deleteCampaign,
  startScraping,
  getCampaignStats,
} from '../controllers/campaign.controller.js';
import { authenticate, requireWorkspace } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);
router.use(requireWorkspace);

router.post('/', createCampaign);
router.get('/', listCampaigns);
router.get('/:id', getCampaign);
router.patch('/:id', updateCampaign);
router.delete('/:id', deleteCampaign);
router.post('/:id/scrape', startScraping);
router.get('/:id/stats', getCampaignStats);

export default router;
