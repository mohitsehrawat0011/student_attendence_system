const cron = require('node-cron');
const Subject = require('../models/Subject');
const Attendance = require('../models/Attendance');
const { sendShortageEmail } = require('./emailService');

const initCronJobs = () => {
  // Schedule a daily check at 08:00 AM
  cron.schedule('0 8 * * *', async () => {
    console.log('[Cron Job] Running daily attendance shortage scan...');
    try {
      await runShortageScan();
    } catch (err) {
      console.error('[Cron Job Error] Shortage scan failed:', err.message);
    }
  });

  console.log('[Cron Service] Scheduled daily attendance shortage alert job (08:00 AM).');
};

const runShortageScan = async () => {
  const subjects = await Subject.find().populate('teacherId', 'name email');

  for (const subject of subjects) {
    const minPct = subject.minAttendancePct || 75;

    // Aggregate attendance per student in this subject
    const stats = await Attendance.aggregate([
      { $match: { subjectId: subject._id } },
      {
        $group: {
          _id: '$studentId',
          present: { $sum: { $cond: [{ $eq: ['$status', 'present'] }, 1, 0] } },
          absent: { $sum: { $cond: [{ $eq: ['$status', 'absent'] }, 1, 0] } }
        }
      },
      {
        $lookup: {
          from: 'users',
          localField: '_id',
          foreignField: '_id',
          as: 'student'
        }
      },
      { $unwind: '$student' },
      { $match: { 'student.isActive': true } }
    ]);

    for (const item of stats) {
      const eligible = item.present + item.absent;
      if (eligible === 0) continue;

      const currentPct = Number(((item.present / eligible) * 100).toFixed(2));
      if (currentPct < minPct) {
        // Send shortage email (skipped if sent within 24h)
        await sendShortageEmail({
          studentEmail: item.student.email,
          studentName: item.student.name,
          subjectName: subject.name,
          subjectCode: subject.code,
          currentPct,
          minPct
        });
      }
    }
  }
};

module.exports = {
  initCronJobs,
  runShortageScan
};
