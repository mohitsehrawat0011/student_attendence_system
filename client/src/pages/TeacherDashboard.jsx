import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  adminAPI,
  sessionAPI,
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
  BookOpen,
  Users,
  CalendarCheck,
  CheckCircle2,
  XCircle,
  Clock,
  Lock,
  Unlock,
  AlertTriangle,
  Download,
  Plus,
  RefreshCw,
  Edit2
} from 'lucide-react';

export const TeacherDashboard = () => {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  // Active sub-tab from path: /teacher/subjects, /teacher/mark, /teacher/sessions, /teacher/reports
  const pathParts = location.pathname.split('/');
  const activeTab = pathParts[2] || 'dashboard';

  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [toast, setToast] = useState(null);

  // Teacher subjects & stats
  const [mySubjects, setMySubjects] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [selectedSubject, setSelectedSubject] = useState('');

  // Create session modal state
  const [modalSessionOpen, setModalSessionOpen] = useState(false);
  const [sessionForm, setSessionForm] = useState({
    subjectId: '',
    date: new Date().toISOString().slice(0, 10),
    period: 1,
    topic: ''
  });

  // Bulk Attendance Marking State
  const [activeSessionId, setActiveSessionId] = useState('');
  const [sessionDetails, setSessionDetails] = useState(null);
  const [attendanceRecords, setAttendanceRecords] = useState([]); // [{ studentId, name, rollNo, status: 'present'|'absent'|'leave' }]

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

  // Load Teacher's Subjects
  const loadMySubjects = async () => {
    try {
      setLoading(true);
      const res = await adminAPI.getSubjects();
      setMySubjects(res.data.data);
      if (res.data.data.length > 0) {
        if (!selectedSubject) setSelectedSubject(res.data.data[0]._id);
        if (!reportSubjectId) setReportSubjectId(res.data.data[0]._id);
        setSessionForm((prev) => ({ ...prev, subjectId: res.data.data[0]._id }));
      }
    } catch (err) {
      showToast('Failed to load assigned subjects', 'error');
    } finally {
      setLoading(false);
    }
  };

  // Load Sessions
  const loadSessions = async () => {
    try {
      setLoading(true);
      const res = await sessionAPI.getSessions({ limit: 50 });
      setSessions(res.data.data);
    } catch (err) {
      showToast('Failed to load class sessions', 'error');
    } finally {
      setLoading(false);
    }
  };

  // Load Session for Marking
  const loadSessionForMarking = async (sessionId) => {
    try {
      setLoading(true);
      const res = await sessionAPI.getSessionById(sessionId);
      const data = res.data.data;
      setSessionDetails(data);
      setActiveSessionId(sessionId);

      // Populate student attendance list
      const initialRecords = data.students.map((st) => ({
        studentId: st._id,
        name: st.name,
        rollNo: st.rollNo,
        status: st.status || 'present'
      }));
      setAttendanceRecords(initialRecords);
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to load session details', 'error');
    } finally {
      setLoading(false);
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
      showToast('Failed to load report data', 'error');
    } finally {
      setReportLoading(false);
    }
  };

  useEffect(() => {
    loadMySubjects();
    loadSessions();
  }, []);

  useEffect(() => {
    if (activeTab === 'reports' && reportSubjectId) {
      loadReport();
    }
  }, [reportSubjectId, activeTab]);

  /* ---------------- CREATE SESSION ---------------- */
  const handleCreateSession = async (e) => {
    e.preventDefault();
    try {
      setActionLoading(true);
      const res = await sessionAPI.createSession(sessionForm);
      showToast('Class session created successfully!');
      setModalSessionOpen(false);
      loadSessions();

      // Automatically open attendance marking grid for this session
      navigate('/teacher/mark');
      loadSessionForMarking(res.data.data._id);
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to create session', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  /* ---------------- ATTENDANCE MARKING HELPERS ---------------- */
  const handleStatusChange = (studentId, status) => {
    setAttendanceRecords((prev) =>
      prev.map((rec) => (rec.studentId === studentId ? { ...rec, status } : rec))
    );
  };

  const handleMarkAll = (status) => {
    setAttendanceRecords((prev) => prev.map((rec) => ({ ...rec, status })));
  };

  const handleSaveBulkAttendance = async () => {
    if (!activeSessionId) return;
    try {
      setActionLoading(true);
      const payload = attendanceRecords.map((r) => ({
        studentId: r.studentId,
        status: r.status
      }));

      const res = await sessionAPI.bulkMarkAttendance(activeSessionId, payload);
      showToast(res.data.message);
      loadSessions();
      // Reload session data
      loadSessionForMarking(activeSessionId);
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to submit attendance', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  // Attendance stats for current marking grid
  const presentCount = attendanceRecords.filter((r) => r.status === 'present').length;
  const absentCount = attendanceRecords.filter((r) => r.status === 'absent').length;
  const leaveCount = attendanceRecords.filter((r) => r.status === 'leave').length;

  return (
    <div className="space-y-6">
      {/* Toast Alert */}
      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-50 px-4 py-3 rounded-xl shadow-xl flex items-center gap-3 border text-sm font-medium ${
            toast.type === 'error'
              ? 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950 dark:text-rose-200 dark:border-rose-800'
              : 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950 dark:text-emerald-200 dark:border-emerald-800'
          }`}
        >
          {toast.type === 'error' ? <XCircle className="w-5 h-5 text-rose-500" /> : <CheckCircle2 className="w-5 h-5 text-emerald-500" />}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Top Banner & Quick Session Button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            Faculty Portal: {user?.name}
          </h2>
          <p className="text-xs text-slate-400">
            Record classroom attendance, track lecture sessions and monitor student compliance
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="primary"
            size="sm"
            icon={Plus}
            onClick={() => {
              setSessionForm({
                subjectId: mySubjects[0]?._id || '',
                date: new Date().toISOString().slice(0, 10),
                period: 1,
                topic: ''
              });
              setModalSessionOpen(true);
            }}
          >
            Create Class Session
          </Button>
        </div>
      </div>

      {/* =========================================================================
          VIEW 1: TEACHER OVERVIEW DASHBOARD
          ========================================================================= */}
      {activeTab === 'dashboard' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              title="Assigned Subjects"
              value={mySubjects.length}
              icon={BookOpen}
              color="indigo"
              subtext="Curriculum course assignments"
            />
            <StatCard
              title="Total Enrolled"
              value={mySubjects.reduce((acc, s) => acc + (s.enrolledCount || 0), 0)}
              icon={Users}
              color="emerald"
              subtext="Students across all courses"
            />
            <StatCard
              title="Classes Conducted"
              value={sessions.length}
              icon={CalendarCheck}
              color="amber"
              subtext="Total logged lecture sessions"
            />
            <StatCard
              title="Average Attendance"
              value={
                sessions.length > 0
                  ? `${Math.round(
                      sessions.reduce(
                        (acc, s) =>
                          acc + (s.stats?.total > 0 ? (s.stats.present / s.stats.total) * 100 : 75),
                        0
                      ) / sessions.length
                    )}%`
                  : 'N/A'
              }
              icon={CheckCircle2}
              color="violet"
              subtext="Across recent sessions"
            />
          </div>

          {/* Assigned Subjects Grid */}
          <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Your Assigned Subjects</h3>
              <span className="text-xs text-slate-400">Department of {user?.department || 'Engineering'}</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {mySubjects.map((sub) => (
                <div
                  key={sub._id}
                  className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 space-y-3"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="font-mono text-xs font-bold text-indigo-600 dark:text-indigo-400">
                        {sub.code}
                      </span>
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white leading-tight mt-0.5">
                        {sub.name}
                      </h4>
                    </div>
                    <Badge variant="indigo" size="xs">
                      Min {sub.minAttendancePct}%
                    </Badge>
                  </div>

                  <div className="text-xs text-slate-500 space-y-1">
                    <div>Enrolled: <strong className="text-slate-800 dark:text-slate-200">{sub.enrolledCount || 0} students</strong></div>
                    <div>Semester: {sub.semester} • {sub.department}</div>
                  </div>

                  <div className="pt-2 border-t border-slate-200/60 dark:border-slate-800 flex gap-2">
                    <Button
                      variant="primary"
                      size="sm"
                      className="w-full text-xs"
                      onClick={() => {
                        setSessionForm({
                          subjectId: sub._id,
                          date: new Date().toISOString().slice(0, 10),
                          period: 1,
                          topic: ''
                        });
                        setModalSessionOpen(true);
                      }}
                    >
                      Start Class
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      className="w-full text-xs"
                      onClick={() => {
                        setReportSubjectId(sub._id);
                        navigate('/teacher/reports');
                      }}
                    >
                      Reports
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          VIEW 2: MY SUBJECTS
          ========================================================================= */}
      {activeTab === 'subjects' && (
        <div className="space-y-4">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">Assigned Subject Details</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {mySubjects.map((sub) => (
              <div
                key={sub._id}
                className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-3"
              >
                <div className="flex justify-between items-start">
                  <div>
                    <span className="font-mono text-sm font-bold text-indigo-600 dark:text-indigo-400">
                      {sub.code}
                    </span>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">{sub.name}</h3>
                  </div>
                  <Badge variant="indigo">Min {sub.minAttendancePct}%</Badge>
                </div>
                <div className="text-xs text-slate-500 space-y-1">
                  <div>Department: {sub.department}</div>
                  <div>Academic Semester: {sub.semester}</div>
                  <div>Enrolled Students: <strong className="text-slate-800 dark:text-slate-200">{sub.enrolledCount || 0}</strong></div>
                </div>
                <div className="pt-3 flex gap-2">
                  <Button
                    variant="primary"
                    size="sm"
                    icon={Plus}
                    onClick={() => {
                      setSessionForm({
                        subjectId: sub._id,
                        date: new Date().toISOString().slice(0, 10),
                        period: 1,
                        topic: ''
                      });
                      setModalSessionOpen(true);
                    }}
                  >
                    New Session
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={FileBarChart}
                    onClick={() => {
                      setReportSubjectId(sub._id);
                      navigate('/teacher/reports');
                    }}
                  >
                    View Report
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* =========================================================================
          VIEW 3: BULK ATTENDANCE MARKING GRID
          ========================================================================= */}
      {activeTab === 'mark' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">Bulk Attendance Grid</h2>
              <p className="text-xs text-slate-400">
                Mark entire class attendance in one batch with instant MongoDB bulkWrite submission
              </p>
            </div>
            {sessionDetails && !sessionDetails.isLocked && (
              <div className="flex items-center gap-2">
                <Button variant="success" size="sm" onClick={() => handleMarkAll('present')}>
                  Mark All Present
                </Button>
                <Button variant="danger" size="sm" onClick={() => handleMarkAll('absent')}>
                  Mark All Absent
                </Button>
              </div>
            )}
          </div>

          {/* Session Selector & Meta Banner */}
          <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Choose Session:</label>
                <select
                  value={activeSessionId}
                  onChange={(e) => loadSessionForMarking(e.target.value)}
                  className="px-3 py-1.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                >
                  <option value="">-- Select Class Session --</option>
                  {sessions.map((s) => (
                    <option key={s._id} value={s._id}>
                      {new Date(s.date).toLocaleDateString()} - {s.subjectId?.code} (Period {s.period}) -{' '}
                      {s.topic || 'Lecture'}
                    </option>
                  ))}
                </select>
              </div>

              {sessionDetails && (
                <div className="flex items-center gap-2 text-xs">
                  {sessionDetails.isLocked ? (
                    <div className="flex items-center gap-1 text-rose-600 font-semibold px-2.5 py-1 bg-rose-50 dark:bg-rose-950/60 rounded-lg border border-rose-200 dark:border-rose-800">
                      <Lock className="w-3.5 h-3.5" />
                      <span>Locked (Past 24h Window - Contact Admin to Unlock)</span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1 text-emerald-600 font-semibold px-2.5 py-1 bg-emerald-50 dark:bg-emerald-950/60 rounded-lg border border-emerald-200 dark:border-emerald-800">
                      <Clock className="w-3.5 h-3.5" />
                      <span>Editable (24-Hour Active Window)</span>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Quick Live Counters */}
            {sessionDetails && (
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-4">
                  <span className="text-slate-500">
                    Subject: <strong className="text-slate-800 dark:text-slate-200">{sessionDetails.session?.subjectId?.code} - {sessionDetails.session?.subjectId?.name}</strong>
                  </span>
                  <span className="text-slate-500">
                    Topic: <em>{sessionDetails.session?.topic || 'Regular lecture'}</em>
                  </span>
                </div>
                <div className="flex items-center gap-3 font-semibold">
                  <span className="text-emerald-600">Present: {presentCount}</span>
                  <span className="text-rose-600">Absent: {absentCount}</span>
                  <span className="text-amber-600">Leave: {leaveCount}</span>
                  <span className="text-slate-400">Total: {attendanceRecords.length}</span>
                </div>
              </div>
            )}
          </div>

          {/* Table */}
          {activeSessionId && sessionDetails ? (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 font-semibold uppercase">
                    <tr>
                      <th className="py-3 px-4">Roll Number</th>
                      <th className="py-3 px-4">Student Name</th>
                      <th className="py-3 px-4">Department & Semester</th>
                      <th className="py-3 px-4 text-center">Attendance Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {attendanceRecords.map((rec) => (
                      <tr key={rec.studentId} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="py-3 px-4 font-mono font-bold text-indigo-600 dark:text-indigo-400">
                          {rec.rollNo}
                        </td>
                        <td className="py-3 px-4 font-medium text-slate-900 dark:text-white">{rec.name}</td>
                        <td className="py-3 px-4 text-slate-500">Computer Science (Sem 3)</td>
                        <td className="py-3 px-4">
                          <div className="flex items-center justify-center gap-2">
                            {/* Present Toggle Button */}
                            <button
                              type="button"
                              disabled={sessionDetails.isLocked}
                              onClick={() => handleStatusChange(rec.studentId, 'present')}
                              className={`px-3 py-1.5 rounded-lg font-semibold transition-all ${
                                rec.status === 'present'
                                  ? 'bg-emerald-600 text-white shadow-sm'
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-500 hover:bg-slate-200'
                              } disabled:opacity-50`}
                            >
                              Present
                            </button>

                            {/* Absent Toggle Button */}
                            <button
                              type="button"
                              disabled={sessionDetails.isLocked}
                              onClick={() => handleStatusChange(rec.studentId, 'absent')}
                              className={`px-3 py-1.5 rounded-lg font-semibold transition-all ${
                                rec.status === 'absent'
                                  ? 'bg-rose-600 text-white shadow-sm'
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-500 hover:bg-slate-200'
                              } disabled:opacity-50`}
                            >
                              Absent
                            </button>

                            {/* Leave Toggle Button */}
                            <button
                              type="button"
                              disabled={sessionDetails.isLocked}
                              onClick={() => handleStatusChange(rec.studentId, 'leave')}
                              className={`px-3 py-1.5 rounded-lg font-semibold transition-all ${
                                rec.status === 'leave'
                                  ? 'bg-amber-500 text-white shadow-sm'
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-500 hover:bg-slate-200'
                              } disabled:opacity-50`}
                            >
                              Leave
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {attendanceRecords.length === 0 && (
                      <tr>
                        <td colSpan="4" className="py-8 text-center text-slate-400">
                          No students enrolled in this subject.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Submit Bar */}
              <div className="p-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-800/30">
                <span className="text-xs text-slate-500">
                  {sessionDetails.isLocked
                    ? 'Session is locked. Submissions disabled.'
                    : 'Changes will be saved atomically via bulkWrite.'}
                </span>
                <Button
                  variant="primary"
                  size="md"
                  disabled={sessionDetails.isLocked || attendanceRecords.length === 0}
                  onClick={handleSaveBulkAttendance}
                  isLoading={actionLoading}
                >
                  Submit Class Attendance
                </Button>
              </div>
            </div>
          ) : (
            <EmptyState
              icon={CalendarCheck}
              title="No Session Selected"
              message="Please select a class session from the dropdown above, or click 'Create Class Session' to start a new lecture."
              action={
                <Button
                  variant="primary"
                  size="sm"
                  icon={Plus}
                  onClick={() => setModalSessionOpen(true)}
                >
                  Create Class Session
                </Button>
              }
            />
          )}
        </div>
      )}

      {/* =========================================================================
          VIEW 4: CLASS SESSIONS HISTORY
          ========================================================================= */}
      {activeTab === 'sessions' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">Class Sessions History</h2>
              <p className="text-xs text-slate-400">
                Log of past lectures. Sessions older than 24 hours are locked automatically according to institutional policy.
              </p>
            </div>
            <Button variant="secondary" size="sm" icon={RefreshCw} onClick={loadSessions} isLoading={loading}>
              Refresh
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
                    <th className="py-3 px-4">Topic</th>
                    <th className="py-3 px-4">Attendance Stats</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {sessions.map((sess) => (
                    <tr key={sess._id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-4 font-medium text-slate-900 dark:text-white">
                        {new Date(sess.date).toLocaleDateString()}
                      </td>
                      <td className="py-3 px-4 font-semibold text-indigo-600 dark:text-indigo-400">
                        {sess.subjectId?.code}
                      </td>
                      <td className="py-3 px-4 font-mono">Period {sess.period}</td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300 max-w-xs truncate">{sess.topic || 'Regular Lecture'}</td>
                      <td className="py-3 px-4">
                        <span className="text-emerald-600 font-semibold">P:{sess.stats?.present || 0}</span> /{' '}
                        <span className="text-rose-600 font-semibold">A:{sess.stats?.absent || 0}</span> /{' '}
                        <span className="text-amber-600 font-semibold">L:{sess.stats?.leave || 0}</span>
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
                            Editable
                          </Badge>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <Button
                          variant={sess.isLocked ? 'secondary' : 'primary'}
                          size="sm"
                          icon={Edit2}
                          onClick={() => {
                            navigate('/teacher/mark');
                            loadSessionForMarking(sess._id);
                          }}
                        >
                          {sess.isLocked ? 'View' : 'Edit'}
                        </Button>
                      </td>
                    </tr>
                  ))}
                  {sessions.length === 0 && (
                    <tr>
                      <td colSpan="7" className="py-8 text-center text-slate-400">
                        No class sessions conducted yet.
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
          VIEW 5: SUBJECT REPORTS & CSV
          ========================================================================= */}
      {activeTab === 'reports' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">Subject Attendance Reports</h2>
              <p className="text-xs text-slate-400">Review cumulative attendance rates and export official CSV reports</p>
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
                    `${subjectReportData.subject.code}_Teacher_Report.csv`
                  )
                }
              >
                Download CSV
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
                {mySubjects.map((sub) => (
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

          {/* Table */}
          {subjectReportData && (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden shadow-sm">
              <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-slate-50/50 dark:bg-slate-800/30">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    {subjectReportData.subject.code} - {subjectReportData.subject.name}
                  </h3>
                  <p className="text-xs text-slate-400">Minimum Target: {subjectReportData.minPct}%</p>
                </div>
                <div className="flex items-center gap-4 text-xs font-semibold">
                  <div>Sessions: {subjectReportData.sessionsCount}</div>
                  <div className="text-indigo-600 dark:text-indigo-400">Average: {subjectReportData.averageAttendance}%</div>
                  <div className="text-rose-600">Shortage: {subjectReportData.shortageCount} students</div>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 font-semibold uppercase">
                    <tr>
                      <th className="py-3 px-4">Roll No</th>
                      <th className="py-3 px-4">Student Name</th>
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
                        <td className="py-3 px-4 text-emerald-600 font-semibold">{row.present}</td>
                        <td className="py-3 px-4 text-rose-600 font-semibold">{row.absent}</td>
                        <td className="py-3 px-4 text-amber-600 font-semibold">{row.leave}</td>
                        <td className="py-3 px-4 font-bold">
                          <span
                            className={
                              row.percentage === null
                                ? 'text-slate-400'
                                : row.percentage >= subjectReportData.minPct
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }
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

      {/* CREATE SESSION MODAL */}
      <Modal
        isOpen={modalSessionOpen}
        onClose={() => setModalSessionOpen(false)}
        title="Create New Class Session"
        subtitle="Schedule a lecture and prepare for bulk attendance marking"
      >
        <form onSubmit={handleCreateSession} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Select Subject</label>
            <select
              required
              value={sessionForm.subjectId}
              onChange={(e) => setSessionForm({ ...sessionForm, subjectId: e.target.value })}
              className="w-full px-3 py-2 rounded-xl text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
            >
              {mySubjects.map((s) => (
                <option key={s._id} value={s._id}>
                  {s.code} - {s.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Date</label>
              <input
                type="date"
                required
                value={sessionForm.date}
                onChange={(e) => setSessionForm({ ...sessionForm, date: e.target.value })}
                className="w-full px-3 py-2 rounded-xl text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Period (1 - 8)</label>
              <input
                type="number"
                min="1"
                max="8"
                required
                value={sessionForm.period}
                onChange={(e) => setSessionForm({ ...sessionForm, period: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-xl text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Topic / Lecture Description</label>
            <input
              type="text"
              placeholder="e.g. Binary Search Trees & Tree Traversals"
              value={sessionForm.topic}
              onChange={(e) => setSessionForm({ ...sessionForm, topic: e.target.value })}
              className="w-full px-3 py-2 rounded-xl text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
            />
          </div>

          <div className="pt-4 flex justify-end gap-2 border-t border-slate-100 dark:border-slate-800">
            <Button variant="secondary" size="sm" type="button" onClick={() => setModalSessionOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" type="submit" isLoading={actionLoading}>
              Save and Mark Attendance
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
