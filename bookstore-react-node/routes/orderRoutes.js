const express = require('express');
const router = express.Router();
const { createOrder, getOrders, updateOrderStatus } = require('../controllers/orderController');
const { requireAuth, requireRole } = require('../middleware/authMiddleware');

router.post('/', requireAuth, createOrder);
router.get('/', requireAuth, getOrders);
router.put('/:id', requireAuth, requireRole('manager', 'admin', 'user'), updateOrderStatus);

module.exports = router;