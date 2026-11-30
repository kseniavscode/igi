const express = require('express');
const router = express.Router();
const {
    getAllBooks,
    getBookById,
    createBook,
    updateBook,
    deleteBook,
    uploadCoverImage,
    getBookPreview
} = require('../controllers/bookController');
const { requireAuth, requireRole } = require('../middleware/authMiddleware');

router.get('/', getAllBooks);
router.get('/:id/preview', getBookPreview);
router.get('/:id', getBookById);

router.post('/upload-cover', requireAuth, requireRole('manager', 'admin'), uploadCoverImage);
router.post('/', requireAuth, requireRole('manager', 'admin'), createBook);
router.put('/:id', requireAuth, requireRole('manager', 'admin'), updateBook);
router.delete('/:id', requireAuth, requireRole('manager', 'admin'), deleteBook);

module.exports = router;