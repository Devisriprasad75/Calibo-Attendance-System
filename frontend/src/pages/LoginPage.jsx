import { useState } from "react";
import { api } from "../api";
import { AlertBanner } from "../components/Ui";
import { BrandLogo } from "../components/BrandLogo";

export function LoginPage({ onLogin, initialNotice = "" }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [selectedRole, setSelectedRole] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [resetMode, setResetMode] = useState(false);
  const [resetCode, setResetCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [feedback, setFeedback] = useState(initialNotice ? { type: "info", text: initialNotice } : null);
  const [loading, setLoading] = useState(false);

  const roleAccounts = {
    admin: { label: "Admin", email: "admin@calibo.com", password: "Admin@123" },
    trainer: { label: "Trainer", email: "trainer1@calibo.com", password: "Trainer@123" },
    learner: { label: "Learner", email: "learner1@calibo.com", password: "Learner@123" }
  };

  const selectRole = (role) => {
    setSelectedRole(role);
    setEmail(roleAccounts[role].email);
    setPassword(roleAccounts[role].password);
    setFeedback(null);
  };

  const submit = async (event) => {
    event.preventDefault();
    setLoading(true);
    setFeedback(null);
    try {
      const data = await api("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password })
      });
      localStorage.setItem("token", data.token);
      localStorage.setItem("user", JSON.stringify(data.user));
      onLogin(data.user);
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    } finally {
      setLoading(false);
    }
  };

  const forgotPassword = async () => {
    if (!email) {
      setFeedback({ type: "error", text: "Enter your email or username first." });
      return;
    }
    try {
      const data = await api("/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ email })
      });
      setResetMode(true);
      setFeedback({ type: "info", text: data.message || "A password reset code has been generated." });
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    }
  };

  const resetPassword = async (event) => {
    event.preventDefault();
    setLoading(true);
    setFeedback(null);
    try {
      const data = await api("/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({ email, token: resetCode, new_password: newPassword })
      });
      setResetMode(false);
      setResetCode("");
      setNewPassword("");
      setPassword("");
      setFeedback({ type: "success", text: data.message });
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="login-page">
      <section className="login-shell">
        <div className="login-showcase">
          <div className="login-brand">
            <BrandLogo className="login-brand-mark" />
            <div>
              <strong>Calibo AI Academy</strong>
              <span>Attendance & Leave Portal</span>
            </div>
          </div>
          <h2>Centralized academic attendance, leave approvals, and batch analytics.</h2>
          <p>
            Track daily attendance across batches, manage learner leave requests with supporting documents, and export audit-ready reports.
          </p>
          <ul className="showcase-points">
            <li>Role-based portals for Admin, Trainer, and Learner</li>
            <li>Automated attendance percentage & holiday exclusions</li>
            <li>Full correction audit trail & CSV reporting</li>
          </ul>
        </div>
        <div className="login-card">
          <div className="mobile-login-brand">
            <BrandLogo className="login-brand-mark small-mark" />
            <div>
              <strong>Calibo AI Academy</strong>
              <span>Attendance & Leave Portal</span>
            </div>
          </div>
          <h1>{resetMode ? "Reset Password" : "Welcome Back"}</h1>
          <p className="login-caption">
            {resetMode
              ? "Enter the 6-digit reset code and your new password."
              : "Choose a demo role or sign in with your account."}
          </p>
          <div className="login-role-selector" aria-label="Choose demo role">
            {Object.entries(roleAccounts).map(([role, account]) => (
              <button
                type="button"
                key={role}
                className={selectedRole === role ? "active" : ""}
                onClick={() => selectRole(role)}
              >
                {account.label}
              </button>
            ))}
          </div>
          <AlertBanner feedback={feedback} onDismiss={() => setFeedback(null)} />
          {resetMode ? (
            <form onSubmit={resetPassword} className="stack">
              <label>
                <span>Reset code</span>
                <input
                  type="text"
                  placeholder="6-digit code"
                  value={resetCode}
                  onChange={(e) => setResetCode(e.target.value)}
                  required
                />
              </label>
              <label>
                <span>New password</span>
                <input
                  type="password"
                  placeholder="Minimum 8 characters"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  minLength={8}
                  required
                />
              </label>
              <button type="button" className="forgot-password" onClick={() => setResetMode(false)}>
                Back to sign in
              </button>
              <button className="primary sign-in-button" disabled={loading}>
                {loading ? "Resetting..." : "Reset password"}
              </button>
            </form>
          ) : (
            <form onSubmit={submit} className="stack">
              <label>
                <span>Email</span>
                <input
                  type="text"
                  placeholder="name@calibo.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </label>
              <label>
                <span>Password</span>
                <div className="password-field">
                  <input
                    type={showPassword ? "text" : "password"}
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() => setShowPassword((visible) => !visible)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    title={showPassword ? "Hide password" : "Show password"}
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      {showPassword ? (
                        <>
                          <path d="M3 3l18 18" />
                          <path d="M10.6 10.6a2 2 0 002.8 2.8M9.9 4.2A10.8 10.8 0 0112 4c5.5 0 9 5.5 9 8a8.3 8.3 0 01-2.1 3.4M6.2 6.2A10.7 10.7 0 003 12c0 2.5 3.5 8 9 8a9.5 9.5 0 004-.9" />
                        </>
                      ) : (
                        <>
                          <path d="M3 12c0-2.5 3.5-8 9-8s9 5.5 9 8-3.5 8-9 8-9-5.5-9-8z" />
                          <circle cx="12" cy="12" r="3" />
                        </>
                      )}
                    </svg>
                  </button>
                </div>
              </label>
              <button type="button" className="forgot-password" onClick={forgotPassword}>
                Forgot password?
              </button>
              <button className="primary sign-in-button" disabled={loading}>
                {loading ? "Signing in..." : "Sign in"}
              </button>
            </form>
          )}
        </div>
      </section>
    </main>
  );
}
