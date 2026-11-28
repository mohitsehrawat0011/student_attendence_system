import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Button, Badge } from '../components/UI';
import {
  Lock,
  Mail,
  Eye,
  EyeOff,
  ShieldCheck,
  GraduationCap,
  BookOpen,
  ArrowRight,
  Sun,
  Moon,
  CheckCircle2,
  AlertCircle,
  Building2,
  Hash,
  Layers,
  Sparkles
} from 'lucide-react';

export const LoginPage = ({ initialMode = 'signin' }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { login, register, theme, toggleTheme } = useAuth();

  // Mode: 'signin' or 'signup'
  const [mode, setMode] = useState(
    location.pathname === '/signup' || location.pathname === '/register' || initialMode === 'signup'
      ? 'signup'
      : 'signin'
  );

  // Selected Role: 'admin' | 'teacher' | 'student'
  const [selectedRole, setSelectedRole] = useState('student');

  // Form Fields
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rollNo, setRollNo] = useState('');
  const [department, setDepartment] = useState('Computer Science');
  const [semester, setSemester] = useState(3);
  const [adminCode, setAdminCode] = useState('');

  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Synchronize mode when route path changes
  useEffect(() => {
    if (location.pathname === '/signup' || location.pathname === '/register') {
      setMode('signup');
    } else if (location.pathname === '/login' || location.pathname === '/signin') {
      setMode('signin');
    }
  }, [location.pathname]);

  const switchMode = (newMode) => {
    setMode(newMode);
    setError('');
    setSuccessMsg('');
    if (newMode === 'signup') {
      navigate('/signup', { replace: true });
    } else {
      navigate('/login', { replace: true });
    }
  };

  const handleRoleSelect = (role) => {
    setSelectedRole(role);
    setError('');
    // Adapt default department based on role
    if (role === 'admin') {
      setDepartment('Academic Administration');
    } else {
      setDepartment('Computer Science');
    }
  };

  // Demo auto-fill helpers
  const fillDemoCredentials = (roleVariant) => {
    setError('');
    setSuccessMsg('');
    if (roleVariant === 'admin') {
      setSelectedRole('admin');
      setEmail('admin@smartattend.edu');
      setPassword('Password@123');
    } else if (roleVariant === 'teacher-alan') {
      setSelectedRole('teacher');
      setEmail('prof.alan@smartattend.edu');
      setPassword('Password@123');
    } else if (roleVariant === 'teacher-grace') {
      setSelectedRole('teacher');
      setEmail('dr.grace@smartattend.edu');
      setPassword('Password@123');
    } else if (roleVariant === 'student-alice') {
      setSelectedRole('student');
      setEmail('alice.smith@smartattend.edu');
      setPassword('Password@123');
    } else if (roleVariant === 'student-charlie') {
      setSelectedRole('student');
      setEmail('charlie.davis@smartattend.edu');
      setPassword('Password@123');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    if (mode === 'signin') {
      if (!email || !password) {
        setError('Please enter both email and password.');
        return;
      }

      try {
        setLoading(true);
        const loggedUser = await login(email, password);

        // Friendly role notification if user selected a different role tab
        if (loggedUser.role !== selectedRole) {
          console.info(`User authenticated as ${loggedUser.role} (selected tab was ${selectedRole})`);
        }

        if (loggedUser.role === 'admin') {
          navigate('/admin');
        } else if (loggedUser.role === 'teacher') {
          navigate('/teacher');
        } else if (loggedUser.role === 'student') {
          navigate('/student');
        } else {
          navigate('/');
        }
      } catch (err) {
        setError(err.response?.data?.message || 'Invalid credentials. Please verify your details.');
      } finally {
        setLoading(false);
      }
    } else {
      // Sign Up Flow
      if (!name || !email || !password) {
        setError('Please fill in all required fields (Name, Email, Password).');
        return;
      }

      if (selectedRole === 'student' && !rollNo) {
        setError('Please provide your student Roll Number.');
        return;
      }

      try {
        setLoading(true);
        const payload = {
          name,
          email,
          password,
          role: selectedRole,
          department,
          semester: Number(semester)
        };

        if (selectedRole === 'student') {
          payload.rollNo = rollNo;
        }

        const registeredUser = await register(payload);
        setSuccessMsg(`Welcome to SmartAttend, ${registeredUser.name}!`);

        setTimeout(() => {
          if (registeredUser.role === 'admin') {
            navigate('/admin');
          } else if (registeredUser.role === 'teacher') {
            navigate('/teacher');
          } else if (registeredUser.role === 'student') {
            navigate('/student');
          } else {
            navigate('/');
          }
        }, 600);
      } catch (err) {
        setError(err.response?.data?.message || 'Registration failed. Please try again.');
      } finally {
        setLoading(false);
      }
    }
  };

  const roles = [
    {
      id: 'admin',
      title: 'Admin',
      subtitle: 'System & Curriculum',
      icon: ShieldCheck,
      color: 'indigo'
    },
    {
      id: 'teacher',
      title: 'Teacher',
      subtitle: 'Faculty & Attendance',
      icon: BookOpen,
      color: 'violet'
    },
    {
      id: 'student',
      title: 'Student',
      subtitle: 'Roster & Analytics',
      icon: GraduationCap,
      color: 'emerald'
    }
  ];

  return (
    <div className="min-h-screen flex flex-col justify-center items-center px-4 py-8 sm:py-12 bg-slate-50 dark:bg-slate-950 transition-colors relative selection:bg-indigo-500 selection:text-white">
      {/* Top Controls: Dark Mode Toggle */}
      <div className="absolute top-4 right-4 sm:top-6 sm:right-6 flex items-center gap-2 z-10">
        <button
          onClick={toggleTheme}
          className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 shadow-sm transition-all"
          title="Toggle Dark / Light Theme"
          aria-label="Toggle Theme"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-600" />}
        </button>
      </div>

      <div className="w-full max-w-lg space-y-6">
        {/* Brand Header */}
        <div className="text-center">
          <div className="inline-flex items-center justify-center gap-2 mb-2">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-indigo-600 to-violet-600 flex items-center justify-center text-white font-extrabold text-xl shadow-lg shadow-indigo-500/25">
              S
            </div>
            <span className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              SmartAttend
            </span>
          </div>
          <p className="text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400">
            Smart Attendance. Better Academic Management.
          </p>
        </div>

        {/* Main Card */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-xl shadow-slate-200/50 dark:shadow-none border border-slate-200/80 dark:border-slate-800 overflow-hidden">
          {/* Top Switcher Tabs: Sign In / Sign Up */}
          <div className="grid grid-cols-2 p-1.5 bg-slate-100/80 dark:bg-slate-800/60 border-b border-slate-200/70 dark:border-slate-800 text-xs font-semibold">
            <button
              type="button"
              onClick={() => switchMode('signin')}
              className={`py-2.5 rounded-xl transition-all flex items-center justify-center gap-2 ${
                mode === 'signin'
                  ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <CheckCircle2 className={`w-3.5 h-3.5 ${mode === 'signin' ? 'opacity-100' : 'opacity-0'}`} />
              <span>Sign In</span>
            </button>
            <button
              type="button"
              onClick={() => switchMode('signup')}
              className={`py-2.5 rounded-xl transition-all flex items-center justify-center gap-2 ${
                mode === 'signup'
                  ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <Sparkles className={`w-3.5 h-3.5 ${mode === 'signup' ? 'opacity-100' : 'opacity-0'}`} />
              <span>Create Account</span>
            </button>
          </div>

          <div className="p-6 sm:p-8 space-y-6">
            {/* 3 ROLES SELECTOR CARDS */}
            <div>
              <div className="flex items-center justify-between mb-2.5">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Select Your Role
                </label>
                <span className="text-[11px] font-medium text-indigo-600 dark:text-indigo-400 capitalize">
                  {selectedRole === 'admin' && 'System Administrator'}
                  {selectedRole === 'teacher' && 'Academic Faculty'}
                  {selectedRole === 'student' && 'Enrolled Student'}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                {roles.map((r) => {
                  const Icon = r.icon;
                  const isSelected = selectedRole === r.id;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => handleRoleSelect(r.id)}
                      className={`relative p-3 rounded-xl border text-left transition-all flex flex-col items-center justify-center text-center gap-1.5 focus:outline-none ${
                        isSelected
                          ? 'border-indigo-600 dark:border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/40 text-indigo-950 dark:text-indigo-200 ring-2 ring-indigo-500/30 shadow-sm'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-800/40 text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors ${
                          isSelected
                            ? 'bg-indigo-600 text-white shadow-sm'
                            : 'bg-white dark:bg-slate-700 text-slate-500 dark:text-slate-300 border border-slate-200 dark:border-slate-600'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="w-full">
                        <div className="text-xs font-bold leading-tight truncate">{r.title}</div>
                        <div className="text-[10px] text-slate-400 dark:text-slate-400 truncate mt-0.5">
                          {r.subtitle}
                        </div>
                      </div>
                      {isSelected && (
                        <div className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-indigo-600 dark:bg-indigo-400 ring-4 ring-indigo-100 dark:ring-indigo-950" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Error & Success Banners */}
            {error && (
              <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900/50 text-rose-700 dark:text-rose-300 text-xs font-medium flex items-center gap-2.5 animate-fadeIn">
                <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {successMsg && (
              <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900/50 text-emerald-700 dark:text-emerald-300 text-xs font-medium flex items-center gap-2.5 animate-fadeIn">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}

            {/* FORM */}
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Sign Up Name Field */}
              {mode === 'signup' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Full Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={
                      selectedRole === 'admin'
                        ? 'Dr. Sarah Jenkins'
                        : selectedRole === 'teacher'
                        ? 'Prof. Alan Turing'
                        : 'Mohit Sehrawat'
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                  />
                </div>
              )}

              {/* Email Field */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Institutional Email <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <Mail className="h-4 w-4" />
                  </div>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={
                      selectedRole === 'admin'
                        ? 'admin@smartattend.edu'
                        : selectedRole === 'teacher'
                        ? 'faculty@smartattend.edu'
                        : 'student@smartattend.edu'
                    }
                    className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                  />
                </div>
              </div>

              {/* Password Field */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Password <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <Lock className="h-4 w-4" />
                  </div>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-9 pr-10 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {/* SIGN UP: ROLE SPECIFIC FIELDS */}
              {mode === 'signup' && (
                <>
                  {/* Student Specific Fields */}
                  {selectedRole === 'student' && (
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          Roll Number <span className="text-rose-500">*</span>
                        </label>
                        <div className="relative">
                          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                            <Hash className="h-3.5 w-3.5" />
                          </div>
                          <input
                            type="text"
                            required
                            value={rollNo}
                            onChange={(e) => setRollNo(e.target.value.toUpperCase())}
                            placeholder="CS2024-025"
                            className="w-full pl-8 pr-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          Semester
                        </label>
                        <select
                          value={semester}
                          onChange={(e) => setSemester(Number(e.target.value))}
                          className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        >
                          {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                            <option key={s} value={s}>
                              Semester {s}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  )}

                  {/* Department Field (Common across roles) */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Academic Department
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                        <Building2 className="h-4 w-4" />
                      </div>
                      <input
                        type="text"
                        value={department}
                        onChange={(e) => setDepartment(e.target.value)}
                        placeholder="e.g. Computer Science & Engineering"
                        className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                  </div>
                </>
              )}

              {/* Submit Button */}
              <Button
                type="submit"
                variant="primary"
                size="lg"
                isLoading={loading}
                className="w-full justify-center shadow-md shadow-indigo-600/20 mt-2"
              >
                {mode === 'signin'
                  ? `Sign In as ${
                      selectedRole === 'admin'
                        ? 'Administrator'
                        : selectedRole === 'teacher'
                        ? 'Teacher'
                        : 'Student'
                    }`
                  : `Create ${
                      selectedRole === 'admin'
                        ? 'Admin'
                        : selectedRole === 'teacher'
                        ? 'Teacher'
                        : 'Student'
                    } Account`}
                <ArrowRight className="w-4 h-4 ml-1.5" />
              </Button>
            </form>

            {/* Quick Demo Accounts on Sign In */}
            {mode === 'signin' && (
              <div className="pt-5 border-t border-slate-100 dark:border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Quick Demo Credentials
                  </span>
                  <span className="text-[11px] text-slate-400">Click to fill</span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => fillDemoCredentials('admin')}
                    className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-indigo-400 hover:bg-indigo-50/50 dark:hover:bg-slate-800 text-left transition-all group"
                  >
                    <div className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 group-hover:underline">
                      Admin
                    </div>
                    <div className="text-[10px] text-slate-400 truncate">admin@smartattend.edu</div>
                  </button>

                  <button
                    type="button"
                    onClick={() => fillDemoCredentials('teacher-alan')}
                    className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-violet-400 hover:bg-violet-50/50 dark:hover:bg-slate-800 text-left transition-all group"
                  >
                    <div className="text-[11px] font-bold text-violet-600 dark:text-violet-400 group-hover:underline">
                      Teacher (Alan)
                    </div>
                    <div className="text-[10px] text-slate-400 truncate">prof.alan@smartattend.edu</div>
                  </button>

                  <button
                    type="button"
                    onClick={() => fillDemoCredentials('student-alice')}
                    className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-emerald-400 hover:bg-emerald-50/50 dark:hover:bg-slate-800 text-left transition-all group"
                  >
                    <div className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 group-hover:underline">
                      Student (Alice ~95%)
                    </div>
                    <div className="text-[10px] text-slate-400 truncate">alice.smith@smartattend...</div>
                  </button>

                  <button
                    type="button"
                    onClick={() => fillDemoCredentials('student-charlie')}
                    className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-amber-400 hover:bg-amber-50/50 dark:hover:bg-slate-800 text-left transition-all group"
                  >
                    <div className="text-[11px] font-bold text-amber-600 dark:text-amber-400 group-hover:underline">
                      Student (Charlie &lt;75%)
                    </div>
                    <div className="text-[10px] text-slate-400 truncate">charlie.davis@smartattend...</div>
                  </button>
                </div>
              </div>
            )}

            {/* Bottom Toggle Prompt */}
            <div className="text-center text-xs text-slate-500 dark:text-slate-400 pt-2">
              {mode === 'signin' ? (
                <p>
                  Need a new account?{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('signup')}
                    className="font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                  >
                    Sign up for SmartAttend
                  </button>
                </p>
              ) : (
                <p>
                  Already have an account?{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('signin')}
                    className="font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                  >
                    Sign in to your account
                  </button>
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Security & Architecture Footer */}
        <div className="flex items-center justify-center gap-2 text-xs text-slate-400">
          <ShieldCheck className="w-4 h-4 text-emerald-500" />
          <span>Role-Based Access Control • JWT Secured • MongoDB Atlas</span>
        </div>
      </div>
    </div>
  );
};

export const SignupPage = () => <LoginPage initialMode="signup" />;
export default LoginPage;
