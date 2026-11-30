const User = require('../models/User');

// Проверяет, что запрос пришел от авторизованного пользователя
const requireAuth = async (req, res, next) => {
    try {
        const userId = req.headers['x-user-id'];
        if (!userId) {
            return res.status(401).json({ message: 'Unauthorized: Login required' });
        }

        const user = await User.findById(userId);
        if (!user) {
            return res.status(401).json({ message: 'Unauthorized: User not found' });
        }

        req.user = user; // Кладем пользователя в запрос для дальнейшей проверки ролей
        next();
    } catch (err) {
        res.status(401).json({ message: 'Invalid authorization header' });
    }
};

// Проверяет роль (например, только manager или admin)
const requireRole = (...allowedRoles) => {
    return (req, res, next) => {
        if (!req.user || !allowedRoles.includes(req.user.role)) {
            return res.status(403).json({ message: 'Forbidden: Insufficient permissions' });
        }
        next();
    };
};

module.exports = { requireAuth, requireRole };