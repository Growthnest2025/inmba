import axios from "axios";
import api, { BACKEND_URL } from "../api/api";

const adminCashApi = axios.create({
  baseURL: BACKEND_URL,
  withCredentials: true,
  timeout: 30000,
  headers: {
    Accept: "application/json",
    "Content-Type": "application/json",
  },
});

adminCashApi.interceptors.request.use((config) => {
  config.withCredentials = true;
  try {
    if (typeof localStorage !== "undefined") {
      const token =
        localStorage.getItem("inmba_admin_token") ||
        localStorage.getItem("inmba_session_token");
      if (token && !config.headers.Authorization) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    }
  } catch {}
  return config;
});

function extractError(error, fallback) {
  return (
    error?.response?.data?.message ||
    error?.apiMessage ||
    error?.message ||
    fallback
  );
}

/* =========================================================
   MEMBER CASH PAYMENT APIs
========================================================= */

export async function submitCashPaymentRequest(payload = {}) {
  try {
    const res = await api.post("/payments/cash", payload);
    return res.data;
  } catch (error) {
    const err = new Error(extractError(error, "Unable to submit cash payment request."));
    err.statusCode = error?.response?.status || 0;
    err.code = error?.response?.data?.code || "";
    err.data = error?.response?.data?.data || null;
    throw err;
  }
}

export async function getCashPaymentStatus() {
  try {
    const res = await api.get("/payments/cash/status");
    return res.data?.data || { hasRequest: false, latest: null, requests: [] };
  } catch (error) {
    return { hasRequest: false, latest: null, requests: [] };
  }
}

/* =========================================================
   ADMIN CASH PAYMENT VERIFICATION APIs
========================================================= */

export async function getAdminCashPayments(status = "all") {
  try {
    const res = await adminCashApi.get("/api/admin/cash-payments", {
      params: { status },
    });
    return (
      res.data?.data || {
        requests: [],
        summary: { total: 0, pending: 0, approved: 0, rejected: 0 },
      }
    );
  } catch (error) {
    const err = new Error(extractError(error, "Failed to load cash payment requests."));
    err.statusCode = error?.response?.status || 0;
    throw err;
  }
}

export async function getAdminCashPaymentDetails(id) {
  try {
    const res = await adminCashApi.get(`/api/admin/cash-payments/${id}`);
    return res.data?.data || null;
  } catch (error) {
    const err = new Error(extractError(error, "Failed to load cash payment details."));
    err.statusCode = error?.response?.status || 0;
    throw err;
  }
}

export async function approveAdminCashPayment(id, adminRemarks = "") {
  try {
    const res = await adminCashApi.post(`/api/admin/cash-payments/${id}/approve`, {
      admin_remarks: adminRemarks,
    });
    return res.data;
  } catch (error) {
    const err = new Error(extractError(error, "Failed to approve cash payment."));
    err.statusCode = error?.response?.status || 0;
    throw err;
  }
}

export async function rejectAdminCashPayment(id, adminRemarks = "") {
  try {
    const res = await adminCashApi.post(`/api/admin/cash-payments/${id}/reject`, {
      admin_remarks: adminRemarks,
    });
    return res.data;
  } catch (error) {
    const err = new Error(extractError(error, "Failed to reject cash payment."));
    err.statusCode = error?.response?.status || 0;
    throw err;
  }
}
