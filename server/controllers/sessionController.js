const ClassSession = require('../models/ClassSession');
const Attendance = require('../models/Attendance');
const Enrollment = require('../models/Enrollment');
const Subject = require('../models/Subject');
const User = require('../models/User');

// POST /api/sessions - Create new class session
exports.createSession = async (req, res, next) => {
  try {
    const { subjectId, date, period, topic } = req.body;

    if (!subjectId || !date || !period) {
      return res.status(400).json({
        success: false,
        message: 'Subject, date, and period are required.'
      });
    }

    const subject = await Subject.findById(subjectId);
    if (!subject) {
      return res.status(404).json({ success: false, message: 'Subject not found.' });
    }

    // Role check: If teacher, verify they are assigned to this subject
    if (req.user.role === 'teacher' && subject.teacherId.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Access denied: You are not assigned to teach this subject.'
      });
    }

    const session = await ClassSession.create({
      subjectId,
      date: new Date(date),
      period: Number(period),
      topic: topic ? topic.trim() : '',
      markedBy: req.user._id,
      isLocked: false
    });

    const populated = await ClassSession.findById(session._id)
      .populate('subjectId', 'name code department semester')
      .populate('markedBy', 'name email');

    return res.status(201).json({
      success: true,
      message: 'Class session created successfully',
      data: populated
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/sessions - Get sessions with filtering
exports.getSessions = async (req, res, next) => {
  try {
    const { subjectId, from, to, page = 1, limit = 20 } = req.query;
    const query = {};

    if (subjectId) {
      query.subjectId = subjectId;
    }

    // If teacher, only return sessions for their subjects
    if (req.user.role === 'teacher') {
      const teacherSubjects = await Subject.find({ teacherId: req.user._id }).select('_id');
      const teacherSubjectIds = teacherSubjects.map((s) => s._id);
      if (subjectId) {
        if (!teacherSubjectIds.some((id) => id.toString() === subjectId)) {
          return res.status(403).json({ success: false, message: 'Access denied to this subject.' });
        }
      } else {
        query.subjectId = { $in: teacherSubjectIds };
      }
    }

    if (from || to) {
      query.date = {};
      if (from) query.date.$gte = new Date(from);
      if (to) {
        const toDate = new Date(to);
        toDate.setHours(23, 59, 59, 999);
        query.date.$lte = toDate;
      }
    }

    const skip = (Number(page) - 1) * Number(limit);

    const [sessions, total] = await Promise.all([
      ClassSession.find(query)
        .populate('subjectId', 'name code department semester')
        .populate('markedBy', 'name email')
        .sort({ date: -1, period: -1 })
        .skip(skip)
        .limit(Number(limit)),
      ClassSession.countDocuments(query)
    ]);

    // Check 24 hour status dynamically for each session
    const now = Date.now();
    const sessionsWithStats = await Promise.all(
      sessions.map(async (sess) => {
        const sessObj = sess.toObject();
        const diffHours = (now - new Date(sess.createdAt).getTime()) / (1000 * 60 * 60);
        // Automatically consider locked if > 24h old AND marked as locked or teacher editing
        sessObj.isPast24Hours = diffHours > 24;

        // Fetch attendance count summary
        const attStats = await Attendance.aggregate([
          { $match: { sessionId: sess._id } },
          { $group: { _id: '$status', count: { $sum: 1 } } }
        ]);

        let present = 0;
        let absent = 0;
        let leave = 0;
        attStats.forEach((s) => {
          if (s._id === 'present') present = s.count;
          if (s._id === 'absent') absent = s.count;
          if (s._id === 'leave') leave = s.count;
        });

        sessObj.stats = {
          present,
          absent,
          leave,
          total: present + absent + leave
        };

        return sessObj;
      })
    );

    return res.status(200).json({
      success: true,
      data: sessionsWithStats,
      pagination: {
        total,
        page: Number(page),
        limit: Number(limit),
        pages: Math.ceil(total / Number(limit))
      }
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/sessions/:id - Get session details + enrolled students with current attendance
exports.getSessionById = async (req, res, next) => {
  try {
    const session = await ClassSession.findById(req.params.id)
      .populate('subjectId', 'name code department semester minAttendancePct teacherId')
      .populate('markedBy', 'name email');

    if (!session) {
      return res.status(404).json({ success: false, message: 'Class session not found.' });
    }

    // Role check for teacher
    if (req.user.role === 'teacher' && session.subjectId.teacherId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Access denied to this session.' });
    }

    // Get all enrolled students for this subject
    const enrollments = await Enrollment.find({ subjectId: session.subjectId._id })
      .populate('studentId', 'name email rollNo department semester')
      .sort({ 'studentId.rollNo': 1 });

    // Get existing attendance records for this session
    const attendanceRecords = await Attendance.find({ sessionId: session._id });
    const attendanceMap = {};
    attendanceRecords.forEach((att) => {
      attendanceMap[att.studentId.toString()] = att.status;
    });

    const studentList = enrollments
      .filter((e) => e.studentId != null)
      .map((e) => {
        const student = e.studentId;
        return {
          _id: student._id,
          name: student.name,
          email: student.email,
          rollNo: student.rollNo,
          department: student.department,
          semester: student.semester,
          status: attendanceMap[student._id.toString()] || 'present' // default to present for quick marking
        };
      });

    const diffHours = (Date.now() - new Date(session.createdAt).getTime()) / (1000 * 60 * 60);
    const isPast24Hours = diffHours > 24;
    const isLocked = session.isLocked || (isPast24Hours && req.user.role !== 'admin');

    return res.status(200).json({
      success: true,
      data: {
        session,
        isPast24Hours,
        isLocked,
        students: studentList,
        alreadyMarked: attendanceRecords.length > 0
      }
    });
  } catch (error) {
    next(error);
  }
};

// PUT /api/sessions/:id/attendance - Bulk mark/update attendance using MongoDB bulkWrite
exports.bulkMarkAttendance = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { records } = req.body; // Array of { studentId, status: 'present'|'absent'|'leave' }

    if (!Array.isArray(records) || records.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Attendance records array is required.'
      });
    }

    const session = await ClassSession.findById(id).populate('subjectId');
    if (!session) {
      return res.status(404).json({ success: false, message: 'Class session not found.' });
    }

    // Teacher assignment check
    if (req.user.role === 'teacher' && session.subjectId.teacherId.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Access denied: You are not assigned to this subject.'
      });
    }

    // 24-Hour Edit Restriction:
    // Teachers can edit a session only within 24 hours of its creation.
    // After 24 hours: Lock the session, prevent modifications. Only admin can unlock or edit.
    const diffHours = (Date.now() - new Date(session.createdAt).getTime()) / (1000 * 60 * 60);
    if (diffHours > 24 && req.user.role === 'teacher' && session.isLocked) {
      return res.status(403).json({
        success: false,
        message: 'This session was created more than 24 hours ago and is locked. Contact an administrator to unlock.'
      });
    }

    if (session.isLocked && req.user.role === 'teacher') {
      return res.status(403).json({
        success: false,
        message: 'This session is locked. Only an administrator can unlock it.'
      });
    }

    // Prepare bulkWrite operations with upsert to prevent duplicates
    const operations = records.map((record) => {
      const validStatus = ['present', 'absent', 'leave'].includes(record.status)
        ? record.status
        : 'present';

      return {
        updateOne: {
          filter: {
            sessionId: session._id,
            studentId: record.studentId
          },
          update: {
            $set: {
              sessionId: session._id,
              studentId: record.studentId,
              subjectId: session.subjectId._id,
              status: validStatus,
              markedAt: new Date()
            }
          },
          upsert: true
        }
      };
    });

    const bulkResult = await Attendance.bulkWrite(operations);

    // If more than 24h has passed, lock automatically
    if (diffHours > 24 && !session.isLocked) {
      session.isLocked = true;
      await session.save();
    }

    return res.status(200).json({
      success: true,
      message: `Attendance marked successfully for ${records.length} students.`,
      result: {
        matchedCount: bulkResult.matchedCount,
        modifiedCount: bulkResult.modifiedCount,
        upsertedCount: bulkResult.upsertedCount
      }
    });
  } catch (error) {
    next(error);
  }
};

// PUT /api/sessions/:id/unlock - Admin unlocks session
exports.unlockSession = async (req, res, next) => {
  try {
    const session = await ClassSession.findById(req.params.id);
    if (!session) {
      return res.status(404).json({ success: false, message: 'Session not found.' });
    }

    session.isLocked = false;
    await session.save();

    return res.status(200).json({
      success: true,
      message: 'Class session unlocked successfully.'
    });
  } catch (error) {
    next(error);
  }
};

// PUT /api/sessions/:id/lock - Admin/teacher locks session manually
exports.lockSession = async (req, res, next) => {
  try {
    const session = await ClassSession.findById(req.params.id);
    if (!session) {
      return res.status(404).json({ success: false, message: 'Session not found.' });
    }

    session.isLocked = true;
    await session.save();

    return res.status(200).json({
      success: true,
      message: 'Class session locked successfully.'
    });
  } catch (error) {
    next(error);
  }
};
