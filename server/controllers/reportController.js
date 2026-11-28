const { Parser } = require('json2csv');
const mongoose = require('mongoose');
const Subject = require('../models/Subject');
const Enrollment = require('../models/Enrollment');
const Attendance = require('../models/Attendance');
const ClassSession = require('../models/ClassSession');
const User = require('../models/User');

// Helper to calculate student row for subject report
const generateSubjectReportData = async (subjectId, from, to) => {
  const subject = await Subject.findById(subjectId).populate('teacherId', 'name email');
  if (!subject) return null;

  // Find sessions within date range
  const sessionQuery = { subjectId: subject._id };
  if (from || to) {
    sessionQuery.date = {};
    if (from) sessionQuery.date.$gte = new Date(from);
    if (to) {
      const toDate = new Date(to);
      toDate.setHours(23, 59, 59, 999);
      sessionQuery.date.$lte = toDate;
    }
  }

  const sessions = await ClassSession.find(sessionQuery).sort({ date: 1, period: 1 });
  const sessionIds = sessions.map((s) => s._id);

  // Find enrolled students
  const enrollments = await Enrollment.find({ subjectId: subject._id })
    .populate('studentId', 'name email rollNo department semester isActive')
    .sort({ 'studentId.rollNo': 1 });

  const enrolledStudents = enrollments.map((e) => e.studentId).filter(Boolean);

  // Find attendance for these sessions
  const attendances = await Attendance.find({
    sessionId: { $in: sessionIds }
  });

  const attendanceMap = {};
  attendances.forEach((att) => {
    const key = `${att.studentId.toString()}_${att.sessionId.toString()}`;
    attendanceMap[key] = att.status;
  });

  const minPct = subject.minAttendancePct || 75;
  let totalClassAttendanceSum = 0;
  let shortageCount = 0;

  const rows = enrolledStudents.map((student) => {
    let present = 0;
    let absent = 0;
    let leave = 0;

    sessions.forEach((sess) => {
      const status = attendanceMap[`${student._id.toString()}_${sess._id.toString()}`];
      if (status === 'present') present++;
      else if (status === 'absent') absent++;
      else if (status === 'leave') leave++;
    });

    const eligible = present + absent;
    let pct = null;
    let statusText = 'No Records';

    if (eligible > 0) {
      pct = Number(((present / eligible) * 100).toFixed(2));
      totalClassAttendanceSum += pct;
      if (pct < minPct) {
        shortageCount++;
        statusText = 'Shortage (<' + minPct + '%)';
      } else {
        statusText = 'Satisfactory';
      }
    }

    return {
      studentId: student._id,
      rollNo: student.rollNo,
      name: student.name,
      email: student.email,
      department: student.department,
      semester: student.semester,
      totalSessions: sessions.length,
      eligibleSessions: eligible,
      present,
      absent,
      leave,
      percentage: pct,
      status: statusText
    };
  });

  const averageAttendance = rows.length > 0 ? Number((totalClassAttendanceSum / rows.length).toFixed(2)) : 0;

  return {
    subject,
    sessionsCount: sessions.length,
    sessions,
    averageAttendance,
    shortageCount,
    minPct,
    rows
  };
};

// GET /api/reports/subject/:id - JSON report
exports.getSubjectReport = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { from, to } = req.query;

    const reportData = await generateSubjectReportData(id, from, to);
    if (!reportData) {
      return res.status(404).json({ success: false, message: 'Subject not found.' });
    }

    // Role check if teacher
    if (req.user.role === 'teacher' && reportData.subject.teacherId._id.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Access denied: You are not assigned to this subject.' });
    }

    return res.status(200).json({
      success: true,
      data: reportData
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/reports/subject/:id/export.csv - CSV download
exports.exportSubjectReportCSV = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { from, to } = req.query;

    const reportData = await generateSubjectReportData(id, from, to);
    if (!reportData) {
      return res.status(404).json({ success: false, message: 'Subject not found.' });
    }

    // Role check for teacher
    if (req.user.role === 'teacher' && reportData.subject.teacherId._id.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    const fields = [
      { label: 'Roll Number', value: 'rollNo' },
      { label: 'Student Name', value: 'name' },
      { label: 'Email', value: 'email' },
      { label: 'Department', value: 'department' },
      { label: 'Semester', value: 'semester' },
      { label: 'Total Classes', value: 'totalSessions' },
      { label: 'Present Count', value: 'present' },
      { label: 'Absent Count', value: 'absent' },
      { label: 'Leave Count', value: 'leave' },
      {
        label: 'Attendance %',
        value: (row) => (row.percentage !== null ? `${row.percentage}%` : 'N/A')
      },
      { label: 'Status', value: 'status' }
    ];

    const json2csvParser = new Parser({ fields });
    const csv = json2csvParser.parse(reportData.rows);

    const filename = `${reportData.subject.code}_Attendance_Report_${new Date().toISOString().slice(0, 10)}.csv`;

    res.header('Content-Type', 'text/csv');
    res.attachment(filename);
    return res.send(csv);
  } catch (error) {
    next(error);
  }
};

// GET /api/reports/student/:id - Student overall report across all subjects
exports.getStudentReport = async (req, res, next) => {
  try {
    const { id } = req.params;
    const student = await User.findOne({ _id: id, role: 'student' });
    if (!student) {
      return res.status(404).json({ success: false, message: 'Student not found.' });
    }

    const enrollments = await Enrollment.find({ studentId: student._id }).populate({
      path: 'subjectId',
      populate: { path: 'teacherId', select: 'name email' }
    });

    const enrolledSubjects = enrollments.map((e) => e.subjectId).filter(Boolean);

    const attendances = await Attendance.find({ studentId: student._id });

    const subjectRows = enrolledSubjects.map((sub) => {
      const records = attendances.filter((a) => a.subjectId.toString() === sub._id.toString());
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
      let pct = null;
      let status = 'Satisfactory';

      if (eligible > 0) {
        pct = Number(((present / eligible) * 100).toFixed(2));
        if (pct < minPct) status = 'Shortage';
      }

      return {
        subjectCode: sub.code,
        subjectName: sub.name,
        teacherName: sub.teacherId ? sub.teacherId.name : 'N/A',
        minPct,
        totalSessions: records.length,
        present,
        absent,
        leave,
        percentage: pct,
        status
      };
    });

    return res.status(200).json({
      success: true,
      data: {
        student,
        subjects: subjectRows
      }
    });
  } catch (error) {
    next(error);
  }
};
