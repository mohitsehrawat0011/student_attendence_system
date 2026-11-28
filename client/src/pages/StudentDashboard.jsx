import React, { useState, useEffect, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { studentAPI } from '../services/api';
import {
  StatCard,
  Button,
  Badge,
  CircularProgress,
  LoadingSpinner,
  EmptyState,
  Modal
} from '../components/UI';
import {
  CalendarCheck,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  BookOpen,
  Calendar,
  Clock,
  ArrowUpRight,
  Calculator,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Filter,
  Search,
  Layers,
  Sparkles,
  Info,
  TrendingUp,
  TrendingDown,
  Target,
  Lightbulb,
  Zap,
  Award,
  ShieldCheck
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
  Legend,
  ReferenceLine
} from 'recharts';

export const StudentDashboard = () => {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  // Active sub-view from path: /student, /student/attendance, /student/calendar, /student/alerts
  const pathParts = location.pathname.split('/');
  const activeTab = pathParts[2] || 'dashboard';

  const [loading, setLoading] = useState(true);
  const [attendanceData, setAttendanceData] = useState(null);
  const [selectedSubject, setSelectedSubject] = useState(null);

  // Tab switch in "My Attendance" view: 'subjects' or 'log'
  const [attendanceSubView, setAttendanceSubView] = useState('subjects');
  const [logFilterSubject, setLogFilterSubject] = useState('all');
  const [logFilterStatus, setLogFilterStatus] = useState('all');
  const [logSearchQuery, setLogSearchQuery] = useState('');

  // Calendar State
  const [currentDate, setCurrentDate] = useState(new Date());
  const [calendarSubjectFilter, setCalendarSubjectFilter] = useState('all');
  const [calendarStatusFilter, setCalendarStatusFilter] = useState('all');
  const [selectedDayDetails, setSelectedDayDetails] = useState(null); // { dateStr, records: [] }
  const [dayModalOpen, setDayModalOpen] = useState(false);

  const loadAttendance = async () => {
    try {
      setLoading(true);
      const res = await studentAPI.getMyAttendance();
      setAttendanceData(res.data.data);
      if (res.data.data?.subjects?.length > 0 && !selectedSubject) {
        setSelectedSubject(res.data.data.subjects[0]);
      }
    } catch (err) {
      console.error('Failed to load student attendance', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAttendance();
  }, []);

  const summary = attendanceData?.summary;
  const subjects = attendanceData?.subjects || [];
  const history = attendanceData?.history || [];
  const shortageSubjects = subjects.filter((s) => s.isShortage);

  // Student Analytics & Chart Data Computations
  const studentAnalytics = useMemo(() => {
    // 1. Subject-wise Bar Data
    const subjectBarData = subjects.map((sub) => ({
      code: sub.subject.code,
      name: sub.subject.name,
      percentage: sub.percentage !== null ? sub.percentage : 0,
      minPct: sub.subject.minAttendancePct || 75,
      isShortage: sub.isShortage,
      present: sub.present,
      total: sub.eligibleSessions
    }));

    // 2. Chronological Trajectory Trend Data
    const sortedHistory = [...history].sort((a, b) => new Date(a.date) - new Date(b.date));
    let runningPresent = 0;
    let runningEligible = 0;
    const trendData = sortedHistory.map((rec, idx) => {
      if (rec.status === 'present') {
        runningPresent += 1;
        runningEligible += 1;
      } else if (rec.status === 'absent') {
        runningEligible += 1;
      }
      const cumulativePct = runningEligible > 0 ? Number(((runningPresent / runningEligible) * 100).toFixed(1)) : 100;
      const d = new Date(rec.date);
      return {
        sessionName: `${d.getMonth() + 1}/${d.getDate()} (${rec.subject?.code || 'P' + rec.period})`,
        date: d.toLocaleDateString(),
        subject: rec.subject?.code,
        status: rec.status,
        cumulativePct,
        sessionIndex: idx + 1
      };
    });

    // 3. Status Distribution Breakdown
    const totalPresent = summary?.present || 0;
    const totalAbsent = summary?.absent || 0;
    const totalLeave = summary?.leave || 0;
    const distributionData = [
      { name: 'Present', value: totalPresent, color: '#10b981' },
      { name: 'Absent', value: totalAbsent, color: '#ef4444' },
      { name: 'Leave', value: totalLeave, color: '#f59e0b' }
    ];

    // 4. Academic Insights
    let bestSubject = null;
    let lowestSubject = null;
    if (subjects.length > 0) {
      const sortedByPct = [...subjects].sort((a, b) => (b.percentage || 0) - (a.percentage || 0));
      bestSubject = sortedByPct[0];
      lowestSubject = sortedByPct[sortedByPct.length - 1];
    }

    // Safe miss buffer: P / (T + x) >= 0.75  =>  x <= (P - 0.75*T) / 0.75
    const p = summary?.present || 0;
    const t = (summary?.present || 0) + (summary?.absent || 0);
    let safeMissClasses = 0;
    if (t > 0 && p / t >= 0.75) {
      safeMissClasses = Math.floor((p - 0.75 * t) / 0.75);
    }

    // Attendance Streak
    let currentStreak = 0;
    const reverseHistory = [...sortedHistory].reverse();
    for (const rec of reverseHistory) {
      if (rec.status === 'present') {
        currentStreak += 1;
      } else if (rec.status === 'absent') {
        break;
      }
    }

    return {
      subjectBarData,
      trendData,
      distributionData,
      bestSubject,
      lowestSubject,
      safeMissClasses,
      currentStreak,
      overallPercentage: summary?.overallPercentage || 0,
      totalClasses: summary?.totalClasses || 0,
      totalEligible: t
    };
  }, [subjects, history, summary]);

  /* ---------------- CALENDAR COMPUTATION ---------------- */
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth(); // 0-indexed

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const handlePrevMonth = () => {
    setCurrentDate(new Date(year, month - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentDate(new Date(year, month + 1, 1));
  };

  const handleTodayMonth = () => {
    setCurrentDate(new Date());
  };

  // Group history records by YYYY-MM-DD
  const calendarDayMap = useMemo(() => {
    const map = {};
    history.forEach((rec) => {
      const recDate = new Date(rec.date);
      const dateKey = `${recDate.getFullYear()}-${String(recDate.getMonth() + 1).padStart(2, '0')}-${String(
        recDate.getDate()
      ).padStart(2, '0')}`;

      // Apply subject filter
      if (calendarSubjectFilter !== 'all' && rec.subject._id !== calendarSubjectFilter) {
        return;
      }
      // Apply status filter
      if (calendarStatusFilter !== 'all' && rec.status !== calendarStatusFilter) {
        return;
      }

      if (!map[dateKey]) {
        map[dateKey] = [];
      }
      map[dateKey].push(rec);
    });
    return map;
  }, [history, calendarSubjectFilter, calendarStatusFilter]);

  // Compute month summary statistics for the active month view
  const monthStats = useMemo(() => {
    let monthPresent = 0;
    let monthAbsent = 0;
    let monthLeave = 0;

    history.forEach((rec) => {
      const recDate = new Date(rec.date);
      if (recDate.getFullYear() === year && recDate.getMonth() === month) {
        if (calendarSubjectFilter !== 'all' && rec.subject._id !== calendarSubjectFilter) {
          return;
        }
        if (rec.status === 'present') monthPresent++;
        else if (rec.status === 'absent') monthAbsent++;
        else if (rec.status === 'leave') monthLeave++;
      }
    });

    const eligible = monthPresent + monthAbsent;
    const pct = eligible > 0 ? Number(((monthPresent / eligible) * 100).toFixed(1)) : null;

    return {
      total: monthPresent + monthAbsent + monthLeave,
      present: monthPresent,
      absent: monthAbsent,
      leave: monthLeave,
      percentage: pct
    };
  }, [history, year, month, calendarSubjectFilter]);

  // Build grid calendar days
  const calendarGridDays = useMemo(() => {
    const firstDayOfMonth = new Date(year, month, 1).getDay(); // 0 = Sun
    const totalDaysInMonth = new Date(year, month + 1, 0).getDate();

    const days = [];
    // Padding before 1st of month
    for (let i = 0; i < firstDayOfMonth; i++) {
      days.push({ type: 'empty', id: `prev-${i}` });
    }

    const today = new Date();
    const isCurrentMonth = today.getFullYear() === year && today.getMonth() === month;

    for (let d = 1; d <= totalDaysInMonth; d++) {
      const dateKey = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const records = calendarDayMap[dateKey] || [];
      const isToday = isCurrentMonth && today.getDate() === d;

      days.push({
        type: 'day',
        dayNumber: d,
        dateKey,
        isToday,
        records
      });
    }

    return days;
  }, [year, month, calendarDayMap]);

  /* ---------------- FILTERED HISTORY LOG (TABULAR) ---------------- */
  const filteredHistory = useMemo(() => {
    return history.filter((rec) => {
      if (logFilterSubject !== 'all' && rec.subject._id !== logFilterSubject) {
        return false;
      }
      if (logFilterStatus !== 'all' && rec.status !== logFilterStatus) {
        return false;
      }
      if (logSearchQuery.trim()) {
        const q = logSearchQuery.toLowerCase();
        const matchCode = rec.subject.code.toLowerCase().includes(q);
        const matchName = rec.subject.name.toLowerCase().includes(q);
        const matchTopic = (rec.topic || '').toLowerCase().includes(q);
        if (!matchCode && !matchName && !matchTopic) return false;
      }
      return true;
    });
  }, [history, logFilterSubject, logFilterStatus, logSearchQuery]);

  const handleOpenDay = (dateKey, records) => {
    if (!records || records.length === 0) return;
    const dateObj = new Date(dateKey);
    const formatted = dateObj.toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
    setSelectedDayDetails({ dateStr: formatted, records });
    setDayModalOpen(true);
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            Welcome back, {user?.name}
          </h2>
          <p className="text-xs text-slate-400">
            Roll No: <span className="font-mono font-semibold text-indigo-600 dark:text-indigo-400">{user?.rollNo}</span> • Semester {user?.semester} • {user?.department}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant={activeTab === 'calendar' ? 'primary' : 'secondary'}
            size="sm"
            icon={Calendar}
            onClick={() => navigate('/student/calendar')}
          >
            Attendance Calendar
          </Button>
          <Button variant="secondary" size="sm" icon={RefreshCw} onClick={loadAttendance} isLoading={loading}>
            Refresh
          </Button>
        </div>
      </div>

      {loading ? (
        <LoadingSpinner text="Computing attendance records..." />
      ) : (
        <>
          {/* Critical Shortage Alert Banner if any subject < 75% */}
          {shortageSubjects.length > 0 && (
            <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900/60 flex items-start gap-3.5 shadow-sm">
              <div className="p-2 rounded-xl bg-rose-100 dark:bg-rose-900/50 text-rose-600 dark:text-rose-400 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="flex-1">
                <h4 className="text-sm font-bold text-rose-900 dark:text-rose-200">
                  Attendance Shortage Warning ({shortageSubjects.length} Subject{shortageSubjects.length > 1 ? 's' : ''})
                </h4>
                <p className="text-xs text-rose-700 dark:text-rose-300 mt-0.5">
                  Your attendance has fallen below the mandatory institutional minimum in{' '}
                  <strong>{shortageSubjects.map((s) => s.subject.code).join(', ')}</strong>. Check your month-wise calendar or shortage calculator to plan lecture recovery.
                </p>
              </div>
            </div>
          )}

          {/* =========================================================================
              VIEW 1: STUDENT OVERVIEW DASHBOARD
              ========================================================================= */}
          {activeTab === 'dashboard' && (
            <div className="space-y-6">
              {/* Top Overview Cards with Circular Ring */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Circular Gauge Card */}
                <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col items-center justify-center text-center">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-4">
                    Cumulative Attendance
                  </h3>
                  <CircularProgress
                    percentage={summary?.overallPercentage}
                    size={140}
                    strokeWidth={12}
                    minThreshold={75}
                  />
                  <div className="mt-4 flex items-center gap-2">
                    <Badge
                      variant={
                        summary?.overallPercentage >= 75
                          ? 'success'
                          : summary?.overallPercentage >= 70
                          ? 'warning'
                          : 'danger'
                      }
                      size="sm"
                    >
                      {summary?.overallPercentage >= 75
                        ? 'Good Standing'
                        : summary?.overallPercentage >= 70
                        ? 'Shortage Risk'
                        : 'Attendance Shortage'}
                    </Badge>
                  </div>
                </div>

                {/* Stat Breakdown Grid */}
                <div className="lg:col-span-2 grid grid-cols-2 sm:grid-cols-2 gap-4">
                  <StatCard
                    title="Total Lectures"
                    value={summary?.totalClasses || 0}
                    icon={Calendar}
                    color="indigo"
                    subtext="Conducted across all subjects"
                  />
                  <StatCard
                    title="Present Lectures"
                    value={summary?.present || 0}
                    icon={CheckCircle2}
                    color="emerald"
                    subtext="Successfully attended"
                  />
                  <StatCard
                    title="Absent Lectures"
                    value={summary?.absent || 0}
                    icon={XCircle}
                    color="rose"
                    subtext="Missed lectures"
                  />
                  <StatCard
                    title="Authorized Leave"
                    value={summary?.leave || 0}
                    icon={Clock}
                    color="amber"
                    subtext="Excluded from percentage base"
                  />
                </div>
              </div>

              {/* Student Academic Standing & Action Insights Panel */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm flex items-center gap-3.5">
                  <div
                    className={`p-2.5 rounded-xl shrink-0 ${
                      summary?.overallPercentage >= 85
                        ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400'
                        : summary?.overallPercentage >= 75
                        ? 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400'
                        : summary?.overallPercentage >= 70
                        ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400'
                        : 'bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {summary?.overallPercentage >= 85 ? (
                      <ShieldCheck className="w-5 h-5" />
                    ) : summary?.overallPercentage >= 75 ? (
                      <CheckCircle2 className="w-5 h-5" />
                    ) : (
                      <AlertTriangle className="w-5 h-5" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block truncate">
                      Academic Standing
                    </span>
                    <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                      {summary?.overallPercentage >= 85
                        ? 'Exemplary Standing'
                        : summary?.overallPercentage >= 75
                        ? 'Compliant Standing'
                        : summary?.overallPercentage >= 70
                        ? 'Borderline Warning'
                        : 'Shortage Detected'}
                    </div>
                    <p className="text-[11px] text-slate-400 truncate">
                      {summary?.overallPercentage >= 75
                        ? 'Above institutional 75% target'
                        : 'Action required to avoid exam debarment'}
                    </p>
                  </div>
                </div>

                <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm flex items-center gap-3.5">
                  <div className="p-2.5 rounded-xl bg-violet-50 dark:bg-violet-950/50 text-violet-600 dark:text-violet-400 shrink-0">
                    <Zap className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block truncate">
                      Attendance Streak
                    </span>
                    <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                      {studentAnalytics.currentStreak} {studentAnalytics.currentStreak === 1 ? 'Lecture' : 'Lectures'}
                    </div>
                    <p className="text-[11px] text-slate-400 truncate">
                      {studentAnalytics.currentStreak > 0
                        ? 'Consecutive active attendances'
                        : 'Attend next lecture to start a streak'}
                    </p>
                  </div>
                </div>

                <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm flex items-center gap-3.5">
                  <div
                    className={`p-2.5 rounded-xl shrink-0 ${
                      summary?.overallPercentage >= 75
                        ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400'
                        : 'bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    <Target className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block truncate">
                      Safe Absence Margin
                    </span>
                    <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                      {summary?.overallPercentage >= 75
                        ? `${studentAnalytics.safeMissClasses} ${studentAnalytics.safeMissClasses === 1 ? 'Lecture' : 'Lectures'} Buffer`
                        : '0 (In Shortage)'}
                    </div>
                    <p className="text-[11px] text-slate-400 truncate">
                      {summary?.overallPercentage >= 75
                        ? 'Can miss while staying ≥ 75%'
                        : 'Must attend consecutive classes'}
                    </p>
                  </div>
                </div>

                <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm flex items-center gap-3.5">
                  <div className="p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 shrink-0">
                    <Award className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block truncate">
                      Highest Standing Course
                    </span>
                    <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                      {studentAnalytics.bestSubject
                        ? `${studentAnalytics.bestSubject.subject.code} (${studentAnalytics.bestSubject.percentage}%)`
                        : 'N/A'}
                    </div>
                    <p className="text-[11px] text-slate-400 truncate">
                      {studentAnalytics.bestSubject?.subject.name || 'No subject data'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Interactive Visual Attendance Graphs */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Chart 1: Cumulative Attendance Trajectory (LineChart) */}
                <div className="lg:col-span-2 bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">Cumulative Attendance Trajectory</h3>
                      <p className="text-xs text-slate-400">Progression of overall attendance percentage over time against the 75% benchmark</p>
                    </div>
                    <Badge variant={summary?.overallPercentage >= 75 ? 'success' : 'danger'} size="xs">
                      {summary?.overallPercentage !== null ? `${summary.overallPercentage}% Current` : 'N/A'}
                    </Badge>
                  </div>

                  {studentAnalytics.trendData.length === 0 ? (
                    <div className="h-64 flex flex-col items-center justify-center text-center p-6 text-slate-400">
                      <CalendarCheck className="w-10 h-10 stroke-1 mb-2 text-slate-300 dark:text-slate-700" />
                      <p className="text-xs">No lecture history logged yet. Trends will appear once attendance is marked.</p>
                    </div>
                  ) : (
                    <div className="h-64 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={studentAnalytics.trendData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#334155" opacity={0.15} />
                          <XAxis
                            dataKey="sessionName"
                            tick={{ fontSize: 11, fill: '#94a3b8' }}
                            tickLine={false}
                            axisLine={false}
                          />
                          <YAxis
                            domain={[0, 100]}
                            tick={{ fontSize: 11, fill: '#94a3b8' }}
                            tickLine={false}
                            axisLine={false}
                            unit="%"
                          />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: '#0f172a',
                              borderColor: '#1e293b',
                              borderRadius: '0.75rem',
                              color: '#f8fafc',
                              fontSize: '12px',
                              boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.3)'
                            }}
                            formatter={(val, name, props) => [
                              `${val}% (${props.payload.status?.toUpperCase()})`,
                              'Cumulative Attendance'
                            ]}
                            labelFormatter={(label) => `Session: ${label}`}
                          />
                          <ReferenceLine
                            y={75}
                            stroke="#f43f5e"
                            strokeDasharray="4 4"
                            strokeWidth={1.5}
                            label={{
                              value: '75% Required Target',
                              fill: '#f43f5e',
                              fontSize: 10,
                              position: 'insideBottomRight'
                            }}
                          />
                          <Line
                            type="monotone"
                            dataKey="cumulativePct"
                            name="Attendance %"
                            stroke="#6366f1"
                            strokeWidth={2.5}
                            dot={{ r: 3.5, fill: '#6366f1', strokeWidth: 0 }}
                            activeDot={{ r: 6, fill: '#4f46e5' }}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>

                {/* Chart 2: Status Ratio Breakdown (Donut) */}
                <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4 flex flex-col justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">Attendance Ratio Breakdown</h3>
                    <p className="text-xs text-slate-400">Total sessions recorded across all enrolled courses</p>
                  </div>

                  {studentAnalytics.totalClasses === 0 ? (
                    <div className="h-56 flex flex-col items-center justify-center text-center p-6 text-slate-400">
                      <PieChart className="w-10 h-10 stroke-1 mb-2 text-slate-300 dark:text-slate-700" />
                      <p className="text-xs">No records logged yet</p>
                    </div>
                  ) : (
                    <div className="h-56 w-full relative flex items-center justify-center">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={studentAnalytics.distributionData}
                            dataKey="value"
                            nameKey="name"
                            cx="50%"
                            cy="50%"
                            innerRadius={50}
                            outerRadius={75}
                            paddingAngle={4}
                          >
                            {studentAnalytics.distributionData.map((entry, index) => (
                              <Cell key={`cell-std-${index}`} fill={entry.color} />
                            ))}
                          </Pie>
                          <Tooltip
                            contentStyle={{
                              backgroundColor: '#0f172a',
                              borderColor: '#1e293b',
                              borderRadius: '0.75rem',
                              color: '#f8fafc',
                              fontSize: '12px'
                            }}
                            formatter={(val, name) => [`${val} sessions`, name]}
                          />
                          <Legend
                            verticalAlign="bottom"
                            height={36}
                            iconType="circle"
                            formatter={(val) => <span className="text-xs text-slate-600 dark:text-slate-400">{val}</span>}
                          />
                        </PieChart>
                      </ResponsiveContainer>
                      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none pb-9">
                        <span className="text-lg font-bold text-slate-900 dark:text-white">
                          {summary?.overallPercentage !== null ? `${summary.overallPercentage}%` : 'N/A'}
                        </span>
                        <span className="text-[10px] text-slate-400 uppercase font-semibold">Attended</span>
                      </div>
                    </div>
                  )}

                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-3 text-center text-xs">
                    <div>
                      <span className="text-emerald-600 dark:text-emerald-400 font-bold block">
                        {studentAnalytics.distributionData[0].value}
                      </span>
                      <span className="text-[10px] text-slate-400">Present</span>
                    </div>
                    <div>
                      <span className="text-rose-600 dark:text-rose-400 font-bold block">
                        {studentAnalytics.distributionData[1].value}
                      </span>
                      <span className="text-[10px] text-slate-400">Absent</span>
                    </div>
                    <div>
                      <span className="text-amber-600 dark:text-amber-400 font-bold block">
                        {studentAnalytics.distributionData[2].value}
                      </span>
                      <span className="text-[10px] text-slate-400">Leave</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Chart 3: Course-Wise Attendance vs Threshold (BarChart) */}
              <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">Course-Wise Attendance vs Minimum Requirement</h3>
                    <p className="text-xs text-slate-400">Comparing your attendance in each subject with the required benchmark (75%)</p>
                  </div>
                </div>

                {studentAnalytics.subjectBarData.length === 0 ? (
                  <div className="h-48 flex items-center justify-center text-slate-400 text-xs">
                    No course enrollment data found
                  </div>
                ) : (
                  <div className="h-56 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={studentAnalytics.subjectBarData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#334155" opacity={0.15} />
                        <XAxis
                          dataKey="code"
                          tick={{ fontSize: 11, fill: '#94a3b8' }}
                          tickLine={false}
                          axisLine={false}
                        />
                        <YAxis
                          domain={[0, 100]}
                          tick={{ fontSize: 11, fill: '#94a3b8' }}
                          tickLine={false}
                          axisLine={false}
                          unit="%"
                        />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#0f172a',
                            borderColor: '#1e293b',
                            borderRadius: '0.75rem',
                            color: '#f8fafc',
                            fontSize: '12px'
                          }}
                          formatter={(val, name, props) => [
                            `${val}% (Req: ${props.payload.minPct}%) • Attended: ${props.payload.present}/${props.payload.total}`,
                            'Your Attendance'
                          ]}
                          labelFormatter={(label, props) => `${label}: ${props[0]?.payload?.name || ''}`}
                        />
                        <ReferenceLine
                          y={75}
                          stroke="#f43f5e"
                          strokeDasharray="4 4"
                          strokeWidth={1.5}
                          label={{
                            value: '75% Threshold',
                            fill: '#f43f5e',
                            fontSize: 10,
                            position: 'insideBottomRight'
                          }}
                        />
                        <Bar
                          dataKey="percentage"
                          name="Attendance %"
                          radius={[6, 6, 0, 0]}
                        >
                          {studentAnalytics.subjectBarData.map((entry, index) => (
                            <Cell
                              key={`cell-bar-${index}`}
                              fill={entry.percentage >= entry.minPct ? '#10b981' : entry.percentage >= entry.minPct - 5 ? '#f59e0b' : '#f43f5e'}
                            />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>

              {/* Subject Breakdown Cards */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">Subject-Wise Breakdown</h3>
                  <span className="text-xs text-slate-400">Total Enrolled: {subjects.length} Subjects</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-4">
                  {subjects.map((sub) => {
                    const pct = sub.percentage;
                    const minPct = sub.subject.minAttendancePct;
                    const isDanger = pct !== null && pct < minPct;
                    const isWarning = pct !== null && pct >= minPct - 5 && pct < minPct;

                    return (
                      <div
                        key={sub.subject._id}
                        className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-3"
                      >
                        <div className="flex items-start justify-between">
                          <div>
                            <span className="font-mono text-xs font-bold text-indigo-600 dark:text-indigo-400">
                              {sub.subject.code}
                            </span>
                            <h4 className="text-sm font-bold text-slate-900 dark:text-white leading-tight mt-0.5">
                              {sub.subject.name}
                            </h4>
                            <p className="text-[11px] text-slate-400 mt-0.5">Faculty: {sub.subject.teacher?.name}</p>
                          </div>
                          <Badge
                            variant={pct >= minPct ? 'success' : isWarning ? 'warning' : 'danger'}
                            size="sm"
                          >
                            {pct !== null ? `${pct}%` : 'N/A'}
                          </Badge>
                        </div>

                        {/* Progress Bar */}
                        <div className="space-y-1">
                          <div className="h-2 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-500 ${
                                pct >= minPct
                                  ? 'bg-emerald-500'
                                  : isWarning
                                  ? 'bg-amber-500'
                                  : 'bg-rose-500'
                              }`}
                              style={{ width: `${Math.min(pct || 0, 100)}%` }}
                            />
                          </div>
                          <div className="flex justify-between text-[11px] text-slate-400">
                            <span>Present: {sub.present} / {sub.eligibleSessions}</span>
                            <span>Target: {minPct}%</span>
                          </div>
                        </div>

                        {/* Consecutive recovery info if in shortage */}
                        {isDanger && (
                          <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/50 text-xs text-amber-800 dark:text-amber-300 flex items-center justify-between">
                            <span className="flex items-center gap-1.5 font-medium">
                              <Calculator className="w-3.5 h-3.5" />
                              Recovery Goal:
                            </span>
                            <strong className="font-bold text-amber-900 dark:text-amber-200">
                              {sub.consecutiveNeeded} consecutive lectures
                            </strong>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Quick Jump to Full Attendance Calendar Banner */}
              <div className="p-5 rounded-2xl bg-gradient-to-r from-indigo-500/10 via-violet-500/10 to-transparent border border-indigo-200/60 dark:border-indigo-900/40 flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-md">
                    <Calendar className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                      Full Month-Wise Attendance Calendar
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      View all lectures on interactive calendar days with Present, Absent, and Leave status flags.
                    </p>
                  </div>
                </div>
                <Button
                  variant="primary"
                  size="sm"
                  icon={ArrowUpRight}
                  onClick={() => navigate('/student/calendar')}
                >
                  Open Calendar View
                </Button>
              </div>

              {/* Recent Absent Sessions Log */}
              <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">Recent Absent Dates Log</h3>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-xs text-indigo-600 dark:text-indigo-400"
                    onClick={() => navigate('/student/calendar')}
                  >
                    View All in Calendar →
                  </Button>
                </div>
                <p className="text-xs text-slate-400">Review sessions where absence was recorded to plan attendance recovery.</p>

                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {subjects.flatMap((s) =>
                    s.absentSessions.map((sess, idx) => (
                      <div key={`${s.subject.code}-${idx}`} className="py-2.5 flex items-center justify-between text-xs">
                        <div className="flex items-center gap-3">
                          <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
                          <div>
                            <span className="font-semibold text-slate-800 dark:text-slate-200">
                              {s.subject.code}: {sess.topic}
                            </span>
                            <div className="text-[11px] text-slate-400">Period {sess.period}</div>
                          </div>
                        </div>
                        <span className="text-slate-500 font-medium">
                          {new Date(sess.date).toLocaleDateString()}
                        </span>
                      </div>
                    ))
                  )}
                  {subjects.every((s) => s.absentSessions.length === 0) && (
                    <div className="py-6 text-center text-xs text-slate-400">
                      🌟 Perfect attendance! You have zero recorded absences.
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* =========================================================================
              VIEW 2: MY ATTENDANCE TABULAR & SESSION HISTORY LOG
              ========================================================================= */}
          {activeTab === 'attendance' && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold text-slate-900 dark:text-white">My Attendance Records</h2>
                  <p className="text-xs text-slate-400">
                    Official subject breakdown and complete session-by-session attendance history
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <div className="p-1 bg-slate-100 dark:bg-slate-800 rounded-xl flex items-center gap-1 text-xs">
                    <button
                      type="button"
                      onClick={() => setAttendanceSubView('subjects')}
                      className={`px-3 py-1.5 rounded-lg font-semibold transition-all ${
                        attendanceSubView === 'subjects'
                          ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-sm'
                          : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      Subject Summary
                    </button>
                    <button
                      type="button"
                      onClick={() => setAttendanceSubView('log')}
                      className={`px-3 py-1.5 rounded-lg font-semibold transition-all ${
                        attendanceSubView === 'log'
                          ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-sm'
                          : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      Full Lecture Log ({history.length})
                    </button>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    icon={Calendar}
                    onClick={() => navigate('/student/calendar')}
                  >
                    Calendar View
                  </Button>
                </div>
              </div>

              {/* SUB-VIEW A: SUBJECT SUMMARY */}
              {attendanceSubView === 'subjects' ? (
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden shadow-sm">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 font-semibold uppercase">
                        <tr>
                          <th className="py-3 px-4">Subject</th>
                          <th className="py-3 px-4">Faculty</th>
                          <th className="py-3 px-4">Total Sessions</th>
                          <th className="py-3 px-4">Present</th>
                          <th className="py-3 px-4">Absent</th>
                          <th className="py-3 px-4">Leave</th>
                          <th className="py-3 px-4">Attendance %</th>
                          <th className="py-3 px-4">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {subjects.map((sub) => {
                          const pct = sub.percentage;
                          const minPct = sub.subject.minAttendancePct;

                          return (
                            <tr key={sub.subject._id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                              <td className="py-3 px-4">
                                <span className="font-bold text-indigo-600 dark:text-indigo-400">{sub.subject.code}</span>
                                <div className="text-[11px] text-slate-400">{sub.subject.name}</div>
                              </td>
                              <td className="py-3 px-4 text-slate-500">{sub.subject.teacher?.name}</td>
                              <td className="py-3 px-4 font-mono">{sub.totalSessions}</td>
                              <td className="py-3 px-4 text-emerald-600 font-semibold">{sub.present}</td>
                              <td className="py-3 px-4 text-rose-600 font-semibold">{sub.absent}</td>
                              <td className="py-3 px-4 text-amber-600 font-semibold">{sub.leave}</td>
                              <td className="py-3 px-4 font-bold">
                                <span
                                  className={
                                    pct === null
                                      ? 'text-slate-400'
                                      : pct >= minPct
                                      ? 'text-emerald-600 dark:text-emerald-400'
                                      : pct >= minPct - 5
                                      ? 'text-amber-600 dark:text-amber-400'
                                      : 'text-rose-600 dark:text-rose-400'
                                  }
                                >
                                  {pct !== null ? `${pct}%` : 'N/A'}
                                </span>
                              </td>
                              <td className="py-3 px-4">
                                <Badge
                                  variant={
                                    pct >= minPct
                                      ? 'success'
                                      : pct >= minPct - 5
                                      ? 'warning'
                                      : 'danger'
                                  }
                                  size="xs"
                                >
                                  {pct >= minPct
                                    ? 'Satisfactory'
                                    : pct >= minPct - 5
                                    ? 'Warning'
                                    : 'Shortage'}
                                </Badge>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : (
                /* SUB-VIEW B: FULL ATTENDANCE HISTORY LOG */
                <div className="space-y-4">
                  {/* Filters for Log */}
                  <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="flex flex-wrap items-center gap-3">
                      <div>
                        <label className="text-[11px] font-semibold text-slate-400 mr-2">Subject:</label>
                        <select
                          value={logFilterSubject}
                          onChange={(e) => setLogFilterSubject(e.target.value)}
                          className="px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                        >
                          <option value="all">All Subjects</option>
                          {subjects.map((s) => (
                            <option key={s.subject._id} value={s.subject._id}>
                              {s.subject.code} - {s.subject.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="text-[11px] font-semibold text-slate-400 mr-2">Status:</label>
                        <select
                          value={logFilterStatus}
                          onChange={(e) => setLogFilterStatus(e.target.value)}
                          className="px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                        >
                          <option value="all">All Statuses</option>
                          <option value="present">Present (Attended)</option>
                          <option value="absent">Absent (Missed)</option>
                          <option value="leave">Leave (Authorized)</option>
                        </select>
                      </div>
                    </div>

                    <div className="relative">
                      <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
                      <input
                        type="text"
                        value={logSearchQuery}
                        onChange={(e) => setLogSearchQuery(e.target.value)}
                        placeholder="Search topic or subject..."
                        className="pl-8 pr-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500"
                      />
                    </div>
                  </div>

                  {/* Log Table */}
                  <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden shadow-sm">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 font-semibold uppercase">
                          <tr>
                            <th className="py-3 px-4">Date</th>
                            <th className="py-3 px-4">Subject</th>
                            <th className="py-3 px-4">Period</th>
                            <th className="py-3 px-4">Lecture Topic</th>
                            <th className="py-3 px-4 text-center">Attendance Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {filteredHistory.map((rec) => (
                            <tr key={rec._id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                              <td className="py-3 px-4 font-medium text-slate-900 dark:text-white">
                                {new Date(rec.date).toLocaleDateString('en-US', {
                                  weekday: 'short',
                                  month: 'short',
                                  day: 'numeric',
                                  year: 'numeric'
                                })}
                              </td>
                              <td className="py-3 px-4">
                                <span className="font-bold text-indigo-600 dark:text-indigo-400">{rec.subject.code}</span>
                                <span className="text-slate-400 ml-1.5">{rec.subject.name}</span>
                              </td>
                              <td className="py-3 px-4 font-mono font-medium">Period {rec.period}</td>
                              <td className="py-3 px-4 text-slate-600 dark:text-slate-300 max-w-sm truncate">
                                {rec.topic || 'Regular Lecture'}
                              </td>
                              <td className="py-3 px-4 text-center">
                                {rec.status === 'present' ? (
                                  <Badge variant="success" size="sm">
                                    <CheckCircle2 className="w-3 h-3 mr-1 inline" /> Present
                                  </Badge>
                                ) : rec.status === 'absent' ? (
                                  <Badge variant="danger" size="sm">
                                    <XCircle className="w-3 h-3 mr-1 inline" /> Absent
                                  </Badge>
                                ) : (
                                  <Badge variant="warning" size="sm">
                                    <Clock className="w-3 h-3 mr-1 inline" /> Leave
                                  </Badge>
                                )}
                              </td>
                            </tr>
                          ))}
                          {filteredHistory.length === 0 && (
                            <tr>
                              <td colSpan="5" className="py-8 text-center text-slate-400">
                                No attendance records found matching filters.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* =========================================================================
              VIEW 3: FULL MONTH-WISE ATTENDANCE CALENDAR VIEW
              ========================================================================= */}
          {activeTab === 'calendar' && (
            <div className="space-y-6">
              {/* Header with Month Navigation and Filters */}
              <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  {/* Month Navigation */}
                  <div className="flex items-center gap-3">
                    <div className="flex items-center bg-slate-100 dark:bg-slate-800 rounded-xl p-1">
                      <button
                        onClick={handlePrevMonth}
                        className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700 transition-colors shadow-sm"
                        title="Previous Month"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        onClick={handleTodayMonth}
                        className="px-3 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-700 rounded-lg transition-colors"
                      >
                        Today
                      </button>
                      <button
                        onClick={handleNextMonth}
                        className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700 transition-colors shadow-sm"
                        title="Next Month"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>

                    <h3 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                      {monthNames[month]} {year}
                    </h3>
                  </div>

                  {/* Filter controls */}
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <div className="flex items-center gap-2">
                      <label className="text-slate-500 font-semibold">Subject:</label>
                      <select
                        value={calendarSubjectFilter}
                        onChange={(e) => setCalendarSubjectFilter(e.target.value)}
                        className="px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-medium"
                      >
                        <option value="all">All Enrolled Subjects</option>
                        {subjects.map((s) => (
                          <option key={s.subject._id} value={s.subject._id}>
                            {s.subject.code} - {s.subject.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex items-center gap-2">
                      <label className="text-slate-500 font-semibold">Status:</label>
                      <select
                        value={calendarStatusFilter}
                        onChange={(e) => setCalendarStatusFilter(e.target.value)}
                        className="px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-medium"
                      >
                        <option value="all">All Classes</option>
                        <option value="present">Present Only</option>
                        <option value="absent">Absent Only</option>
                        <option value="leave">Leave Only</option>
                      </select>
                    </div>
                  </div>
                </div>

                {/* Monthly Snapshot Stats */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-800">
                    <div className="text-slate-400 text-[10px] uppercase font-bold">Month Lectures</div>
                    <div className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
                      {monthStats.total}
                    </div>
                  </div>

                  <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/60 dark:border-emerald-900/50">
                    <div className="text-emerald-700 dark:text-emerald-400 text-[10px] uppercase font-bold">Present</div>
                    <div className="text-base font-bold text-emerald-800 dark:text-emerald-300 mt-0.5">
                      {monthStats.present}
                    </div>
                  </div>

                  <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200/60 dark:border-rose-900/50">
                    <div className="text-rose-700 dark:text-rose-400 text-[10px] uppercase font-bold">Absent</div>
                    <div className="text-base font-bold text-rose-800 dark:text-rose-300 mt-0.5">
                      {monthStats.absent}
                    </div>
                  </div>

                  <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200/60 dark:border-amber-900/50">
                    <div className="text-amber-700 dark:text-amber-400 text-[10px] uppercase font-bold">Leave</div>
                    <div className="text-base font-bold text-amber-800 dark:text-amber-300 mt-0.5">
                      {monthStats.leave}
                    </div>
                  </div>

                  <div className="p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200/60 dark:border-indigo-900/50 col-span-2 sm:col-span-1">
                    <div className="text-indigo-700 dark:text-indigo-400 text-[10px] uppercase font-bold">Month %</div>
                    <div className="text-base font-bold text-indigo-800 dark:text-indigo-300 mt-0.5">
                      {monthStats.percentage !== null ? `${monthStats.percentage}%` : 'N/A'}
                    </div>
                  </div>
                </div>
              </div>

              {/* MONTHLY CALENDAR GRID */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden">
                {/* Day Headers (Sun - Sat) */}
                <div className="grid grid-cols-7 text-center font-bold text-xs uppercase tracking-wider text-slate-400 py-3 bg-slate-50/80 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800">
                  <span>Sun</span>
                  <span>Mon</span>
                  <span>Tue</span>
                  <span>Wed</span>
                  <span>Thu</span>
                  <span>Fri</span>
                  <span>Sat</span>
                </div>

                {/* Day Grid Cells */}
                <div className="grid grid-cols-7 divide-x divide-y divide-slate-100 dark:divide-slate-800">
                  {calendarGridDays.map((item) => {
                    if (item.type === 'empty') {
                      return (
                        <div
                          key={item.id}
                          className="min-h-[90px] sm:min-h-[115px] p-2 bg-slate-50/30 dark:bg-slate-950/30"
                        />
                      );
                    }

                    const hasRecords = item.records.length > 0;
                    const presentCount = item.records.filter((r) => r.status === 'present').length;
                    const absentCount = item.records.filter((r) => r.status === 'absent').length;
                    const leaveCount = item.records.filter((r) => r.status === 'leave').length;

                    return (
                      <div
                        key={item.dateKey}
                        onClick={() => hasRecords && handleOpenDay(item.dateKey, item.records)}
                        className={`min-h-[90px] sm:min-h-[115px] p-1.5 sm:p-2 transition-all flex flex-col justify-between ${
                          hasRecords ? 'cursor-pointer hover:bg-indigo-50/40 dark:hover:bg-slate-800/70' : ''
                        } ${
                          item.isToday
                            ? 'bg-indigo-50/30 dark:bg-indigo-950/20'
                            : 'bg-white dark:bg-slate-900'
                        }`}
                      >
                        {/* Day number & indicators */}
                        <div className="flex items-center justify-between">
                          <span
                            className={`text-xs font-bold w-6 h-6 rounded-full flex items-center justify-center ${
                              item.isToday
                                ? 'bg-indigo-600 text-white shadow-sm'
                                : 'text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            {item.dayNumber}
                          </span>

                          {hasRecords && (
                            <span className="text-[10px] font-semibold text-slate-400 hidden sm:inline">
                              {item.records.length} class{item.records.length > 1 ? 'es' : ''}
                            </span>
                          )}
                        </div>

                        {/* Class Status Chips */}
                        <div className="space-y-1 mt-1 flex-1 overflow-hidden">
                          {item.records.slice(0, 3).map((rec) => (
                            <div
                              key={rec._id}
                              className={`px-1.5 py-0.5 rounded text-[10px] font-semibold flex items-center justify-between truncate ${
                                rec.status === 'present'
                                  ? 'bg-emerald-100/80 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300'
                                  : rec.status === 'absent'
                                  ? 'bg-rose-100/80 text-rose-800 dark:bg-rose-950/80 dark:text-rose-300'
                                  : 'bg-amber-100/80 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300'
                              }`}
                              title={`${rec.subject.code} (P${rec.period}): ${rec.status.toUpperCase()} - ${rec.topic}`}
                            >
                              <span className="truncate">{rec.subject.code}</span>
                              <span className="uppercase text-[9px] shrink-0 font-bold ml-1">
                                {rec.status === 'present' ? 'P' : rec.status === 'absent' ? 'A' : 'L'}
                              </span>
                            </div>
                          ))}

                          {item.records.length > 3 && (
                            <div className="text-[9px] text-slate-400 font-medium text-center">
                              +{item.records.length - 3} more
                            </div>
                          )}
                        </div>

                        {/* Status dots on mobile */}
                        {hasRecords && (
                          <div className="flex items-center gap-1 mt-1 pt-1 border-t border-slate-100 dark:border-slate-800 sm:hidden">
                            {presentCount > 0 && <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />}
                            {absentCount > 0 && <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />}
                            {leaveCount > 0 && <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* CALENDAR LEGEND */}
              <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4 text-xs">
                <div className="flex items-center gap-5">
                  <div className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded bg-emerald-500 shrink-0" />
                    <span className="text-slate-600 dark:text-slate-300 font-medium">Present (Attended)</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded bg-rose-500 shrink-0" />
                    <span className="text-slate-600 dark:text-slate-300 font-medium">Absent (Missed)</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded bg-amber-500 shrink-0" />
                    <span className="text-slate-600 dark:text-slate-300 font-medium">Authorized Leave</span>
                  </div>
                </div>
                <span className="text-slate-400 text-[11px]">
                  💡 Click on any date cell to view lecture details, period times and topic coverage.
                </span>
              </div>
            </div>
          )}

          {/* =========================================================================
              VIEW 4: SHORTAGE ALERTS & CONSECUTIVE RECOVERY CALCULATOR
              ========================================================================= */}
          {activeTab === 'alerts' && (
            <div className="space-y-4">
              <div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-white">Shortage Alerts & Recovery Calculator</h2>
                <p className="text-xs text-slate-400">
                  Mathematical consecutive lecture planning to restore your attendance to the mandatory minimum threshold
                </p>
              </div>

              {shortageSubjects.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {shortageSubjects.map((sub) => (
                    <div
                      key={sub.subject._id}
                      className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-rose-200 dark:border-rose-900/60 shadow-sm space-y-4"
                    >
                      <div className="flex items-start justify-between">
                        <div>
                          <span className="font-mono text-xs font-bold text-rose-600 dark:text-rose-400">
                            {sub.subject.code}
                          </span>
                          <h3 className="text-base font-bold text-slate-900 dark:text-white">{sub.subject.name}</h3>
                        </div>
                        <Badge variant="danger">Below {sub.subject.minAttendancePct}%</Badge>
                      </div>

                      {/* Current Stats */}
                      <div className="grid grid-cols-3 gap-2 p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl text-center text-xs">
                        <div>
                          <div className="text-slate-400 text-[10px]">Current</div>
                          <div className="font-bold text-rose-600 text-sm">{sub.percentage}%</div>
                        </div>
                        <div>
                          <div className="text-slate-400 text-[10px]">Required</div>
                          <div className="font-bold text-slate-800 dark:text-slate-200 text-sm">
                            {sub.subject.minAttendancePct}%
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-400 text-[10px]">Deficit</div>
                          <div className="font-bold text-rose-600 text-sm">
                            -{(sub.subject.minAttendancePct - sub.percentage).toFixed(1)}%
                          </div>
                        </div>
                      </div>

                      {/* Consecutive classes needed mathematical solution */}
                      <div className="p-4 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-100 dark:border-indigo-900/60 space-y-2">
                        <div className="flex items-center gap-2 text-indigo-700 dark:text-indigo-300 font-semibold text-xs">
                          <Calculator className="w-4 h-4" />
                          <span>Academic Recovery Formula:</span>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                          To reach the institutional requirement of <strong>{sub.subject.minAttendancePct}%</strong>, you must attend{' '}
                          <span className="font-bold text-indigo-600 dark:text-indigo-400 text-sm">
                            {sub.consecutiveNeeded} consecutive lectures
                          </span>{' '}
                          without any further absences.
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState
                  icon={CheckCircle2}
                  title="No Shortage Warnings"
                  message="Congratulations! Your attendance in all enrolled subjects meets or exceeds the required institutional thresholds."
                />
              )}
            </div>
          )}

          {/* =========================================================================
              VIEW 5: ATTENDANCE DISCREPANCY & DOUBTS
              ========================================================================= */}
          {activeTab === 'messages' && (
            <DiscrepancyMessaging />
          )}

          {/* DAY DETAIL MODAL */}
          <Modal
            isOpen={dayModalOpen}
            onClose={() => setDayModalOpen(false)}
            title={selectedDayDetails?.dateStr || 'Class Attendance'}
            subtitle="Lectures conducted and attendance status recorded on this date"
            maxWidth="max-w-xl"
          >
            <div className="space-y-3">
              {selectedDayDetails?.records?.map((rec) => (
                <div
                  key={rec._id}
                  className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400">
                        {rec.subject.code}
                      </span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {rec.subject.name}
                      </span>
                    </div>
                    <div className="text-slate-500">
                      Period {rec.period} • <span className="italic">{rec.topic || 'Regular Lecture'}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {rec.status === 'present' ? (
                      <Badge variant="success" size="sm">
                        <CheckCircle2 className="w-3.5 h-3.5 mr-1 inline" /> Present
                      </Badge>
                    ) : rec.status === 'absent' ? (
                      <>
                        <Badge variant="danger" size="sm">
                          <XCircle className="w-3.5 h-3.5 mr-1 inline" /> Absent
                        </Badge>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-[11px] text-indigo-600 dark:text-indigo-400 p-1 h-auto"
                          onClick={() => {
                            setDayModalOpen(false);
                            navigate('/student/messages');
                          }}
                        >
                          Dispute →
                        </Button>
                      </>
                    ) : (
                      <Badge variant="warning" size="sm">
                        <Clock className="w-3.5 h-3.5 mr-1 inline" /> Leave
                      </Badge>
                    )}
                  </div>
                </div>
              ))}

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-end">
                <Button variant="secondary" size="sm" onClick={() => setDayModalOpen(false)}>
                  Close
                </Button>
              </div>
            </div>
          </Modal>
        </>
      )}
    </div>
  );
};
