const mongoose = require('mongoose');

const attendanceSchema = new mongoose.Schema(
  {
    sessionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ClassSession',
      required: [true, 'Class session is required'],
      index: true
    },
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Student is required'],
      index: true
    },
    subjectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Subject',
      required: [true, 'Subject is required'],
      index: true
    },
    status: {
      type: String,
      enum: ['present', 'absent', 'leave'],
      required: [true, 'Attendance status is required']
    },
    markedAt: {
      type: Date,
      default: Date.now
    }
  },
  {
    timestamps: true
  }
);

// Unique compound index to prevent duplicate attendance records for same student & session
attendanceSchema.index({ sessionId: 1, studentId: 1 }, { unique: true });

// Compound indexes for reports and aggregation queries
attendanceSchema.index({ studentId: 1, subjectId: 1 });
attendanceSchema.index({ subjectId: 1, status: 1 });

module.exports = mongoose.model('Attendance', attendanceSchema);
