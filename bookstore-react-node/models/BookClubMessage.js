const mongoose = require('mongoose');

const BookClubMessageSchema = new mongoose.Schema({
    book: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Book',
        required: true
    },
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    text: {
        type: String,
        required: [true, 'Message text is required'],
        trim: true,
        maxlength: [1000, 'Message is too long']
    }
}, { timestamps: true });

module.exports = mongoose.model('BookClubMessage', BookClubMessageSchema);