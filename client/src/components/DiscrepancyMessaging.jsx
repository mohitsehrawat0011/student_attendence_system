import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { discrepancyAPI } from '../services/api';
import {
  Button,
  Badge,
  Modal,
  LoadingSpinner,
  EmptyState
} from './UI';
import {
  MessageSquare,
  Send,
  Plus,
  RefreshCw,
  Search,
  CheckCircle2,
  Clock,
  AlertTriangle,
  User,
  GraduationCap,
  BookOpen,
  Calendar,
  Filter,
  Check,
  ChevronRight,
  ShieldCheck,
  Info,
  XCircle,
  HelpCircle,
  ArrowLeft
} from 'lucide-react';

const CATEGORY_LABELS = {
  marked_absent_was_present: 'Marked Absent While Present',
  medical_leave: 'Medical Certificate / Sick Leave',
  duty_leave_od: 'On Duty (OD) / College Event',
  late_entry: 'Late Entry Recorded As Absent',
  session_timing_error: 'Incorrect Session / Period Logged',
  general_query: 'General Attendance Query',
  other: 'Other Discrepancy'
};

const CATEGORY_COLORS = {
  marked_absent_was_present: 'danger',
  medical_leave: 'warning',
  duty_leave_od: 'indigo',
  late_entry: 'warning',
  session_timing_error: 'neutral',
  general_query: 'neutral',
  other: 'neutral'
};

const STATUS_VARIANTS = {
  open: 'warning',
  in_progress: 'indigo',
  resolved: 'success',
  closed: 'neutral'
};

