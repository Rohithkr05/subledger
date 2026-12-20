import { Router } from 'express';
import {
  createSubscription,
  deleteSubscription,
  getSubscriptionById,
  getSummary,
  importSubscriptions,
  listSubscriptions,
  renewSubscription,
  updateSubscription,
  updateSubscriptionStatus,
} from '../controllers/subscriptionController.js';

const router = Router();

// Keep static routes before /:id so Express does not treat them as an ID
router.get('/summary', getSummary);
router.post('/import', importSubscriptions);

router.route('/').get(listSubscriptions).post(createSubscription);

router
  .route('/:id')
  .get(getSubscriptionById)
  .put(updateSubscription)
  .delete(deleteSubscription);

router.patch('/:id/status', updateSubscriptionStatus);
router.post('/:id/renew', renewSubscription);

export default router;
