import React, { useState, useEffect } from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { discrepancyAPI } from '../services/api';
import {
  LayoutDashboard,
  Users,
  GraduationCap,
  BookOpen,
  UserCheck,
  CalendarCheck,
  FileBarChart,
  AlertTriangle,
  LogOut,
  Moon,
  Sun,
  Menu,
  X,
  ChevronDown,
  ShieldCheck,
  CheckCircle2,
  Clock,
  Calendar,
  MessageSquare,
  User as UserIcon
} from 'lucide-react';
import { Badge } from './UI';

export const Layout = ({ children }) => {
  const { user, logout, theme, toggleTheme } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const [unreadDoubtsCount, setUnreadDoubtsCount] = useState(0);

  useEffect(() => {
    const fetchUnread = async () => {
      try {
        const res = await discrepancyAPI.getSummary();
        setUnreadDoubtsCount(res.data.data?.unreadCount || 0);
      } catch (err) {
        // Silent catch for initial load
      }
    };
    fetchUnread();
    const interval = setInterval(fetchUnread, 30000); // Poll summary every 30s
    return () => clearInterval(interval);
  }, [location.pathname]);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  // Define nav links by role
  const getNavLinks = () => {
    if (user?.role === 'admin') {
      return [
        { name: 'Overview', to: '/admin', icon: LayoutDashboard },
        { name: 'Students', to: '/admin/students', icon: GraduationCap },
        { name: 'Teachers', to: '/admin/teachers', icon: Users },
        { name: 'Subjects', to: '/admin/subjects', icon: BookOpen },
        { name: 'Enrollments', to: '/admin/enrollments', icon: UserCheck },
        { name: 'Class Sessions', to: '/admin/sessions', icon: CalendarCheck },
        { name: 'Reports & CSV', to: '/admin/reports', icon: FileBarChart },
        { name: 'Shortage Alerts', to: '/admin/alerts', icon: AlertTriangle },
        { name: 'Discrepancy Doubts', to: '/admin/messages', icon: MessageSquare, badge: unreadDoubtsCount }
      ];
    } else if (user?.role === 'teacher') {
      return [
        { name: 'Dashboard', to: '/teacher', icon: LayoutDashboard },
        { name: 'My Subjects', to: '/teacher/subjects', icon: BookOpen },
        { name: 'Mark Attendance', to: '/teacher/mark', icon: CalendarCheck },
        { name: 'Class Sessions', to: '/teacher/sessions', icon: Clock },
        { name: 'Subject Reports', to: '/teacher/reports', icon: FileBarChart },
        { name: 'Attendance Doubts', to: '/teacher/messages', icon: MessageSquare, badge: unreadDoubtsCount }
      ];
    } else if (user?.role === 'student') {
      return [
        { name: 'Dashboard', to: '/student', icon: LayoutDashboard },
        { name: 'My Attendance', to: '/student/attendance', icon: CalendarCheck },
        { name: 'Attendance Calendar', to: '/student/calendar', icon: Calendar },
        { name: 'Shortage Alerts', to: '/student/alerts', icon: AlertTriangle },
        { name: 'Attendance Doubts', to: '/student/messages', icon: MessageSquare, badge: unreadDoubtsCount }
      ];
    }
    return [];
  };

  const navLinks = getNavLinks();

  const roleBadgeVariants = {
    admin: 'indigo',
    teacher: 'success',
    student: 'neutral'
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100">
      {/* Mobile Header */}
      <header className="md:hidden flex items-center justify-between px-4 py-3 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 z-40">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white font-bold text-lg shadow-sm">
            S
          </div>
          <div>
            <h1 className="text-base font-bold tracking-tight text-slate-900 dark:text-white">SmartAttend</h1>
            <p className="text-[10px] text-slate-400 font-medium">Academic Portal</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={toggleTheme}
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Toggle theme"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-600" />}
          </button>
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {/* Sidebar for Desktop & Mobile Overlay */}
      <aside
        className={`fixed md:sticky top-0 left-0 z-50 md:z-30 h-full w-64 bg-white dark:bg-slate-900 border-r border-slate-200/80 dark:border-slate-800 flex flex-col transition-transform duration-200 ease-in-out ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
        }`}
        style={{ maxHeight: '100vh' }}
      >
        {/* Brand Header */}
        <div className="p-5 border-b border-slate-100 dark:border-slate-800/80 hidden md:flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-indigo-600 to-indigo-500 flex items-center justify-center text-white font-extrabold text-xl shadow-md shadow-indigo-500/20">
              S
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight text-slate-900 dark:text-white leading-none">
                SmartAttend
              </h1>
              <p className="text-[11px] text-slate-400 font-medium mt-1">Smart Academic Management</p>
            </div>
          </div>
        </div>

        {/* User Card */}
        <div className="p-4 mx-3 my-2 bg-slate-50/80 dark:bg-slate-800/50 rounded-xl border border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-indigo-100 dark:bg-indigo-950/80 text-indigo-700 dark:text-indigo-300 font-semibold flex items-center justify-center text-sm border border-indigo-200 dark:border-indigo-800">
              {user?.name ? user.name.charAt(0).toUpperCase() : 'U'}
            </div>
            <div className="overflow-hidden flex-1">
              <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">{user?.name}</p>
              <div className="flex items-center gap-1.5 mt-0.5">
                <Badge variant={roleBadgeVariants[user?.role] || 'neutral'} size="xs">
                  {user?.role?.toUpperCase()}
                </Badge>
                {user?.rollNo && <span className="text-[11px] text-slate-400 font-mono">{user.rollNo}</span>}
              </div>
            </div>
          </div>
        </div>

        {/* Nav Links */}
        <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
          {navLinks.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname === item.to;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileMenuOpen(false)}
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-xs font-medium transition-all ${
                  isActive
                    ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300 font-semibold shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/70 dark:text-slate-400 dark:hover:text-slate-200 dark:hover:bg-slate-800/60'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-400'}`} />
                <span className="flex-1">{item.name}</span>
                {item.badge > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-600 text-white shadow-sm leading-none shrink-0">
                    {item.badge}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Footer with theme toggle & logout */}
        <div className="p-3 border-t border-slate-100 dark:border-slate-800/80 space-y-1">
          <button
            onClick={toggleTheme}
            className="w-full flex items-center justify-between px-3.5 py-2 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800/60 transition-colors"
          >
            <span className="flex items-center gap-3">
              {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-500" />}
              <span>{theme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>
            </span>
            <span className="text-[10px] text-slate-400 uppercase tracking-wider">{theme}</span>
          </button>

          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3.5 py-2 rounded-lg text-xs font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/30 transition-colors"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Mobile backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-40 md:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-w-0 overflow-y-auto">
        {/* Desktop Header */}
        <header className="hidden md:flex items-center justify-between px-8 py-4 bg-white/70 dark:bg-slate-900/70 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 sticky top-0 z-20">
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-slate-400 capitalize">{user?.role} Portal</span>
            <span className="text-slate-300 dark:text-slate-700">/</span>
            <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
              {navLinks.find((l) => l.to === location.pathname)?.name || 'Dashboard'}
            </span>
          </div>

          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-100/80 dark:bg-slate-800 border border-slate-200/60 dark:border-slate-700 text-xs">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-slate-600 dark:text-slate-300 font-medium">Session Active</span>
            </div>

            <button
              onClick={toggleTheme}
              className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              title="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-600" />}
            </button>

            <button
              onClick={handleLogout}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:text-rose-600 hover:bg-rose-50 dark:text-slate-400 dark:hover:text-rose-400 dark:hover:bg-rose-950/40 transition-colors border border-transparent hover:border-rose-200 dark:hover:border-rose-800"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Logout</span>
            </button>
          </div>
        </header>

        {/* Page Content Body */}
        <div className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">{children}</div>
      </main>
    </div>
  );
};
