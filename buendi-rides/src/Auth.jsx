import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import Layout from './Layout';
import './Auth.css';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

function getPasswordStrength(pw) {
  if (!pw) return { score: 0, label: '', level: '' };
  let score = 0;
  if (pw.length >= 6) score++;
  if (pw.length >= 10) score++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++;
  if (/\d/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;

  if (score <= 2) return { score: 1, label: 'Weak — add uppercase, numbers, or symbols', level: 'weak' };
  if (score <= 3) return { score: 2, label: 'Fair — add more length or a symbol', level: 'fair' };
  return { score: 3, label: 'Strong password', level: 'strong' };
}

export default function Auth() {
  const navigate = useNavigate();
  const [mode, setMode] = useState('login'); // 'login' | 'register' | 'forgot'
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  // Forgot Password States
  const [resetStep, setResetStep] = useState(1); // 1: request code, 2: verify & set new password
  const [resetCode, setResetCode] = useState('');
  const [devCodeHint, setDevCodeHint] = useState('');

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const strength = getPasswordStrength(password);

  function switchMode(newMode) {
    setMode(newMode);
    setErrorMsg('');
    setPassword('');
    setConfirmPassword('');
    setShowPassword(false);
    setShowConfirm(false);
    setResetStep(1);
    setResetCode('');
    setDevCodeHint('');
  }

  async function handleAuthSubmit(e) {
    e.preventDefault();
    setErrorMsg('');

    if (mode === 'register') {
      if (!fullName.trim()) {
        setErrorMsg('Please enter your full name.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg('Passwords do not match.');
        return;
      }
      if (password.length < 6) {
        setErrorMsg('Password must be at least 6 characters.');
        return;
      }
    }

    const endpoint = mode === 'login' ? '/auth/login' : '/auth/register';
    const payload =
      mode === 'login' ? { email, password } : { fullName, email, password };

    try {
      setLoading(true);
      const res = await fetch(`${API_URL}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Authentication failed.');
        return;
      }

      localStorage.setItem('buendi_user', JSON.stringify(data.user));
      toast.success(
        mode === 'login'
          ? `Welcome back, ${data.user.fullName}!`
          : `Account created! Welcome, ${data.user.fullName}.`
      );

      if (data.user.role === 'admin') {
        navigate('/admin');
      } else {
        navigate('/book');
      }
    } catch (err) {
      console.error(err);
      setErrorMsg('Unable to reach server. Make sure your backend is running.');
    } finally {
      setLoading(false);
    }
  }

  async function handleRequestResetCode(e) {
    e.preventDefault();
    setErrorMsg('');
    if (!email.trim()) {
      setErrorMsg('Please enter your account email.');
      return;
    }

    try {
      setLoading(true);
      const res = await fetch(`${API_URL}/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Could not send reset code.');
        return;
      }

      setDevCodeHint(data.devCode || '');
      setResetStep(2);
      toast.success('Reset code generated! Enter it below.');
    } catch (err) {
      console.error(err);
      setErrorMsg('Unable to reach server.');
    } finally {
      setLoading(false);
    }
  }

  async function handleResetPassword(e) {
    e.preventDefault();
    setErrorMsg('');

    if (password.length < 6) {
      setErrorMsg('New password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    try {
      setLoading(true);
      const res = await fetch(`${API_URL}/auth/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, code: resetCode, newPassword: password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Failed to reset password.');
        return;
      }

      toast.success('Password updated! You can now sign in.');
      switchMode('login');
    } catch (err) {
      console.error(err);
      setErrorMsg('Unable to reach server.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <Layout wrapperClass="auth-page">
      <main className="auth-main">
        <div className="auth-card">
          <div className="auth-tabs">
            <button
              type="button"
              className={`auth-tab-btn ${mode === 'login' ? 'active' : ''}`}
              onClick={() => switchMode('login')}
            >
              LOGIN
            </button>
            <button
              type="button"
              className={`auth-tab-btn ${mode === 'register' ? 'active' : ''}`}
              onClick={() => switchMode('register')}
            >
              CREATE ACCOUNT
            </button>
          </div>

          <h1 className="auth-title">
            {mode === 'login' && 'WELCOME BACK'}
            {mode === 'register' && 'JOIN BUENDI-RIDES'}
            {mode === 'forgot' && 'RESET PASSWORD'}
          </h1>
          <p className="auth-subtitle">
            {mode === 'login' && 'Sign in to manage your bus reservations.'}
            {mode === 'register' && 'Create a commuter account for faster seat booking.'}
            {mode === 'forgot' &&
              (resetStep === 1
                ? 'Enter your email to receive a 6-digit reset code.'
                : 'Enter your reset code and choose a new password.')}
          </p>

          {/* LOGIN / REGISTER FORM */}
          {mode !== 'forgot' && (
            <form className="auth-form" onSubmit={handleAuthSubmit}>
              {mode === 'register' && (
                <div className="auth-form-group">
                  <label htmlFor="auth-name">FULL NAME</label>
                  <input
                    id="auth-name"
                    type="text"
                    placeholder="Juan Dela Cruz"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    required
                  />
                </div>
              )}

              <div className="auth-form-group">
                <label htmlFor="auth-email">EMAIL ADDRESS</label>
                <input
                  id="auth-email"
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>

              <div className="auth-form-group">
                <label htmlFor="auth-password">PASSWORD</label>
                <div className="password-input-wrap">
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Enter password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                  <button
                    type="button"
                    className="toggle-pw-btn"
                    onClick={() => setShowPassword((prev) => !prev)}
                  >
                    {showPassword ? 'HIDE' : 'SHOW'}
                  </button>
                </div>

                {mode === 'register' && password && (
                  <div className="strength-wrap">
                    <div className={`strength-bar ${strength.level}`} />
                    <span className="strength-hint">{strength.label}</span>
                  </div>
                )}
              </div>

              {mode === 'register' && (
                <div className="auth-form-group">
                  <label htmlFor="auth-confirm">CONFIRM PASSWORD</label>
                  <div className="password-input-wrap">
                    <input
                      id="auth-confirm"
                      type={showConfirm ? 'text' : 'password'}
                      placeholder="Re-enter password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      required
                    />
                    <button
                      type="button"
                      className="toggle-pw-btn"
                      onClick={() => setShowConfirm((prev) => !prev)}
                    >
                      {showConfirm ? 'HIDE' : 'SHOW'}
                    </button>
                  </div>
                </div>
              )}

              {mode === 'login' && (
                <button
                  type="button"
                  className="forgot-link-btn"
                  onClick={() => switchMode('forgot')}
                >
                  Forgot your password?
                </button>
              )}

              {errorMsg && <div className="auth-error">{errorMsg}</div>}

              <button type="submit" className="auth-submit-btn" disabled={loading}>
                {loading
                  ? 'PLEASE WAIT...'
                  : mode === 'login'
                  ? 'SIGN IN'
                  : 'CREATE ACCOUNT'}
              </button>
            </form>
          )}

          {/* FORGOT PASSWORD STEP 1 */}
          {mode === 'forgot' && resetStep === 1 && (
            <form className="auth-form" onSubmit={handleRequestResetCode}>
              <div className="auth-form-group">
                <label htmlFor="forgot-email">ACCOUNT EMAIL</label>
                <input
                  id="forgot-email"
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>

              {errorMsg && <div className="auth-error">{errorMsg}</div>}

              <button type="submit" className="auth-submit-btn" disabled={loading}>
                {loading ? 'GENERATING CODE...' : 'GET RESET CODE'}
              </button>
              <button
                type="button"
                className="forgot-link-btn"
                onClick={() => switchMode('login')}
              >
                Back to Sign In
              </button>
            </form>
          )}

          {/* FORGOT PASSWORD STEP 2 */}
          {mode === 'forgot' && resetStep === 2 && (
            <form className="auth-form" onSubmit={handleResetPassword}>
              {devCodeHint && (
                <div className="dev-code-box">
                  Local Dev Reset Code: <strong>{devCodeHint}</strong>
                </div>
              )}

              <div className="auth-form-group">
                <label htmlFor="reset-code-input">6-DIGIT RESET CODE</label>
                <input
                  id="reset-code-input"
                  type="text"
                  placeholder="Enter 6-digit code"
                  value={resetCode}
                  onChange={(e) => setResetCode(e.target.value)}
                  required
                />
              </div>

              <div className="auth-form-group">
                <label htmlFor="new-pw-input">NEW PASSWORD</label>
                <div className="password-input-wrap">
                  <input
                    id="new-pw-input"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Enter new password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                  <button
                    type="button"
                    className="toggle-pw-btn"
                    onClick={() => setShowPassword((prev) => !prev)}
                  >
                    {showPassword ? 'HIDE' : 'SHOW'}
                  </button>
                </div>
                {password && (
                  <div className="strength-wrap">
                    <div className={`strength-bar ${strength.level}`} />
                    <span className="strength-hint">{strength.label}</span>
                  </div>
                )}
              </div>

              <div className="auth-form-group">
                <label htmlFor="confirm-new-pw">CONFIRM NEW PASSWORD</label>
                <input
                  id="confirm-new-pw"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Re-enter new password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                />
              </div>

              {errorMsg && <div className="auth-error">{errorMsg}</div>}

              <button type="submit" className="auth-submit-btn" disabled={loading}>
                {loading ? 'UPDATING...' : 'UPDATE PASSWORD'}
              </button>
            </form>
          )}
        </div>
      </main>
    </Layout>
  );
}