const express = require('express');
const router = express.Router();

const { verifyToken, requireRoles } = require('../middleware/auth');
const upload = require('../middleware/upload');

// Controllers
const authCtrl = require('../controllers/authController');
const adminCtrl = require('../controllers/adminController');
const sessionCtrl = require('../controllers/sessionController');
const attendanceCtrl = require('../controllers/attendanceController');
const reportCtrl = require('../controllers/reportController');
const discrepancyCtrl = require('../controllers/discrepancyController');

/* --------------------------------------------------------------------------
   AUTHENTICATION ROUTES
   -------------------------------------------------------------------------- */
router.post('/auth/login', authCtrl.login);
router.post('/auth/register', authCtrl.register);
router.get('/auth/me', verifyToken, authCtrl.getMe);
router.put('/auth/change-password', verifyToken, authCtrl.changePassword);

/* --------------------------------------------------------------------------
   ADMIN OVERVIEW
   -------------------------------------------------------------------------- */
router.get('/admin/overview', verifyToken, requireRoles('admin'), adminCtrl.getOverviewStats);

/* --------------------------------------------------------------------------
   STUDENT MANAGEMENT (Admin Only)
   -------------------------------------------------------------------------- */
router.get('/students', verifyToken, requireRoles('admin', 'teacher'), adminCtrl.getStudents);
router.post('/students', verifyToken, requireRoles('admin'), adminCtrl.createStudent);
router.post('/students/import-csv', verifyToken, requireRoles('admin'), upload.single('file'), adminCtrl.importStudentsCSV);
router.get('/students/:id', verifyToken, requireRoles('admin', 'teacher'), adminCtrl.getStudentById);
router.put('/students/:id', verifyToken, requireRoles('admin'), adminCtrl.updateStudent);
router.delete('/students/:id', verifyToken, requireRoles('admin'), adminCtrl.deleteStudent);

/* --------------------------------------------------------------------------
   TEACHER MANAGEMENT (Admin Only)
   -------------------------------------------------------------------------- */
router.get('/teachers', verifyToken, requireRoles('admin'), adminCtrl.getTeachers);
router.post('/teachers', verifyToken, requireRoles('admin'), adminCtrl.createTeacher);
router.put('/teachers/:id', verifyToken, requireRoles('admin'), adminCtrl.updateTeacher);
router.delete('/teachers/:id', verifyToken, requireRoles('admin'), adminCtrl.deleteTeacher);

/* --------------------------------------------------------------------------
   SUBJECT MANAGEMENT
   -------------------------------------------------------------------------- */
router.get('/subjects', verifyToken, adminCtrl.getSubjects);
router.post('/subjects', verifyToken, requireRoles('admin'), adminCtrl.createSubject);
router.put('/subjects/:id', verifyToken, requireRoles('admin'), adminCtrl.updateSubject);
router.delete('/subjects/:id', verifyToken, requireRoles('admin'), adminCtrl.deleteSubject);

/* --------------------------------------------------------------------------
   ENROLLMENT MANAGEMENT
   -------------------------------------------------------------------------- */
router.get('/subjects/:id/students', verifyToken, requireRoles('admin', 'teacher'), adminCtrl.getEnrolledStudents);
router.post('/subjects/:id/enroll', verifyToken, requireRoles('admin'), adminCtrl.enrollStudent);
router.post('/subjects/:id/enroll/csv', verifyToken, requireRoles('admin'), upload.single('file'), adminCtrl.bulkEnrollCSV);
router.delete('/subjects/:id/enroll/:studentId', verifyToken, requireRoles('admin'), adminCtrl.unenrollStudent);

/* --------------------------------------------------------------------------
   CLASS SESSIONS & BULK ATTENDANCE
   -------------------------------------------------------------------------- */
router.post('/sessions', verifyToken, requireRoles('admin', 'teacher'), sessionCtrl.createSession);
router.get('/sessions', verifyToken, requireRoles('admin', 'teacher'), sessionCtrl.getSessions);
router.get('/sessions/:id', verifyToken, requireRoles('admin', 'teacher'), sessionCtrl.getSessionById);
router.put('/sessions/:id/attendance', verifyToken, requireRoles('admin', 'teacher'), sessionCtrl.bulkMarkAttendance);
router.put('/sessions/:id/unlock', verifyToken, requireRoles('admin'), sessionCtrl.unlockSession);
router.put('/sessions/:id/lock', verifyToken, requireRoles('admin', 'teacher'), sessionCtrl.lockSession);

/* --------------------------------------------------------------------------
   STUDENT ATTENDANCE (Student Self View)
   -------------------------------------------------------------------------- */
router.get('/students/me/attendance', verifyToken, requireRoles('student'), attendanceCtrl.getMyAttendance);

/* --------------------------------------------------------------------------
   SHORTAGE ALERTS
   -------------------------------------------------------------------------- */
router.get('/alerts/shortage', verifyToken, requireRoles('admin', 'teacher'), attendanceCtrl.getShortageAlerts);
router.get('/alerts/me', verifyToken, requireRoles('student'), attendanceCtrl.getMyShortageAlerts);
router.post('/alerts/send-email', verifyToken, requireRoles('admin', 'teacher'), attendanceCtrl.sendEmailAlert);

/* --------------------------------------------------------------------------
   REPORTS & CSV EXPORT
   -------------------------------------------------------------------------- */
router.get('/reports/subject/:id', verifyToken, requireRoles('admin', 'teacher'), reportCtrl.getSubjectReport);
router.get('/reports/subject/:id/export.csv', verifyToken, requireRoles('admin', 'teacher'), reportCtrl.exportSubjectReportCSV);
router.get('/reports/student/:id', verifyToken, requireRoles('admin', 'teacher'), reportCtrl.getStudentReport);

/* --------------------------------------------------------------------------
   ATTENDANCE DISCREPANCY & DOUBT MESSAGING
   -------------------------------------------------------------------------- */
router.get('/discrepancies', verifyToken, discrepancyCtrl.getDiscrepancies);
router.post('/discrepancies', verifyToken, discrepancyCtrl.createDiscrepancy);
router.get('/discrepancies/recipients', verifyToken, discrepancyCtrl.getRecipients);
router.get('/discrepancies/summary', verifyToken, discrepancyCtrl.getUnreadSummary);
router.get('/discrepancies/:id', verifyToken, discrepancyCtrl.getDiscrepancyById);
router.post('/discrepancies/:id/reply', verifyToken, discrepancyCtrl.sendReply);
router.put('/discrepancies/:id/status', verifyToken, discrepancyCtrl.updateStatus);

module.exports = router;
