import { Router } from 'express';
import {
  getFriends,
  respondFriendRequest,
  sendFriendRequest,
} from '../controllers/friend.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';

const router = Router();

router.get('/', requireAuth, getFriends);
router.post('/request', requireAuth, sendFriendRequest);
router.post('/respond', requireAuth, respondFriendRequest);

export default router;
