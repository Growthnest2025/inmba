import React, { useCallback, useEffect, useState } from "react";
import {
  getCashPaymentStatus,
  submitCashPaymentRequest,
} from "../../services/cashPayment.service";
import "./CashPaymentCard.css";

const SUCCESS_MESSAGE =
  "Your cash payment request has been submitted successfully. Your payment will be verified by the INMBA admin.";

function formatAmount(val) {
  const num = Number(val || 0);
  if (!num || Number.isNaN(num)) return "₹299";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(num);
}

function formatDateTime(val) {
  if (!val) return "—";
  const normalized = typeof val === "string" ? val.replace(" ", "T") : val;
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return String(val);
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function CashPaymentCard({
  amount = 299,
  planName = "INMBA Membership",
  planId = "",
  subscriptionYear = "1",
  disabled = false,
  onSubmitted,
}) {
  const [notes, setNotes] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [loadingStatus, setLoadingStatus] = useState(false);
  const [latestRequest, setLatestRequest] = useState(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const loadStatus = useCallback(async () => {
    setLoadingStatus(true);
    try {
      const data = await getCashPaymentStatus();
      setLatestRequest(data?.latest || null);
    } finally {
      setLoadingStatus(false);
    }
  }, []);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  const currentStatus = String(latestRequest?.payment_status || "").toLowerCase();
  const hasPending = currentStatus === "pending";
  const hasApproved = currentStatus === "approved";

  const handleSubmit = async () => {
    setErrorMsg("");
    setSuccessMsg("");

    if (!confirmed) {
      setErrorMsg("Please confirm that cash payment requires INMBA admin verification.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await submitCashPaymentRequest({
        amount: Number(amount) || 299,
        plan_name: planName,
        plan_id: planId,
        subscription_year: subscriptionYear,
        notes: notes.trim(),
      });

      const msg = res?.message || SUCCESS_MESSAGE;
      setSuccessMsg(msg);
      setLatestRequest(res?.data || null);
      setNotes("");
      setConfirmed(false);
      if (typeof onSubmitted === "function") {
        onSubmitted(res);
      }
    } catch (err) {
      setErrorMsg(err?.message || "Unable to submit cash payment request.");
      if (err?.data) {
        setLatestRequest(err.data);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="cash-pay-card">
      <div className="cash-pay-header">
        <div className="cash-pay-header-left">
          <div className="cash-pay-icon">
            <i className="fas fa-money-bill-wave" aria-hidden="true" />
          </div>
          <div>
            <h4 className="cash-pay-title">Pay by Cash (Admin Verification)</h4>
            <p className="cash-pay-subtitle">
              Submit a cash payment request for manual verification by INMBA admin
            </p>
          </div>
        </div>
        <span className="cash-pay-amount-badge">{formatAmount(amount)}</span>
      </div>

      {latestRequest && (
        <div className={`cash-pay-status-panel status-${currentStatus || "pending"}`}>
          <div className="cash-pay-status-top">
            <span className={`cash-pay-badge ${currentStatus || "pending"}`}>
              <i
                className={
                  currentStatus === "approved"
                    ? "fas fa-circle-check"
                    : currentStatus === "rejected"
                    ? "fas fa-circle-xmark"
                    : "fas fa-clock"
                }
                aria-hidden="true"
              />
              {currentStatus === "approved"
                ? "Approved"
                : currentStatus === "rejected"
                ? "Rejected"
                : "Pending"}
            </span>

            <button
              type="button"
              className="cash-pay-refresh-btn"
              onClick={loadStatus}
              disabled={loadingStatus}
            >
              <i className={`fas fa-rotate-right ${loadingStatus ? "fa-spin" : ""}`} aria-hidden="true" />
              Refresh Status
            </button>
          </div>

          <p className="cash-pay-status-msg">
            {currentStatus === "approved" && "Cash payment successfully verified."}
            {currentStatus === "pending" && "Waiting for admin verification."}
            {currentStatus === "rejected" && "Payment rejected by admin. You may submit a new request or pay online via Razorpay."}
          </p>

          <div className="cash-pay-remarks">
            <strong>Amount:</strong> {formatAmount(latestRequest.amount)} &nbsp;|&nbsp;{" "}
            <strong>Submitted:</strong> {formatDateTime(latestRequest.created_at)}
            {latestRequest.admin_remarks && (
              <div style={{ marginTop: "4px" }}>
                <strong>Admin Remarks:</strong> {latestRequest.admin_remarks}
              </div>
            )}
          </div>
        </div>
      )}

      {successMsg && (
        <div className="cash-pay-success" role="status">
          <i className="fas fa-circle-check" aria-hidden="true" style={{ marginTop: "2px" }} />
          <span>{successMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="cash-pay-error" role="alert">
          <i className="fas fa-triangle-exclamation" aria-hidden="true" /> {errorMsg}
        </div>
      )}

      {!hasApproved && !hasPending && (
        <>
          <div className="cash-pay-info-box">
            <i className="fas fa-circle-info" aria-hidden="true" />
            <div>
              <strong>Manual Verification Required:</strong> Cash payments are{" "}
              <strong>not</strong> marked as successful automatically. Your request will
              stay in <strong>Pending</strong> status until an authorized INMBA admin
              verifies and approves it.
            </div>
          </div>

          <div className="cash-pay-notes-group">
            <label htmlFor="cash-payment-notes">
              Optional Note (e.g., paid to branch / person / receipt reference)
            </label>
            <textarea
              id="cash-payment-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Enter any details to help admin verify your cash payment..."
              maxLength={500}
              disabled={disabled || submitting}
            />
          </div>

          <label className="cash-pay-confirm-row">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
              disabled={disabled || submitting}
            />
            <span>
              I understand that my cash payment request requires manual verification and
              approval by the INMBA admin before my membership payment is activated.
            </span>
          </label>

          <button
            type="button"
            className="cash-pay-submit-btn"
            onClick={handleSubmit}
            disabled={disabled || submitting}
          >
            <i
              className={submitting ? "fas fa-spinner fa-spin" : "fas fa-paper-plane"}
              aria-hidden="true"
            />
            {submitting ? "Submitting Request..." : "Submit Cash Payment Request"}
          </button>
        </>
      )}
    </div>
  );
}