export const DiscrepancyMessaging = ({ prefillSubjectId = null, prefillDate = null }) => {
  const { user } = useAuth();

  const [loading, setLoading] = useState(true);
  const [threads, setThreads] = useState([]);
  const [activeThread, setActiveThread] = useState(null);
  const [threadLoading, setThreadLoading] = useState(false);

  // Filters
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Reply state
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const messagesEndRef = useRef(null);

  // Compose Modal State
  const [composeModalOpen, setComposeModalOpen] = useState(false);
  const [recipientsData, setRecipientsData] = useState({
    teachers: [],
    students: [],
    admins: [],
    subjects: []
  });
  const [composeForm, setComposeForm] = useState({
    recipientId: '',
    subjectId: prefillSubjectId || '',
    sessionDate: prefillDate || new Date().toISOString().slice(0, 10),
    period: 1,
    category: 'marked_absent_was_present',
    priority: 'medium',
    title: '',
    message: '',
    studentId: '' // For teacher/admin targeting specific student
  });
  const [submittingDoubt, setSubmittingDoubt] = useState(false);

  // Status Modal State
  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [targetStatus, setTargetStatus] = useState('resolved');
  const [resolutionNote, setResolutionNote] = useState('');
  const [updatingStatus, setUpdatingStatus] = useState(false);

  // Load thread list
  const loadThreads = async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      const res = await discrepancyAPI.getDiscrepancies({
        status: statusFilter !== 'all' ? statusFilter : undefined,
        search: searchQuery.trim() || undefined
      });
      setThreads(res.data.data || []);

      // If active thread exists, refresh its content
      if (activeThread) {
        const updated = (res.data.data || []).find((t) => t._id === activeThread._id);
        if (updated) {
          setActiveThread(updated);
        }
      }
    } catch (err) {
      console.error('Failed to load discrepancy threads', err);
    } finally {
      if (!silent) setLoading(false);
    }
  };

  // Load single thread details & mark messages as read
  const selectThread = async (threadId) => {
    try {
      setThreadLoading(true);
      const res = await discrepancyAPI.getDiscrepancyById(threadId);
      setActiveThread(res.data.data);
      // Update unread count locally in thread list
      setThreads((prev) =>
        prev.map((t) => (t._id === threadId ? { ...t, unreadCount: 0 } : t))
      );
    } catch (err) {
      console.error('Failed to load thread details', err);
    } finally {
      setThreadLoading(false);
    }
  };

  // Load available recipients for compose modal
  const loadRecipients = async () => {
    try {
      const res = await discrepancyAPI.getRecipients();
      setRecipientsData(res.data.data || { teachers: [], students: [], admins: [], subjects: [] });

      // Default recipient if available
      if (user.role === 'student' && res.data.data.teachers?.length > 0 && !composeForm.recipientId) {
        setComposeForm((prev) => ({
          ...prev,
          recipientId: res.data.data.teachers[0]._id,
          subjectId: res.data.data.subjects[0]?._id || ''
        }));
      } else if (user.role === 'teacher' && res.data.data.students?.length > 0 && !composeForm.recipientId) {
        setComposeForm((prev) => ({
          ...prev,
          recipientId: res.data.data.students[0]._id,
          studentId: res.data.data.students[0]._id
        }));
      } else if (res.data.data.admins?.length > 0 && !composeForm.recipientId) {
        setComposeForm((prev) => ({
          ...prev,
          recipientId: res.data.data.admins[0]._id
        }));
      }
    } catch (err) {
      console.error('Failed to load recipients list', err);
    }
  };

  useEffect(() => {
    loadThreads();
  }, [statusFilter, searchQuery]);

  useEffect(() => {
    loadRecipients();
  }, []);

  // Scroll to bottom of active conversation
  useEffect(() => {
    if (activeThread && messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [activeThread?.messages]);

  // Handle Reply Submission
  const handleSendReply = async (e) => {
    if (e) e.preventDefault();
    if (!replyText.trim() || !activeThread) return;

    try {
      setSendingReply(true);
      const res = await discrepancyAPI.sendReply(activeThread._id, replyText.trim());
      setActiveThread(res.data.data);
      setReplyText('');
      loadThreads(true); // Silent refresh list
    } catch (err) {
      console.error('Failed to send reply', err);
    } finally {
      setSendingReply(false);
    }
  };

  // Handle Create Discrepancy Submission
  const handleCreateDoubt = async (e) => {
    e.preventDefault();
    if (!composeForm.title.trim() || !composeForm.message.trim() || !composeForm.recipientId) {
      return;
    }

    try {
      setSubmittingDoubt(true);
      const res = await discrepancyAPI.createDiscrepancy(composeForm);
      setComposeModalOpen(false);
      setComposeForm({
        recipientId: '',
        subjectId: '',
        sessionDate: new Date().toISOString().slice(0, 10),
        period: 1,
        category: 'marked_absent_was_present',
        priority: 'medium',
        title: '',
        message: '',
        studentId: ''
      });
      loadThreads();
      if (res.data.data) {
        setActiveThread(res.data.data);
      }
    } catch (err) {
      console.error('Failed to create discrepancy', err);
    } finally {
      setSubmittingDoubt(false);
    }
  };

  // Handle Status Update Submission
  const handleUpdateStatus = async (e) => {
    e.preventDefault();
    if (!activeThread) return;

    try {
      setUpdatingStatus(true);
      const res = await discrepancyAPI.updateStatus(activeThread._id, {
        status: targetStatus,
        resolutionNote: resolutionNote.trim()
      });
      setActiveThread(res.data.data);
      setStatusModalOpen(false);
      setResolutionNote('');
      loadThreads(true);
    } catch (err) {
      console.error('Failed to update status', err);
    } finally {
      setUpdatingStatus(false);
    }
  };

  // Format timestamp relative or standard
  const formatTime = (dateStr) => {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    const now = new Date();
    const diffMinutes = Math.floor((now - date) / (1000 * 60));

    if (diffMinutes < 1) return 'Just now';
    if (diffMinutes < 60) return `${diffMinutes}m ago`;
    if (diffMinutes < 1440) return `${Math.floor(diffMinutes / 60)}h ago`;
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  return (
    <div className="space-y-4">
      {/* Top Action Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <MessageSquare className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
              Attendance Discrepancy & Doubts
            </h2>
            <Badge variant="indigo" size="xs">
              {threads.length} {threads.length === 1 ? 'Thread' : 'Threads'}
            </Badge>
          </div>
          <p className="text-xs text-slate-400 mt-0.5">
            Resolve attendance discrepancies, query missed lectures, or clarify medical & OD absences with faculty and administration.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            icon={RefreshCw}
            onClick={() => loadThreads()}
            isLoading={loading}
          >
            Refresh
          </Button>
          <Button
            variant="primary"
            size="sm"
            icon={Plus}
            onClick={() => {
              loadRecipients();
              setComposeModalOpen(true);
            }}
          >
            {user.role === 'student' ? 'Raise Attendance Doubt' : 'New Discrepancy Message'}
          </Button>
        </div>
      </div>

      {/* Main Split Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 min-h-[580px]">
        {/* =========================================================================
            LEFT COLUMN: THREAD LIST (4 cols on lg)
            ========================================================================= */}
        <div className={`lg:col-span-5 flex flex-col bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden ${activeThread ? 'hidden lg:flex' : 'flex'}`}>
          {/* Thread List Filter & Search */}
          <div className="p-3.5 border-b border-slate-100 dark:border-slate-800 space-y-3">
            {/* Search Input */}
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search doubts by title or message..."
                className="w-full pl-9 pr-3 py-1.5 rounded-xl text-xs bg-slate-50 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            {/* Status Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-none text-[11px]">
              {['all', 'open', 'in_progress', 'resolved'].map((st) => (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st)}
                  className={`px-2.5 py-1 rounded-lg font-medium transition-colors whitespace-nowrap capitalize ${
                    statusFilter === st
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {st.replace('_', ' ')}
                </button>
              ))}
            </div>
          </div>

          {/* Thread Cards List */}
          <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 max-h-[580px]">
            {loading ? (
              <div className="p-8 text-center">
                <LoadingSpinner text="Loading discrepancy threads..." />
              </div>
            ) : threads.length === 0 ? (
              <div className="p-8 text-center">
                <EmptyState
                  icon={HelpCircle}
                  title="No Discrepancy Threads"
                  message={
                    statusFilter !== 'all'
                      ? `No discussions found under the "${statusFilter}" filter.`
                      : 'You do not have any active attendance doubts or discussions. Click "Raise Attendance Doubt" to start one.'
                  }
                />
              </div>
            ) : (
              threads.map((thread) => {
                const isSelected = activeThread?._id === thread._id;
                const hasUnread = thread.unreadCount > 0;

                return (
                  <button
                    key={thread._id}
                    onClick={() => selectThread(thread._id)}
                    className={`w-full p-4 text-left transition-colors flex items-start gap-3 relative ${
                      isSelected
                        ? 'bg-indigo-50/60 dark:bg-indigo-950/30'
                        : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    {/* Unread dot */}
                    {hasUnread && (
                      <span className="absolute top-4 left-2 w-2 h-2 rounded-full bg-indigo-600 shadow-sm" />
                    )}

                    {/* Avatar Icon */}
                    <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0 text-slate-600 dark:text-slate-300 font-bold text-xs border border-slate-200/60 dark:border-slate-700 mt-0.5">
                      {thread.student?.name ? thread.student.name.charAt(0).toUpperCase() : 'U'}
                    </div>

                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {thread.title}
                        </span>
                        <span className="text-[10px] text-slate-400 shrink-0 font-medium">
                          {formatTime(thread.lastMessageAt || thread.updatedAt)}
                        </span>
                      </div>

                      {/* Participant tags & Subject */}
                      <div className="flex items-center gap-1.5 flex-wrap text-[11px] text-slate-500">
                        {thread.subject && (
                          <span className="font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                            {thread.subject.code}
                          </span>
                        )}
                        <span>•</span>
                        <span className="truncate">
                          {user.role === 'student'
                            ? `Faculty: ${thread.teacher?.name || 'Administrator'}`
                            : `Student: ${thread.student?.name} (${thread.student?.rollNo || 'N/A'})`}
                        </span>
                      </div>

                      {/* Snippet */}
                      <p className="text-xs text-slate-400 truncate">
                        {thread.latestMessage?.content || 'No messages'}
                      </p>

                      {/* Badges */}
                      <div className="flex items-center gap-1.5 pt-1">
                        <Badge variant={STATUS_VARIANTS[thread.status] || 'neutral'} size="xs">
                          {thread.status.replace('_', ' ')}
                        </Badge>
                        <Badge variant={CATEGORY_COLORS[thread.category] || 'neutral'} size="xs">
                          {CATEGORY_LABELS[thread.category] || 'Discrepancy'}
                        </Badge>
                        {hasUnread && (
                          <Badge variant="indigo" size="xs">
                            {thread.unreadCount} New
                          </Badge>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* =========================================================================
            RIGHT COLUMN: CONVERSATION PANE (7 cols on lg)
            ========================================================================= */}
        <div className={`lg:col-span-7 flex flex-col bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden ${!activeThread ? 'hidden lg:flex' : 'flex'}`}>
          {!activeThread ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-400">
              <MessageSquare className="w-12 h-12 stroke-1 text-slate-300 dark:text-slate-700 mb-3" />
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">
                No Discrepancy Thread Selected
              </h3>
              <p className="text-xs max-w-sm mt-1">
                Select an attendance discrepancy discussion from the left or create a new inquiry to communicate directly with faculty or admins.
              </p>
              <Button
                variant="primary"
                size="sm"
                icon={Plus}
                className="mt-4"
                onClick={() => {
                  loadRecipients();
                  setComposeModalOpen(true);
                }}
              >
                Raise New Doubt
              </Button>
            </div>
          ) : (
            <>
              {/* Active Thread Header */}
              <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/40 dark:bg-slate-800/20">
                <div className="flex items-start gap-3">
                  <button
                    onClick={() => setActiveThread(null)}
                    className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                        {activeThread.title}
                      </h3>
                      <Badge variant={STATUS_VARIANTS[activeThread.status] || 'neutral'} size="xs">
                        {activeThread.status.toUpperCase()}
                      </Badge>
                      <Badge variant="indigo" size="xs">
                        {CATEGORY_LABELS[activeThread.category] || 'Discrepancy'}
                      </Badge>
                    </div>

                    {/* Metadata line */}
                    <div className="flex items-center gap-2 flex-wrap text-xs text-slate-500 mt-1">
                      <span>
                        Student: <strong className="text-slate-800 dark:text-slate-200">{activeThread.student?.name}</strong> ({activeThread.student?.rollNo})
                      </span>
                      {activeThread.subject && (
                        <>
                          <span>•</span>
                          <span>Course: <strong className="font-mono text-indigo-600 dark:text-indigo-400">{activeThread.subject.code}</strong> - {activeThread.subject.name}</span>
                        </>
                      )}
                      {activeThread.sessionDate && (
                        <>
                          <span>•</span>
                          <span>Date in Dispute: <strong>{new Date(activeThread.sessionDate).toLocaleDateString()}</strong> (Period {activeThread.period || 1})</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Status Update / Resolution Actions */}
                <div className="flex items-center gap-2 shrink-0">
                  {user.role !== 'student' ? (
                    <Button
                      variant={activeThread.status === 'resolved' ? 'secondary' : 'success'}
                      size="sm"
                      icon={CheckCircle2}
                      onClick={() => {
                        setTargetStatus(activeThread.status === 'resolved' ? 'in_progress' : 'resolved');
                        setStatusModalOpen(true);
                      }}
                    >
                      {activeThread.status === 'resolved' ? 'Reopen Thread' : 'Mark Resolved'}
                    </Button>
                  ) : activeThread.status === 'resolved' ? (
                    <Badge variant="success" size="sm">
                      <Check className="w-3.5 h-3.5 mr-1" />
                      Resolved
                    </Badge>
                  ) : (
                    <Button
                      variant="secondary"
                      size="sm"
                      icon={CheckCircle2}
                      onClick={() => {
                        setTargetStatus('closed');
                        setStatusModalOpen(true);
                      }}
                    >
                      Close Query
                    </Button>
                  )}
                </div>
              </div>

              {/* Chat Thread Messages Box */}
              <div className="flex-1 p-4 overflow-y-auto space-y-3.5 max-h-[440px] bg-white dark:bg-slate-900">
                {activeThread.messages?.map((msg, idx) => {
                  const isMe = msg.sender?._id === user._id || msg.sender === user._id;
                  const isSystemNotice = msg.content.startsWith('[Notice:');

                  if (isSystemNotice) {
                    return (
                      <div key={idx} className="my-2 text-center">
                        <span className="inline-block px-3 py-1 rounded-full text-[11px] bg-slate-100 dark:bg-slate-800 text-slate-500 border border-slate-200 dark:border-slate-700">
                          {msg.content}
                        </span>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={idx}
                      className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                    >
                      <div className="flex items-center gap-1.5 mb-1 px-1">
                        <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                          {msg.senderName}
                        </span>
                        <Badge
                          variant={
                            msg.senderRole === 'admin'
                              ? 'indigo'
                              : msg.senderRole === 'teacher'
                              ? 'success'
                              : 'neutral'
                          }
                          size="xs"
                        >
                          {msg.senderRole.toUpperCase()}
                        </Badge>
                        <span className="text-[10px] text-slate-400">
                          {formatTime(msg.createdAt)}
                        </span>
                      </div>

                      <div
                        className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-xs leading-relaxed shadow-sm ${
                          isMe
                            ? 'bg-indigo-600 text-white rounded-tr-none'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white rounded-tl-none border border-slate-200/60 dark:border-slate-700'
                        }`}
                      >
                        <p className="whitespace-pre-wrap">{msg.content}</p>
                      </div>
                    </div>
                  );
                })}
                <div ref={messagesEndRef} />
              </div>

              {/* Chat Reply Composer */}
              <div className="p-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40">
                <form onSubmit={handleSendReply} className="flex items-end gap-2">
                  <textarea
                    rows={2}
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                        handleSendReply(e);
                      }
                    }}
                    placeholder={`Reply to this discrepancy discussion as ${user.name}... (Press Ctrl+Enter to send)`}
                    className="flex-1 p-2.5 rounded-xl text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 resize-none"
                  />
                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    icon={Send}
                    isLoading={sendingReply}
                    disabled={!replyText.trim()}
                    className="h-10 px-4"
                  >
                    Send
                  </Button>
                </form>
              </div>
            </>
          )}
        </div>
      </div>

      {/* =========================================================================
          MODAL: RAISE ATTENDANCE DOUBT / COMPOSE MESSAGE
          ========================================================================= */}
      <Modal
        isOpen={composeModalOpen}
        onClose={() => setComposeModalOpen(false)}
        title={user.role === 'student' ? 'Raise Attendance Discrepancy Doubt' : 'Send Attendance Discrepancy Message'}
      >
        <form onSubmit={handleCreateDoubt} className="space-y-4">
          {/* Recipient Selection */}
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Send Message To <span className="text-rose-500">*</span>
            </label>
            <select
              value={composeForm.recipientId}
              onChange={(e) => {
                const recId = e.target.value;
                setComposeForm((prev) => ({
                  ...prev,
                  recipientId: recId,
                  studentId: user.role === 'teacher' ? recId : prev.studentId
                }));
              }}
              required
              className="w-full p-2.5 rounded-xl text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="">Select Recipient...</option>

              {/* If student: list assigned faculty and administrators */}
              {user.role === 'student' && (
                <>
                  <optgroup label="Assigned Course Teachers">
                    {recipientsData.teachers.map((t) => (
                      <option key={t._id} value={t._id}>
                        {t.name} ({t.courseCode} - {t.courseName})
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="Academic Administration">
                    {recipientsData.admins.map((a) => (
                      <option key={a._id} value={a._id}>
                        {a.name} (College Administrator)
                      </option>
                    ))}
                  </optgroup>
                </>
              )}

              {/* If teacher: list enrolled students and administrators */}
              {user.role === 'teacher' && (
                <>
                  <optgroup label="Enrolled Students">
                    {recipientsData.students.map((st) => (
                      <option key={st._id} value={st._id}>
                        {st.name} ({st.rollNo} • Sem {st.semester})
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="College Administration">
                    {recipientsData.admins.map((a) => (
                      <option key={a._id} value={a._id}>
                        {a.name} (Administrator)
                      </option>
                    ))}
                  </optgroup>
                </>
              )}

              {/* If admin: list all teachers and students */}
              {user.role === 'admin' && (
                <>
                  <optgroup label="Faculty Teachers">
                    {recipientsData.teachers.map((t) => (
                      <option key={t._id} value={t._id}>
                        {t.name} (Faculty - {t.department})
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="Students">
                    {recipientsData.students.map((st) => (
                      <option key={st._id} value={st._id}>
                        {st.name} ({st.rollNo} • Sem {st.semester})
                      </option>
                    ))}
                  </optgroup>
                </>
              )}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Subject Dropdown */}
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Related Course Subject
              </label>
              <select
                value={composeForm.subjectId}
                onChange={(e) => setComposeForm({ ...composeForm, subjectId: e.target.value })}
                className="w-full p-2.5 rounded-xl text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              >
                <option value="">Select Course Subject...</option>
                {recipientsData.subjects.map((sub) => (
                  <option key={sub._id} value={sub._id}>
                    {sub.code} - {sub.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Discrepancy Category */}
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Discrepancy Category
              </label>
              <select
                value={composeForm.category}
                onChange={(e) => setComposeForm({ ...composeForm, category: e.target.value })}
                className="w-full p-2.5 rounded-xl text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              >
                <option value="marked_absent_was_present">Marked Absent While Present</option>
                <option value="medical_leave">Medical Leave / Sick Certificate</option>
                <option value="duty_leave_od">On Duty (OD) / College Event</option>
                <option value="late_entry">Late Entry Recorded As Absent</option>
                <option value="session_timing_error">Incorrect Session / Period Logged</option>
                <option value="general_query">General Attendance Query</option>
                <option value="other">Other Discrepancy</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Disputed Session Date */}
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Disputed Lecture Date
              </label>
              <input
                type="date"
                value={composeForm.sessionDate}
                onChange={(e) => setComposeForm({ ...composeForm, sessionDate: e.target.value })}
                className="w-full p-2.5 rounded-xl text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            {/* Period Number */}
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Period / Lecture #
              </label>
              <input
                type="number"
                min="1"
                max="12"
                value={composeForm.period}
                onChange={(e) => setComposeForm({ ...composeForm, period: e.target.value })}
                className="w-full p-2.5 rounded-xl text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
          </div>

          {/* Title */}
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Discrepancy Summary / Title <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={composeForm.title}
              onChange={(e) => setComposeForm({ ...composeForm, title: e.target.value })}
              placeholder="e.g., Marked absent for Lecture 2 on Nov 24 despite being present"
              className="w-full p-2.5 rounded-xl text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          {/* Initial Message Content */}
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Detailed Explanation / Doubt Message <span className="text-rose-500">*</span>
            </label>
            <textarea
              required
              rows={4}
              value={composeForm.message}
              onChange={(e) => setComposeForm({ ...composeForm, message: e.target.value })}
              placeholder="Explain the attendance discrepancy in detail. Mention roll number, topic discussed, seat row, medical reasons or supporting evidence..."
              className="w-full p-2.5 rounded-xl text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 resize-none"
            />
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setComposeModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              icon={Send}
              isLoading={submittingDoubt}
            >
              Submit Discrepancy Doubt
            </Button>
          </div>
        </form>
      </Modal>

      {/* =========================================================================
          MODAL: RESOLVE / UPDATE STATUS
          ========================================================================= */}
      <Modal
        isOpen={statusModalOpen}
        onClose={() => setStatusModalOpen(false)}
        title={`Update Discrepancy Status: ${targetStatus.toUpperCase()}`}
      >
        <form onSubmit={handleUpdateStatus} className="space-y-4">
          <p className="text-xs text-slate-500">
            {targetStatus === 'resolved'
              ? 'Marking this discrepancy as Resolved indicates that the attendance doubt has been reviewed and verified or updated.'
              : targetStatus === 'closed'
              ? 'Closing this query marks it as completed.'
              : 'Reopening this discrepancy moves it back to Active In-Progress state.'}
          </p>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Resolution Note / Faculty Remark (Optional)
            </label>
            <textarea
              rows={3}
              value={resolutionNote}
              onChange={(e) => setResolutionNote(e.target.value)}
              placeholder="e.g., Verified classroom attendance log; attendance status updated to Present. Discrepancy resolved."
              className="w-full p-2.5 rounded-xl text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 resize-none"
            />
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setStatusModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant={targetStatus === 'resolved' ? 'success' : 'primary'}
              size="sm"
              isLoading={updatingStatus}
            >
              Confirm {targetStatus.toUpperCase()}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
