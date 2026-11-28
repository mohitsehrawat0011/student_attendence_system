const bcrypt = require('bcryptjs');
const { parse } = require('csv-parse/sync');
const User = require('../models/User');
const Subject = require('../models/Subject');
const Enrollment = require('../models/Enrollment');
const ClassSession = require('../models/ClassSession');
const Attendance = require('../models/Attendance');

// GET /api/admin/overview
exports.getOverviewStats = async (req, res, next) => {
  try {
    const [
      totalStudents,
      totalTeachers,
      totalSubjects,
      totalClasses,
      attendanceSummary,
      recentSessions
    ] = await Promise.all([
      User.countDocuments({ role: 'student', isActive: true }),
      User.countDocuments({ role: 'teacher', isActive: true }),
      Subject.countDocuments(),
      ClassSession.countDocuments(),
      Attendance.aggregate([
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 }
          }
        }
      ]),
      ClassSession.find()
        .sort({ createdAt: -1 })
        .limit(5)
        .populate('subjectId', 'name code department')
        .populate('markedBy', 'name email')
    ]);

    let presentCount = 0;
    let absentCount = 0;
    let leaveCount = 0;

    attendanceSummary.forEach((item) => {
      if (item._id === 'present') presentCount = item.count;
      if (item._id === 'absent') absentCount = item.count;
      if (item._id === 'leave') leaveCount = item.count;
    });

    const eligibleTotal = presentCount + absentCount;
    const overallPercentage = eligibleTotal > 0 ? Number(((presentCount / eligibleTotal) * 100).toFixed(2)) : 0;

    // Student shortage count: aggregate by student and subject
    const studentSubjectAgg = await Attendance.aggregate([
      {
        $match: {
          status: { $in: ['present', 'absent'] }
        }
      },
      {
        $group: {
          _id: { studentId: '$studentId', subjectId: '$subjectId' },
          present: {
            $sum: { $cond: [{ $eq: ['$status', 'present'] }, 1, 0] }
          },
          total: { $sum: 1 }
        }
      },
      {
        $lookup: {
          from: 'subjects',
          localField: '_id.subjectId',
          foreignField: '_id',
          as: 'subject'
        }
      },
      { $unwind: '$subject' },
      {
        $project: {
          studentId: '$_id.studentId',
          subjectId: '$_id.subjectId',
          present: 1,
          total: 1,
          minPct: '$subject.minAttendancePct',
          pct: { $multiply: [{ $divide: ['$present', '$total'] }, 100] }
        }
      },
      {
        $match: {
          $expr: { $lt: ['$pct', '$minPct'] }
        }
      },
      {
        $group: {
          _id: '$studentId'
        }
      }
    ]);

    const studentsBelowThreshold = studentSubjectAgg.length;

    // Attendance trend (last 7 days)
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 14);

    const trendData = await Attendance.aggregate([
      {
        $match: {
          createdAt: { $gte: sevenDaysAgo }
        }
      },
      {
        $project: {
          dateStr: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          status: 1
        }
      },
      {
        $group: {
          _id: { date: '$dateStr', status: '$status' },
          count: { $sum: 1 }
        }
      }
    ]);

    // Format trend
    const trendMap = {};
    trendData.forEach((item) => {
      const d = item._id.date;
      if (!trendMap[d]) trendMap[d] = { date: d, present: 0, absent: 0, leave: 0 };
      trendMap[d][item._id.status] = item.count;
    });

    const trend = Object.values(trendMap).sort((a, b) => a.date.localeCompare(b.date));

    // Subject-wise stats for overview chart
    const subjectStats = await Subject.aggregate([
      {
        $lookup: {
          from: 'attendances',
          localField: '_id',
          foreignField: 'subjectId',
          as: 'attendances'
        }
      },
      {
        $project: {
          name: 1,
          code: 1,
          present: {
            $size: {
              $filter: {
                input: '$attendances',
                as: 'att',
                cond: { $eq: ['$$att.status', 'present'] }
              }
            }
          },
          absent: {
            $size: {
              $filter: {
                input: '$attendances',
                as: 'att',
                cond: { $eq: ['$$att.status', 'absent'] }
              }
            }
          }
        }
      },
      {
        $project: {
          name: 1,
          code: 1,
          present: 1,
          absent: 1,
          total: { $add: ['$present', '$absent'] },
          pct: {
            $cond: [
              { $gt: [{ $add: ['$present', '$absent'] }, 0] },
              {
                $round: [
                  {
                    $multiply: [
                      { $divide: ['$present', { $add: ['$present', '$absent'] }] },
                      100
                    ]
                  },
                  1
                ]
              },
              0
            ]
          }
        }
      },
      { $limit: 6 }
    ]);

    return res.status(200).json({
      success: true,
      data: {
        totalStudents,
        totalTeachers,
        totalSubjects,
        totalClasses,
        overallPercentage,
        studentsBelowThreshold,
        distribution: [
          { name: 'Present', value: presentCount, color: '#10b981' },
          { name: 'Absent', value: absentCount, color: '#ef4444' },
          { name: 'Leave', value: leaveCount, color: '#f59e0b' }
        ],
        trend,
        subjectStats,
        recentSessions
      }
    });
  } catch (error) {
    next(error);
  }
};

