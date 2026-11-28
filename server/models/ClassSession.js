const mongoose = require('mongoose');

const classSessionSchema = new mongoose.Schema(
  {
    subjectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Subject',
      required: [true, 'Subject is required'],
      index: true
    },
    date: {
      type: Date,
      required: [true, 'Class date is required'],
      index: true
    },
    period: {
      type: Number,
      required: [true, 'Period number is required'],
      min: 1,
      max: 15
    },
    topic: {
      type: String,
      trim: true,
      default: ''
    },
    markedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Teacher reference is required']
    },
    isLocked: {
      type: Boolean,
      default: false
    }
  },
  {
    timestamps: true
  }
);

// Compound index to help query sessions by subject and date
classSessionSchema.index({ subjectId: 1, date: -1 });

module.exports = mongoose.model('ClassSession', classSessionSchema);
