import { useEffect, useRef, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, Eye, EyeOff, KeyRound, LockKeyhole, Mail, ShieldCheck, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useHub } from '../context/HubContext.jsx';
import { APP_COLORS } from '../services/applicationService.js';

const APP_CHIPS = [
  { label: 'CRM', source: 'CRM', colors: APP_COLORS.crm },
  { label: 'HRM', source: 'HRM', colors: APP_COLORS.hrm },
  { label: 'Dialer', source: 'Dialer', colors: APP_COLORS.dialer },
  { label: 'Project Management', source: 'PM', colors: APP_COLORS.pm },
];

const validateIdentifier = (value) => (value.trim() ? '' : 'Email or username is required.');

const validatePassword = (value) => {
  if (!value) return 'Password is required.';
  return '';
};

function LogoMark({ className = '' }) {
  return (
    <svg width="40" height="40" viewBox="0 0 40 40" aria-hidden="true" className={className}>
      <rect width="40" height="40" rx="12" fill="#eff5ff" />
      <path d="M20 8 L31 31 H25.4 L20 19.8 L14.6 31 H9 Z" fill="#2563eb" />
      <path d="M15.1 26.4 H24.9" stroke="#93b4f5" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

export default function Login() {
  const { isAuthenticated, login, loading: sessionLoading, sessionError } = useAuth();
  const { toast, apps } = useHub();
  const location = useLocation();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordEdited, setPasswordEdited] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [remember, setRemember] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [resetView, setResetView] = useState('signin');
  const [shake, setShake] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const emailRef = useRef(null);
  const passwordRef = useRef(null);
  const forgotLinkRef = useRef(null);
  const submitting = useRef(false);
  const toastTimer = useRef(null);

  const showToast = (message) => {
    setToastMessage(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToastMessage(''), 3200);
  };

  const sessionExpired = new URLSearchParams(location.search).get('reason') === 'expired';

  useEffect(() => () => window.clearTimeout(toastTimer.current), []);

  useEffect(() => {
    document.title = 'Sign in | AMINOID Integration Hub';
    emailRef.current?.focus();
  }, []);

  useEffect(() => {
    if (authError && !loading && !sessionLoading) passwordRef.current?.focus();
  }, [authError, loading, sessionLoading]);

  useEffect(() => {
    const notice = location.state?.notice;
    if (!notice) return;
    showToast(notice);
    navigate('/login', { replace: true, state: null });
  }, [location.state, navigate]);

  const validateField = (field, value) => {
    const error = field === 'email' ? validateIdentifier(value) : validatePassword(value);
    setErrors((previous) => ({ ...previous, [field]: error }));
    return error;
  };

  const openPasswordReset = () => {
    setResetView('reset');
  };

  const backToSignIn = () => {
    setResetView('signin');
    forgotLinkRef.current?.focus();
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting.current || sessionLoading) return;

    const nextErrors = {
      email: validateIdentifier(email),
      password: validatePassword(password),
    };
    setErrors(nextErrors);
    setAuthError('');
    if (nextErrors.email || nextErrors.password) {
      if (nextErrors.email) emailRef.current?.focus();
      else passwordRef.current?.focus();
      return;
    }

    submitting.current = true;
    setLoading(true);
    const result = await login(email, password, remember);
    setLoading(false);
    if (!result.success) {
      submitting.current = false;
      setAuthError(result.error);
      setPassword('');
      setPasswordEdited(false);
      setShake(true);
      window.setTimeout(() => setShake(false), 250);
      return;
    }

    toast(`Welcome back, ${result.user.name}`);
    navigate(location.state?.from || '/dashboard', { replace: true });
  };

  const emailErrorId = errors.email ? 'login-email-error' : undefined;
  const passwordErrorId = errors.password ? 'login-password-error' : undefined;

  if (isAuthenticated && !submitting.current) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <main className="login-page" data-no-reveal>
      <section className="login-panel" aria-label="AMINOID Integration Hub sign in">
        <div className="login-brand-panel">
          <div className="login-brand-lockup">
            <LogoMark />
            <span>AMINOID Integration Hub</span>
          </div>
          <div className="login-brand-copy">
            <p className="login-eyebrow">One connected ecosystem</p>
            <h2>
              <span className="login-headline-unit">Connect <span className="login-headline-dot">•</span></span>{' '}
              <span className="login-headline-unit">Automate <span className="login-headline-dot">•</span></span>{' '}
              Grow
            </h2>
            <p className="login-brand-subtitle">Real-time overview of your AMINOID ecosystem</p>
            <div className="login-app-list" aria-label="Connected applications">
              {APP_CHIPS.map(({ label, source, colors }) => {
                const app = apps.find((item) => item.source === source);
                const connected = app?.backendStatus === 'CONNECTED';
                return (
                <div className="login-app-chip" key={label} style={{ '--app-color': colors.base, '--app-tint': colors.tint, '--app-deep': colors.deep }}>
                  <span className="login-app-name" title={label}>{label}</span>
                  <span className="login-healthy" style={{ color: connected ? '#15803d' : '#64748b' }}><span aria-hidden="true" style={{ backgroundColor: connected ? '#16a34a' : '#94a3b8' }} />{app?.statusLabel || 'Unavailable'}</span>
                </div>
                );
              })}
            </div>
          </div>
          <p className="login-brand-footer">Powered by Aminoid AI</p>
        </div>

        <div className="login-form-panel">
          <div className="login-mobile-brand">
            <LogoMark />
            <span>AMINOID Integration Hub</span>
          </div>
          <div className="login-form-heading">
            <h1>{resetView === 'signin' ? 'Welcome back' : 'Reset your password'}</h1>
            <p>{resetView === 'signin'
              ? 'Sign in to your AMINOID Integration Hub'
              : 'Password reset is not configured for this installation.'}</p>
          </div>

          {sessionExpired && resetView === 'signin' && (
            <div className="login-info-banner" role="status" aria-live="polite">
              <AlertCircle size={17} aria-hidden="true" />
              <span>Your session has expired. Please sign in again.</span>
            </div>
          )}

          {sessionError && resetView === 'signin' && (
            <div className="login-info-banner" role="status">
              <AlertCircle size={17} aria-hidden="true" />
              <span>Could not check the Django session: {sessionError}</span>
            </div>
          )}

          {resetView === 'signin' && (
            <>
              <form className={`login-form ${shake ? 'login-form--shake' : ''}`} onSubmit={handleSubmit} noValidate>
                <div className="login-field">
                  <label htmlFor="login-email">Email or username</label>
                  <div className={`login-input-wrap ${errors.email ? 'login-input-wrap--error' : ''}`}>
                    <Mail className="login-input-icon" size={18} aria-hidden="true" />
                    <input
                      ref={emailRef}
                      id="login-email"
                      name="email"
                      type="text"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      autoComplete="username"
                      placeholder="you@company.com"
                      value={email}
                      disabled={loading || sessionLoading}
                      aria-invalid={Boolean(errors.email)}
                      aria-describedby={emailErrorId}
                      onChange={(event) => {
                        setEmail(event.target.value);
                        setAuthError('');
                        setErrors((previous) => ({ ...previous, email: '' }));
                      }}
                      onBlur={(event) => validateField('email', event.target.value)}
                    />
                  </div>
                  {errors.email && <p className="login-field-error" id="login-email-error" aria-live="polite"><AlertCircle size={14} aria-hidden="true" />{errors.email}</p>}
                </div>

                <div className="login-field">
                  <label htmlFor="login-password">Password</label>
                  <div className={`login-input-wrap ${errors.password ? 'login-input-wrap--error' : ''}`}>
                    <LockKeyhole className="login-input-icon" size={18} aria-hidden="true" />
                    <input
                      ref={passwordRef}
                      id="login-password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      placeholder="Enter your password"
                      value={password}
                      disabled={loading || sessionLoading}
                      aria-invalid={Boolean(errors.password)}
                      aria-describedby={passwordErrorId}
                      onChange={(event) => {
                        setPassword(event.target.value);
                        setPasswordEdited(true);
                        setAuthError('');
                        setErrors((previous) => ({ ...previous, password: '' }));
                      }}
                      onBlur={(event) => {
                        setCapsLockOn(false);
                        if (passwordEdited) validateField('password', event.target.value);
                      }}
                      onKeyDown={(event) => setCapsLockOn(event.getModifierState('CapsLock'))}
                      onKeyUp={(event) => setCapsLockOn(event.getModifierState('CapsLock'))}
                    />
                    <button
                      className="login-password-toggle"
                      type="button"
                      disabled={loading || sessionLoading}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      aria-pressed={showPassword}
                      onClick={() => setShowPassword((visible) => !visible)}
                    >
                      {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
                    </button>
                  </div>
                  {errors.password && <p className="login-field-error" id="login-password-error" aria-live="polite"><AlertCircle size={14} aria-hidden="true" />{errors.password}</p>}
                  {capsLockOn && <p className="login-field-helper" role="status" aria-live="polite">Caps Lock is on.</p>}
                </div>

                <div className="login-options">
                  <label className="login-remember">
                    <input type="checkbox" name="remember" checked={remember} disabled={loading || sessionLoading} onChange={(event) => setRemember(event.target.checked)} />
                    <span>Remember me</span>
                  </label>
                  <a
                    ref={forgotLinkRef}
                    className="login-link"
                    aria-disabled={sessionLoading || loading}
                    href="#forgot-password"
                    onClick={(event) => {
                      event.preventDefault();
                      if (!sessionLoading && !loading) openPasswordReset();
                    }}
                  >
                    Forgot password?
                  </a>
                </div>

                {authError && (
                  <div className="login-error-banner" role="alert" aria-live="assertive">
                    <AlertCircle size={17} aria-hidden="true" />
                    <span>{authError}</span>
                    <button type="button" aria-label="Dismiss error" onClick={() => setAuthError('')}>
                      <X size={15} aria-hidden="true" />
                    </button>
                  </div>
                )}

                <button className="login-submit glossy-btn-gold" type="submit" disabled={loading || sessionLoading} aria-busy={loading}>
                  {loading || sessionLoading ? 'Signing in...' : 'Sign in'}
                </button>

                <div className="login-divider"><span>or</span></div>

                <button className="login-sso" type="button" disabled={loading || sessionLoading} onClick={() => showToast('SSO is not configured.')}>
                  <ShieldCheck size={18} aria-hidden="true" />
                  Continue with SSO
                  <KeyRound className="login-sso-key" size={15} aria-hidden="true" />
                </button>
              </form>
            </>
          )}

          {resetView === 'reset' && (
            <div className="login-info-banner" role="status">
              <AlertCircle size={17} aria-hidden="true" />
              <span>Password reset is not configured. Contact your Django administrator.</span>
              <button className="login-link" type="button" onClick={backToSignIn}>Back to sign in</button>
            </div>
          )}

          <p className="login-access">Need access? <a href="mailto:administrator@aminoid.io">Contact your administrator</a></p>
        </div>
      </section>

      {toastMessage && <div className="login-toast" role="status" aria-live="polite">{toastMessage}</div>}
    </main>
  );
}
