const Discrepancy = require('../models/Discrepancy');
const Subject = require('../models/Subject');
const Enrollment = require('../models/Enrollment');
const User = require('../models/User');

/**
 * Get all discrepancy message threads accessible to the current user
 */
const getDiscrepancies = async (req, res, next) => {
  try {
    const { status, subjectId, search } = req.query;
    const filter = {};

    // Role-based scope
    if (req.user.role === 'student') {
      filter.student = req.user._id;
    } else if (req.user.role === 'teacher') {
      filter.$or = [
        { teacher: req.user._id },
        { recipient: req.user._id },
        { 'messages.sender': req.user._id }
      ];
    }
    // Admin sees all

    // Optional status filter
    if (status && status !== 'all') {
      filter.status = status;
    }

    // Optional subject filter
    if (subjectId && subjectId !== 'all') {
      filter.subject = subjectId;
    }

    // Search query in title or message content
    if (search && search.trim()) {
      const q = search.trim();
      const regex = new RegExp(q, 'i');
      filter.$and = filter.$and || [];
      filter.$and.push({
        $or: [
          { title: regex },
          { 'messages.content': regex }
        ]
      });
    }

    const discrepancies = await Discrepancy.find(filter)
      .populate('student', 'name email rollNo department semester')
      .populate('teacher', 'name email department')
      .populate('recipient', 'name email role rollNo')
      .populate('subject', 'code name minAttendancePct')
      .populate('resolvedBy', 'name role')
      .sort({ lastMessageAt: -1 });

    // Compute unread count for current user
    const formatted = discrepancies.map((d) => {
      const obj = d.toObject();
      let unreadCount = 0;
      obj.messages.forEach((m) => {
        const isFromOther = m.sender.toString() !== req.user._id.toString();
        const isRead = m.readBy && m.readBy.some((id) => id.toString() === req.user._id.toString());
        if (isFromOther && !isRead) {
          unreadCount += 1;
        }
      });
      obj.unreadCount = unreadCount;
      obj.totalMessages = obj.messages.length;
      obj.latestMessage = obj.messages[obj.messages.length - 1] || null;
      return obj;
    });

    res.status(200).json({
      success: true,
      count: formatted.length,
      data: formatted
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Get single discrepancy thread by ID and mark messages as read
 */
const getDiscrepancyById = async (req, res, next) => {
  try {
    const discrepancy = await Discrepancy.findById(req.params.id)
      .populate('student', 'name email rollNo department semester')
      .populate('teacher', 'name email department')
      .populate('recipient', 'name email role rollNo')
      .populate('subject', 'code name minAttendancePct')
      .populate('resolvedBy', 'name role');

    if (!discrepancy) {
      return res.status(404).json({ success: false, message: 'Discrepancy thread not found' });
    }

    // Authorization check
    const isStudent = req.user.role === 'student' && discrepancy.student?._id.equals(req.user._id);
    const isTeacher =
      req.user.role === 'teacher' &&
      ((discrepancy.teacher && discrepancy.teacher._id.equals(req.user._id)) ||
        (discrepancy.recipient && discrepancy.recipient._id.equals(req.user._id)) ||
        discrepancy.messages.some((m) => m.sender.toString() === req.user._id.toString()));
    const isAdmin = req.user.role === 'admin';

    if (!isStudent && !isTeacher && !isAdmin) {
      return res.status(403).json({ success: false, message: 'Unauthorized to view this discrepancy thread' });
    }

    // Mark unread messages as read by adding current user ID to readBy array
    let updated = false;
    discrepancy.messages.forEach((m) => {
      if (!m.readBy) m.readBy = [];
      const alreadyRead = m.readBy.some((id) => id.toString() === req.user._id.toString());
      if (!alreadyRead) {
        m.readBy.push(req.user._id);
        updated = true;
      }
    });

    if (updated) {
      await discrepancy.save();
    }

    res.status(200).json({
      success: true,
      data: discrepancy
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Create a new discrepancy / doubt thread
 */
const createDiscrepancy = async (req, res, next) => {
  try {
    const {
      title,
      category,
      subjectId,
      sessionDate,
      period,
      recipientId,
      priority,
      message,
      studentId
    } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({ success: false, message: 'Title is required' });
    }

    if (!message || !message.trim()) {
      return res.status(400).json({ success: false, message: 'Initial message content is required' });
    }

    if (!recipientId) {
      return res.status(400).json({ success: false, message: 'Recipient is required' });
    }

    const recipientUser = await User.findById(recipientId);
    if (!recipientUser) {
      return res.status(404).json({ success: false, message: 'Recipient user not found' });
    }

    let finalStudentId = null;
    let finalTeacherId = null;

    if (req.user.role === 'student') {
      finalStudentId = req.user._id;
      if (recipientUser.role === 'teacher') {
        finalTeacherId = recipientUser._id;
      } else if (subjectId) {
        const sub = await Subject.findById(subjectId);
        if (sub?.teacher) finalTeacherId = sub.teacher;
      }
    } else if (req.user.role === 'teacher') {
      finalTeacherId = req.user._id;
      if (recipientUser.role === 'student') {
        finalStudentId = recipientUser._id;
      } else if (studentId) {
        finalStudentId = studentId;
      }
    } else if (req.user.role === 'admin') {
      if (recipientUser.role === 'student') {
        finalStudentId = recipientUser._id;
      } else if (recipientUser.role === 'teacher') {
        finalTeacherId = recipientUser._id;
      }
      if (studentId) finalStudentId = studentId;
    }

    if (!finalStudentId && recipientUser.role === 'student') {
      finalStudentId = recipientUser._id;
    }

    // Default student fallback if still empty: student user themselves
    if (!finalStudentId && req.user.role === 'student') {
      finalStudentId = req.user._id;
    }

    // If still no student identified, reject
    if (!finalStudentId) {
      return res.status(400).json({
        success: false,
        message: 'A student record must be associated with the attendance discrepancy'
      });
    }

    const initialMessage = {
      sender: req.user._id,
      senderRole: req.user.role,
      senderName: req.user.name,
      content: message.trim(),
      readBy: [req.user._id],
      createdAt: new Date()
    };

    const newDiscrepancy = await Discrepancy.create({
      title: title.trim(),
      category: category || 'marked_absent_was_present',
      subject: subjectId || null,
      sessionDate: sessionDate ? new Date(sessionDate) : null,
      period: period ? parseInt(period, 10) : null,
      student: finalStudentId,
      teacher: finalTeacherId || null,
      recipient: recipientUser._id,
      status: 'open',
      priority: priority || 'medium',
      messages: [initialMessage],
      lastMessageAt: new Date()
    });

    const populated = await Discrepancy.findById(newDiscrepancy._id)
      .populate('student', 'name email rollNo department semester')
      .populate('teacher', 'name email department')
      .populate('recipient', 'name email role')
      .populate('subject', 'code name minAttendancePct');

    res.status(201).json({
      success: true,
      message: 'Discrepancy doubt submitted successfully',
      data: populated
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Send a reply message in an existing discrepancy thread
 */
const sendReply = async (req, res, next) => {
  try {
    const { content } = req.body;
    if (!content || !content.trim()) {
      return res.status(400).json({ success: false, message: 'Message content is required' });
    }

    const discrepancy = await Discrepancy.findById(req.params.id);
    if (!discrepancy) {
      return res.status(404).json({ success: false, message: 'Discrepancy thread not found' });
    }

    // Authorization check
    const isStudent = req.user.role === 'student' && discrepancy.student.equals(req.user._id);
    const isTeacher =
      req.user.role === 'teacher' &&
      ((discrepancy.teacher && discrepancy.teacher.equals(req.user._id)) ||
        discrepancy.recipient.equals(req.user._id) ||
        discrepancy.messages.some((m) => m.sender.toString() === req.user._id.toString()));
    const isAdmin = req.user.role === 'admin';

    if (!isStudent && !isTeacher && !isAdmin) {
      return res.status(403).json({ success: false, message: 'Unauthorized to reply in this thread' });
    }

    // Reopen thread if previously marked resolved or closed and student or teacher responds
    if (discrepancy.status === 'resolved' || discrepancy.status === 'closed') {
      discrepancy.status = 'in_progress';
    }

    const replyMsg = {
      sender: req.user._id,
      senderRole: req.user.role,
      senderName: req.user.name,
      content: content.trim(),
      readBy: [req.user._id],
      createdAt: new Date()
    };

    discrepancy.messages.push(replyMsg);
    discrepancy.lastMessageAt = new Date();

    await discrepancy.save();

    const populated = await Discrepancy.findById(discrepancy._id)
      .populate('student', 'name email rollNo department semester')
      .populate('teacher', 'name email department')
      .populate('recipient', 'name email role')
      .populate('subject', 'code name minAttendancePct')
      .populate('resolvedBy', 'name role');

    res.status(200).json({
      success: true,
      message: 'Reply sent successfully',
      data: populated
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Update discrepancy status (resolve, in_progress, close)
 */
const updateStatus = async (req, res, next) => {
  try {
    const { status, resolutionNote } = req.body;
    if (!status || !['open', 'in_progress', 'resolved', 'closed'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Valid status is required' });
    }

    const discrepancy = await Discrepancy.findById(req.params.id);
    if (!discrepancy) {
      return res.status(404).json({ success: false, message: 'Discrepancy thread not found' });
    }

    // Only teacher, admin, or the student (only to close) can change status
    const isTeacher =
      req.user.role === 'teacher' &&
      ((discrepancy.teacher && discrepancy.teacher.equals(req.user._id)) ||
        discrepancy.recipient.equals(req.user._id));
    const isAdmin = req.user.role === 'admin';
    const isStudent = req.user.role === 'student' && discrepancy.student.equals(req.user._id);

    if (!isTeacher && !isAdmin && (!isStudent || (status !== 'closed' && status !== 'resolved'))) {
      return res.status(403).json({ success: false, message: 'Unauthorized to change discrepancy status' });
    }

    discrepancy.status = status;
    if (status === 'resolved' || status === 'closed') {
      discrepancy.resolvedBy = req.user._id;
      if (resolutionNote) {
        discrepancy.resolutionNote = resolutionNote.trim();
      }
    }

    // System activity log entry in conversation
    discrepancy.messages.push({
      sender: req.user._id,
      senderRole: req.user.role,
      senderName: req.user.name,
      content: `[Notice: Discrepancy status updated to ${status.toUpperCase().replace('_', ' ')}]${
        resolutionNote ? ` Note: ${resolutionNote.trim()}` : ''
      }`,
      readBy: [req.user._id],
      createdAt: new Date()
    });

    discrepancy.lastMessageAt = new Date();
    await discrepancy.save();

    const populated = await Discrepancy.findById(discrepancy._id)
      .populate('student', 'name email rollNo department semester')
      .populate('teacher', 'name email department')
      .populate('recipient', 'name email role')
      .populate('subject', 'code name minAttendancePct')
      .populate('resolvedBy', 'name role');

    res.status(200).json({
      success: true,
      message: `Discrepancy marked as ${status}`,
      data: populated
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Get contacts list for creating a new discrepancy message
 */
const getRecipients = async (req, res, next) => {
  try {
    const role = req.user.role;
    let teachers = [];
    let students = [];
    let admins = [];
    let subjects = [];

    // All active admins are always accessible
    admins = await User.find({ role: 'admin', isActive: true }).select('name email role');

    if (role === 'student') {
      // Find subjects student is enrolled in
      const enrollments = await Enrollment.find({ student: req.user._id }).populate({
        path: 'subject',
        select: 'code name department semester minAttendancePct teacher',
        populate: { path: 'teacher', select: 'name email role department' }
      });

      const uniqueTeachersMap = {};
      enrollments.forEach((e) => {
        if (e.subject) {
          subjects.push({
            _id: e.subject._id,
            code: e.subject.code,
            name: e.subject.name,
            teacher: e.subject.teacher
          });
          if (e.subject.teacher) {
            uniqueTeachersMap[e.subject.teacher._id.toString()] = {
              _id: e.subject.teacher._id,
              name: e.subject.teacher.name,
              email: e.subject.teacher.email,
              role: 'teacher',
              courseCode: e.subject.code,
              courseName: e.subject.name
            };
          }
        }
      });
      teachers = Object.values(uniqueTeachersMap);
    } else if (role === 'teacher') {
      // Find subjects taught by teacher
      const mySubs = await Subject.find({ teacher: req.user._id }).select('code name semester department');
      subjects = mySubs;
      const subIds = mySubs.map((s) => s._id);

      // Find enrolled students in those subjects
      const enrollments = await Enrollment.find({ subject: { $in: subIds } }).populate(
        'student',
        'name email rollNo department semester'
      );

      const uniqueStudentsMap = {};
      enrollments.forEach((e) => {
        if (e.student) {
          uniqueStudentsMap[e.student._id.toString()] = {
            _id: e.student._id,
            name: e.student.name,
            rollNo: e.student.rollNo,
            email: e.student.email,
            role: 'student',
            department: e.student.department,
            semester: e.student.semester
          };
        }
      });
      students = Object.values(uniqueStudentsMap);
    } else if (role === 'admin') {
      teachers = await User.find({ role: 'teacher', isActive: true }).select('name email department role');
      students = await User.find({ role: 'student', isActive: true }).select('name email rollNo department semester role');
      subjects = await Subject.find().select('code name semester department');
    }

    res.status(200).json({
      success: true,
      data: {
        teachers,
        students,
        admins,
        subjects
      }
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Get summary badge counts (unread messages & open discrepancies)
 */
const getUnreadSummary = async (req, res, next) => {
  try {
    const filter = {};
    if (req.user.role === 'student') {
      filter.student = req.user._id;
    } else if (req.user.role === 'teacher') {
      filter.$or = [
        { teacher: req.user._id },
        { recipient: req.user._id },
        { 'messages.sender': req.user._id }
      ];
    }

    const discrepancies = await Discrepancy.find(filter).select('status messages');

    let unreadCount = 0;
    let openCount = 0;

    discrepancies.forEach((d) => {
      if (d.status === 'open' || d.status === 'in_progress') {
        openCount += 1;
      }
      d.messages.forEach((m) => {
        const isFromOther = m.sender.toString() !== req.user._id.toString();
        const isRead = m.readBy && m.readBy.some((id) => id.toString() === req.user._id.toString());
        if (isFromOther && !isRead) {
          unreadCount += 1;
        }
      });
    });

    res.status(200).json({
      success: true,
      data: {
        unreadCount,
        openCount
      }
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getDiscrepancies,
  getDiscrepancyById,
  createDiscrepancy,
  sendReply,
  updateStatus,
  getRecipients,
  getUnreadSummary
};
