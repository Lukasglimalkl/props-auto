import { Router } from 'express';
import {
  createNiche,
  listNiches,
  getNiche,
  updateNiche,
  deleteNiche,
} from '../controllers/niche.controller.js';
import { authenticate, requireWorkspace } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);
router.use(requireWorkspace);

router.post('/', createNiche);
router.get('/', listNiches);
router.get('/:id', getNiche);
router.patch('/:id', updateNiche);
router.delete('/:id', deleteNiche);

export default router;
