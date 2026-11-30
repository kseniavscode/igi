const express = require('express');
const router = express.Router();
const BookClubMessage = require('../models/BookClubMessage');
const { requireAuth } = require('../middleware/authMiddleware');

// Сообщения конкретного книжного клуба (только по одной книге)
router.get('/:bookId', async (req, res) => {
    try {
        const messages = await BookClubMessage.find({ book: req.params.bookId })
            .populate('user', 'username role')
            .sort({ createdAt: -1 });
        res.json(messages);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// Отправка сообщения в комнату конкретной книги
router.post('/:bookId', requireAuth, async (req, res) => {
    try {
        const msg = await BookClubMessage.create({
            book: req.params.bookId,
            user: req.user._id,
            text: req.body.text
        });
        const populated = await BookClubMessage.findById(msg._id).populate('user', 'username role');
        res.status(201).json(populated);
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
});

module.exports = router;