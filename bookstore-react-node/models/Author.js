const mongoose = require('mongoose');

const AuthorSchema = new mongoose.Schema({
    name: {
        type: String,
        required: [true, 'Name is required'],
        trim: true,
        minlength: [2, 'Name must be at least 2 characters long'],
        maxlength: [100, 'Name cannot exceed 100 characters'],
        validate: {
            validator: (v) => /^[a-zA-Zа-яА-ЯёЁ\s\.\-']+$/.test(v),
            message: 'Name can only contain letters, spaces, periods, apostrophes, and hyphens'
        }
    },
    country: {
        type: String,
        trim: true,
        default: 'Unknown'
    },
    birthDate: {
        type: Date,
        min: [new Date('1500-01-01'), 'Author birth date is too old (before 1500)'],
        validate: {
            validator: (v) => !v || v <= new Date(),
            message: 'Birth date cannot be in the future'
        }
    },
    biography: {
        type: String,
        maxlength: [2000, 'Biography is too long'],
        default: ''
    }
}, { timestamps: true });

module.exports = mongoose.model('Author', AuthorSchema);