import React, { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import "@fortawesome/fontawesome-free/css/all.min.css";

import api from "../../api/api";
import inmbaLogo from "../../assets/images/inmba_logo.png";
import { useAuth } from "../../context/AuthContext";
import { asObject, toText } from "../../utils/commonHelpers";
import "./LoginSelection.css";

function getErrorMessage(error) {
  return (
    error?.response?.data?.message ||
    error?.response?.data?.error ||
    error?.apiMessage ||
    error?.message ||
    "Invalid Login ID or password. Please try again."
  );
}

function clearRoleLoginKeys() {
  try {
    sessionStorage.removeItem("commercial_login_id");
    sessionStorage.removeItem("inmba_commercial_login_id");
    sessionStorage.removeItem("inmba_professional_login_id");
    localStorage.removeItem("commercial_login_id");
    localStorage.removeItem("inmba_commercial_login_id");
  } catch {}
}

export default function LoginSelection() {
  const navigate = useNavigate();
  const location = useLocation();
  const { checkMemberSession } = useAuth();

  const initialLoginId = toText(
    location?.state?.loginId || location?.state?.prefillId || ""
  );

  const [loginId, setLoginId] = useState(initialLoginId);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const rawId = toText(loginId).replace(/\s+/g, "");
    const normalizedLoginId = /^(com|pro)/i.test(rawId)
      ? rawId.toUpperCase()
      : rawId;

    if (!normalizedLoginId) {
      setError("Please enter your Login ID.");
      return;
    }

    if (!password) {
      setError("Please enter your password.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await api.post("/login", {
        login_id: normalizedLoginId,
        password,
      });

      const body = asObject(response?.data);
      const data = asObject(body.data);
      const success =
        body.success !== false &&
        response?.status >= 200 &&
        response?.status < 300;

      if (!success) {
        throw new Error(body.message || "Login failed.");
      }

      const member = asObject(data.member || body.member || data.user || body.user);
      const effectiveLoginId = toText(member?.login_id || member?.loginId, normalizedLoginId);
      const token = toText(response?.data?.token || data?.token);

      clearRoleLoginKeys();

      if (token) {
        try {
          localStorage.setItem("inmba_auth_token", token);
          sessionStorage.setItem("inmba_auth_token", token);
          localStorage.setItem("inmba_session_token", token);
          sessionStorage.setItem("inmba_session_token", token);
        } catch {}
      }

      try {
        sessionStorage.setItem("inmba_member_login_id", effectiveLoginId);
        localStorage.setItem("inmba_member_login_id", effectiveLoginId);
        sessionStorage.setItem("inmba_login_id", effectiveLoginId);
        localStorage.setItem("inmba_login_id", effectiveLoginId);
      } catch {}

      const mType = toText(member?.membership_type || member?.membershipType).toLowerCase();
      const upperId = effectiveLoginId.toUpperCase();

      const isCommercial =
        upperId.startsWith("COM") ||
        ["commercial", "commercial member", "commercial membership"].includes(mType) ||
        mType.includes("commercial");

      const isProfessional =
        upperId.startsWith("PRO") ||
        ["professional", "professional member", "professional membership"].includes(mType) ||
        mType.includes("professional");

      const paymentStatus = toText(
        member?.payment_status ?? member?.paymentStatus
      ).toLowerCase();
      const isPaymentApproved = [
        "approved",
        "paid",
        "completed",
        "success",
        "successful",
      ].includes(paymentStatus);

      let destination = "/dashboard";

      if (isCommercial) {
        try {
          sessionStorage.setItem("commercial_login_id", effectiveLoginId);
          localStorage.setItem("commercial_login_id", effectiveLoginId);
          sessionStorage.setItem("inmba_commercial_login_id", effectiveLoginId);
          localStorage.setItem("inmba_commercial_login_id", effectiveLoginId);
        } catch {}

        const fromNewRegistration =
          location.state?.registrationSuccess === true ||
          location.state?.fromNewRegistration === true ||
          sessionStorage.getItem("commercial_from_registration") === "true";

        sessionStorage.removeItem("commercial_from_registration");
        sessionStorage.removeItem("commercial_payment_status");

        destination =
          location.state?.nextPath ||
          (!isPaymentApproved || fromNewRegistration
            ? "/commercial/payment"
            : "/commercial/dashboard");
      } else if (isProfessional) {
        try {
          sessionStorage.setItem("inmba_professional_login_id", effectiveLoginId);
        } catch {}

        const hasPayment = Boolean(
          (member?.transaction_id && String(member.transaction_id).trim()) ||
            (member?.payment_proof && String(member.payment_proof).trim()) ||
            isPaymentApproved ||
            sessionStorage.getItem("inmba_professional_payment_submitted") === "true"
        );
        const hasKyc = Boolean(
          member?.professional_kyc_status === "submitted" ||
            member?.professional_kyc_status === "completed" ||
            member?.professional_kyc_status === "approved" ||
            sessionStorage.getItem("inmba_professional_kyc_completed") === "true"
        );

        if (isPaymentApproved || (hasPayment && hasKyc)) {
          destination = "/professional-dashboard";
        } else if (hasPayment) {
          destination = "/professional-kyc";
        } else {
          destination = "/professional-payment";
        }
        sessionStorage.setItem("inmba_professional_next_route", destination);
      } else {
        destination = location.state?.from?.pathname || "/dashboard";
      }

      window.dispatchEvent(new Event("auth-change"));
      if (typeof checkMemberSession === "function") {
        await checkMemberSession().catch(() => {});
      }

      navigate(destination, {
        replace: true,
        state: { loginId: effectiveLoginId },
      });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="inmba-login-selection-page">
      <div className="inmba-login-selection-background" aria-hidden="true">
        <div className="inmba-login-selection-glow glow-one" />
        <div className="inmba-login-selection-glow glow-two" />
        <div className="inmba-login-selection-pattern" />
      </div>

      <main className="inmba-login-selection-main">
        <section className="inmba-login-selection-card inmba-unified-login-card">
          <div className="inmba-login-selection-header">
            <button
              type="button"
              className="inmba-login-selection-home"
              onClick={() => navigate("/")}
            >
              <i className="fa-solid fa-arrow-left" />
              Back to Home
            </button>

            <div className="inmba-login-selection-brand">
              <div className="inmba-login-selection-logo">
                <img src={inmbaLogo} alt="INMBA Logo" />
              </div>
              <div>
                <span className="inmba-login-selection-brand-name">INMBA.org</span>
                <span className="inmba-login-selection-brand-subtitle">
                  International Network Management and Business Association
                </span>
              </div>
            </div>
          </div>

          <div className="inmba-unified-login-body">
            <span className="inmba-unified-login-pill">
              <i className="fa-solid fa-shield-halved" /> Secure Member Access
            </span>

            <h1 className="inmba-unified-login-title">Welcome Back</h1>
            <p className="inmba-unified-login-subtitle">
              Enter your INMBA Login ID &amp; password to open your account
              automatically (Civilian, Commercial, or Professional).
            </p>

            {error && (
              <div className="inmba-unified-login-error" role="alert">
                <i className="fa-solid fa-circle-exclamation" />
                <span>{error}</span>
              </div>
            )}

            <form className="inmba-unified-login-form" onSubmit={handleSubmit} noValidate>
              <div className="inmba-unified-field">
                <label htmlFor="unified-login-id">Login ID</label>
                <div className="inmba-unified-input-wrap">
                  <i className="fa-solid fa-id-card" aria-hidden="true" />
                  <input
                    id="unified-login-id"
                    type="text"
                    value={loginId}
                    onChange={(e) => setLoginId(e.target.value)}
                    placeholder="e.g. 1234567 / COM1234567 / PRO1234567"
                    autoComplete="username"
                    disabled={submitting}
                    required
                  />
                </div>
              </div>

              <div className="inmba-unified-field">
                <div className="inmba-unified-label-row">
                  <label htmlFor="unified-login-password">Password</label>
                  <Link to="/forgot_password" className="inmba-unified-forgot">
                    Forgot Password?
                  </Link>
                </div>
                <div className="inmba-unified-input-wrap">
                  <i className="fa-solid fa-lock" aria-hidden="true" />
                  <input
                    id="unified-login-password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    autoComplete="current-password"
                    disabled={submitting}
                    required
                  />
                  <button
                    type="button"
                    className="inmba-unified-eye"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    tabIndex={-1}
                  >
                    <i className={showPassword ? "fa-solid fa-eye-slash" : "fa-solid fa-eye"} />
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className="inmba-unified-submit"
                disabled={submitting}
              >
                {submitting ? (
                  <>
                    <i className="fa-solid fa-spinner fa-spin" /> Signing In...
                  </>
                ) : (
                  <>
                    Login <i className="fa-solid fa-arrow-right" />
                  </>
                )}
              </button>
            </form>

            <div className="inmba-unified-register-row">
              New to INMBA?{" "}
              <Link to="/membership-type">Create an account</Link>
            </div>
          </div>

          <div className="inmba-unified-login-footer">
            <span>
              <i className="fa-solid fa-lock" /> Secure Login
            </span>
            <span>
              <i className="fa-solid fa-shield-halved" /> Protected Member Access
            </span>
          </div>
        </section>
      </main>
    </div>
  );
}
