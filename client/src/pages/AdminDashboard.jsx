import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  adminAPI,
  sessionAPI,
  alertAPI,
  reportAPI
} from '../services/api';
import {
  StatCard,
  Button,
  Badge,
  Modal,
  LoadingSpinner,
  EmptyState
} from '../components/UI';
import {
  Users,
  GraduationCap,
  BookOpen,
  CalendarCheck,
  AlertTriangle,
  FileBarChart,
  Plus,
  Upload,
  Download,
  Search,
  Lock,
  Unlock,
  Trash2,
  Edit2,
  Mail,
  UserCheck,
  CheckCircle2,
  XCircle,
  ExternalLink,
  RefreshCw
} from 'lucide-react';
import { DiscrepancyMessaging } from '../components/DiscrepancyMessaging';
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend
} from 'recharts';

export const AdminDashboard = () => {
  const location = useLocation();
  const navigate = useNavigate();

  // Active sub-view extracted from pathname: /admin/students, /admin/teachers, /admin/subjects, etc.
  const pathParts = location.pathname.split('/');
  const activeTab = pathParts[2] || 'overview';

  // State
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [toast, setToast] = useState(null);

  // Data states
  const [overview, setOverview] = useState(null);
  const [students, setStudents] = useState([]);
  const [studentPagination, setStudentPagination] = useState({ page: 1, limit: 10, total: 0, pages: 1 });
  const [studentSearch, setStudentSearch] = useState('');
  const [teachers, setTeachers] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [shortageAlerts, setShortageAlerts] = useState([]);

  // Modals state
  const [modalStudentOpen, setModalStudentOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState(null);
  const [studentForm, setStudentForm] = useState({ name: '', email: '', rollNo: '', department: 'Computer Science', semester: 3 });

  const [modalTeacherOpen, setModalTeacherOpen] = useState(false);
  const [editingTeacher, setEditingTeacher] = useState(null);
  const [teacherForm, setTeacherForm] = useState({ name: '', email: '', department: 'Computer Science' });

  const [modalSubjectOpen, setModalSubjectOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState(null);
  const [subjectForm, setSubjectForm] = useState({ code: '', name: '', teacherId: '', department: 'Computer Science', semester: 3, minAttendancePct: 75 });

  const [modalCSVOpen, setModalCSVOpen] = useState(false);
  const [csvType, setCsvType] = useState('student'); // 'student' or 'enrollment'
  const [csvFile, setCsvFile] = useState(null);
  const [selectedSubjectForEnrollment, setSelectedSubjectForEnrollment] = useState('');
  const [enrollStudentRollNo, setEnrollStudentRollNo] = useState('');
  const [enrolledStudentsList, setEnrolledStudentsList] = useState([]);

  // Reports state
  const [reportSubjectId, setReportSubjectId] = useState('');
  const [reportDateFrom, setReportDateFrom] = useState('');
  const [reportDateTo, setReportDateTo] = useState('');
  const [subjectReportData, setSubjectReportData] = useState(null);
  const [reportLoading, setReportLoading] = useState(false);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  // Load Overview Data
  const loadOverview = async () => {
    try {
      setLoading(true);
      const res = await adminAPI.getOverview();
      setOverview(res.data.data);
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to load overview data', 'error');
    } finally {
      setLoading(false);
    }
  };

  // Load Students
  const loadStudents = async (page = 1, search = studentSearch) => {
    try {
      setLoading(true);
      const res = await adminAPI.getStudents({ page, limit: 10, search });
      setStudents(res.data.data);
      setStudentPagination(res.data.pagination);
    } catch (err) {
      showToast('Failed to load students', 'error');
    } finally {
      setLoading(false);
    }
  };

  // Load Teachers
  const loadTeachers = async () => {
    try {
      setLoading(true);
      const res = await adminAPI.getTeachers();
      setTeachers(res.data.data);
    } catch (err) {
      showToast('Failed to load teachers', 'error');
    } finally {
      setLoading(false);
    }
  };

  // Load Subjects
  const loadSubjects = async () => {
    try {
      setLoading(true);
      const res = await adminAPI.getSubjects();
      setSubjects(res.data.data);
      if (res.data.data.length > 0 && !selectedSubjectForEnrollment) {
        setSelectedSubjectForEnrollment(res.data.data[0]._id);
      }
      if (res.data.data.length > 0 && !reportSubjectId) {
        setReportSubjectId(res.data.data[0]._id);
      }
    } catch (err) {
      showToast('Failed to load subjects', 'error');
    } finally {
      setLoading(false);
    }
  };

  // Load Sessions
  const loadSessions = async () => {
    try {
      setLoading(true);
      const res = await sessionAPI.getSessions({ limit: 30 });
      setSessions(res.data.data);
    } catch (err) {
      showToast('Failed to load class sessions', 'error');
    } finally {
      setLoading(false);
    }
  };

  // Load Shortage Alerts
  const loadAlerts = async () => {
    try {
      setLoading(true);
      const res = await alertAPI.getShortageAlerts();
      setShortageAlerts(res.data.data);
    } catch (err) {
      showToast('Failed to load shortage alerts', 'error');
    } finally {
      setLoading(false);
    }
  };

  // Load Enrolled Students for selected subject
  const loadEnrolledStudents = async (subjectId) => {
    if (!subjectId) return;
    try {
      const res = await adminAPI.getEnrolledStudents(subjectId);
      setEnrolledStudentsList(res.data.data);
    } catch (err) {
      showToast('Failed to load enrolled students', 'error');
    }
  };

  // Load Report
  const loadReport = async () => {
    if (!reportSubjectId) return;
    try {
      setReportLoading(true);
      const res = await reportAPI.getSubjectReport(reportSubjectId, {
        from: reportDateFrom || undefined,
        to: reportDateTo || undefined
      });
      setSubjectReportData(res.data.data);
    } catch (err) {
      showToast('Failed to generate report', 'error');
    } finally {
      setReportLoading(false);
    }
  };

  // Effect to load relevant tab data
  useEffect(() => {
    if (activeTab === 'overview') loadOverview();
    else if (activeTab === 'students') loadStudents(1);
    else if (activeTab === 'teachers') loadTeachers();
    else if (activeTab === 'subjects') {
      loadSubjects();
      loadTeachers();
    } else if (activeTab === 'enrollments') {
      loadSubjects();
    } else if (activeTab === 'sessions') {
      loadSessions();
      loadSubjects();
    } else if (activeTab === 'reports') {
      loadSubjects();
    } else if (activeTab === 'alerts') {
      loadAlerts();
    }
  }, [activeTab]);

  useEffect(() => {
    if (activeTab === 'enrollments' && selectedSubjectForEnrollment) {
      loadEnrolledStudents(selectedSubjectForEnrollment);
    }
  }, [selectedSubjectForEnrollment, activeTab]);

  useEffect(() => {
    if (activeTab === 'reports' && reportSubjectId) {
      loadReport();
    }
  }, [reportSubjectId, activeTab]);

  /* ---------------- STUDENT CRUD ---------------- */
  const handleSaveStudent = async (e) => {
    e.preventDefault();
    try {
      setActionLoading(true);
      if (editingStudent) {
        await adminAPI.updateStudent(editingStudent._id, studentForm);
        showToast('Student details updated successfully!');
      } else {
        await adminAPI.createStudent(studentForm);
        showToast('Student added successfully!');
      }
      setModalStudentOpen(false);
      setEditingStudent(null);
      setStudentForm({ name: '', email: '', rollNo: '', department: 'Computer Science', semester: 3 });
      loadStudents(studentPagination.page);
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to save student', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteStudent = async (id, name) => {
    if (!window.confirm(`Are you sure you want to permanently delete student '${name}'? This will also remove their enrollments and attendance records.`)) {
      return;
    }
    try {
      await adminAPI.deleteStudent(id);
      showToast('Student removed successfully');
      loadStudents(studentPagination.page);
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to delete student', 'error');
    }
  };

  /* ---------------- TEACHER CRUD ---------------- */
  const handleSaveTeacher = async (e) => {
    e.preventDefault();
    try {
      setActionLoading(true);
      if (editingTeacher) {
        await adminAPI.updateTeacher(editingTeacher._id, teacherForm);
        showToast('Teacher profile updated!');
      } else {
        await adminAPI.createTeacher(teacherForm);
        showToast('Teacher account created successfully!');
      }
      setModalTeacherOpen(false);
      setEditingTeacher(null);
      setTeacherForm({ name: '', email: '', department: 'Computer Science' });
      loadTeachers();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to save teacher', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteTeacher = async (id, name) => {
    if (!window.confirm(`Are you sure you want to delete teacher '${name}'?`)) return;
    try {
      await adminAPI.deleteTeacher(id);
      showToast('Teacher removed successfully');
      loadTeachers();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to delete teacher', 'error');
    }
  };

  /* ---------------- SUBJECT CRUD ---------------- */
  const handleSaveSubject = async (e) => {
    e.preventDefault();
    try {
      setActionLoading(true);
      if (editingSubject) {
        await adminAPI.updateSubject(editingSubject._id, subjectForm);
        showToast('Subject updated successfully!');
      } else {
        await adminAPI.createSubject(subjectForm);
        showToast('Subject created successfully!');
      }
      setModalSubjectOpen(false);
      setEditingSubject(null);
      setSubjectForm({ code: '', name: '', teacherId: '', department: 'Computer Science', semester: 3, minAttendancePct: 75 });
      loadSubjects();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to save subject', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteSubject = async (id, code) => {
    if (!window.confirm(`Are you sure you want to delete subject '${code}'?`)) return;
    try {
      await adminAPI.deleteSubject(id);
      showToast('Subject deleted successfully');
      loadSubjects();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to delete subject', 'error');
    }
  };

  /* ---------------- CSV IMPORT ---------------- */
  const handleCSVUpload = async (e) => {
    e.preventDefault();
    if (!csvFile) {
      showToast('Please select a CSV file first.', 'error');
      return;
    }

    const formData = new FormData();
    formData.append('file', csvFile);

    try {
      setActionLoading(true);
      if (csvType === 'student') {
        const res = await adminAPI.importStudentsCSV(formData);
        showToast(res.data.message);
        loadStudents(1);
      } else {
        const res = await adminAPI.bulkEnrollCSV(selectedSubjectForEnrollment, formData);
        showToast(res.data.message);
        loadEnrolledStudents(selectedSubjectForEnrollment);
      }
      setModalCSVOpen(false);
      setCsvFile(null);
    } catch (err) {
      showToast(err.response?.data?.message || 'CSV Import failed', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  /* ---------------- ENROLLMENT ACTIONS ---------------- */
  const handleEnrollSingle = async (e) => {
    e.preventDefault();
    if (!enrollStudentRollNo.trim()) return;

    try {
      setActionLoading(true);
      await adminAPI.enrollStudent(selectedSubjectForEnrollment, { rollNo: enrollStudentRollNo.trim() });
      showToast('Student enrolled successfully!');
      setEnrollStudentRollNo('');
      loadEnrolledStudents(selectedSubjectForEnrollment);
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to enroll student', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const handleUnenroll = async (studentId) => {
    try {
      await adminAPI.unenrollStudent(selectedSubjectForEnrollment, studentId);
      showToast('Student unenrolled successfully');
      loadEnrolledStudents(selectedSubjectForEnrollment);
    } catch (err) {
      showToast('Failed to unenroll student', 'error');
    }
  };

  /* ---------------- SESSION LOCK / UNLOCK ---------------- */
  const handleLockSession = async (sessionId) => {
    try {
      await sessionAPI.lockSession(sessionId);
      showToast('Class session locked successfully. Attendance modifications are now disabled.');
      loadSessions();
    } catch (err) {
      showToast('Failed to lock session', 'error');
    }
  };

  const handleUnlockSession = async (sessionId) => {
    try {
      await sessionAPI.unlockSession(sessionId);
      showToast('Session unlocked successfully. Teachers can now update attendance.');
      loadSessions();
    } catch (err) {
      showToast('Failed to unlock session', 'error');
    }
  };

  /* ---------------- EMAIL SHORTAGE ALERT ---------------- */
  const handleSendEmailAlert = async (studentId, subjectId) => {
    try {
      setActionLoading(true);
      const res = await alertAPI.sendEmailAlert({ studentId, subjectId });
      showToast(res.data.message || 'Alert email triggered!');
    } catch (err) {
      showToast('Failed to send shortage email', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Toast Alert Notification */}
      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-50 px-4 py-3 rounded-xl shadow-xl flex items-center gap-3 border text-sm font-medium transition-all ${
            toast.type === 'error'
              ? 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950 dark:text-rose-200 dark:border-rose-800'
              : 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950 dark:text-emerald-200 dark:border-emerald-800'
          }`}
        >
          {toast.type === 'error' ? <XCircle className="w-5 h-5 text-rose-500" /> : <CheckCircle2 className="w-5 h-5 text-emerald-500" />}
          <span>{toast.message}</span>
        </div>
      )}

      {/* =========================================================================
          VIEW 1: OVERVIEW DASHBOARD
          ========================================================================= */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">Admin Command Center</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Institutional attendance analytics and system controls.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="secondary" size="sm" icon={RefreshCw} onClick={loadOverview} isLoading={loading}>
                Refresh Data
              </Button>
            </div>
          </div>

          {loading ? (
            <LoadingSpinner text="Computing attendance analytics..." />
          ) : (
            <>
              {/* Stat Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
                <StatCard
                  title="Total Students"
                  value={overview?.totalStudents || 0}
                  icon={GraduationCap}
                  color="indigo"
                  subtext="Active institutional enrollment"
                />
                <StatCard
                  title="Total Faculty"
                  value={overview?.totalTeachers || 0}
                  icon={Users}
                  color="violet"
                  subtext="Assigned teaching faculty"
                />
                <StatCard
                  title="Active Subjects"
                  value={overview?.totalSubjects || 0}
                  icon={BookOpen}
                  color="emerald"
                  subtext="Course curriculum count"
                />
                <StatCard
                  title="Classes Conducted"
                  value={overview?.totalClasses || 0}
                  icon={CalendarCheck}
                  color="amber"
                  subtext="Total logged lectures"
                />
                <StatCard
                  title="Overall Attendance"
                  value={`${overview?.overallPercentage || 0}%`}
                  icon={CheckCircle2}
                  color={overview?.overallPercentage >= 75 ? 'emerald' : 'amber'}
                  subtext="Across all subjects"
                />
                <StatCard
                  title="Shortage Cases"
                  value={overview?.studentsBelowThreshold || 0}
                  icon={AlertTriangle}
                  color="rose"
                  subtext="Students below 75%"
                />
              </div>

              {/* Charts Row */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* 14-Day Attendance Trend Line Chart */}
                <div className="lg:col-span-2 bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">Attendance Activity Trend</h3>
                      <p className="text-xs text-slate-400">Daily present vs absent tracking</p>
                    </div>
                    <Badge variant="indigo">Last 14 Days</Badge>
                  </div>
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={overview?.trend || []}>
                        <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                        <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                        <YAxis tick={{ fontSize: 11 }} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#0f172a',
                            borderRadius: '8px',
                            color: '#fff',
                            fontSize: '12px',
                            border: 'none'
                          }}
                        />
                        <Legend wrapperStyle={{ fontSize: '12px' }} />
                        <Line type="monotone" dataKey="present" stroke="#10b981" strokeWidth={2.5} name="Present" dot={{ r: 3 }} />
                        <Line type="monotone" dataKey="absent" stroke="#ef4444" strokeWidth={2} name="Absent" dot={{ r: 3 }} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Status Distribution Pie Chart */}
                <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm">
                  <div className="mb-4">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">Attendance Distribution</h3>
                    <p className="text-xs text-slate-400">Total record composition</p>
                  </div>
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={overview?.distribution || []}
                          cx="50%"
                          cy="50%"
                          innerRadius={55}
                          outerRadius={80}
                          paddingAngle={4}
                          dataKey="value"
                        >
                          {(overview?.distribution || []).map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#0f172a',
                            borderRadius: '8px',
                            color: '#fff',
                            fontSize: '12px',
                            border: 'none'
                          }}
                        />
                        <Legend wrapperStyle={{ fontSize: '12px' }} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              {/* Subject Attendance Performance Bar Chart */}
              <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">Subject-Wise Attendance Percentage</h3>
                    <p className="text-xs text-slate-400">Comparison across curriculum</p>
                  </div>
                  <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">Target: ≥75%</span>
                </div>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={overview?.subjectStats || []}>
                      <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                      <XAxis dataKey="code" tick={{ fontSize: 11 }} />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} unit="%" />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#0f172a',
                          borderRadius: '8px',
                          color: '#fff',
                          fontSize: '12px',
                          border: 'none'
                        }}
                      />
                      <Bar dataKey="pct" fill="#6366f1" radius={[6, 6, 0, 0]} name="Attendance %" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* =========================================================================
          VIEW 2: STUDENT MANAGEMENT
          ========================================================================= */}
      {activeTab === 'students' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">Student Roster</h2>
              <p className="text-xs text-slate-400">Manage enrolled student profiles, credentials and bulk CSV import</p>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                icon={Upload}
                onClick={() => {
                  setCsvType('student');
                  setModalCSVOpen(true);
                }}
              >
                Import CSV
              </Button>
              <Button
                variant="primary"
                size="sm"
                icon={Plus}
                onClick={() => {
                  setEditingStudent(null);
                  setStudentForm({ name: '', email: '', rollNo: '', department: 'Computer Science', semester: 3 });
                  setModalStudentOpen(true);
                }}
              >
                Add Student
              </Button>
            </div>
          </div>

          {/* Search bar */}
          <div className="flex items-center gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
              <input
                type="text"
                placeholder="Search by name, roll no, or email..."
                value={studentSearch}
                onChange={(e) => {
                  setStudentSearch(e.target.value);
                  loadStudents(1, e.target.value);
                }}
                className="w-full pl-9 pr-4 py-2 rounded-xl text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          {/* Table */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-semibold uppercase tracking-wider">
                  <tr>
                    <th className="py-3 px-4">Roll Number</th>
                    <th className="py-3 px-4">Student Name</th>
                    <th className="py-3 px-4">Email</th>
                    <th className="py-3 px-4">Department</th>
                    <th className="py-3 px-4">Semester</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {students.map((student) => (
                    <tr key={student._id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="py-3 px-4 font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                        {student.rollNo}
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-900 dark:text-white">{student.name}</td>
                      <td className="py-3 px-4 text-slate-500 dark:text-slate-400">{student.email}</td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{student.department}</td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300">Sem {student.semester}</td>
                      <td className="py-3 px-4">
                        <Badge variant={student.isActive ? 'success' : 'danger'} size="xs">
                          {student.isActive ? 'Active' : 'Inactive'}
                        </Badge>
                      </td>
                      <td className="py-3 px-4 text-right space-x-1">
                        <button
                          onClick={() => {
                            setEditingStudent(student);
                            setStudentForm({
                              name: student.name,
                              email: student.email,
                              rollNo: student.rollNo,
                              department: student.department,
                              semester: student.semester
                            });
                            setModalStudentOpen(true);
                          }}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteStudent(student._id, student.name)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {students.length === 0 && (
                    <tr>
                      <td colSpan="7" className="py-8 text-center text-slate-400">
                        No students found matching your search.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination Controls */}
            {studentPagination.pages > 1 && (
              <div className="p-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
                <span>
                  Showing {students.length} of {studentPagination.total} students
                </span>
                <div className="flex gap-1">
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={studentPagination.page <= 1}
                    onClick={() => loadStudents(studentPagination.page - 1)}
                  >
                    Previous
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={studentPagination.page >= studentPagination.pages}
                    onClick={() => loadStudents(studentPagination.page + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* =========================================================================
          VIEW 3: TEACHER MANAGEMENT
          ========================================================================= */}
      {activeTab === 'teachers' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">Teaching Faculty</h2>
              <p className="text-xs text-slate-400">Manage instructors and view assigned subject workloads</p>
            </div>
            <Button
              variant="primary"
              size="sm"
              icon={Plus}
              onClick={() => {
                setEditingTeacher(null);
                setTeacherForm({ name: '', email: '', department: 'Computer Science' });
                setModalTeacherOpen(true);
              }}
            >
              Add Teacher
            </Button>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-semibold uppercase tracking-wider">
                  <tr>
                    <th className="py-3 px-4">Faculty Name</th>
                    <th className="py-3 px-4">Email</th>
                    <th className="py-3 px-4">Department</th>
                    <th className="py-3 px-4">Assigned Subjects</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {teachers.map((teacher) => (
                    <tr key={teacher._id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                        <div className="w-7 h-7 rounded-full bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-bold text-xs">
                          {teacher.name.charAt(0)}
                        </div>
                        {teacher.name}
                      </td>
                      <td className="py-3 px-4 text-slate-500">{teacher.email}</td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{teacher.department}</td>
                      <td className="py-3 px-4">
                        <div className="flex flex-wrap gap-1">
                          {teacher.assignedSubjects?.length > 0 ? (
                            teacher.assignedSubjects.map((sub) => (
                              <Badge key={sub._id} variant="indigo" size="xs">
                                {sub.code} - {sub.name}
                              </Badge>
                            ))
                          ) : (
                            <span className="text-slate-400 text-xs italic">No subjects assigned</span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right space-x-1">
                        <button
                          onClick={() => {
                            setEditingTeacher(teacher);
                            setTeacherForm({
                              name: teacher.name,
                              email: teacher.email,
                              department: teacher.department
                            });
                            setModalTeacherOpen(true);
                          }}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteTeacher(teacher._id, teacher.name)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          VIEW 4: SUBJECT MANAGEMENT
          ========================================================================= */}
      {activeTab === 'subjects' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">Curriculum Subjects</h2>
              <p className="text-xs text-slate-400">Configure courses, assign faculty, and set minimum attendance thresholds</p>
            </div>
            <Button
              variant="primary"
              size="sm"
              icon={Plus}
              onClick={() => {
                setEditingSubject(null);
                setSubjectForm({
                  code: '',
                  name: '',
                  teacherId: teachers[0]?._id || '',
                  department: 'Computer Science',
                  semester: 3,
                  minAttendancePct: 75
                });
                setModalSubjectOpen(true);
              }}
            >
              Add Subject
            </Button>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-semibold uppercase tracking-wider">
                  <tr>
                    <th className="py-3 px-4">Subject Code</th>
                    <th className="py-3 px-4">Subject Name</th>
                    <th className="py-3 px-4">Assigned Faculty</th>
                    <th className="py-3 px-4">Department</th>
                    <th className="py-3 px-4">Semester</th>
                    <th className="py-3 px-4">Min Attendance %</th>
                    <th className="py-3 px-4">Enrolled</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {subjects.map((sub) => (
                    <tr key={sub._id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-4 font-mono font-bold text-indigo-600 dark:text-indigo-400">{sub.code}</td>
                      <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">{sub.name}</td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{sub.teacherId?.name || 'Unassigned'}</td>
                      <td className="py-3 px-4 text-slate-500">{sub.department}</td>
                      <td className="py-3 px-4 text-slate-500">Sem {sub.semester}</td>
                      <td className="py-3 px-4">
                        <Badge variant="indigo" size="xs">
                          {sub.minAttendancePct || 75}%
                        </Badge>
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-semibold text-slate-700 dark:text-slate-300">
                          {sub.enrolledCount || 0} students
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right space-x-1">
                        <button
                          onClick={() => {
                            setEditingSubject(sub);
                            setSubjectForm({
                              code: sub.code,
                              name: sub.name,
                              teacherId: sub.teacherId?._id || '',
                              department: sub.department,
                              semester: sub.semester,
                              minAttendancePct: sub.minAttendancePct || 75
                            });
                            setModalSubjectOpen(true);
                          }}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteSubject(sub._id, sub.code)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          VIEW 5: ENROLLMENT MANAGEMENT
          ========================================================================= */}
      {activeTab === 'enrollments' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">Subject Enrollment</h2>
              <p className="text-xs text-slate-400">Enroll students individually by roll number or in bulk using CSV</p>
            </div>
            <Button
              variant="secondary"
              size="sm"
              icon={Upload}
              onClick={() => {
                setCsvType('enrollment');
                setModalCSVOpen(true);
              }}
            >
              Bulk CSV Enroll
            </Button>
          </div>

          {/* Select Subject Filter & Single Enroll Bar */}
          <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 shrink-0">Select Subject:</label>
              <select
                value={selectedSubjectForEnrollment}
                onChange={(e) => setSelectedSubjectForEnrollment(e.target.value)}
                className="px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-medium"
              >
                {subjects.map((sub) => (
                  <option key={sub._id} value={sub._id}>
                    {sub.code} - {sub.name} (Sem {sub.semester})
                  </option>
                ))}
              </select>
            </div>

            <form onSubmit={handleEnrollSingle} className="flex items-center gap-2">
              <input
                type="text"
                placeholder="Enter Student Roll No (e.g. CS2024-001)"
                value={enrollStudentRollNo}
                onChange={(e) => setEnrollStudentRollNo(e.target.value)}
                className="px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
              />
              <Button type="submit" variant="primary" size="sm" icon={UserCheck} isLoading={actionLoading}>
                Enroll
              </Button>
            </form>
          </div>

          {/* Enrolled Students Table */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden shadow-sm">
            <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Enrolled Students: {enrolledStudentsList.length}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 font-semibold uppercase">
                  <tr>
                    <th className="py-3 px-4">Roll No</th>
                    <th className="py-3 px-4">Name</th>
                    <th className="py-3 px-4">Email</th>
                    <th className="py-3 px-4">Department</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {enrolledStudentsList.map((st) => (
                    <tr key={st._id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-4 font-mono font-semibold text-indigo-600 dark:text-indigo-400">{st.rollNo}</td>
                      <td className="py-3 px-4 font-medium text-slate-900 dark:text-white">{st.name}</td>
                      <td className="py-3 px-4 text-slate-500">{st.email}</td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{st.department}</td>
                      <td className="py-3 px-4 text-right">
                        <button
                          onClick={() => handleUnenroll(st._id)}
                          className="px-2.5 py-1 text-xs text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors font-medium"
                        >
                          Remove
                        </button>
                      </td>
                    </tr>
                  ))}
                  {enrolledStudentsList.length === 0 && (
                    <tr>
                      <td colSpan="5" className="py-8 text-center text-slate-400">
                        No students enrolled in this subject yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          VIEW 6: CLASS SESSIONS & UNLOCK
          ========================================================================= */}
      {activeTab === 'sessions' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">Class Sessions & Lock Controls</h2>
              <p className="text-xs text-slate-400">Review all lecture attendance sessions and unlock expired 24h sessions</p>
            </div>
            <Button variant="secondary" size="sm" icon={RefreshCw} onClick={loadSessions} isLoading={loading}>
              Refresh Sessions
            </Button>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 font-semibold uppercase">
                  <tr>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Subject</th>
                    <th className="py-3 px-4">Period</th>
                    <th className="py-3 px-4">Topic / Lecture</th>
                    <th className="py-3 px-4">Faculty</th>
                    <th className="py-3 px-4">Attendance Stats</th>
                    <th className="py-3 px-4">Lock Status</th>
                    <th className="py-3 px-4 text-right">Admin Control</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {sessions.map((sess) => (
                    <tr key={sess._id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-4 font-medium text-slate-900 dark:text-white">
                        {new Date(sess.date).toLocaleDateString()}
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-semibold text-indigo-600 dark:text-indigo-400">{sess.subjectId?.code}</span>
                        <div className="text-[11px] text-slate-400">{sess.subjectId?.name}</div>
                      </td>
                      <td className="py-3 px-4 font-mono font-medium">Period {sess.period}</td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300 max-w-xs truncate">{sess.topic || 'Regular Lecture'}</td>
                      <td className="py-3 px-4 text-slate-500">{sess.markedBy?.name}</td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1.5 font-medium">
                          <span className="text-emerald-600">P:{sess.stats?.present || 0}</span>
                          <span className="text-slate-300">|</span>
                          <span className="text-rose-600">A:{sess.stats?.absent || 0}</span>
                          <span className="text-slate-300">|</span>
                          <span className="text-amber-600">L:{sess.stats?.leave || 0}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        {sess.isLocked ? (
                          <Badge variant="danger" size="xs">
                            <Lock className="w-3 h-3 mr-1 inline" /> Locked
                          </Badge>
                        ) : sess.isPast24Hours ? (
                          <Badge variant="warning" size="xs">
                            &gt;24h Old
                          </Badge>
                        ) : (
                          <Badge variant="success" size="xs">
                            Open
                          </Badge>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        {sess.isLocked ? (
                          <Button
                            variant="outline"
                            size="sm"
                            icon={Unlock}
                            onClick={() => handleUnlockSession(sess._id)}
                          >
                            Unlock
                          </Button>
                        ) : (
                          <Button
                            variant="danger"
                            size="sm"
                            icon={Lock}
                            onClick={() => handleLockSession(sess._id)}
                          >
                            Lock
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                  {sessions.length === 0 && (
                    <tr>
                      <td colSpan="8" className="py-8 text-center text-slate-400">
                        No class sessions recorded yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          VIEW 7: REPORTS & CSV EXPORT
          ========================================================================= */}
      {activeTab === 'reports' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">Attendance Reports & CSV Export</h2>
              <p className="text-xs text-slate-400">Subject-wise aggregations and one-click tabular CSV download</p>
            </div>
            {subjectReportData && (
              <Button
                variant="primary"
                size="sm"
                icon={Download}
                onClick={() =>
                  reportAPI.downloadSubjectReportCSV(
                    reportSubjectId,
                    { from: reportDateFrom, to: reportDateTo },
                    `${subjectReportData.subject.code}_Report.csv`
                  )
                }
              >
                Download CSV Report
              </Button>
            )}
          </div>

          {/* Filter Bar */}
          <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-4">
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">Subject</label>
              <select
                value={reportSubjectId}
                onChange={(e) => setReportSubjectId(e.target.value)}
                className="px-3 py-1.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
              >
                {subjects.map((sub) => (
                  <option key={sub._id} value={sub._id}>
                    {sub.code} - {sub.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">From Date</label>
              <input
                type="date"
                value={reportDateFrom}
                onChange={(e) => setReportDateFrom(e.target.value)}
                className="px-3 py-1.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">To Date</label>
              <input
                type="date"
                value={reportDateTo}
                onChange={(e) => setReportDateTo(e.target.value)}
                className="px-3 py-1.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
              />
            </div>

            <div className="pt-4">
              <Button variant="secondary" size="sm" onClick={loadReport} isLoading={reportLoading}>
                Generate Report
              </Button>
            </div>
          </div>

          {/* Subject Report Table */}
          {subjectReportData && (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden shadow-sm">
              <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-slate-50/50 dark:bg-slate-800/30">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    {subjectReportData.subject.code}: {subjectReportData.subject.name}
                  </h3>
                  <p className="text-xs text-slate-400">
                    Faculty: {subjectReportData.subject.teacherId?.name} • Target Minimum: {subjectReportData.minPct}%
                  </p>
                </div>
                <div className="flex items-center gap-4 text-xs">
                  <div>
                    <span className="text-slate-400">Sessions Conducted: </span>
                    <span className="font-bold">{subjectReportData.sessionsCount}</span>
                  </div>
                  <div>
                    <span className="text-slate-400">Average Attendance: </span>
                    <span className="font-bold text-indigo-600 dark:text-indigo-400">{subjectReportData.averageAttendance}%</span>
                  </div>
                  <div>
                    <span className="text-slate-400">Shortage Count: </span>
                    <span className="font-bold text-rose-600">{subjectReportData.shortageCount}</span>
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 font-semibold uppercase">
                    <tr>
                      <th className="py-3 px-4">Roll No</th>
                      <th className="py-3 px-4">Student Name</th>
                      <th className="py-3 px-4">Total Sessions</th>
                      <th className="py-3 px-4">Present</th>
                      <th className="py-3 px-4">Absent</th>
                      <th className="py-3 px-4">Leave</th>
                      <th className="py-3 px-4">Attendance %</th>
                      <th className="py-3 px-4">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {subjectReportData.rows.map((row) => (
                      <tr key={row.studentId} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="py-3 px-4 font-mono font-semibold text-indigo-600 dark:text-indigo-400">{row.rollNo}</td>
                        <td className="py-3 px-4 font-medium text-slate-900 dark:text-white">{row.name}</td>
                        <td className="py-3 px-4 font-mono">{row.totalSessions}</td>
                        <td className="py-3 px-4 text-emerald-600 font-semibold">{row.present}</td>
                        <td className="py-3 px-4 text-rose-600 font-semibold">{row.absent}</td>
                        <td className="py-3 px-4 text-amber-600 font-semibold">{row.leave}</td>
                        <td className="py-3 px-4">
                          <span
                            className={`font-bold ${
                              row.percentage === null
                                ? 'text-slate-400'
                                : row.percentage >= subjectReportData.minPct
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {row.percentage !== null ? `${row.percentage}%` : 'N/A'}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <Badge
                            variant={row.percentage >= subjectReportData.minPct ? 'success' : 'danger'}
                            size="xs"
                          >
                            {row.status}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* =========================================================================
          VIEW 8: SHORTAGE ALERTS
          ========================================================================= */}
      {activeTab === 'alerts' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">Attendance Shortage Alerts</h2>
              <p className="text-xs text-slate-400">
                Real-time tracking of students below required attendance with recovery calculations & automated email dispatch
              </p>
            </div>
            <Button variant="secondary" size="sm" icon={RefreshCw} onClick={loadAlerts} isLoading={loading}>
              Refresh Alerts
            </Button>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 font-semibold uppercase">
                  <tr>
                    <th className="py-3 px-4">Student</th>
                    <th className="py-3 px-4">Subject</th>
                    <th className="py-3 px-4">Attendance Stats</th>
                    <th className="py-3 px-4">Current %</th>
                    <th className="py-3 px-4">Shortage Deficit</th>
                    <th className="py-3 px-4">Classes Needed</th>
                    <th className="py-3 px-4 text-right">Trigger Email</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {shortageAlerts.map((al, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900 dark:text-white">{al.student.name}</div>
                        <div className="text-[11px] font-mono text-indigo-600 dark:text-indigo-400">{al.student.rollNo}</div>
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-bold text-slate-800 dark:text-slate-200">{al.subject.code}</span>
                        <div className="text-[11px] text-slate-400">{al.subject.name}</div>
                      </td>
                      <td className="py-3 px-4">
                        <span className="text-emerald-600 font-medium">P:{al.present}</span> /{' '}
                        <span className="text-rose-600 font-medium">A:{al.absent}</span> (Total: {al.eligibleTotal})
                      </td>
                      <td className="py-3 px-4 font-bold text-rose-600">{al.currentPct}%</td>
                      <td className="py-3 px-4">
                        <Badge variant="danger" size="xs">
                          -{al.shortageGap}% below {al.minPct}%
                        </Badge>
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-semibold text-amber-600 dark:text-amber-400">
                          {al.consecutiveNeeded} consecutive lectures
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          icon={Mail}
                          onClick={() => handleSendEmailAlert(al.student._id, al.subject._id)}
                        >
                          Send Notice
                        </Button>
                      </td>
                    </tr>
                  ))}
                  {shortageAlerts.length === 0 && (
                    <tr>
                      <td colSpan="7" className="py-8 text-center text-slate-400">
                        🎉 Great news! No students currently below the minimum attendance threshold.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          VIEW 9: DISCREPANCY & DOUBT MESSAGING
          ========================================================================= */}
      {activeTab === 'messages' && (
        <DiscrepancyMessaging />
      )}

      {/* =========================================================================
          MODALS
          ========================================================================= */}

      {/* 1. Student Modal */}
      <Modal
        isOpen={modalStudentOpen}
        onClose={() => setModalStudentOpen(false)}
        title={editingStudent ? 'Edit Student Details' : 'Add New Student'}
        subtitle="Manage student profile and institutional credentials"
      >
        <form onSubmit={handleSaveStudent} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Full Name</label>
            <input
              type="text"
              required
              value={studentForm.name}
              onChange={(e) => setStudentForm({ ...studentForm, name: e.target.value })}
              className="w-full px-3 py-2 rounded-xl text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Email</label>
            <input
              type="email"
              required
              value={studentForm.email}
              onChange={(e) => setStudentForm({ ...studentForm, email: e.target.value })}
              className="w-full px-3 py-2 rounded-xl text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Roll Number</label>
              <input
                type="text"
                required
                value={studentForm.rollNo}
                onChange={(e) => setStudentForm({ ...studentForm, rollNo: e.target.value })}
                className="w-full px-3 py-2 rounded-xl text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Semester</label>
              <input
                type="number"
                min="1"
                max="12"
                required
                value={studentForm.semester}
                onChange={(e) => setStudentForm({ ...studentForm, semester: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-xl text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Department</label>
            <input
              type="text"
              required
              value={studentForm.department}
              onChange={(e) => setStudentForm({ ...studentForm, department: e.target.value })}
              className="w-full px-3 py-2 rounded-xl text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
            />
          </div>

          <div className="pt-4 flex justify-end gap-2 border-t border-slate-100 dark:border-slate-800">
            <Button variant="secondary" size="sm" type="button" onClick={() => setModalStudentOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" type="submit" isLoading={actionLoading}>
              Save Student
            </Button>
          </div>
        </form>
      </Modal>

      {/* 2. Teacher Modal */}
      <Modal
        isOpen={modalTeacherOpen}
        onClose={() => setModalTeacherOpen(false)}
        title={editingTeacher ? 'Edit Teacher' : 'Create Teacher Account'}
        subtitle="Manage teaching faculty credentials"
      >
        <form onSubmit={handleSaveTeacher} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Faculty Name</label>
            <input
              type="text"
              required
              value={teacherForm.name}
              onChange={(e) => setTeacherForm({ ...teacherForm, name: e.target.value })}
              className="w-full px-3 py-2 rounded-xl text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Email</label>
            <input
              type="email"
              required
              value={teacherForm.email}
              onChange={(e) => setTeacherForm({ ...teacherForm, email: e.target.value })}
              className="w-full px-3 py-2 rounded-xl text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Department</label>
            <input
              type="text"
              required
              value={teacherForm.department}
              onChange={(e) => setTeacherForm({ ...teacherForm, department: e.target.value })}
              className="w-full px-3 py-2 rounded-xl text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
            />
          </div>

          <div className="pt-4 flex justify-end gap-2 border-t border-slate-100 dark:border-slate-800">
            <Button variant="secondary" size="sm" type="button" onClick={() => setModalTeacherOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" type="submit" isLoading={actionLoading}>
              Save Teacher
            </Button>
          </div>
        </form>
      </Modal>

      {/* 3. Subject Modal */}
      <Modal
        isOpen={modalSubjectOpen}
        onClose={() => setModalSubjectOpen(false)}
        title={editingSubject ? 'Edit Subject' : 'Add Subject to Curriculum'}
        subtitle="Configure course parameters and assign teaching faculty"
      >
        <form onSubmit={handleSaveSubject} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Subject Code</label>
              <input
                type="text"
                required
                placeholder="e.g. CS301"
                value={subjectForm.code}
                onChange={(e) => setSubjectForm({ ...subjectForm, code: e.target.value.toUpperCase() })}
                className="w-full px-3 py-2 rounded-xl text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Min Attendance %</label>
              <input
                type="number"
                min="1"
                max="100"
                required
                value={subjectForm.minAttendancePct}
                onChange={(e) => setSubjectForm({ ...subjectForm, minAttendancePct: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-xl text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Subject Name</label>
            <input
              type="text"
              required
              placeholder="e.g. Data Structures & Algorithms"
              value={subjectForm.name}
              onChange={(e) => setSubjectForm({ ...subjectForm, name: e.target.value })}
              className="w-full px-3 py-2 rounded-xl text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Assigned Teacher</label>
            <select
              required
              value={subjectForm.teacherId}
              onChange={(e) => setSubjectForm({ ...subjectForm, teacherId: e.target.value })}
              className="w-full px-3 py-2 rounded-xl text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
            >
              <option value="">-- Choose Instructor --</option>
              {teachers.map((t) => (
                <option key={t._id} value={t._id}>
                  {t.name} ({t.department})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Department</label>
              <input
                type="text"
                required
                value={subjectForm.department}
                onChange={(e) => setSubjectForm({ ...subjectForm, department: e.target.value })}
                className="w-full px-3 py-2 rounded-xl text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Semester</label>
              <input
                type="number"
                min="1"
                max="12"
                required
                value={subjectForm.semester}
                onChange={(e) => setSubjectForm({ ...subjectForm, semester: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-xl text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
              />
            </div>
          </div>

          <div className="pt-4 flex justify-end gap-2 border-t border-slate-100 dark:border-slate-800">
            <Button variant="secondary" size="sm" type="button" onClick={() => setModalSubjectOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" type="submit" isLoading={actionLoading}>
              Save Subject
            </Button>
          </div>
        </form>
      </Modal>

      {/* 4. CSV Upload Modal */}
      <Modal
        isOpen={modalCSVOpen}
        onClose={() => setModalCSVOpen(false)}
        title={csvType === 'student' ? 'Import Students via CSV' : 'Bulk Enroll Students via CSV'}
        subtitle="Upload a standard comma-separated .csv file"
      >
        <form onSubmit={handleCSVUpload} className="space-y-4">
          {csvType === 'enrollment' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Target Subject</label>
              <select
                value={selectedSubjectForEnrollment}
                onChange={(e) => setSelectedSubjectForEnrollment(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
              >
                {subjects.map((sub) => (
                  <option key={sub._id} value={sub._id}>
                    {sub.code} - {sub.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="p-4 rounded-xl border-2 border-dashed border-slate-200 dark:border-slate-700 text-center">
            <Upload className="w-8 h-8 mx-auto text-slate-400 mb-2" />
            <input
              type="file"
              accept=".csv"
              onChange={(e) => setCsvFile(e.target.files[0])}
              className="text-xs text-slate-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100"
            />
            <p className="mt-2 text-[11px] text-slate-400">
              {csvType === 'student'
                ? 'Required columns: name, email, rollNo, department, semester'
                : 'Required column: rollNo (or email)'}
            </p>
          </div>

          <div className="pt-4 flex justify-end gap-2 border-t border-slate-100 dark:border-slate-800">
            <Button variant="secondary" size="sm" type="button" onClick={() => setModalCSVOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" type="submit" isLoading={actionLoading}>
              Upload and Process
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
