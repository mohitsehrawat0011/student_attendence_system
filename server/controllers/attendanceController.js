const mongoose = require('mongoose');
const Subject = require('../models/Subject');
const Enrollment = require('../models/Enrollment');
const Attendance = require('../models/Attendance');
const ClassSession = require('../models/ClassSession');
const User = require('../models/User');
const { sendShortageEmail } = require('../services/emailService');

// Helper to calculate consecutive classes needed
function calculateClassesNeeded(present, absent, minPct) {
  const eligible = present + absent;
  if (eligible === 0) return 0;

  const currentPct = (present / eligible) * 100;
  if (currentPct >= minPct) return 0;

  const M = minPct / 100;
  if (M >= 1) return -1; // impossible if 100% required and has any absence

  // x >= (M * eligible - present) / (1 - M)
  const needed = Math.ceil((M * eligible - present) / (1 - M));
  return Math.max(needed, 1);
}

// GET /api/students/me/attendance - Student self dashboard & subject details
exports.getMyAttendance = async (req, res, next) => {
  try {
    const studentId = req.user._id;

    // Get all enrolled subjects
    const enrollments = await Enrollment.find({ studentId })
      .populate({
        path: 'subjectId',
        populate: { path: 'teacherId', select: 'name email' }
      });

    const enrolledSubjects = enrollments.map((e) => e.subjectId).filter(Boolean);

    // Get attendance records for this student
    const attendanceRecords = await Attendance.find({ studentId })
      .populate('sessionId', 'date period topic isLocked')
      .populate('subjectId', 'name code department minAttendancePct');

    let totalAllPresent = 0;
    let totalAllAbsent = 0;
    let totalAllLeave = 0;
    let subjectsInShortageCount = 0;

    const subjectReports = enrolledSubjects.map((sub) => {
      const subRecords = attendanceRecords.filter(
        (r) => r.subjectId && r.subjectId._id.toString() === sub._id.toString()
      );

      let present = 0;
      let absent = 0;
      let leave = 0;
      const absentSessions = [];

      subRecords.forEach((rec) => {
        if (rec.status === 'present') present++;
        else if (rec.status === 'absent') {
          absent++;
          if (rec.sessionId) {
            absentSessions.push({
              date: rec.sessionId.date,
              period: rec.sessionId.period,
              topic: rec.sessionId.topic || 'Regular Lecture'
            });
          }
        } else if (rec.status === 'leave') {
          leave++;
        }
      });

      totalAllPresent += present;
      totalAllAbsent += absent;
      totalAllLeave += leave;

      const eligible = present + absent;
      const minPct = sub.minAttendancePct || 75;
      let percentage = null;
      let status = 'neutral';
      let consecutiveNeeded = 0;

      if (eligible > 0) {
        percentage = Number(((present / eligible) * 100).toFixed(2));
        if (percentage >= minPct) {
          status = 'good';
        } else if (percentage >= minPct - 5) {
          status = 'warning';
          subjectsInShortageCount++;
          consecutiveNeeded = calculateClassesNeeded(present, absent, minPct);
        } else {
          status = 'danger';
          subjectsInShortageCount++;
          consecutiveNeeded = calculateClassesNeeded(present, absent, minPct);
        }
      }

      // Sort absent sessions by date descending
      absentSessions.sort((a, b) => new Date(b.date) - new Date(a.date));

      return {
        subject: {
          _id: sub._id,
          name: sub.name,
          code: sub.code,
          department: sub.department,
          semester: sub.semester,
          minAttendancePct: minPct,
          teacher: sub.teacherId ? { name: sub.teacherId.name, email: sub.teacherId.email } : null
        },
        totalSessions: subRecords.length,
        eligibleSessions: eligible,
        present,
        absent,
        leave,
        percentage,
        status,
        consecutiveNeeded,
        isShortage: percentage !== null && percentage < minPct,
        absentSessions
      };
    });

    const overallEligible = totalAllPresent + totalAllAbsent;
    const overallPercentage = overallEligible > 0 ? Number(((totalAllPresent / overallEligible) * 100).toFixed(2)) : null;

    // Full attendance history array with dates, status, period, topic, and subject info
    const history = attendanceRecords
      .filter((r) => r.sessionId != null && r.subjectId != null)
      .map((r) => ({
        _id: r._id,
        sessionId: r.sessionId._id,
        date: r.sessionId.date,
        period: r.sessionId.period,
        topic: r.sessionId.topic || 'Regular Lecture',
        status: r.status,
        markedAt: r.markedAt,
        subject: {
          _id: r.subjectId._id,
          name: r.subjectId.name,
          code: r.subjectId.code,
          department: r.subjectId.department,
          minAttendancePct: r.subjectId.minAttendancePct
        }
      }))
      .sort((a, b) => new Date(b.date) - new Date(a.date));

    return res.status(200).json({
      success: true,
      data: {
        summary: {
          overallPercentage,
          totalClasses: totalAllPresent + totalAllAbsent + totalAllLeave,
          eligibleClasses: overallEligible,
          present: totalAllPresent,
          absent: totalAllAbsent,
          leave: totalAllLeave,
          subjectsEnrolled: enrolledSubjects.length,
          subjectsInShortage: subjectsInShortageCount
        },
        subjects: subjectReports,
        history
      }
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/alerts/shortage - Admin & Teacher view of all students with attendance shortage
exports.getShortageAlerts = async (req, res, next) => {
  try {
    const { department, semester, subjectId } = req.query;

    let subjectFilter = {};
    if (subjectId) {
      subjectFilter._id = new mongoose.Types.ObjectId(subjectId);
    }
    if (department) subjectFilter.department = department;
    if (semester) subjectFilter.semester = Number(semester);

    // If teacher, only their subjects
    if (req.user.role === 'teacher') {
      subjectFilter.teacherId = req.user._id;
    }

    const subjects = await Subject.find(subjectFilter).populate('teacherId', 'name email');
    const subjectMap = {};
    subjects.forEach((s) => {
      subjectMap[s._id.toString()] = s;
    });

    const targetSubjectIds = subjects.map((s) => s._id);

    // Aggregate attendance grouped by student and subject
    const shortagePipeline = [
      {
        $match: {
          subjectId: { $in: targetSubjectIds }
        }
      },
      {
        $group: {
          _id: { studentId: '$studentId', subjectId: '$subjectId' },
          present: {
            $sum: { $cond: [{ $eq: ['$status', 'present'] }, 1, 0] }
          },
          absent: {
            $sum: { $cond: [{ $eq: ['$status', 'absent'] }, 1, 0] }
          },
          leave: {
            $sum: { $cond: [{ $eq: ['$status', 'leave'] }, 1, 0] }
          }
        }
      },
      {
        $lookup: {
          from: 'users',
          localField: '_id.studentId',
          foreignField: '_id',
          as: 'student'
        }
      },
      { $unwind: '$student' },
      {
        $match: {
          'student.isActive': true
        }
      }
    ];

    const aggregated = await Attendance.aggregate(shortagePipeline);

    const alerts = [];

    aggregated.forEach((item) => {
      const sub = subjectMap[item._id.subjectId.toString()];
      if (!sub) return;

      const minPct = sub.minAttendancePct || 75;
      const eligible = item.present + item.absent;
      if (eligible === 0) return; // No eligible classes yet

      const currentPct = Number(((item.present / eligible) * 100).toFixed(2));

      if (currentPct < minPct) {
        const shortageGap = Number((minPct - currentPct).toFixed(2));
        const needed = calculateClassesNeeded(item.present, item.absent, minPct);

        alerts.push({
          student: {
            _id: item.student._id,
            name: item.student.name,
            email: item.student.email,
            rollNo: item.student.rollNo,
            department: item.student.department,
            semester: item.student.semester
          },
          subject: {
            _id: sub._id,
            name: sub.name,
            code: sub.code,
            minAttendancePct: minPct,
            teacherName: sub.teacherId ? sub.teacherId.name : 'Unassigned'
          },
          present: item.present,
          absent: item.absent,
          leave: item.leave,
          eligibleTotal: eligible,
          currentPct,
          minPct,
          shortageGap,
          consecutiveNeeded: needed,
          alertLevel: currentPct < minPct - 15 ? 'critical' : 'warning'
        });
      }
    });

    // Sort by critical shortage gap descending
    alerts.sort((a, b) => b.shortageGap - a.shortageGap);

    return res.status(200).json({
      success: true,
      count: alerts.length,
      data: alerts
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/alerts/me - Current student's shortage alerts
exports.getMyShortageAlerts = async (req, res, next) => {
  try {
    const studentId = req.user._id;

    const enrollments = await Enrollment.find({ studentId }).populate('subjectId');
    const subjects = enrollments.map((e) => e.subjectId).filter(Boolean);

    const alerts = [];

    for (const sub of subjects) {
      const records = await Attendance.find({ studentId, subjectId: sub._id });
      let present = 0;
      let absent = 0;
      let leave = 0;

      records.forEach((r) => {
        if (r.status === 'present') present++;
        if (r.status === 'absent') absent++;
        if (r.status === 'leave') leave++;
      });

      const eligible = present + absent;
      const minPct = sub.minAttendancePct || 75;

      if (eligible > 0) {
        const currentPct = Number(((present / eligible) * 100).toFixed(2));
        if (currentPct < minPct) {
          alerts.push({
            subject: {
              _id: sub._id,
              name: sub.name,
              code: sub.code,
              minAttendancePct: minPct
            },
            present,
            absent,
            leave,
            currentPct,
            minPct,
            shortageGap: Number((minPct - currentPct).toFixed(2)),
            consecutiveNeeded: calculateClassesNeeded(present, absent, minPct)
          });
        }
      }
    }

    return res.status(200).json({
      success: true,
      count: alerts.length,
      data: alerts
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/alerts/send-email - Trigger email notification to student
exports.sendEmailAlert = async (req, res, next) => {
  try {
    const { studentId, subjectId } = req.body;

    if (!studentId || !subjectId) {
      return res.status(400).json({ success: false, message: 'Student ID and Subject ID are required' });
    }

    const [student, subject] = await Promise.all([
      User.findById(studentId),
      Subject.findById(subjectId)
    ]);

    if (!student || !subject) {
      return res.status(404).json({ success: false, message: 'Student or Subject not found' });
    }

    const records = await Attendance.find({ studentId: student._id, subjectId: subject._id });
    let present = 0;
    let absent = 0;

    records.forEach((r) => {
      if (r.status === 'present') present++;
      if (r.status === 'absent') absent++;
    });

    const eligible = present + absent;
    const currentPct = eligible > 0 ? Number(((present / eligible) * 100).toFixed(2)) : 0;
    const minPct = subject.minAttendancePct || 75;

    const emailResult = await sendShortageEmail({
      studentEmail: student.email,
      studentName: student.name,
      subjectName: subject.name,
      subjectCode: subject.code,
      currentPct,
      minPct
    });

    return res.status(200).json({
      success: true,
      message: `Alert processed for ${student.name} (${student.email}).`,
      details: emailResult
    });
  } catch (error) {
    next(error);
  }
};
