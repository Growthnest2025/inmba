import React, { useCallback, useEffect, useState } from "react";
import { getCashPaymentStatus } from "../../services/cashPayment.service";
import "./CashPaymentCard.css";

function formatAmount(val) {
  const num = Number(val || 0);
  if (!num || Number.isNaN(num)) return "—";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(num);
}

export default function CashPaymentStatusBanner() {
  const [latest, setLatest] = useState(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getCashPaymentStatus();
      setLatest(data?.latest || null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (!latest) return null;

  const status = String(latest.payment_status || "pending").toLowerCase();
  const label =
    status === "approved"
      ? "Approved"
      : status === "rejected"
      ? "Rejected"
      : "Pending";

  const message =
    status === "approved"
      ? "Cash payment successfully verified."
      : status === "rejected"
      ? "Payment rejected by admin."
      : "Waiting for admin verification.";

  return (
    <div className={`cash-pay-status-banner ${status}`}>
      <div className="cash-pay-status-top">
        <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
          <strong style={{ color: "#0f4d0f", fontSize: "0.95rem" }}>
            <i className="fas fa-money-bill-wave" aria-hidden="true" /> Cash Payment Status
          </strong>
          <span className={`cash-pay-badge ${status}`}>{label}</span>
        </div>

        <button
          type="button"
          className="cash-pay-refresh-btn"
          onClick={load}
          disabled={loading}
          style={{ color: "#0f4d0f", borderColor: "#0f4d0f" }}
        >
          <i className={`fas fa-rotate-right ${loading ? "fa-spin" : ""}`} aria-hidden="true" />
          Refresh
        </button>
      </div>

      <p className="cash-pay-status-msg" style={{ color: "#1f2937", margin: "4px 0 0" }}>
        {message} &nbsp;<strong>Amount:</strong> {formatAmount(latest.amount)}
      </p>

      {latest.admin_remarks && (
        <p className="cash-pay-status-msg" style={{ color: "#4b5563", margin: "6px 0 0" }}>
          <strong>Admin Remarks:</strong> {latest.admin_remarks}
        </p>
      )}
    </div>
  );
}
