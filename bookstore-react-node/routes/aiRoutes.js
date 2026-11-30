const express = require('express');
const router = express.Router();
const { recognizeBookCover, recommendBooks, analyzeReview } = require('../controllers/aiController');

router.post('/vision-cover', recognizeBookCover);
router.post('/recommend', recommendBooks);
router.post('/analyze-review', analyzeReview);

module.exports = router;