/* ==========================================================================
   STUDENT MANAGEMENT
   ========================================================================== */

// GET /api/students
exports.getStudents = async (req, res, next) => {
  try {
    const { page = 1, limit = 10, search = '', department = '', semester = '' } = req.query;

    const query = { role: 'student' };

    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { rollNo: { $regex: search, $options: 'i' } }
      ];
    }

    if (department) query.department = department;
    if (semester) query.semester = Number(semester);

    const skip = (Number(page) - 1) * Number(limit);

    const [students, total] = await Promise.all([
      User.find(query)
        .select('-passwordHash')
        .sort({ rollNo: 1, name: 1 })
        .skip(skip)
        .limit(Number(limit)),
      User.countDocuments(query)
    ]);

    return res.status(200).json({
      success: true,
      data: students,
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

// POST /api/students
exports.createStudent = async (req, res, next) => {
  try {
    const { name, email, password, rollNo, department, semester } = req.body;

    if (!name || !email || !rollNo || !department || !semester) {
      return res.status(400).json({ success: false, message: 'Please provide all required fields.' });
    }

    const existingUser = await User.findOne({
      $or: [{ email: email.toLowerCase().trim() }, { rollNo: rollNo.toUpperCase().trim() }]
    });

    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: existingUser.email === email.toLowerCase().trim()
          ? 'A user with this email already exists.'
          : 'A student with this Roll Number already exists.'
      });
    }

    const passwordHash = await bcrypt.hash(password || 'Student@123', 10);

    const student = await User.create({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      passwordHash,
      role: 'student',
      rollNo: rollNo.toUpperCase().trim(),
      department: department.trim(),
      semester: Number(semester),
      isActive: true
    });

    return res.status(201).json({
      success: true,
      message: 'Student created successfully',
      data: student
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/students/:id
exports.getStudentById = async (req, res, next) => {
  try {
    const student = await User.findOne({ _id: req.params.id, role: 'student' }).select('-passwordHash');
    if (!student) {
      return res.status(404).json({ success: false, message: 'Student not found.' });
    }

    const enrollments = await Enrollment.find({ studentId: student._id }).populate({
      path: 'subjectId',
      populate: { path: 'teacherId', select: 'name email' }
    });

    return res.status(200).json({
      success: true,
      data: {
        student,
        enrollments: enrollments.map((e) => e.subjectId)
      }
    });
  } catch (error) {
    next(error);
  }
};

// PUT /api/students/:id
exports.updateStudent = async (req, res, next) => {
  try {
    const { name, email, rollNo, department, semester, isActive, password } = req.body;

    const student = await User.findOne({ _id: req.params.id, role: 'student' });
    if (!student) {
      return res.status(404).json({ success: false, message: 'Student not found.' });
    }

    if (email && email.toLowerCase() !== student.email) {
      const existing = await User.findOne({ email: email.toLowerCase() });
      if (existing) {
        return res.status(400).json({ success: false, message: 'Email already taken by another user.' });
      }
      student.email = email.toLowerCase().trim();
    }

    if (rollNo && rollNo.toUpperCase() !== student.rollNo) {
      const existing = await User.findOne({ rollNo: rollNo.toUpperCase() });
      if (existing) {
        return res.status(400).json({ success: false, message: 'Roll number already assigned to another student.' });
      }
      student.rollNo = rollNo.toUpperCase().trim();
    }

    if (name) student.name = name.trim();
    if (department) student.department = department.trim();
    if (semester) student.semester = Number(semester);
    if (typeof isActive === 'boolean') student.isActive = isActive;
    if (password && password.length >= 6) {
      student.passwordHash = await bcrypt.hash(password, 10);
    }

    await student.save();

    return res.status(200).json({
      success: true,
      message: 'Student updated successfully',
      data: student
    });
  } catch (error) {
    next(error);
  }
};

// DELETE /api/students/:id
exports.deleteStudent = async (req, res, next) => {
  try {
    const student = await User.findOne({ _id: req.params.id, role: 'student' });
    if (!student) {
      return res.status(404).json({ success: false, message: 'Student not found.' });
    }

    // Remove enrollments and attendance records or soft delete
    await Promise.all([
      Enrollment.deleteMany({ studentId: student._id }),
      Attendance.deleteMany({ studentId: student._id }),
      User.findByIdAndDelete(student._id)
    ]);

    return res.status(200).json({
      success: true,
      message: 'Student and related records deleted successfully'
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/students/import-csv
exports.importStudentsCSV = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'CSV file is required.' });
    }

    const csvContent = req.file.buffer.toString('utf-8');
    const records = parse(csvContent, {
      columns: true,
      skip_empty_lines: true,
      trim: true
    });

    if (!records.length) {
      return res.status(400).json({ success: false, message: 'CSV file contains no records.' });
    }

    const defaultPasswordHash = await bcrypt.hash('Student@123', 10);
    const results = {
      imported: 0,
      skipped: 0,
      errors: []
    };

    for (let i = 0; i < records.length; i++) {
      const row = records[i];
      const name = row.name || row.Name;
      const email = (row.email || row.Email || '').toLowerCase().trim();
      const rollNo = (row.rollNo || row.roll_no || row.RollNo || '').toUpperCase().trim();
      const department = row.department || row.Department || 'Computer Science';
      const semester = Number(row.semester || row.Semester || 1);

      if (!name || !email || !rollNo) {
        results.skipped++;
        results.errors.push(`Row ${i + 2}: Missing name, email or rollNo`);
        continue;
      }

      const existing = await User.findOne({
        $or: [{ email }, { rollNo }]
      });

      if (existing) {
        results.skipped++;
        results.errors.push(`Row ${i + 2}: Student with email ${email} or rollNo ${rollNo} already exists.`);
        continue;
      }

      await User.create({
        name,
        email,
        passwordHash: defaultPasswordHash,
        role: 'student',
        rollNo,
        department,
        semester,
        isActive: true
      });
      results.imported++;
    }

    return res.status(200).json({
      success: true,
      message: `Import complete. Imported ${results.imported} students, skipped ${results.skipped}.`,
      data: results
    });
  } catch (error) {
    next(error);
  }
};

/* ==========================================================================
   TEACHER MANAGEMENT
   ========================================================================== */

// GET /api/teachers
exports.getTeachers = async (req, res, next) => {
  try {
    const teachers = await User.find({ role: 'teacher' })
      .select('-passwordHash')
      .sort({ name: 1 });

    // Populate assigned subjects
    const teacherIds = teachers.map((t) => t._id);
    const subjects = await Subject.find({ teacherId: { $in: teacherIds } });

    const teachersWithSubjects = teachers.map((t) => {
      const assigned = subjects.filter((s) => s.teacherId.toString() === t._id.toString());
      return {
        ...t.toJSON(),
        assignedSubjects: assigned
      };
    });

    return res.status(200).json({
      success: true,
      data: teachersWithSubjects
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/teachers
exports.createTeacher = async (req, res, next) => {
  try {
    const { name, email, password, department } = req.body;

    if (!name || !email || !department) {
      return res.status(400).json({ success: false, message: 'Please provide all required fields.' });
    }

    const existingUser = await User.findOne({ email: email.toLowerCase().trim() });
    if (existingUser) {
      return res.status(400).json({ success: false, message: 'User with this email already exists.' });
    }

    const passwordHash = await bcrypt.hash(password || 'Teacher@123', 10);

    const teacher = await User.create({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      passwordHash,
      role: 'teacher',
      department: department.trim(),
      isActive: true
    });

    return res.status(201).json({
      success: true,
      message: 'Teacher account created successfully',
      data: teacher
    });
  } catch (error) {
    next(error);
  }
};

// PUT /api/teachers/:id
exports.updateTeacher = async (req, res, next) => {
  try {
    const { name, email, department, isActive, password } = req.body;

    const teacher = await User.findOne({ _id: req.params.id, role: 'teacher' });
    if (!teacher) {
      return res.status(404).json({ success: false, message: 'Teacher not found.' });
    }

    if (email && email.toLowerCase() !== teacher.email) {
      const existing = await User.findOne({ email: email.toLowerCase() });
      if (existing) {
        return res.status(400).json({ success: false, message: 'Email already in use.' });
      }
      teacher.email = email.toLowerCase().trim();
    }

    if (name) teacher.name = name.trim();
    if (department) teacher.department = department.trim();
    if (typeof isActive === 'boolean') teacher.isActive = isActive;
    if (password && password.length >= 6) {
      teacher.passwordHash = await bcrypt.hash(password, 10);
    }

    await teacher.save();

    return res.status(200).json({
      success: true,
      message: 'Teacher updated successfully',
      data: teacher
    });
  } catch (error) {
    next(error);
  }
};

// DELETE /api/teachers/:id
exports.deleteTeacher = async (req, res, next) => {
  try {
    const teacher = await User.findOne({ _id: req.params.id, role: 'teacher' });
    if (!teacher) {
      return res.status(404).json({ success: false, message: 'Teacher not found.' });
    }

    // Check if teacher has subjects assigned
    const assignedSubjects = await Subject.find({ teacherId: teacher._id });
    if (assignedSubjects.length > 0) {
      return res.status(400).json({
        success: false,
        message: `Cannot delete teacher: Assigned to ${assignedSubjects.length} subject(s). Reassign them first.`
      });
    }

    await User.findByIdAndDelete(teacher._id);

    return res.status(200).json({
      success: true,
      message: 'Teacher deleted successfully'
    });
  } catch (error) {
    next(error);
  }
};

/* ==========================================================================
   SUBJECT MANAGEMENT
   ========================================================================== */

// GET /api/subjects
exports.getSubjects = async (req, res, next) => {
  try {
    let query = {};

    // If teacher role, only show subjects assigned to this teacher
    if (req.user && req.user.role === 'teacher') {
      query.teacherId = req.user._id;
    }

    const subjects = await Subject.find(query)
      .populate('teacherId', 'name email department')
      .sort({ code: 1 });

    // Count enrolled students for each subject
    const subjectIds = subjects.map((s) => s._id);
    const enrollmentCounts = await Enrollment.aggregate([
      { $match: { subjectId: { $in: subjectIds } } },
      { $group: { _id: '$subjectId', count: { $sum: 1 } } }
    ]);

    const countMap = {};
    enrollmentCounts.forEach((c) => {
      countMap[c._id.toString()] = c.count;
    });

    const subjectsWithCount = subjects.map((s) => ({
      ...s.toObject(),
      enrolledCount: countMap[s._id.toString()] || 0
    }));

    return res.status(200).json({
      success: true,
      data: subjectsWithCount
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/subjects
exports.createSubject = async (req, res, next) => {
  try {
    const { code, name, teacherId, department, semester, minAttendancePct } = req.body;

    if (!code || !name || !teacherId || !department || !semester) {
      return res.status(400).json({ success: false, message: 'Please provide all required fields.' });
    }

    const existing = await Subject.findOne({ code: code.toUpperCase().trim() });
    if (existing) {
      return res.status(400).json({ success: false, message: 'Subject code already exists.' });
    }

    const teacher = await User.findOne({ _id: teacherId, role: 'teacher' });
    if (!teacher) {
      return res.status(400).json({ success: false, message: 'Assigned teacher not found.' });
    }

    const subject = await Subject.create({
      code: code.toUpperCase().trim(),
      name: name.trim(),
      teacherId,
      department: department.trim(),
      semester: Number(semester),
      minAttendancePct: minAttendancePct ? Number(minAttendancePct) : 75
    });

    const populated = await Subject.findById(subject._id).populate('teacherId', 'name email');

    return res.status(201).json({
      success: true,
      message: 'Subject created successfully',
      data: populated
    });
  } catch (error) {
    next(error);
  }
};

// PUT /api/subjects/:id
exports.updateSubject = async (req, res, next) => {
  try {
    const { code, name, teacherId, department, semester, minAttendancePct } = req.body;

    const subject = await Subject.findById(req.params.id);
    if (!subject) {
      return res.status(404).json({ success: false, message: 'Subject not found.' });
    }

    if (code && code.toUpperCase() !== subject.code) {
      const existing = await Subject.findOne({ code: code.toUpperCase() });
      if (existing) {
        return res.status(400).json({ success: false, message: 'Subject code already in use.' });
      }
      subject.code = code.toUpperCase().trim();
    }

    if (teacherId) {
      const teacher = await User.findOne({ _id: teacherId, role: 'teacher' });
      if (!teacher) {
        return res.status(400).json({ success: false, message: 'Assigned teacher not found.' });
      }
      subject.teacherId = teacherId;
    }

    if (name) subject.name = name.trim();
    if (department) subject.department = department.trim();
    if (semester) subject.semester = Number(semester);
    if (minAttendancePct) subject.minAttendancePct = Number(minAttendancePct);

    await subject.save();

    const populated = await Subject.findById(subject._id).populate('teacherId', 'name email');

    return res.status(200).json({
      success: true,
      message: 'Subject updated successfully',
      data: populated
    });
  } catch (error) {
    next(error);
  }
};

// DELETE /api/subjects/:id
exports.deleteSubject = async (req, res, next) => {
  try {
    const subject = await Subject.findById(req.params.id);
    if (!subject) {
      return res.status(404).json({ success: false, message: 'Subject not found.' });
    }

    // Check if attendance records exist
    const sessionCount = await ClassSession.countDocuments({ subjectId: subject._id });
    if (sessionCount > 0) {
      return res.status(400).json({
        success: false,
        message: `Cannot delete subject: ${sessionCount} class session(s) already recorded. Archive or remove sessions first.`
      });
    }

    await Promise.all([
      Enrollment.deleteMany({ subjectId: subject._id }),
      Subject.findByIdAndDelete(subject._id)
    ]);

    return res.status(200).json({
      success: true,
      message: 'Subject deleted successfully'
    });
  } catch (error) {
    next(error);
  }
};

/* ==========================================================================
   ENROLLMENT MANAGEMENT
   ========================================================================== */

// GET /api/subjects/:id/students
exports.getEnrolledStudents = async (req, res, next) => {
  try {
    const { id } = req.params;
    const enrollments = await Enrollment.find({ subjectId: id })
      .populate('studentId', 'name email rollNo department semester isActive')
      .sort({ createdAt: -1 });

    const students = enrollments
      .map((e) => e.studentId)
      .filter((s) => s != null);

    return res.status(200).json({
      success: true,
      data: students
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/subjects/:id/enroll
exports.enrollStudent = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { studentId, rollNo } = req.body;

    const subject = await Subject.findById(id);
    if (!subject) {
      return res.status(404).json({ success: false, message: 'Subject not found.' });
    }

    let targetStudentId = studentId;

    if (!targetStudentId && rollNo) {
      const student = await User.findOne({ rollNo: rollNo.toUpperCase().trim(), role: 'student' });
      if (!student) {
        return res.status(404).json({ success: false, message: `Student with roll number ${rollNo} not found.` });
      }
      targetStudentId = student._id;
    }

    if (!targetStudentId) {
      return res.status(400).json({ success: false, message: 'Student ID or Roll Number required.' });
    }

    // Check duplicate
    const existing = await Enrollment.findOne({ studentId: targetStudentId, subjectId: id });
    if (existing) {
      return res.status(400).json({ success: false, message: 'Student is already enrolled in this subject.' });
    }

    const enrollment = await Enrollment.create({
      studentId: targetStudentId,
      subjectId: id
    });

    const populated = await Enrollment.findById(enrollment._id).populate('studentId', 'name email rollNo');

    return res.status(201).json({
      success: true,
      message: 'Student enrolled successfully',
      data: populated
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/subjects/:id/enroll/csv
exports.bulkEnrollCSV = async (req, res, next) => {
  try {
    const { id } = req.params;

    const subject = await Subject.findById(id);
    if (!subject) {
      return res.status(404).json({ success: false, message: 'Subject not found.' });
    }

    if (!req.file) {
      return res.status(400).json({ success: false, message: 'CSV file is required.' });
    }

    const csvContent = req.file.buffer.toString('utf-8');
    const records = parse(csvContent, {
      columns: true,
      skip_empty_lines: true,
      trim: true
    });

    if (!records.length) {
      return res.status(400).json({ success: false, message: 'CSV file contains no rows.' });
    }

    const results = {
      enrolled: 0,
      skipped: 0,
      errors: []
    };

    for (let i = 0; i < records.length; i++) {
      const row = records[i];
      const rollNo = (row.rollNo || row.roll_no || row.RollNo || '').toUpperCase().trim();
      const email = (row.email || row.Email || '').toLowerCase().trim();

      let student = null;
      if (rollNo) {
        student = await User.findOne({ rollNo, role: 'student' });
      } else if (email) {
        student = await User.findOne({ email, role: 'student' });
      }

      if (!student) {
        results.skipped++;
        results.errors.push(`Row ${i + 2}: Student not found with rollNo '${rollNo}' / email '${email}'`);
        continue;
      }

      try {
        await Enrollment.create({
          studentId: student._id,
          subjectId: id
        });
        results.enrolled++;
      } catch (err) {
        // E11000 duplicate key error
        results.skipped++;
        results.errors.push(`Row ${i + 2}: Student ${student.name} (${student.rollNo}) is already enrolled.`);
      }
    }

    return res.status(200).json({
      success: true,
      message: `Enrolled ${results.enrolled} students. Skipped ${results.skipped}.`,
      data: results
    });
  } catch (error) {
    next(error);
  }
};

// DELETE /api/subjects/:id/enroll/:studentId
exports.unenrollStudent = async (req, res, next) => {
  try {
    const { id, studentId } = req.params;
    await Enrollment.findOneAndDelete({ subjectId: id, studentId });

    return res.status(200).json({
      success: true,
      message: 'Student unenrolled successfully'
    });
  } catch (error) {
    next(error);
  }
};
