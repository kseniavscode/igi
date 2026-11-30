const express = require('express');
const router = express.Router();
const { registerUser, loginUser, googleLogin, getAllUsers, updateUserRole } = require('../controllers/userController');
const { requireAuth, requireRole } = require('../middleware/authMiddleware');

router.post('/register', registerUser);
router.post('/login', loginUser);
router.post('/google', googleLogin);

router.get('/', requireAuth, requireRole('admin'), getAllUsers);
router.patch('/:id/role', requireAuth, requireRole('admin'), updateUserRole);

module.exports = router;