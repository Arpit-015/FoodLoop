import { Router } from 'express';
import {
  getPublicImpactAnalytics,
  getRoleAnalyticsOverview
} from '../controllers/analyticsController.js';
import { protect } from '../middleware/auth.js';

const router = Router();

router.get('/public', getPublicImpactAnalytics);
router.get('/overview', protect, getRoleAnalyticsOverview);

export default router;
