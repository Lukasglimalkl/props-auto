import { Router } from 'express';
import {
  listLeads,
  getLead,
  updateLead,
  deleteLead,
  bulkUpdateLeads,
  getLeadConversation,
} from '../controllers/lead.controller.js';
import { authenticate, requireWorkspace } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);
router.use(requireWorkspace);

router.get('/', listLeads);
router.get('/:id', getLead);
router.patch('/:id', updateLead);
router.delete('/:id', deleteLead);
router.post('/bulk-update', bulkUpdateLeads);
router.get('/:id/conversations', getLeadConversation);

export default router;
