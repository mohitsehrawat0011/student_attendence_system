const mongoose = require('mongoose');

const messageItemSchema = new mongoose.Schema(
  {
    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    senderRole: {
      type: String,
      enum: ['student', 'teacher', 'admin'],
      required: true
    },
    senderName: {
      type: String,
      required: true
    },
    content: {
      type: String,
      required: true,
      trim: true
    },
    readBy: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
      }
    ],
    createdAt: {
      type: Date,
      default: Date.now
    }
  },
  { _id: true }
);

const discrepancySchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Discrepancy topic/title is required'],
      trim: true
    },
    category: {
      type: String,
      enum: [
        'marked_absent_was_present',
        'medical_leave',
        'duty_leave_od',
        'late_entry',
        'session_timing_error',
        'general_query',
        'other'
      ],
      default: 'marked_absent_was_present'
    },
    // Associated academic subject
    subject: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Subject'
    },
    // Disputed date of the lecture session
    sessionDate: {
      type: Date
    },
    // Period number if known
    period: {
      type: Number
    },
    // Student whose attendance record is in question
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    // Teacher assigned to the course/session
    teacher: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    // Initial recipient user
    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    // Current status of doubt/discrepancy
    status: {
      type: String,
      enum: ['open', 'in_progress', 'resolved', 'closed'],
      default: 'open'
    },
    priority: {
      type: String,
      enum: ['low', 'medium', 'high', 'urgent'],
      default: 'medium'
    },
    // Chronological conversation thread
    messages: [messageItemSchema],
    // Resolution information
    resolvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    resolutionNote: {
      type: String,
      trim: true
    },
    lastMessageAt: {
      type: Date,
      default: Date.now
    }
  },
  {
    timestamps: true
  }
);

// Indexes for high performance
discrepancySchema.index({ student: 1, status: 1 });
discrepancySchema.index({ teacher: 1, status: 1 });
discrepancySchema.index({ recipient: 1, status: 1 });
discrepancySchema.index({ lastMessageAt: -1 });

module.exports = mongoose.model('Discrepancy', discrepancySchema);
