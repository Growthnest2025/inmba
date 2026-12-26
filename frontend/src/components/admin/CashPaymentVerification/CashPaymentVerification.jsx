import React, { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import {
  approveAdminCashPayment,
  getAdminCashPaymentDetails,
  getAdminCashPayments,
  rejectAdminCashPayment,
} from "../../../services/cashPayment.service";
import "./CashPaymentVerification.css";

const FILTERS = [
  { value: "all", label: "All" },
  { value: "pending", label: "Pending" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
];

function formatAmount(val) {
  const num = Number(val || 0);
  if (!num || Number.isNaN(num)) return "₹0";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(num);
}

function formatDate(val) {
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

export default function CashPaymentVerification() {
  const [filter, setFilter] = useState("all");
  const [requests, setRequests] = useState([]);
  const [summary, setSummary] = useState({ total: 0, pending: 0, approved: 0, rejected: 0 });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [actionLoading, setActionLoading] = useState(false);

  // Modal state: { type: 'view' | 'approve' | 'reject', row, auditLogs: [] }
  const [modal, setModal] = useState(null);
  const [remarks, setRemarks] = useState("");

  const loadRequests = useCallback(async (selectedFilter = filter) => {
    setLoading(true);
    setError("");
    try {
      const data = await getAdminCashPayments(selectedFilter);
      setRequests(data?.requests || []);
      setSummary(data?.summary || { total: 0, pending: 0, approved: 0, rejected: 0 });
    } catch (err) {
      setError(err?.message || "Failed to load cash payment requests.");
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    loadRequests(filter);
  }, [filter, loadRequests]);

  const openViewModal = async (row) => {
    setModal({ type: "view", row, auditLogs: [] });
    try {
      const details = await getAdminCashPaymentDetails(row.id);
      if (details) {
        setModal({
          type: "view",
          row: details.request || row,
          auditLogs: details.auditLogs || [],
        });
      }
    } catch {}
  };

  const openApproveModal = (row) => {
    setRemarks("");
    setModal({ type: "approve", row, auditLogs: [] });
  };

  const openRejectModal = (row) => {
    setRemarks("");
    setModal({ type: "reject", row, auditLogs: [] });
  };

  const closeModal = () => {
    if (actionLoading) return;
    setModal(null);
    setRemarks("");
  };

  const handleConfirmApprove = async () => {
    if (!modal?.row) return;
    setActionLoading(true);
    try {
      const res = await approveAdminCashPayment(modal.row.id, remarks.trim());
      toast.success(res?.message || "Cash payment approved successfully.");
      setModal(null);
      setRemarks("");
      await loadRequests(filter);
    } catch (err) {
      toast.error(err?.message || "Failed to approve cash payment.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleConfirmReject = async () => {
    if (!modal?.row) return;
    if (!remarks.trim()) {
      toast.error("Please enter a rejection reason.");
      return;
    }
    setActionLoading(true);
    try {
      const res = await rejectAdminCashPayment(modal.row.id, remarks.trim());
      toast.success(res?.message || "Cash payment rejected.");
      setModal(null);
      setRemarks("");
      await loadRequests(filter);
    } catch (err) {
      toast.error(err?.message || "Failed to reject cash payment.");
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <section className="admin-cash-section" id="cash-payment-verification">
      <div className="admin-cash-header">
        <div>
          <h2 className="admin-cash-title">
            <i className="fas fa-money-bill-wave" aria-hidden="true" />
            Cash Payment Verification
          </h2>
          <p className="admin-cash-subtitle">
            Review, verify, approve, or reject member cash payment requests manually.
          </p>
        </div>

        <div className="admin-cash-controls">
          {FILTERS.map((f) => (
            <button
              key={f.value}
              type="button"
              className={`admin-cash-filter-btn ${filter === f.value ? "active" : ""}`}
              onClick={() => setFilter(f.value)}
            >
              {f.label}
            </button>
          ))}

          <button
            type="button"
            className="admin-cash-refresh-btn"
            onClick={() => loadRequests(filter)}
            disabled={loading}
          >
            <i className={`fas fa-rotate-right ${loading ? "fa-spin" : ""}`} aria-hidden="true" />
            Refresh
          </button>
        </div>
      </div>

      <div className="admin-cash-summary-grid">
        <div className="admin-cash-stat">
          <span>Total Requests</span>
          <strong>{summary.total}</strong>
        </div>
        <div className="admin-cash-stat pending">
          <span>Pending</span>
          <strong>{summary.pending}</strong>
        </div>
        <div className="admin-cash-stat approved">
          <span>Approved</span>
          <strong>{summary.approved}</strong>
        </div>
        <div className="admin-cash-stat rejected">
          <span>Rejected</span>
          <strong>{summary.rejected}</strong>
        </div>
      </div>

      {error && (
        <div
          style={{
            background: "#fef2f2",
            border: "1px solid #fecaca",
            color: "#991b1b",
            borderRadius: "10px",
            padding: "10px 14px",
            marginBottom: "14px",
            fontSize: "0.88rem",
          }}
        >
          <i className="fas fa-triangle-exclamation" aria-hidden="true" /> {error}
        </div>
      )}

      <div className="admin-cash-table-wrap">
        {loading && requests.length === 0 ? (
          <div className="admin-cash-empty">
            <i className="fas fa-spinner fa-spin" aria-hidden="true" /> Loading cash payment requests...
          </div>
        ) : requests.length === 0 ? (
          <div className="admin-cash-empty">
            No cash payment requests found for the selected filter.
          </div>
        ) : (
          <table className="admin-cash-table">
            <thead>
              <tr>
                <th>User Name</th>
                <th>User ID</th>
                <th>Payment Amount</th>
                <th>Payment Date</th>
                <th>Payment Method</th>
                <th>Payment Status</th>
                <th>Verification Actions</th>
              </tr>
            </thead>
            <tbody>
              {requests.map((row) => {
                const status = String(row.payment_status || "pending").toLowerCase();
                const isPending = status === "pending";
                return (
                  <tr key={row.id}>
                    <td>
                      <strong>{row.user_name || "Member"}</strong>
                      <div style={{ fontSize: "0.78rem", color: "#6b7280" }}>
                        {row.membership_type || ""}
                      </div>
                    </td>
                    <td>{row.login_id || row.member_id || "—"}</td>
                    <td><strong>{formatAmount(row.amount)}</strong></td>
                    <td>{formatDate(row.created_at)}</td>
                    <td style={{ textTransform: "capitalize" }}>
                      <i className="fas fa-money-bill-wave" aria-hidden="true" style={{ color: "#0f4d0f" }} />{" "}
                      {row.payment_method || "cash"}
                    </td>
                    <td>
                      <span className={`admin-cash-badge ${status}`}>
                        {status}
                      </span>
                    </td>
                    <td>
                      <div className="admin-cash-actions">
                        <button
                          type="button"
                          className="admin-cash-btn view"
                          onClick={() => openViewModal(row)}
                        >
                          <i className="fas fa-eye" aria-hidden="true" /> View Details
                        </button>
                        {isPending && (
                          <>
                            <button
                              type="button"
                              className="admin-cash-btn approve"
                              onClick={() => openApproveModal(row)}
                            >
                              <i className="fas fa-check" aria-hidden="true" /> Approve
                            </button>
                            <button
                              type="button"
                              className="admin-cash-btn reject"
                              onClick={() => openRejectModal(row)}
                            >
                              <i className="fas fa-xmark" aria-hidden="true" /> Reject
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Confirmation & Details Modal */}
      {modal && (
        <div className="admin-cash-modal-backdrop" onClick={closeModal}>
          <div className="admin-cash-modal" onClick={(e) => e.stopPropagation()}>
            <h3>
              {modal.type === "approve" && "Confirm Cash Payment Approval"}
              {modal.type === "reject" && "Confirm Cash Payment Rejection"}
              {modal.type === "view" && "Cash Payment Request Details"}
            </h3>

            <div className="admin-cash-detail-grid">
              <div>
                <strong>User Name</strong>
                {modal.row.user_name || "Member"}
              </div>
              <div>
                <strong>User ID</strong>
                {modal.row.login_id || modal.row.member_id || "—"}
              </div>
              <div>
                <strong>Amount</strong>
                {formatAmount(modal.row.amount)}
              </div>
              <div>
                <strong>Status</strong>
                <span className={`admin-cash-badge ${modal.row.payment_status}`}>
                  {modal.row.payment_status}
                </span>
              </div>
              <div>
                <strong>Plan</strong>
                {modal.row.plan_name || "—"}
              </div>
              <div>
                <strong>Submitted Date</strong>
                {formatDate(modal.row.created_at)}
              </div>
              {modal.row.email && (
                <div>
                  <strong>Email</strong>
                  {modal.row.email}
                </div>
              )}
              {modal.row.phone && (
                <div>
                  <strong>Phone</strong>
                  {modal.row.phone}
                </div>
              )}
              {modal.row.verified_by_name && (
                <div>
                  <strong>Verified By</strong>
                  {modal.row.verified_by_name}
                </div>
              )}
              {modal.row.verified_at && (
                <div>
                  <strong>Verified At</strong>
                  {formatDate(modal.row.verified_at)}
                </div>
              )}
            </div>

            {modal.row.notes && (
              <div style={{ fontSize: "0.86rem", marginBottom: "12px", background: "#f8fbf8", padding: "10px", borderRadius: "8px" }}>
                <strong>Member Note:</strong> {modal.row.notes}
              </div>
            )}

            {modal.row.admin_remarks && modal.type === "view" && (
              <div style={{ fontSize: "0.86rem", marginBottom: "12px", background: "#f1f5f9", padding: "10px", borderRadius: "8px" }}>
                <strong>Admin Remarks:</strong> {modal.row.admin_remarks}
              </div>
            )}

            {modal.type === "approve" && (
              <div>
                <label style={{ fontSize: "0.86rem", fontWeight: 600 }}>
                  Admin Remarks (Optional)
                </label>
                <textarea
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="Optional verification note (e.g. cash received in office)..."
                />
              </div>
            )}

            {modal.type === "reject" && (
              <div>
                <label style={{ fontSize: "0.86rem", fontWeight: 600, color: "#991b1b" }}>
                  Rejection Reason (Required) *
                </label>
                <textarea
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="Enter reason for rejecting this cash payment request..."
                />
              </div>
            )}

            {modal.type === "view" && modal.auditLogs && modal.auditLogs.length > 0 && (
              <div className="admin-cash-audit-list">
                <strong style={{ fontSize: "0.82rem", color: "#0f4d0f" }}>
                  Verification Audit Trail
                </strong>
                {modal.auditLogs.map((log) => (
                  <div key={log.id} className="admin-cash-audit-item">
                    <strong>{log.action}</strong> ({log.old_status || "—"} → {log.new_status || "—"})
                    {log.admin_username ? ` by ${log.admin_username}` : ""} — {formatDate(log.created_at)}
                    {log.remarks && <div style={{ color: "#6b7280" }}>{log.remarks}</div>}
                  </div>
                ))}
              </div>
            )}

            <div className="admin-cash-modal-actions">
              <button
                type="button"
                className="admin-cash-btn view"
                onClick={closeModal}
                disabled={actionLoading}
              >
                Close
              </button>

              {modal.type === "approve" && (
                <button
                  type="button"
                  className="admin-cash-btn approve"
                  onClick={handleConfirmApprove}
                  disabled={actionLoading}
                >
                  {actionLoading ? "Approving..." : "Confirm Approve"}
                </button>
              )}

              {modal.type === "reject" && (
                <button
                  type="button"
                  className="admin-cash-btn reject"
                  onClick={handleConfirmReject}
                  disabled={actionLoading}
                >
                  {actionLoading ? "Rejecting..." : "Confirm Reject"}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
