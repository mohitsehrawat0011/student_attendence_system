import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { studentAPI } from '../services/api';
import {
  StatCard,
  Button,
  Badge,
  CircularProgress,
  LoadingSpinner,
  EmptyState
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
  RefreshCw
} from 'lucide-react';

export const StudentDashboard = () => {
  const { user } = useAuth();
  const location = useLocation();

  // Active sub-view from path: /student, /student/attendance, /student/alerts
  const pathParts = location.pathname.split('/');
  const activeTab = pathParts[2] || 'dashboard';

  const [loading, setLoading] = useState(true);
  const [attendanceData, setAttendanceData] = useState(null);
  const [selectedSubject, setSelectedSubject] = useState(null);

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
  const shortageSubjects = subjects.filter((s) => s.isShortage);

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
        <Button variant="secondary" size="sm" icon={RefreshCw} onClick={loadAttendance} isLoading={loading}>
          Refresh Attendance
        </Button>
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
                  <strong>{shortageSubjects.map((s) => s.subject.code).join(', ')}</strong>. View the Shortage Calculator below to check required recovery classes.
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

              {/* Recent Absent Sessions Log */}
              <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-3">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Recent Absent Dates Log</h3>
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
              VIEW 2: MY ATTENDANCE TABULAR VIEW
              ========================================================================= */}
          {activeTab === 'attendance' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-bold text-slate-900 dark:text-white">My Attendance Records</h2>
                  <p className="text-xs text-slate-400">Official subject-wise attendance tally</p>
                </div>
              </div>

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
            </div>
          )}

          {/* =========================================================================
              VIEW 3: SHORTAGE ALERTS & CONSECUTIVE RECOVERY CALCULATOR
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
        </>
      )}
    </div>
  );
};
