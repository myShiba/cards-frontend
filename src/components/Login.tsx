import { useState, type FormEvent, type ChangeEvent } from "react";
import { apiFetch, type AuthResponse } from "../utils/api";
import { saveSession } from "../utils/session";

// Saves the token and user returned by login or email verification
function startSession({ token, user }: AuthResponse): void {
  saveSession({
    token,
    id: user._id,
    firstName: user.firstName,
    lastName: user.lastName,
    shelterName: user.shelterName,
    role: user.role,
  });
}

function Login() {
  const [isRegisterMode, setIsRegisterMode] = useState(false);
  const [isVerificationMode, setIsVerificationMode] = useState(false);
  const [passwordResetStep, setPasswordResetStep] = useState<"request" | "confirm" | null>(null);
  const [message, setMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [pendingEmail, setPendingEmail] = useState("");
  const [verificationCode, setVerificationCode] = useState("");
  const [resetEmail, setResetEmail] = useState("");
  const [resetCode, setResetCode] = useState("");
  const [newPassword, setNewPassword] = useState("");

  // Login form state
  const [loginName, setLoginName] = useState("");
  const [loginPassword, setPassword] = useState("");

  // Registration form state
  const [regFirstName, setRegFirstName] = useState("");
  const [regLastName, setRegLastName] = useState("");
  const [regShelterName, setRegShelterName] = useState("");
  const [regLoginName, setRegLoginName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  // The backend only lets "shelter" accounts add dogs; "user" accounts browse
  const [regRole, setRegRole] = useState<"user" | "shelter">("user");

  function handleSetLoginName(e: ChangeEvent<HTMLInputElement>): void {
    setLoginName(e.target.value);
  }

  function handleSetPassword(e: ChangeEvent<HTMLInputElement>): void {
    setPassword(e.target.value);
  }

  async function doLogin(event: FormEvent): Promise<void> {
    event.preventDefault();
    setIsLoading(true);
    setMessage("");
    setSuccessMessage("");

    try {
      const res = await apiFetch<AuthResponse>("api/auth/login", {
        method: "POST",
        body: { login: loginName, password: loginPassword },
      });

      if (!res.ok) {
        setMessage(res.error ?? "Login failed");
      } else {
        startSession(res.data);
        window.location.href = "/dogs";
      }
    } catch (error: unknown) {
      setMessage((error as Error).toString());
    } finally {
      setIsLoading(false);
    }
  }

  async function doRegister(event: FormEvent): Promise<void> {
    event.preventDefault();
    setIsLoading(true);
    setMessage("");
    setSuccessMessage("");

    try {
      const res = await apiFetch<{ message: string; email: string }>("api/users", {
        method: "POST",
        body: {
          ...(regRole === "user"
            ? { firstName: regFirstName, lastName: regLastName }
            : { shelterName: regShelterName }),
          login: regLoginName,
          email: regEmail,
          password: regPassword,
          role: regRole,
        },
      });

      if (!res.ok) {
        setMessage(res.error ?? "Registration failed. Please try again.");
      } else {
        setPendingEmail(res.data.email);
        setIsVerificationMode(true);
        setSuccessMessage(`We sent a verification code to ${res.data.email}.`);
      }
    } catch (error: unknown) {
      setMessage((error as Error).toString());
    } finally {
      setIsLoading(false);
    }
  }

  async function doVerifyEmail(event: FormEvent): Promise<void> {
    event.preventDefault();
    setIsLoading(true);
    setMessage("");
    setSuccessMessage("");

    try {
      const res = await apiFetch<AuthResponse>("api/auth/verify-email", {
        method: "POST",
        body: { email: pendingEmail, code: verificationCode },
      });

      if (!res.ok) {
        setMessage(res.error ?? "Email verification failed.");
      } else {
        startSession(res.data);
        setSuccessMessage("Email verified! Logging you in...");
        setTimeout(() => {
          window.location.href = "/dogs";
        }, 1000);
      }
    } catch (error: unknown) {
      setMessage((error as Error).toString());
    } finally {
      setIsLoading(false);
    }
  }

  async function doResendVerification(): Promise<void> {
    setIsLoading(true);
    setMessage("");
    setSuccessMessage("");

    try {
      const res = await apiFetch<{ message: string }>("api/auth/resend-verification", {
        method: "POST",
        body: { email: pendingEmail },
      });

      if (!res.ok) {
        setMessage(res.error ?? "Could not resend the verification code.");
      } else {
        setSuccessMessage(res.data.message);
      }
    } catch (error: unknown) {
      setMessage((error as Error).toString());
    } finally {
      setIsLoading(false);
    }
  }

  async function doRequestPasswordReset(event: FormEvent): Promise<void> {
    event.preventDefault();
    setIsLoading(true);
    setMessage("");
    setSuccessMessage("");

    try {
      const res = await apiFetch<{ message: string }>("api/auth/forgot-password", {
        method: "POST",
        body: { email: resetEmail },
      });

      if (!res.ok) {
        setMessage(res.error ?? "Could not request a password reset.");
      } else {
        setPasswordResetStep("confirm");
        setSuccessMessage(res.data.message);
      }
    } catch (error: unknown) {
      setMessage((error as Error).toString());
    } finally {
      setIsLoading(false);
    }
  }

  async function doResetPassword(event: FormEvent): Promise<void> {
    event.preventDefault();
    setIsLoading(true);
    setMessage("");
    setSuccessMessage("");

    try {
      const res = await apiFetch<{ message: string }>("api/auth/reset-password", {
        method: "POST",
        body: { email: resetEmail, code: resetCode, newPassword },
      });

      if (!res.ok) {
        setMessage(res.error ?? "Could not reset the password.");
      } else {
        setPasswordResetStep(null);
        setPassword("");
        setLoginName("");
        setResetCode("");
        setNewPassword("");
        setSuccessMessage("Password reset successfully. You can now sign in.");
      }
    } catch (error: unknown) {
      setMessage((error as Error).toString());
    } finally {
      setIsLoading(false);
    }
  }

  function returnToLogin(): void {
    setPasswordResetStep(null);
    setResetCode("");
    setNewPassword("");
    setMessage("");
    setSuccessMessage("");
  }

  let title = "Account Login";
  let subtitle = "Welcome to MyShiba";
  if (isVerificationMode) {
    title = "Verify your email";
    subtitle = "Email verification";
  } else if (passwordResetStep === "request") {
    title = "Forgot your password?";
    subtitle = "Password reset";
  } else if (passwordResetStep === "confirm") {
    title = "Choose a new password";
    subtitle = "Password reset";
  } else if (isRegisterMode) {
    title = "Join MyShiba";
    subtitle = "Shelter or adopter registration";
  }

  return (
    <main className="auth-panel">
      <div
        id="loginDiv"
        className="card p-4 p-md-5 w-100"
      >
        <div className="mb-4">
          <h2 className="h3 mb-1">{title}</h2>
          <p id="inner-title" className="text-secondary mb-0">{subtitle}</p>
        </div>

        {/* Mode Switcher Tabs */}
        {!isVerificationMode && !passwordResetStep && (
          <div className="nav nav-pills nav-fill bg-light-subtle rounded-3 p-1 mb-4 border">
            <button
              type="button"
              className={`nav-link fw-semibold rounded-2 py-2 ${!isRegisterMode ? "active" : ""}`}
              onClick={() => {
                setIsRegisterMode(false);
                setIsVerificationMode(false);
                setMessage("");
                setSuccessMessage("");
              }}
            >
              <i className="bi bi-box-arrow-in-right me-2"></i>Log In
            </button>
            <button
              type="button"
              id="toggleRegisterButton"
              className={`nav-link fw-semibold rounded-2 py-2 ${isRegisterMode ? "active" : ""}`}
              onClick={() => {
                setIsRegisterMode(true);
                setIsVerificationMode(false);
                setMessage("");
                setSuccessMessage("");
              }}
            >
              <i className="bi bi-person-plus me-2"></i>Register
            </button>
          </div>
        )}

        {passwordResetStep === "request" ? (
          <form onSubmit={doRequestPasswordReset}>
            <p className="text-body-secondary text-center mb-3">
              Enter the email address associated with your account.
            </p>
            <div className="form-floating mb-3">
              <input
                type="email"
                className="form-control"
                id="resetEmail"
                placeholder="Email Address"
                value={resetEmail}
                onChange={(e) => setResetEmail(e.target.value)}
                required
                autoComplete="email"
              />
              <label htmlFor="resetEmail">Email Address</label>
            </div>
            <button
              type="submit"
              id="requestPasswordResetButton"
              className="btn btn-primary btn-lg w-100 fw-semibold"
              disabled={isLoading}
            >
              {isLoading ? "Sending code..." : "Send reset code"}
            </button>
            <button type="button" className="btn btn-link w-100 mt-2" onClick={returnToLogin}>
              Back to login
            </button>
          </form>
        ) : passwordResetStep === "confirm" ? (
          <form onSubmit={doResetPassword}>
            <p className="text-body-secondary text-center mb-3">
              If an account exists for <strong>{resetEmail}</strong>, a reset code was sent.
            </p>
            <div className="form-floating mb-3">
              <input
                type="text"
                className="form-control"
                id="resetCode"
                placeholder="Reset code"
                value={resetCode}
                onChange={(e) => setResetCode(e.target.value)}
                required
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                autoComplete="one-time-code"
              />
              <label htmlFor="resetCode">6-digit reset code</label>
            </div>
            <div className="form-floating mb-3">
              <input
                type="password"
                className="form-control"
                id="newPassword"
                placeholder="New password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
                autoComplete="new-password"
              />
              <label htmlFor="newPassword">New password</label>
            </div>
            <button
              type="submit"
              id="resetPasswordButton"
              className="btn btn-primary btn-lg w-100 fw-semibold"
              disabled={isLoading}
            >
              {isLoading ? "Resetting password..." : "Reset password"}
            </button>
            <button
              type="button"
              className="btn btn-link w-100 mt-2"
              onClick={() => {
                setPasswordResetStep("request");
                setMessage("");
                setSuccessMessage("");
              }}
            >
              Send another code or use a different email
            </button>
            <button type="button" className="btn btn-link w-100" onClick={returnToLogin}>
              Back to login
            </button>
          </form>
        ) : !isRegisterMode && !isVerificationMode ? (
          /* Login Form */
          <form onSubmit={doLogin}>
            <div className="form-floating mb-3">
              <input
                type="text"
                className="form-control"
                id="loginName"
                placeholder="Username"
                value={loginName}
                onChange={handleSetLoginName}
                required
                autoComplete="username"
              />
              <label htmlFor="loginName">
                <i className="bi bi-person me-2" aria-hidden="true"></i>Username
              </label>
            </div>

            <div className="form-floating mb-4">
              <input
                type="password"
                className="form-control"
                id="loginPassword"
                placeholder="Password"
                value={loginPassword}
                onChange={handleSetPassword}
                required
                autoComplete="current-password"
              />
              <label htmlFor="loginPassword">
                <i className="bi bi-key me-2" aria-hidden="true"></i>Password
              </label>
            </div>

            <button
              type="button"
              id="forgotPasswordButton"
              className="btn btn-link w-100 text-end p-0 mb-3"
              onClick={() => {
                setPasswordResetStep("request");
                setMessage("");
                setSuccessMessage("");
              }}
            >
              Forgot password?
            </button>

            <button
              type="submit"
              id="loginButton"
              className="btn btn-primary btn-lg w-100 fw-semibold d-flex align-items-center justify-content-center gap-2"
              disabled={isLoading}
            >
              {isLoading ? (
                <>
                  <span
                    className="spinner-border spinner-border-sm"
                    role="status"
                    aria-hidden="true"
                  ></span>
                  <span>Logging in...</span>
                </>
              ) : (
                <>
                  <i className="bi bi-box-arrow-in-right" aria-hidden="true"></i>
                  <span>Sign In</span>
                </>
              )}
            </button>
          </form>
        ) : isVerificationMode ? (
          <form onSubmit={doVerifyEmail}>
            <p className="text-body-secondary text-center mb-3">
              Enter the 6-digit code sent to <strong>{pendingEmail}</strong>.
            </p>
            <div className="form-floating mb-3">
              <input
                type="text"
                className="form-control"
                id="verificationCode"
                placeholder="Verification code"
                value={verificationCode}
                onChange={(e) => setVerificationCode(e.target.value)}
                required
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                autoComplete="one-time-code"
              />
              <label htmlFor="verificationCode">6-digit verification code</label>
            </div>
            <button
              type="submit"
              className="btn btn-success btn-lg w-100 fw-semibold"
              disabled={isLoading}
            >
              Verify email
            </button>
            <button
              type="button"
              className="btn btn-link w-100 mt-2"
              onClick={doResendVerification}
              disabled={isLoading}
            >
              Resend code
            </button>
          </form>
        ) : (
          /* Registration Form */
          <form onSubmit={doRegister}>
            <div className="form-floating mb-3">
              <select
                className="form-select"
                id="regRole"
                value={regRole}
                onChange={(e) => setRegRole(e.target.value as "user" | "shelter")}
              >
                <option value="user">Adopter (browse dogs)</option>
                <option value="shelter">Shelter (add and manage dogs)</option>
              </select>
              <label htmlFor="regRole">
                <i className="bi bi-house-heart me-2" aria-hidden="true"></i>Account Type
              </label>
            </div>

            {regRole === "user" ? (
              <div className="row g-2 mb-3">
                <div className="col-6 form-floating">
                  <input
                    type="text"
                    className="form-control"
                    id="regFirstName"
                    placeholder="First Name"
                    value={regFirstName}
                    onChange={(e) => setRegFirstName(e.target.value)}
                    autoComplete="given-name"
                    required
                  />
                  <label htmlFor="regFirstName">First Name</label>
                </div>
                <div className="col-6 form-floating">
                  <input
                    type="text"
                    className="form-control"
                    id="regLastName"
                    placeholder="Last Name"
                    value={regLastName}
                    onChange={(e) => setRegLastName(e.target.value)}
                    autoComplete="family-name"
                    required
                  />
                  <label htmlFor="regLastName">Last Name</label>
                </div>
              </div>
            ) : (
              <div className="form-floating mb-3">
                <input
                  type="text"
                  className="form-control"
                  id="regShelterName"
                  placeholder="Shelter Name"
                  value={regShelterName}
                  onChange={(e) => setRegShelterName(e.target.value)}
                  autoComplete="organization"
                  required
                />
                <label htmlFor="regShelterName">Shelter Name</label>
              </div>
            )}

            <div className="form-floating mb-3">
              <input
                type="text"
                className="form-control"
                id="regLoginName"
                placeholder="Choose Username"
                value={regLoginName}
                onChange={(e) => setRegLoginName(e.target.value)}
                required
                autoComplete="username"
              />
              <label htmlFor="regLoginName">
                <i className="bi bi-person me-2" aria-hidden="true"></i>Username *
              </label>
            </div>

            <div className="form-floating mb-3">
              <input
                type="email"
                className="form-control"
                id="regEmail"
                placeholder="Email Address"
                value={regEmail}
                onChange={(e) => setRegEmail(e.target.value)}
                required
                autoComplete="email"
              />
              <label htmlFor="regEmail">
                <i className="bi bi-envelope me-2" aria-hidden="true"></i>Email Address *
              </label>
            </div>

            <div className="form-floating mb-4">
              <input
                type="password"
                className="form-control"
                id="regPassword"
                placeholder="Choose Password"
                value={regPassword}
                onChange={(e) => setRegPassword(e.target.value)}
                required
                autoComplete="new-password"
              />
              <label htmlFor="regPassword">
                <i className="bi bi-key me-2" aria-hidden="true"></i>Password *
              </label>
            </div>

            <button
              type="submit"
              id="registerButton"
              className="btn btn-success btn-lg w-100 fw-semibold d-flex align-items-center justify-content-center gap-2"
              disabled={isLoading}
            >
              {isLoading ? (
                <>
                  <span
                    className="spinner-border spinner-border-sm"
                    role="status"
                    aria-hidden="true"
                  ></span>
                  <span>Registering...</span>
                </>
              ) : (
                <>
                  <i className="bi bi-person-check-fill" aria-hidden="true"></i>
                  <span>Create Account</span>
                </>
              )}
            </button>
          </form>
        )}

        {/* Feedback Messages */}
        <span
          id="loginResult"
          className={
            message
              ? "alert alert-danger mt-4 mb-0 d-block text-center fw-medium"
              : "d-none"
          }
          role={message ? "alert" : undefined}
          aria-live="polite"
        >
          {message}
        </span>

        {successMessage && (
          <div
            id="registerResult"
            className="alert alert-success mt-4 mb-0 text-center fw-medium"
            role="status"
            aria-live="polite"
          >
            <i className="bi bi-check-circle-fill me-2"></i>
            {successMessage}
          </div>
        )}
      </div>
    </main>
  );
}

export default Login;
