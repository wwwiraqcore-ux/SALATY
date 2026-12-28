/*
From Uiverse.io by JaydipPrajapati1910 - https://uiverse.io/JaydipPrajapati1910/bitter-octopus-23
MIT License, Copyright (c) JaydipPrajapati1910 (Jaydip Prajapati)
*/
import { useEffect, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Clock,
  Copy,
  Eye,
  EyeOff,
  RefreshCw,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import type { Language } from '../i18n/translations';
import {
  checkRegistrationStatus,
  fetchClientInfo,
  loginMember,
  requestMemberAccess,
  type AuthenticatedMember,
  type RequestAccessResponse,
} from '../services/authService';
import { GoogleSignInButton } from './GoogleSignInButton';

interface AuthGateViewProps {
  lang: Language;
  onGoogleSignIn: () => void;
  onMemberAuthenticated: (token: string, member: AuthenticatedMember) => void;
  onNotify: (msg: string) => void;
}

const PENDING_REQ_STORAGE_KEY = 'salaty_pending_reg_ref_v1';

interface SavedPendingRef {
  id: string;
  email: string;
  name: string;
  ip: string;
}

function readPendingRef(): SavedPendingRef | null {
  try {
    const raw = localStorage.getItem(PENDING_REQ_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedPendingRef>;
    if (parsed.id && parsed.email) {
      return {
        id: String(parsed.id),
        email: String(parsed.email),
        name: String(parsed.name || ''),
        ip: String(parsed.ip || ''),
      };
    }
    return null;
  } catch {
    return null;
  }
}

function writePendingRef(ref: SavedPendingRef | null): void {
  try {
    if (!ref) {
      localStorage.removeItem(PENDING_REQ_STORAGE_KEY);
    } else {
      localStorage.setItem(PENDING_REQ_STORAGE_KEY, JSON.stringify(ref));
    }
  } catch {
    // Ignore storage errors
  }
}

export function AuthGateView({
  lang,
  onGoogleSignIn,
  onMemberAuthenticated,
  onNotify,
}: AuthGateViewProps) {
  const [mode, setMode] = useState<'register' | 'login'>('register');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [detectedIp, setDetectedIp] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [submittedRequest, setSubmittedRequest] = useState<RequestAccessResponse | null>(null);
  const [savedPending, setSavedPending] = useState<SavedPendingRef | null>(readPendingRef);
  const [statusChecking, setStatusChecking] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');

  useEffect(() => {
    let active = true;
    fetchClientInfo()
      .then((info) => {
        if (!active) return;
        setDetectedIp(info.ip);
      })
      .catch(() => {
        // Ignore preview fetch failure
      });
    return () => {
      active = false;
    };
  }, []);

  const handleRegister = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setStatusMessage('');

    if (name.trim().length < 2) {
      setError(
        lang === 'ar' ? 'أدخل الاسم الكامل (حرفين على الأقل).' : 'Enter your name (at least 2 characters).',
      );
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
      setError(
        lang === 'ar' ? 'أدخل بريداً إلكترونياً صحيحاً.' : 'Enter a valid email address.',
      );
      return;
    }
    if (password.length < 6) {
      setError(
        lang === 'ar'
          ? 'كلمة المرور يجب أن تكون 6 أحرف على الأقل.'
          : 'Password must be at least 6 characters.',
      );
      return;
    }

    setSubmitting(true);
    try {
      const result = await requestMemberAccess({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        password,
      });

      const pendingRef: SavedPendingRef = {
        id: result.registration.id,
        email: result.registration.email,
        name: result.registration.name,
        ip: result.registration.ip,
      };
      writePendingRef(pendingRef);
      setSavedPending(pendingRef);
      setSubmittedRequest(result);
      onNotify(
        lang === 'ar'
          ? `تم إرسال طلبك (${result.registration.id}) إلى الإدارة تلقائياً.`
          : `Your request (${result.registration.id}) was submitted automatically.`,
      );
      setPassword('');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : lang === 'ar'
            ? 'تعذر إرسال الطلب.'
            : 'Could not submit request.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError(
        lang === 'ar'
          ? 'أدخل البريد الإلكتروني وكلمة المرور.'
          : 'Enter your email and password.',
      );
      return;
    }

    setSubmitting(true);
    try {
      const { token, member } = await loginMember({
        email: email.trim().toLowerCase(),
        password,
      });
      writePendingRef(null);
      setSavedPending(null);
      onMemberAuthenticated(token, member);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : lang === 'ar'
            ? 'تعذر تسجيل الدخول.'
            : 'Could not sign in.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCheckApproval = async () => {
    const ref = submittedRequest?.registration || savedPending;
    if (!ref) return;
    setStatusChecking(true);
    setStatusMessage('');
    try {
      const latest = await checkRegistrationStatus(ref.id, ref.email);
      if (latest.status === 'approved') {
        setStatusMessage(
          lang === 'ar'
            ? 'تمت الموافقة على حسابك! يمكنك الآن تسجيل الدخول باستخدام بريدك وكلمة المرور لفتح إدارة المتجر.'
            : 'Your account is approved! Sign in now with your email and password to access Store Management.',
        );
        setEmail(latest.email);
        setMode('login');
      } else if (latest.status === 'rejected') {
        setStatusMessage(
          lang === 'ar'
            ? 'تم رفض هذا الطلب. يمكنك تقديم طلب جديد بمعلوماتك.'
            : 'This request was rejected. You may submit a new request.',
        );
      } else {
        setStatusMessage(
          lang === 'ar'
            ? 'الحالة الحالية: قيد المراجعة لدى إدارة المتجر.'
            : 'Current status: Pending review by store administration.',
        );
      }
    } catch {
      setStatusMessage(
        lang === 'ar' ? 'تعذر التحقق من الحالة حالياً.' : 'Unable to check status right now.',
      );
    } finally {
      setStatusChecking(false);
    }
  };

  const copyToClipboard = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      onNotify(lang === 'ar' ? `تم نسخ ${label}.` : `Copied ${label}.`);
    } catch {
      onNotify(lang === 'ar' ? 'تعذر النسخ التلقائي.' : 'Could not copy automatically.');
    }
  };

  const activePending = submittedRequest?.registration || savedPending;

  return (
    <main className="max-w-[1200px] mx-auto px-4 md:px-6 py-6 md:py-10">
      <div className="max-w-lg mx-auto space-y-5 animate-enter">
        {/* Intro Heading */}
        <div className="text-center space-y-1.5">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#06071b] dark:text-[#e8f2f8]">
            {lang === 'ar' ? 'تسجيل الدخول وطلب الانضمام' : 'Sign In & Access Request'}
          </h1>
          <p className="text-sm text-[#3e405e] dark:text-[#9bb5c4] leading-relaxed">
            {lang === 'ar'
              ? 'إدارة المتجر متاحة للأعضاء المعتمدين فقط. يُرسل طلب التسجيل مع رقم ID وعنوان IP تلقائياً إلى إدارة المتجر للمراجعة والموافقة.'
              : 'Store Management is available to approved members only. Requests include a unique ID and IP sent automatically for approval.'}
          </p>
        </div>

        {/* Neumorphic Auth Panel */}
        <section className="uiverse-neumorphic-panel rounded-[32px] p-6 sm:p-7 space-y-5">
          {/* Mode Tabs */}
          <div
            role="tablist"
            className="grid grid-cols-2 gap-2 p-1.5 rounded-full bg-[#e2e6ee]/80 dark:bg-[#060f14]/80"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className={`h-10 rounded-full text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                mode === 'register'
                  ? 'btn-gradient'
                  : 'text-[#3e405e] dark:text-[#9bb5c4] hover:text-[#06071b] dark:hover:text-[#e8f2f8]'
              }`}
            >
              {lang === 'ar' ? 'طلب تسجيل جديد' : 'Request Account'}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`h-10 rounded-full text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                mode === 'login'
                  ? 'btn-gradient'
                  : 'text-[#3e405e] dark:text-[#9bb5c4] hover:text-[#06071b] dark:hover:text-[#e8f2f8]'
              }`}
            >
              {lang === 'ar' ? 'تسجيل الدخول' : 'Sign In'}
            </button>
          </div>

          {/* Submitted Request Confirmation Card (NO manual email button, NO admin email shown) */}
          {submittedRequest && mode === 'register' ? (
            <div className="space-y-4 animate-enter" data-testid="registration-submitted-card">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-6 h-6 text-[#333bd5] dark:text-[#96c8e0] shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <h2 className="font-display text-lg font-bold text-[#06071b] dark:text-[#e8f2f8]">
                    {lang === 'ar' ? 'تم استلام طلبك بنجاح' : 'Request Submitted'}
                  </h2>
                  <p className="text-xs text-[#3e405e] dark:text-[#9bb5c4] leading-relaxed">
                    {submittedRequest.autoEmailSent
                      ? lang === 'ar'
                        ? 'تم إرسال تفاصيل طلبك تلقائياً إلى إدارة المتجر للمراجعة. عند الموافقة يمكنك تسجيل الدخول مباشرة.'
                        : 'Your request details were sent automatically to store administration. Once approved, you can sign in right away.'
                      : lang === 'ar'
                        ? 'تم تسجيل طلبك وحفظه لدى إدارة المتجر تلقائياً للمراجعة والتفعيل.'
                        : 'Your request has been logged automatically for review and activation by store administration.'}
                  </p>
                </div>
              </div>

              <div className="rounded-[22px] p-4 bg-white/55 dark:bg-[#050d10]/65 border border-white/70 dark:border-[#96c8e0]/15 space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#5c5f80] dark:text-[#9bb5c4]">
                    {lang === 'ar' ? 'الاسم' : 'Name'}
                  </span>
                  <span className="font-semibold text-[#06071b] dark:text-[#e8f2f8]">
                    {submittedRequest.registration.name}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#5c5f80] dark:text-[#9bb5c4]">
                    {lang === 'ar' ? 'البريد' : 'Email'}
                  </span>
                  <span dir="ltr" className="font-mono text-[#06071b] dark:text-[#e8f2f8]">
                    {submittedRequest.registration.email}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#5c5f80] dark:text-[#9bb5c4]">
                    {lang === 'ar' ? 'المعرّف الخاص (ID)' : 'Assigned ID'}
                  </span>
                  <button
                    type="button"
                    onClick={() => copyToClipboard(submittedRequest.registration.id, 'ID')}
                    className="inline-flex items-center gap-1.5 font-mono font-bold text-[#333bd5] dark:text-[#96c8e0] cursor-pointer"
                  >
                    <span dir="ltr">{submittedRequest.registration.id}</span>
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#5c5f80] dark:text-[#9bb5c4]">
                    {lang === 'ar' ? 'عنوان IP' : 'IP Address'}
                  </span>
                  <span dir="ltr" className="font-mono text-[#06071b] dark:text-[#e8f2f8]">
                    {submittedRequest.registration.ip}
                  </span>
                </div>
              </div>

              <div className="flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={handleCheckApproval}
                  disabled={statusChecking}
                  className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-full btn-gradient text-sm font-semibold cursor-pointer transition-all"
                >
                  <RefreshCw className={`w-4 h-4 ${statusChecking ? 'animate-spin' : ''}`} />
                  <span>
                    {lang === 'ar' ? 'التحقق من حالة الموافقة' : 'Check Approval Status'}
                  </span>
                </button>
              </div>

              {statusMessage ? (
                <p className="text-xs text-center font-medium text-[#333bd5] dark:text-[#96c8e0]">
                  {statusMessage}
                </p>
              ) : null}

              <button
                type="button"
                onClick={() => {
                  setSubmittedRequest(null);
                  setName('');
                  setEmail('');
                }}
                className="w-full text-center text-xs text-[#5c5f80] dark:text-[#9bb5c4] hover:underline cursor-pointer"
              >
                {lang === 'ar' ? 'تقديم طلب لحساب آخر' : 'Submit a request for another account'}
              </button>
            </div>
          ) : (
            <form
              onSubmit={mode === 'register' ? handleRegister : handleLogin}
              className="space-y-5"
              noValidate
            >
              {mode === 'register' ? (
                <div className="space-y-1.5">
                  <label
                    htmlFor="auth-name"
                    className="block text-xs font-semibold text-[#3e405e] dark:text-[#9bb5c4] px-2"
                  >
                    {lang === 'ar' ? 'الاسم الكامل' : 'Username / Full Name'}
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    name="name"
                    autoComplete="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={lang === 'ar' ? 'اكتب اسمك الكامل' : 'Username'}
                    className="uiverse-neumorphic-input"
                  />
                </div>
              ) : null}

              <div className="space-y-1.5">
                <label
                  htmlFor="auth-email"
                  className="block text-xs font-semibold text-[#3e405e] dark:text-[#9bb5c4] px-2"
                >
                  {lang === 'ar' ? 'البريد الإلكتروني' : 'Email'}
                </label>
                <input
                  id="auth-email"
                  type="email"
                  name="email"
                  dir="ltr"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="uiverse-neumorphic-input"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="auth-password"
                  className="block text-xs font-semibold text-[#3e405e] dark:text-[#9bb5c4] px-2"
                >
                  {lang === 'ar' ? 'كلمة المرور' : 'Password'}
                </label>
                <div className="relative">
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    name="password"
                    dir="ltr"
                    autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="uiverse-neumorphic-input uiverse-neumorphic-input-pw"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={
                      showPassword
                        ? lang === 'ar'
                          ? 'إخفاء كلمة المرور'
                          : 'Hide password'
                        : lang === 'ar'
                          ? 'إظهار كلمة المرور'
                          : 'Show password'
                    }
                    className="absolute top-1/2 -translate-y-1/2 right-4 text-[#5c5f80] dark:text-[#9bb5c4] hover:text-[#06071b] dark:hover:text-[#e8f2f8] cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {detectedIp && mode === 'register' ? (
                <div className="flex items-center justify-between px-3 py-2 rounded-2xl bg-white/40 dark:bg-[#050d10]/50 text-[11px] text-[#3e405e] dark:text-[#9bb5c4]">
                  <span>
                    {lang === 'ar'
                      ? 'سيُربط الطلب برقم ID فريد وعنوان IP:'
                      : 'Request will be logged with unique ID & IP:'}
                  </span>
                  <span dir="ltr" className="font-mono font-semibold text-[#333bd5] dark:text-[#96c8e0]">
                    {detectedIp}
                  </span>
                </div>
              ) : null}

              {error ? (
                <p
                  role="alert"
                  className="text-xs font-medium text-[#991B1B] dark:text-[#FCA5A5] bg-[#FEE2E2]/80 dark:bg-[#7F1D1D]/40 px-4 py-2.5 rounded-2xl"
                >
                  {error}
                </p>
              ) : null}

              <button
                type="submit"
                disabled={submitting}
                data-testid={mode === 'register' ? 'auth-register-submit' : 'auth-login-submit'}
                className="w-full h-12 rounded-full btn-gradient text-sm font-semibold inline-flex items-center justify-center gap-2 active:scale-[0.985] disabled:opacity-60 cursor-pointer transition-all"
              >
                {mode === 'register' ? (
                  <>
                    <UserPlus className="w-4 h-4" />
                    <span>
                      {submitting
                        ? lang === 'ar'
                          ? 'جاري إرسال الطلب...'
                          : 'Submitting...'
                        : lang === 'ar'
                          ? 'إرسال طلب الموافقة'
                          : 'Send Approval Request'}
                    </span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    <span>
                      {submitting
                        ? lang === 'ar'
                          ? 'جاري التحقق...'
                          : 'Signing in...'
                        : lang === 'ar'
                          ? 'دخول إلى إدارة المتجر'
                          : 'Sign In to Store'}
                    </span>
                  </>
                )}
              </button>
            </form>
          )}

          {/* Returning pending request quick check */}
          {!submittedRequest && activePending ? (
            <div className="pt-4 border-t border-[#cbced1]/70 dark:border-[#96c8e0]/15 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 text-[#3e405e] dark:text-[#9bb5c4]">
                <Clock className="w-3.5 h-3.5 text-[#333bd5] dark:text-[#96c8e0] shrink-0" />
                <span>
                  {lang === 'ar' ? 'طلب سابق:' : 'Pending:'}{' '}
                  <span dir="ltr" className="font-mono font-semibold text-[#06071b] dark:text-[#e8f2f8]">
                    {activePending.id}
                  </span>
                </span>
              </div>
              <button
                type="button"
                onClick={handleCheckApproval}
                disabled={statusChecking}
                className="font-semibold text-[#333bd5] dark:text-[#96c8e0] hover:underline cursor-pointer"
              >
                {statusChecking
                  ? lang === 'ar'
                    ? 'جاري الفحص...'
                    : 'Checking...'
                  : lang === 'ar'
                    ? 'تحديث الحالة'
                    : 'Refresh Status'}
              </button>
            </div>
          ) : null}

          {!submittedRequest && statusMessage ? (
            <p className="text-xs text-center font-medium text-[#333bd5] dark:text-[#96c8e0]">
              {statusMessage}
            </p>
          ) : null}

          {/* Admin / Google Sign-in Option */}
          <div className="pt-4 border-t border-[#cbced1]/70 dark:border-[#96c8e0]/15 flex flex-col items-center gap-2.5">
            <p className="text-[11px] text-[#5c5f80] dark:text-[#9bb5c4]">
              {lang === 'ar'
                ? 'هل أنت مدير المتجر (IQ Core)؟'
                : 'Are you the store administrator (IQ Core)?'}
            </p>
            <GoogleSignInButton
              onClick={onGoogleSignIn}
              label={
                lang === 'ar' ? 'دخول المدير عبر Google' : 'Admin Sign in with Google'
              }
            />
          </div>
        </section>
      </div>
    </main>
  );
}
