require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const User = require('../models/User');
const Subject = require('../models/Subject');
const Enrollment = require('../models/Enrollment');
const ClassSession = require('../models/ClassSession');
const Attendance = require('../models/Attendance');

const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/smartattend';

async function seedDatabase() {
  try {
    console.log(`[Seed] Connecting to MongoDB at: ${MONGO_URI.replace(/:[^:]*@/, ':****@')}`);
    await mongoose.connect(MONGO_URI);
    console.log('[Seed] Connected successfully.');

    // Clear existing collections
    console.log('[Seed] Clearing existing collections...');
    await Promise.all([
      User.deleteMany({}),
      Subject.deleteMany({}),
      Enrollment.deleteMany({}),
      ClassSession.deleteMany({}),
      Attendance.deleteMany({})
    ]);

    const defaultPassword = 'Password@123';
    const passwordHash = await bcrypt.hash(defaultPassword, 10);

    // 1. Create Admin
    console.log('[Seed] Creating Admin account...');
    const admin = await User.create({
      name: 'Dr. Sarah Jenkins',
      email: 'admin@smartattend.edu',
      passwordHash,
      role: 'admin',
      department: 'Academic Administration',
      isActive: true
    });

    // 2. Create 2 Teachers
    console.log('[Seed] Creating Teachers...');
    const teacher1 = await User.create({
      name: 'Prof. Alan Turing',
      email: 'prof.alan@smartattend.edu',
      passwordHash,
      role: 'teacher',
      department: 'Computer Science',
      isActive: true
    });

    const teacher2 = await User.create({
      name: 'Dr. Grace Hopper',
      email: 'dr.grace@smartattend.edu',
      passwordHash,
      role: 'teacher',
      department: 'Information Technology',
      isActive: true
    });

    // 3. Create 4 Subjects
    console.log('[Seed] Creating Subjects...');
    const subject1 = await Subject.create({
      code: 'CS301',
      name: 'Data Structures & Algorithms',
      teacherId: teacher1._id,
      department: 'Computer Science',
      semester: 3,
      minAttendancePct: 75
    });

    const subject2 = await Subject.create({
      code: 'CS302',
      name: 'Database Management Systems',
      teacherId: teacher1._id,
      department: 'Computer Science',
      semester: 3,
      minAttendancePct: 75
    });

    const subject3 = await Subject.create({
      code: 'IT401',
      name: 'Cloud Computing Architecture',
      teacherId: teacher2._id,
      department: 'Information Technology',
      semester: 4,
      minAttendancePct: 80
    });

    const subject4 = await Subject.create({
      code: 'CS304',
      name: 'Operating Systems & Concurrency',
      teacherId: teacher2._id,
      department: 'Computer Science',
      semester: 3,
      minAttendancePct: 75
    });

    const subjects = [subject1, subject2, subject3, subject4];

    // 4. Create 10 Students
    console.log('[Seed] Creating 10 Students...');
    const studentData = [
      { name: 'Alice Smith', email: 'alice.smith@smartattend.edu', rollNo: 'CS2024-001', sem: 3 },
      { name: 'Bob Johnson', email: 'bob.johnson@smartattend.edu', rollNo: 'CS2024-002', sem: 3 },
      { name: 'Charlie Davis', email: 'charlie.davis@smartattend.edu', rollNo: 'CS2024-003', sem: 3 },
      { name: 'Diana Prince', email: 'diana.prince@smartattend.edu', rollNo: 'CS2024-004', sem: 3 },
      { name: 'Ethan Hunt', email: 'ethan.hunt@smartattend.edu', rollNo: 'CS2024-005', sem: 3 },
      { name: 'Fiona Gallagher', email: 'fiona.gallagher@smartattend.edu', rollNo: 'CS2024-006', sem: 3 },
      { name: 'George Clark', email: 'george.clark@smartattend.edu', rollNo: 'CS2024-007', sem: 3 },
      { name: 'Hannah Abbott', email: 'hannah.abbott@smartattend.edu', rollNo: 'CS2024-008', sem: 3 },
      { name: 'Ian Malcolm', email: 'ian.malcolm@smartattend.edu', rollNo: 'CS2024-009', sem: 3 },
      { name: 'Julia Roberts', email: 'julia.roberts@smartattend.edu', rollNo: 'CS2024-010', sem: 3 }
    ];

    const students = [];
    for (const s of studentData) {
      const student = await User.create({
        name: s.name,
        email: s.email,
        passwordHash,
        role: 'student',
        rollNo: s.rollNo,
        department: 'Computer Science',
        semester: s.sem,
        isActive: true
      });
      students.push(student);
    }

    // 5. Enroll Students in Subjects
    console.log('[Seed] Enrolling students in subjects...');
    for (const student of students) {
      // Enroll in CS301, CS302, CS304
      await Enrollment.create({ studentId: student._id, subjectId: subject1._id });
      await Enrollment.create({ studentId: student._id, subjectId: subject2._id });
      await Enrollment.create({ studentId: student._id, subjectId: subject4._id });

      // Enroll top 5 in Cloud Computing (IT401)
      if (['CS2024-001', 'CS2024-002', 'CS2024-003', 'CS2024-004', 'CS2024-005'].includes(student.rollNo)) {
        await Enrollment.create({ studentId: student._id, subjectId: subject3._id });
      }
    }

    // 6. Create Class Sessions and Attendance records
    console.log('[Seed] Creating Class Sessions and Attendance records...');

    // Function to generate sessions over the past 14 days
    const topicsCS301 = [
      'Asymptotic Notation & Complexity Analysis',
      'Singly and Doubly Linked Lists',
      'Stack Implementation and Expression Parsing',
      'Queue & Circular Queue Implementations',
      'Binary Search Trees & Tree Traversals',
      'AVL Trees and Balancing Rotations',
      'Graph Representations & BFS Algorithm',
      'Depth First Search & Topological Sort'
    ];

    const topicsCS302 = [
      'Relational Model & Relational Algebra',
      'SQL DDL and DML Queries',
      'Database Normalization (1NF, 2NF, 3NF)',
      'Transaction Processing and ACID Properties',
      'Concurrency Control & Two-Phase Locking',
      'B-Tree and B+ Tree Indexing Mechanisms'
    ];

    const topicsIT401 = [
      'Cloud Virtualization & Hypervisors',
      'AWS Core Infrastructure Overview',
      'Serverless Architectures with AWS Lambda',
      'Container Orchestration with Docker & Kubernetes',
      'Cloud Security & IAM Best Practices'
    ];

    const topicsCS304 = [
      'Process Synchronization & Race Conditions',
      'Semaphores & Classical IPC Problems',
      'Deadlock Detection and Prevention',
      'Virtual Memory Management & Paging',
      'Page Replacement Algorithms (FIFO, LRU)'
    ];

    const generateSessions = async (subject, topics, teacher) => {
      const createdSessions = [];
      const daysCount = topics.length;

      for (let i = 0; i < daysCount; i++) {
        const sessionDate = new Date();
        sessionDate.setDate(sessionDate.getDate() - (daysCount - i) * 2);
        sessionDate.setHours(9 + (i % 4) * 2, 0, 0, 0);

        const session = await ClassSession.create({
          subjectId: subject._id,
          date: sessionDate,
          period: (i % 4) + 1,
          topic: topics[i],
          markedBy: teacher._id,
          isLocked: i < daysCount - 1 // Leave the most recent session unlocked
        });

        createdSessions.push(session);
      }
      return createdSessions;
    };

    const sessionsCS301 = await generateSessions(subject1, topicsCS301, teacher1);
    const sessionsCS302 = await generateSessions(subject2, topicsCS302, teacher1);
    const sessionsIT401 = await generateSessions(subject3, topicsIT401, teacher2);
    const sessionsCS304 = await generateSessions(subject4, topicsCS304, teacher2);

    // Attendance marking profile to guarantee realistic distributions:
    // Alice Smith (CS2024-001): High attendance ~90%
    // Bob Johnson (CS2024-002): Moderate attendance ~80%
    // Charlie Davis (CS2024-003): Warning attendance ~72% (Shortage alert!)
    // Diana Prince (CS2024-004): Severe shortage ~58% (Critical shortage alert!)
    // Ethan Hunt (CS2024-005): Good ~85%
    // Fiona Gallagher (CS2024-006): Shortage in CS301 (~62%)
    // Others: 75% - 88%

    const studentProfiles = {
      'CS2024-001': { presentProb: 0.95, leaveProb: 0.05 },
      'CS2024-002': { presentProb: 0.85, leaveProb: 0.05 },
      'CS2024-003': { presentProb: 0.70, leaveProb: 0.10 }, // Warning Shortage
      'CS2024-004': { presentProb: 0.55, leaveProb: 0.05 }, // Critical Shortage
      'CS2024-005': { presentProb: 0.88, leaveProb: 0.04 },
      'CS2024-006': { presentProb: 0.62, leaveProb: 0.08 }, // Shortage
      'CS2024-007': { presentProb: 0.78, leaveProb: 0.06 },
      'CS2024-008': { presentProb: 0.92, leaveProb: 0.03 },
      'CS2024-009': { presentProb: 0.82, leaveProb: 0.05 },
      'CS2024-010': { presentProb: 0.76, leaveProb: 0.04 }
    };

    const allSubjectSessions = [
      { subject: subject1, sessions: sessionsCS301 },
      { subject: subject2, sessions: sessionsCS302 },
      { subject: subject3, sessions: sessionsIT401 },
      { subject: subject4, sessions: sessionsCS304 }
    ];

    const attendanceRecords = [];

    for (const group of allSubjectSessions) {
      // Get enrolled students
      const enrollments = await Enrollment.find({ subjectId: group.subject._id });
      const enrolledStudentIds = enrollments.map((e) => e.studentId.toString());

      for (const session of group.sessions) {
        for (const student of students) {
          if (!enrolledStudentIds.includes(student._id.toString())) continue;

          const profile = studentProfiles[student.rollNo] || { presentProb: 0.8, leaveProb: 0.05 };
          const rand = Math.random();

          let status = 'present';
          if (rand < profile.leaveProb) {
            status = 'leave';
          } else if (rand < profile.leaveProb + (1 - profile.presentProb)) {
            status = 'absent';
          } else {
            status = 'present';
          }

          attendanceRecords.push({
            sessionId: session._id,
            studentId: student._id,
            subjectId: group.subject._id,
            status,
            markedAt: session.date
          });
        }
      }
    }

    await Attendance.insertMany(attendanceRecords);

    console.log(`[Seed] Seeded ${attendanceRecords.length} attendance entries successfully!`);
    console.log('\n======================================================');
    console.log('         SMARTATTEND SEED SUMMARY');
    console.log('======================================================');
    console.log(`- 1 Admin: admin@smartattend.edu / ${defaultPassword}`);
    console.log(`- Teacher 1: prof.alan@smartattend.edu / ${defaultPassword}`);
    console.log(`- Teacher 2: dr.grace@smartattend.edu / ${defaultPassword}`);
    console.log(`- 10 Students: (e.g. alice.smith@smartattend.edu, charlie.davis@smartattend.edu, diana.prince@smartattend.edu) / ${defaultPassword}`);
    console.log(`- 4 Subjects created with enrollments & sessions`);
    console.log('======================================================\n');

    await mongoose.disconnect();
    process.exit(0);
  } catch (error) {
    console.error('[Seed Error] Failed to seed database:', error);
    process.exit(1);
  }
}

seedDatabase();
