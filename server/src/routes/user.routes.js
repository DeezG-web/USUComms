import { Router } from 'express';
import {
  getOnlinePeers,
  getWebrtcConfig,
  searchUsers,
  updateProfile,
  updateSettings,
} from '../controllers/user.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';

const router = Router();

router.get('/users/search', requireAuth, searchUsers);
router.get('/peers', requireAuth, getOnlinePeers);
router.patch('/profile', requireAuth, updateProfile);
router.put('/settings', requireAuth, updateSettings);
router.get('/webrtc/config', requireAuth, getWebrtcConfig);

export default router;
