const mongoose = require('mongoose');

const BookSchema = new mongoose.Schema({
    isbn: {
        type: String,
        trim: true,
        required: [true, 'ISBN is required'],
        validate: {
            validator: (v) => /^\d{13}$/.test(v),
            message: 'ISBN must be a 13-digit number'
        }
    },
    title: {
        type: String,
        required: [true, 'Title is required'],
        trim: true,
        minlength: [1, 'Title cannot be empty'],
        maxlength: [200, 'Title is too long'],
        validate: {
            validator: (v) => /^[a-zA-Zа-яА-ЯёЁ0-9\s\.,!?:'"&()\/-]+$/.test(v),
            message: 'Title contains unsupported characters'
        }
    },
    author: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Author',
        required: [true, 'Author is required']
    },
    publicationDate: {
        type: Date,
        required: [true, 'Publication date is required'],
        validate: {
            validator: (v) => v <= new Date(),
            message: 'Publication date cannot be in the future'
        }
    },
    genre: {
        type: String,
        required: [true, 'Select the genre'],
        enum: {
            values: ['Classic', 'Fantasy', 'Romantic', 'Sci-Fi', 'Detective', 'Programming', 'Other'],
            message: 'Genre "{VALUE}" is not supported.'
        },
        default: 'Other'
    },
    price: {
        type: Number,
        required: [true, 'Price is required'],
        min: [0, 'Price cannot be negative']
    },
    stock: {
        type: Number,
        default: 10,
        min: [0, 'Count of book instances cannot be negative'],
        validate: {
            validator: Number.isInteger,
            message: 'Stock must be an integer.'
        }
    },
    description: {
        type: String,
        trim: true,
        maxlength: [3000, 'Description cannot exceed 3000 characters'],
        default: 'No description provided.'
    },
    cover: {
        type: String,
        trim: true,
        default: '/static/images/default_cover.png',
        set: (v) => (v === '' ? undefined : v),
        validate: {
            validator: (v) => !v || /^(https?:\/\/.+|\/static\/.+)$/i.test(v),
            message: 'Cover URL must be http(s)://... or /static/...'
        }
    },
    rating: {
        type: Number,
        default: 0,
        min: 0,
        max: 5
    },
    ratingsCount: {
        type: Number,
        default: 0,
        min: 0
    }
}, { timestamps: true });

module.exports = mongoose.model('Book', BookSchema);