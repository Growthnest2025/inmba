import React, {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  Link,
  useNavigate,
} from "react-router-dom";

import {
  QRCodeCanvas,
} from "qrcode.react";

import {
  toast,
} from "react-toastify";

import {
  useAuth,
} from "../../../context/AuthContext";
import CashPaymentStatusBanner from "../../../components/CashPayment/CashPaymentStatusBanner";

import {
  getMemberDashboard,
} from "../../../services/member.service";

import api, {
  BACKEND_URL,
} from "../../../api/api";

import "./CommercialDashboard.css";
import { toText, asObject, toNumber } from "../../../utils/commonHelpers";


/* =========================================================
   HELPERS
========================================================= */




const getBackendFileUrl = (
  value
) => {
  const path =
    toText(
      value
    );

  if (!path) {
    return "";
  }

  if (
    path.startsWith(
      "http://"
    ) ||
    path.startsWith(
      "https://"
    ) ||
    path.startsWith(
      "data:"
    ) ||
    path.startsWith(
      "blob:"
    )
  ) {
    return path;
  }

  if (
    path.startsWith(
      "/"
    )
  ) {
    return `${BACKEND_URL}${path}`;
  }

  return `${BACKEND_URL}/${path}`;
};


const formatDate = (
  value
) => {
  if (!value) {
    return "Not available";
  }

  const date =
    new Date(
      typeof value ===
        "string"
        ? value.replace(
            " ",
            "T"
          )
        : value
    );

  if (
    Number.isNaN(
      date.getTime()
    )
  ) {
    return toText(
      value,
      "Not available"
    );
  }

  return date.toLocaleDateString(
    "en-IN",
    {
      month:
        "short",

      year:
        "numeric",
    }
  );
};


const normalizeStatus = (
  value,
  fallback = "pending"
) => {
  return toText(
    value,
    fallback
  )
    .toLowerCase()
    .replace(
      /\s+/g,
      "_"
    );
};


const statusLabel = (
  value
) => {
  const status =
    normalizeStatus(
      value
    );

  if (
    status ===
      "approved" ||
    status ===
      "paid"
  ) {
    return "Approved";
  }

  if (
    status ===
    "submitted"
  ) {
    return "Submitted";
  }

  if (
    status ===
      "under_review" ||
    status ===
      "under-review"
  ) {
    return "Under Review";
  }

  if (
    status ===
    "rejected"
  ) {
    return "Rejected";
  }

  if (
    status ===
    "draft"
  ) {
    return "Draft";
  }

  return "Pending";
};


const copyText = async (
  value
) => {
  const text =
    toText(
      value
    );

  if (!text) {
    throw new Error(
      "Nothing to copy."
    );
  }

  if (
    navigator.clipboard &&
    window.isSecureContext
  ) {
    await navigator.clipboard
      .writeText(
        text
      );

    return;
  }

  const textarea =
    document.createElement(
      "textarea"
    );

  textarea.value =
    text;

  textarea.style.position =
    "fixed";

  textarea.style.opacity =
    "0";

  document.body.appendChild(
    textarea
  );

  textarea.focus();

  textarea.select();

  document.execCommand(
    "copy"
  );

  textarea.remove();
};


/* =========================================================
   NORMALIZE DASHBOARD
========================================================= */

const normalizeDashboardData = (
  raw
) => {
  const root =
    asObject(
      raw
    );

  const dashboard =
    asObject(
      root.dashboard
    );

  const source =
    Object.keys(
      dashboard
    ).length
      ? dashboard
      : root;

  const member =
    asObject(
      source.member ||
      source.user ||
      root.member ||
      root.user
    );

  const network =
    asObject(
      source.network ||
      source.network_stats ||
      source.stats
    );

  const sponsor =
    asObject(
      source.referred_user ||
      source.sponsor ||
      source.referrer
    );

  const direct =
    toNumber(
      source.direct ??
      source.direct_count ??
      network.direct ??
      network.direct_count
    );

  const indirect =
    toNumber(
      source.indirect ??
      source.indirect_count ??
      network.indirect ??
      network.indirect_count
    );

  return {
    member,

    network,

    sponsor,

    direct,

    indirect,

    total:
      toNumber(
        source.network_strength ??
        network.total ??
        direct +
          indirect
      ),

    paidDirect:
      toNumber(
        source.paid_direct ??
        network.paid_direct ??
        network.direct_paid
      ),

    unpaidDirect:
      toNumber(
        source.unpaid_direct ??
        network.unpaid_direct ??
        network.direct_unpaid
      ),

    paidIndirect:
      toNumber(
        source.paid_indirect ??
        network.paid_indirect ??
        network.indirect_paid
      ),

    unpaidIndirect:
      toNumber(
        source.unpaid_indirect ??
        network.unpaid_indirect ??
        network.indirect_unpaid
      ),

    referralId:
      toText(
        source.referral_id ??
        member.referral_id
      ),

    acknowledgementUrl:
      getBackendFileUrl(
        source.acknowledgement_url ??
        member.acknowledgement_url
      ),
  };
};


/* =========================================================
   SUMMARY CARD
========================================================= */

function SummaryCard({
  icon,
  label,
  value,
  status = false,
}) {
  return (
    <article className="commercial-dashboard-summary-card">

      <div className="commercial-dashboard-summary-icon">
        <i
          className={icon}
          aria-hidden="true"
        />
      </div>

      <div>

        <p>
          {label}
        </p>

        <h3
          className={
            status
              ? "commercial-dashboard-status-value"
              : ""
          }
        >
          {value}
        </h3>

      </div>

    </article>
  );
}


/* =========================================================
   DASHBOARD
========================================================= */

export default function CommercialDashboard() {

  const navigate =
    useNavigate();


  const {
    member:
      sessionMember,

    clearMemberSession,
    memberLogout,
  } =
    useAuth();

  const handleLogout = async () => {
    try {
      if (memberLogout) {
        await memberLogout();
      }
    } catch {}
    clearMemberSession();
    toast.success("Logged out successfully.");
    navigate("/login/commercial", { replace: true });
  };


  const [
    dashboardData,
    setDashboardData,
  ] =
    useState(
      null
    );


  const [
    commercialKyc,
    setCommercialKyc,
  ] =
    useState(
      null
    );


  const [
    commercialPayment,
    setCommercialPayment,
  ] =
    useState(
      null
    );


  const [
    loading,
    setLoading,
  ] =
    useState(
      true
    );


  const [
    error,
    setError,
  ] =
    useState(
      ""
    );


  /* =======================================================
     LOAD
  ======================================================= */

  const loadDashboard =
    useCallback(
      async () => {

        try {

          setLoading(
            true
          );

          setError(
            ""
          );


          const storedCommercialLoginId =
            toText(
              sessionStorage.getItem(
                "commercial_login_id"
              ) ||
              sessionStorage.getItem(
                "inmba_commercial_login_id"
              ) ||
              localStorage.getItem(
                "commercial_login_id"
              )
            );


          const [
            dashboardResult,
            kycResult,
            paymentResult,
          ] =
            await Promise.allSettled([
              getMemberDashboard(),

              api.get(
                "/commercial-kyc"
              ),

api.get(
  "/commercial-payment"
),
            ]);


          if (
            dashboardResult.status ===
            "fulfilled"
          ) {

            setDashboardData(
              normalizeDashboardData(
                dashboardResult.value
                  ?.data ??
                dashboardResult.value
              )
            );

          }


          if (
            kycResult.status ===
            "fulfilled"
          ) {
            const rawKyc =
              kycResult.value?.data?.data?.commercialKyc ||
              kycResult.value?.data?.commercialKyc ||
              kycResult.value?.data?.data ||
              kycResult.value?.data ||
              {};

            setCommercialKyc(
              asObject(
                rawKyc
              )
            );

          }


          if (
            paymentResult.status ===
            "fulfilled"
          ) {

            const paymentResponse =
              paymentResult.value
                ?.data;

            const paymentData =
              paymentResponse
                ?.data
                ?.payment ||
              paymentResponse
                ?.payment ||
              paymentResponse
                ?.data ||
              paymentResponse ||
              null;

            setCommercialPayment(
              paymentData &&
              typeof paymentData ===
                "object"
                ? paymentData
                : null
            );

          }


          if (
            dashboardResult.status ===
            "rejected"
          ) {

            console.warn(
              "Commercial dashboard member summary unavailable:",
              dashboardResult.reason
            );

            setDashboardData(
              null
            );

          }

        } catch (
          requestError
        ) {

          console.error(
            "Commercial Dashboard Error:",
            requestError
          );


          setError(
            requestError?.response
              ?.data
              ?.message ||
            requestError?.message ||
            "Unable to load Commercial Dashboard."
          );

        } finally {

          setLoading(
            false
          );

        }

      },
      [
        clearMemberSession,
        navigate,
      ]
    );


  useEffect(
    () => {

      loadDashboard();

    },
    [
      loadDashboard,
    ]
  );


  /* =======================================================
     MEMBER
  ======================================================= */

  const member =
    useMemo(
      () => ({
        ...asObject(
          sessionMember
        ),

        ...asObject(
          dashboardData
            ?.member
        ),

        ...asObject(
          commercialKyc
        ),
      }),
      [
        sessionMember,
        dashboardData,
        commercialKyc,
      ]
    );


  /* =======================================================
     DETAILS
  ======================================================= */

  const localDraft = useMemo(() => {
    try {
      const draftStr = localStorage.getItem("inmba_commercial_kyc_draft");
      return draftStr ? JSON.parse(draftStr) : {};
    } catch {
      return {};
    }
  }, []);

  const ownerName =
    toText(
      commercialKyc?.sections?.A?.owner_full_legal_name ||
      commercialKyc?.full_legal_name ||
      localDraft.A?.owner_full_legal_name ||
      member.full_legal_name ||
      member.full_name ||
      member.first_name ||
      localStorage.getItem("inmba_commercial_owner_name"),
      "Commercial Member"
    );


  const businessName =
    toText(
      commercialKyc?.sections?.B?.business_name ||
      commercialKyc?.sections?.B?.business_company_name ||
      commercialKyc?.business_name ||
      localDraft.B?.business_name ||
      localDraft.B?.business_company_name ||
      member.business_name ||
      member.occupation ||
      localStorage.getItem("inmba_commercial_business_name"),
      "Business Member"
    );


  const loginId =
    toText(
      member.login_id ||
      member.loginId ||
      sessionStorage.getItem(
        "inmba_commercial_login_id"
      ) ||
      sessionStorage.getItem(
        "commercial_login_id"
      ),
      "Not available"
    );

  const validLoginId =
    loginId !== "Not available" && Boolean(loginId.trim());

  const frontendBaseUrl =
    typeof window !== "undefined" &&
    !window.location.hostname.includes("vercel.app") &&
    !window.location.hostname.includes("localhost") &&
    !window.location.hostname.includes("127.0.0.1")
      ? window.location.origin
      : "https://inmba.org";


  const storedPlan =
    useMemo(
      () => {

        try {

          const value =
            sessionStorage.getItem(
              "commercial_selected_plan"
            );

          return value
            ? JSON.parse(
                value
              )
            : {};

        } catch {

          return {};

        }

      },
      []
    );


  const businessType =
    toText(
      commercialKyc?.sections?.B?.business_type ||
      commercialKyc?.business_type ||
      localDraft.B?.business_type ||
      member.business_type ||
      member.business_category ||
      localStorage.getItem("inmba_commercial_business_type"),
      "Not specified"
    );


  const city =
    toText(
      commercialKyc?.sections?.C?.registered_business_address ||
      commercialKyc?.sections?.C?.branch_locations ||
      localDraft.C?.registered_business_address ||
      member.city ||
      member.district ||
      member.entity_district ||
      localStorage.getItem("inmba_commercial_city"),
      "Not specified"
    );


  const createdAt =
    formatDate(
      member.created_at ||
      member.createdAt
    );


  const profilePhoto =
    getBackendFileUrl(
      dashboardData?.business?.logo ||
      dashboardData?.business?.business_logo ||
      commercialKyc?.values?.business_logo ||
      commercialKyc?.files?.business_logo ||
      member.profile_pic_url ||
      member.profile_photo_url ||
      member.profile_pic ||
      member.logo_url ||
      member.business_logo
    );


  /* =======================================================
     PAYMENT
  ======================================================= */

  const rawPaymentStatus = toText(
    commercialPayment?.payment_status ||
    commercialPayment?.status ||
    member?.payment_status ||
    member?.paymentStatus ||
    dashboardData?.member?.payment_status ||
    dashboardData?.payment_status ||
    sessionMember?.payment_status,
    "pending"
  ).toLowerCase().trim();

  const isPaymentApproved =
    ["approved", "paid", "completed", "success", "successful"].includes(rawPaymentStatus) ||
    Boolean(commercialPayment?.approved) ||
    Boolean(member?.is_approved || member?.is_payment_approved || dashboardData?.is_approved || dashboardData?.member?.is_approved);

  const paymentStatus =
    isPaymentApproved ? "approved" : normalizeStatus(rawPaymentStatus, "pending");

  const paymentStatusLabel =
    isPaymentApproved ? "Approved" : statusLabel(paymentStatus);

  const isAdminApproved =
    isPaymentApproved;


  /*
    STRICT PLAN SOURCE

    IMPORTANT:
    QR / Public Profile access must NEVER be decided from:
    - old sessionStorage
    - old member.amount
    - previous selected plan

    Premium access is decided ONLY from the CURRENT backend
    Commercial payment record approved by admin.
  */

const backendPlanId =
  toText(
    commercialPayment?.plan?.id ||
    commercialPayment?.plan_id
  ).toLowerCase();

const backendAmount =
  toNumber(
    commercialPayment?.amount ||
    commercialPayment?.plan?.amount
  );

  /*
    UI fallback only.
    This is used to display the selected membership before/while
    payment information is loading. It NEVER unlocks Premium access.
  */
  const selectedPlanId =
    backendPlanId ||
    toText(
      storedPlan?.id ||
      storedPlan?.plan_id
    ).toLowerCase();

  const selectedAmount =
    backendAmount ||
    toNumber(
      storedPlan?.amount
    );

  /*
    STRICT MEMBERSHIP RULE

    Basic:
      plan_id = basic
      amount  = 300

    Premium:
      plan_id = profile_upgrade
      amount  = 1500

    Do not use >= 1500.
    Do not accept aliases such as premium / upgrade / full.
  */
  const isPremium =
    backendPlanId === "profile_upgrade" ||
    backendAmount === 2999 || backendAmount === 1500 ||
    selectedPlanId === "profile_upgrade" ||
    selectedAmount === 2999 || selectedAmount === 1500;

  const isBasic = !isPremium;

  const hasPaidPlan =
    isBasic ||
    isPremium;

  const membershipType =
    isPremium
      ? "Profile Upgrade ₹2999"
      : isBasic
        ? "Basic Membership ₹299"
        : "Commercial Member";

  /*
    FINAL COMMERCIAL ACCESS RULES

    Login / no payment:
      ✅ Referral ID
      ✅ Referral Link
      ❌ QR / Public Profile
      ❌ Royalty / Rewards

    ₹300 Basic + Admin Approved:
      ✅ Referral ID
      ✅ Referral Link
      ✅ QR / Public Profile
      ❌ Royalty / Rewards

    ₹1500 Profile Upgrade + Admin Approved:
      ✅ Referral ID
      ✅ Referral Link
      ✅ QR / Public Profile
      ✅ Royalty / Rewards
  */
  /* =======================================================
     COMMERCIAL KYC & APPROVAL STATUS
  ======================================================= */

  const kycStatus =
    normalizeStatus(
      commercialKyc?.kyc_status ||
      dashboardData?.kyc?.status ||
      dashboardData?.kyc?.kyc_status ||
      member?.commercial_kyc_status ||
      member?.kyc_status,
      "draft"
    );

  const kycStatusLabel =
    statusLabel(
      kycStatus
    );

  const isKycApproved =
    kycStatus === "approved";

  /*
    QR / Public Profile access unlocks:
    - Basic (₹300): Unlocks as soon as Payment is approved by Admin!
    - Premium (₹1500): Unlocks when both Payment & KYC are approved by Admin.
  */
  const hasQrPublicProfileAccess =
    Boolean(
      validLoginId &&
      isPaymentApproved &&
      (isBasic || isKycApproved)
    );

  const hasRoyaltyRewardsAccess =
    Boolean(
      isPaymentApproved &&
      isKycApproved &&
      isPremium
    );

  const hasNetworkAccess =
    hasRoyaltyRewardsAccess;


  /* =======================================================
     NETWORK
  ======================================================= */

  const directNetwork =
    toNumber(
      dashboardData
        ?.direct ??
      dashboardData
        ?.network?.direct ??
      dashboardData
        ?.stats?.direct_members ??
      member.direct_network
    );


  const indirectNetwork =
    toNumber(
      dashboardData
        ?.indirect ??
      dashboardData
        ?.network?.indirect ??
      dashboardData
        ?.stats?.indirect_members ??
      member.indirect_network
    );


  const totalNetwork =
    toNumber(
      dashboardData
        ?.total ??
      dashboardData
        ?.total_network ??
      dashboardData
        ?.network?.total ??
      dashboardData
        ?.stats?.total_team ??
      dashboardData
        ?.networkStrength ??
      (directNetwork +
        indirectNetwork)
    );


  /* =======================================================
     PUBLIC PROFILE
  ======================================================= */

  const publicProfilePath =
    hasQrPublicProfileAccess &&
    validLoginId
      ? `/commercial/public-profile/${encodeURIComponent(
          loginId
        )}`
      : "";


  const publicProfileUrl =
    publicProfilePath
      ? `${frontendBaseUrl}${publicProfilePath}`
      : "";


  /* =======================================================
     REFERRAL
  ======================================================= */

  const referralId =
    toText(
      commercialKyc
        ?.referral_id ||
      dashboardData
        ?.referralId ||
      member.referral_id
    );


  const referralLink =
    referralId
      ? `${frontendBaseUrl}/membership-type?ref=${encodeURIComponent(
          referralId
        )}`
      : "";

  // Referral is only unlocked once payment is approved by admin
  const hasReferralAccess =
    Boolean(
      isPaymentApproved &&
      referralId &&
      referralId !== "Not available"
    );


  const handleCopyReferral =
    async () => {

      try {

        await copyText(
          referralId
        );

        toast.success(
          "Referral code copied."
        );

      } catch {

        toast.error(
          "Unable to copy referral code."
        );

      }

    };


  const handleCopyReferralLink =
    async () => {

      try {

        await copyText(
          referralLink
        );

        toast.success(
          "Referral link copied."
        );

      } catch {

        toast.error(
          "Unable to copy referral link."
        );

      }

    };


  /* =======================================================
     LOADING
  ======================================================= */

  if (
    loading
  ) {

    return (

      <main className="commercial-dashboard-page">

        <div className="commercial-dashboard-state">

          <div className="commercial-dashboard-spinner" />

          <h2>
            Loading Commercial Dashboard
          </h2>

          <p>
            Please wait while we load your
            Commercial membership information.
          </p>

        </div>

      </main>

    );

  }


  /* =======================================================
     ERROR
  ======================================================= */

  if (
    error
  ) {

    return (

      <main className="commercial-dashboard-page">

        <div className="commercial-dashboard-state">

          <div className="commercial-dashboard-state-icon">
            <i className="fas fa-triangle-exclamation" />
          </div>

          <h2>
            Dashboard Unavailable
          </h2>

          <p>
            {error}
          </p>

          <button
            type="button"
            className="commercial-dashboard-primary-button"
            onClick={
              loadDashboard
            }
          >
            <i className="fas fa-rotate-right" />

            Try Again
          </button>

        </div>

      </main>

    );

  }


  /* =======================================================
     PAGE
  ======================================================= */

  return (

    <main className="commercial-dashboard-page">

      <div className="commercial-dashboard-container">
        <CashPaymentStatusBanner />


        {/* =================================================
            HERO
        ================================================= */}

        <section className="commercial-dashboard-hero">

          <div className="commercial-dashboard-profile">

            <div className="commercial-dashboard-avatar">

              {profilePhoto ? (

                <img
                  src={
                    profilePhoto
                  }
                  alt={
                    businessName
                  }
                />

              ) : (

                <span>
                  {businessName
                    .charAt(0)
                    .toUpperCase()}
                </span>

              )}

            </div>


            <div>

              <p className="commercial-dashboard-eyebrow">
                INMBA Commercial Portal
              </p>

              <h1>
                Welcome,{" "}
                {businessName}
              </h1>

              <p className="commercial-dashboard-hero-description">
                Manage your business profile,
                Commercial KYC, network,
                referral and membership
                information.
              </p>

            </div>

          </div>


          <div className="commercial-dashboard-hero-actions" style={{ display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap" }}>
            <button
              type="button"
              className="commercial-dashboard-refresh-button"
              onClick={
                loadDashboard
              }
            >
              <i className="fas fa-rotate" />

              Refresh
            </button>

            <button
              type="button"
              className="commercial-dashboard-logout-button"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "8px",
                padding: "10px 16px",
                background: "#fef2f2",
                border: "1px solid #fee2e2",
                borderRadius: "10px",
                color: "#dc2626",
                fontWeight: "600",
                fontSize: "14px",
                cursor: "pointer",
                transition: "all 0.2s ease",
              }}
              onClick={
                handleLogout
              }
            >
              <i className="fas fa-arrow-right-from-bracket" />

              Logout
            </button>
          </div>

        </section>


        {/* =================================================
            PAYMENT ALERT
        ================================================= */}

        {hasPaidPlan && !isAdminApproved && (

          <section className="commercial-dashboard-alert">

            <div className="commercial-dashboard-alert-icon">

              <i className="fas fa-clock" />

            </div>


            <div>

              <h2>
                Payment Verification Pending
              </h2>

              <p>
                Your Commercial payment is waiting
                for admin verification. Benefits will
                unlock after approval.
              </p>

            </div>


            <Link
              to="/commercial/payment"
              className="commercial-dashboard-alert-link"
            >
              View Payment
            </Link>

          </section>

        )}


        {/* =================================================
            SUMMARY
        ================================================= */}

        <section className="commercial-dashboard-summary-grid">

          <SummaryCard
            icon="fas fa-wallet"
            label="Membership Plan"
            value={
              membershipType
            }
          />

          <SummaryCard
            icon="fas fa-share-nodes"
            label="Referral Access"
            value={
              hasReferralAccess
                ? "Enabled"
                : "Locked"
            }
          />

          <SummaryCard
            icon="fas fa-qrcode"
            label="QR / Public Profile"
            value={
              hasQrPublicProfileAccess
                ? "Enabled"
                : "Locked"
            }
          />

          <SummaryCard
            icon="fas fa-gift"
            label="Royalty / Rewards"
            value={
              hasRoyaltyRewardsAccess
                ? "Enabled"
                : "Locked"
            }
          />

          <SummaryCard
            icon="fas fa-circle-check"
            label="Payment Status"
            value={
              paymentStatusLabel
            }
            status
          />

        </section>


        {/* =================================================
            MAIN GRID
        ================================================= */}

        <div className="commercial-dashboard-main-grid">


          {/* ACCOUNT */}

          <section className="commercial-dashboard-card">

            <div className="commercial-dashboard-card-header">

              <div>

                <span className="commercial-dashboard-card-icon">

                  <i className="fas fa-building" />

                </span>

                <div>

                  <p>
                    Commercial Information
                  </p>

                  <h2>
                    Business Account
                  </h2>

                </div>

              </div>


              <span
                className={`commercial-dashboard-status commercial-dashboard-status-${paymentStatus}`}
              >
                {paymentStatusLabel}
              </span>

            </div>


            <div className="commercial-dashboard-info-list">

              <InfoRow
                label="Business Name"
                value={
                  businessName
                }
              />

              <InfoRow
                label="Owner Name"
                value={
                  ownerName
                }
              />

              <InfoRow
                label="Login ID"
                value={
                  loginId
                }
              />

              <InfoRow
                label="Membership"
                value={
                  membershipType
                }
              />

              <InfoRow
                label="Business Type"
                value={
                  businessType
                }
              />

              <InfoRow
                label="Location"
                value={
                  city
                }
              />

              <InfoRow
                label="Member Since"
                value={
                  createdAt
                }
              />

            </div>


            <div className="commercial-dashboard-action-grid">

              <Link
                to="/commercial/profile-upgrade"
                className="commercial-dashboard-primary-button"
              >
                <i className="fas fa-pen-to-square" />

                Edit Profile
              </Link>

              <Link
                to="/commercial/profile-upgrade/review"
                className="commercial-dashboard-secondary-button"
              >
                <i className="fas fa-eye" />

                Review KYC
              </Link>

              <Link
                to={publicProfilePath || `/commercial/public-profile/${encodeURIComponent(loginId)}`}
                className="commercial-dashboard-secondary-button"
              >
                <i className="fas fa-globe" />

                Preview Public View
              </Link>

              {isBasic && (
                <button
                  type="button"
                  className="commercial-dashboard-secondary-button"
                  onClick={() =>
                    navigate(
                      "/commercial/profile-upgrade"
                    )
                  }
                >
                  <i className="fas fa-crown" />

                  Upgrade to ₹2999
                </button>
              )}

            </div>

          </section>


          {/* NETWORK */}

          <section className="commercial-dashboard-card">

            <div className="commercial-dashboard-card-header">

              <div>

                <span className="commercial-dashboard-card-icon">

                  <i className="fas fa-chart-column" />

                </span>

                <div>

                  <p>
                    Network Statistics
                  </p>

                  <h2>
                    Performance
                  </h2>

                </div>

              </div>

            </div>


            {hasNetworkAccess ? (
              <>
            <div className="commercial-dashboard-network-grid">

              <NetworkStat
                className="green"
                label="Direct Paid"
                value={
                  dashboardData
                    ?.paidDirect ??
                  0
                }
                description="Active members"
              />

              <NetworkStat
                className="orange"
                label="Direct Unpaid"
                value={
                  dashboardData
                    ?.unpaidDirect ??
                  0
                }
                description="Pending activation"
              />

              <NetworkStat
                className="blue"
                label="Indirect Paid"
                value={
                  dashboardData
                    ?.paidIndirect ??
                  0
                }
                description="Active downline"
              />

              <NetworkStat
                className="pink"
                label="Indirect Unpaid"
                value={
                  dashboardData
                    ?.unpaidIndirect ??
                  0
                }
                description="Awaiting payment"
              />

            </div>


            <Link
              to="/direct_network"
              className="commercial-dashboard-full-button"
            >
              <i className="fas fa-user-group" />

              View Network Members
            </Link>
              </>
            ) : (
              <div className="commercial-dashboard-locked">
                <p>
                  Network &amp; Royalty features are locked on the ?299 plan. Upgrade to ?2,999 to unlock Network &amp; Royalty access.
                </p>
              </div>
            )}

          </section>

        </div>


        {isBasic && (

          <section className="commercial-dashboard-upgrade-card">

            <div className="commercial-dashboard-upgrade-icon">
              <i className="fas fa-crown" />
            </div>

            <div className="commercial-dashboard-upgrade-copy">

              <p>
                PROFILE UPGRADE
              </p>

              <h2>
                Unlock Royalty & Rewards
              </h2>

              <span>
                Your ₹299 membership already includes Referral ID,
                Referral Link, QR Code and Public Business Profile after
                admin approval. Upgrade to ₹2999 to unlock Royalty & Rewards.
              </span>

              <div className="commercial-dashboard-upgrade-benefits">

                <b>
                  <i className="fas fa-check" />
                  Royalty Rewards
                </b>

                <b>
                  <i className="fas fa-check" />
                  Royalty Slab Access
                </b>

                <b>
                  <i className="fas fa-check" />
                  Premium Rewards Access
                </b>

              </div>

            </div>

            <button
              type="button"
              className="commercial-dashboard-upgrade-button"
              onClick={() =>
                navigate(
                  "/commercial/profile-upgrade"
                )
              }
            >
              Upgrade to ₹2999

              <i className="fas fa-arrow-right" />
            </button>

          </section>

        )}


        {/* =================================================
            COMMERCIAL KYC
        ================================================= */}

        {hasPaidPlan && (

        <section className="commercial-dashboard-card">

          <div className="commercial-dashboard-card-header">

            <div>

              <span className="commercial-dashboard-card-icon">

                <i className="fas fa-file-shield" />

              </span>

              <div>

                <p>
                  Commercial Membership
                </p>

                <h2>
                  KYC & Business Profile
                </h2>

              </div>

            </div>


            <span
              className={`commercial-dashboard-status commercial-dashboard-status-${kycStatus}`}
            >
              {kycStatusLabel}
            </span>

          </div>


          <div className="commercial-dashboard-info-list">

            <InfoRow
              label="KYC Status"
              value={
                kycStatusLabel
              }
            />

            <InfoRow
              label="Business Category"
              value={
                toText(
                  commercialKyc?.values?.business_category_tags ||
                  commercialKyc?.sections?.E?.business_category_tags ||
                  commercialKyc?.values?.business_type ||
                  commercialKyc?.sections?.B?.business_type ||
                  commercialKyc?.business_category_tags ||
                  commercialKyc?.business_type ||
                  localDraft.E?.business_category_tags ||
                  localDraft.B?.business_type ||
                  localStorage.getItem("inmba_commercial_business_type") ||
                  member.business_type ||
                  member.business_category,
                  "Not specified"
                )
              }
            />

            <InfoRow
              label="GST Number"
              value={
                toText(
                  commercialKyc?.values?.gst_number ||
                  commercialKyc?.sections?.B?.gst_number ||
                  commercialKyc?.sections?.D?.gst_number ||
                  commercialKyc?.gst_number ||
                  localDraft.B?.gst_number ||
                  localDraft.D?.gst_number ||
                  member.gst_number,
                  "Not provided"
                )
              }
            />

            <InfoRow
              label="Registration / MSME"
              value={
                toText(
                  commercialKyc?.values?.registration_number ||
                  commercialKyc?.values?.business_registration_number ||
                  commercialKyc?.sections?.B?.business_registration_number ||
                  commercialKyc?.sections?.B?.registration_number ||
                  commercialKyc?.registration_number ||
                  commercialKyc?.business_registration_number ||
                  localDraft.B?.business_registration_number ||
                  localDraft.B?.registration_number ||
                  member.registration_number,
                  "Not provided"
                )
              }
            />

            <InfoRow
              label="Employee Count"
              value={
                toText(
                  commercialKyc?.values?.number_of_employees ||
                  commercialKyc?.values?.employee_count ||
                  commercialKyc?.sections?.E?.number_of_employees ||
                  commercialKyc?.sections?.E?.employee_count ||
                  commercialKyc?.employee_count ||
                  localDraft.E?.number_of_employees ||
                  localDraft.E?.employee_count ||
                  member.employee_count,
                  "Not specified"
                )
              }
            />

            <InfoRow
              label="Payout Cycle"
              value={
                toText(
                  commercialKyc?.values?.preferred_payout_cycle ||
                  commercialKyc?.sections?.F?.preferred_payout_cycle ||
                  commercialKyc?.preferred_payout_cycle ||
                  localDraft.F?.preferred_payout_cycle ||
                  member.preferred_payout_cycle,
                  "Not selected"
                )
              }
            />

          </div>


          <div className="commercial-dashboard-action-grid">

            <Link
              to="/commercial/profile-upgrade"
              className="commercial-dashboard-primary-button"
            >
              <i className="fas fa-file-signature" />

              Commercial KYC
            </Link>


            <Link
              to="/commercial/profile-upgrade/review"
              className="commercial-dashboard-secondary-button"
            >
              <i className="fas fa-eye" />

              Review Details
            </Link>

          </div>

        </section>

        )}


        {/* =================================================
            SPONSOR
        ================================================= */}

        {Object.keys(
          dashboardData
            ?.sponsor ||
          {}
        ).length > 0 && (

          <section className="commercial-dashboard-card">

            <div className="commercial-dashboard-card-header">

              <div>

                <span className="commercial-dashboard-card-icon">

                  <i className="fas fa-user-tie" />

                </span>

                <div>

                  <p>
                    Your Sponsor
                  </p>

                  <h2>
                    Referred By
                  </h2>

                </div>

              </div>

            </div>


            <div className="commercial-dashboard-sponsor-grid">

              <InfoBox
                label="Sponsor Name"
                value={`${toText(
                  dashboardData
                    .sponsor
                    .first_name,
                  "INMBA"
                )} ${toText(
                  dashboardData
                    .sponsor
                    .last_name
                )}`.trim()}
              />

              <InfoBox
                label="Referral Code"
                value={
                  toText(
                    dashboardData
                      .sponsor
                      .referral_id,
                    "Not available"
                  )
                }
              />

              <InfoBox
                label="Location"
                value={
                  toText(
                    dashboardData
                      .sponsor
                      .district,
                    "India"
                  )
                }
              />

              <InfoBox
                label="Sponsor Since"
                value={
                  formatDate(
                    dashboardData
                      .sponsor
                      .created_at
                  )
                }
              />

            </div>

          </section>

        )}


        {/* =================================================
            REFERRAL
        ================================================= */}

        <section className="commercial-dashboard-card">

          <div className="commercial-dashboard-card-header">

            <div>

              <span className="commercial-dashboard-card-icon">

                <i className="fas fa-share-from-square" />

              </span>

              <div>

                <p>
                  Referral Program
                </p>

                <h2>
                  Invite Members
                </h2>

              </div>

            </div>

          </div>


          {hasReferralAccess &&
            referralId ? (

            <>

              <div className="commercial-dashboard-info-list">

                <InfoRow
                  label="Referral Code"
                  value={
                    referralId
                  }
                />

                <InfoRow
                  label="Referral Link"
                  value={
                    referralLink
                  }
                />

              </div>


              <div className="commercial-dashboard-action-grid">

                <button
                  type="button"
                  className="commercial-dashboard-primary-button"
                  onClick={
                    handleCopyReferral
                  }
                >
                  <i className="fas fa-copy" />

                  Copy Code
                </button>


                <button
                  type="button"
                  className="commercial-dashboard-secondary-button"
                  onClick={
                    handleCopyReferralLink
                  }
                >
                  <i className="fas fa-link" />

                  Copy Link
                </button>

              </div>

            </>

          ) : (

            <div className="commercial-dashboard-locked">

              <i className="fas fa-lock" />

              <div>

                <h3>
                  Referral Program Locked
                </h3>

                <p>
                  Your referral code and invite link will be unlocked once your
                  payment is approved by the administrator.
                </p>

              </div>

            </div>

          )}

        </section>


        {/* =================================================
            ACKNOWLEDGEMENT
        ================================================= */}

        {dashboardData
          ?.acknowledgementUrl && (

          <section className="commercial-dashboard-card">

            <div className="commercial-dashboard-card-header">

              <div>

                <span className="commercial-dashboard-card-icon">

                  <i className="fas fa-file-pdf" />

                </span>

                <div>

                  <p>
                    Commercial Document
                  </p>

                  <h2>
                    Acknowledgement
                  </h2>

                </div>

              </div>

            </div>


            <a
              href={
                dashboardData
                  .acknowledgementUrl
              }
              target="_blank"
              rel="noreferrer"
              className="commercial-dashboard-primary-button"
            >
              <i className="fas fa-download" />

              Open Acknowledgement
            </a>

          </section>

        )}


        {/* =================================================
            QR
        ================================================= */}

        {hasQrPublicProfileAccess && (

          <section className="commercial-dashboard-card commercial-dashboard-qr-card">

            <div className="commercial-dashboard-qr-content">

              <div>

                <p className="commercial-dashboard-eyebrow">
                  Digital Business Identity
                </p>

                <h2>
                  Public Business Profile QR
                </h2>

                <p>
                  Scan or share this QR code
                  to open your public Commercial
                  profile.
                </p>


                {publicProfilePath && (

                  <Link
                    to={
                      publicProfilePath
                    }
                    className="commercial-dashboard-primary-button"
                  >
                    <i className="fas fa-address-card" />

                    Public Profile
                  </Link>

                )}

              </div>


              <div className="commercial-dashboard-qr-preview">

                {publicProfileUrl ? (

                  <QRCodeCanvas
                    value={
                      publicProfileUrl
                    }
                    size={180}
                    level="H"
                    includeMargin
                    bgColor="#ffffff"
                    fgColor="#c91f2e"
                    title={`Commercial public profile QR for ${businessName}`}
                  />

                ) : (

                  <div className="commercial-dashboard-qr-placeholder">

                    <i className="fas fa-qrcode" />

                    <span>
                      Login ID unavailable
                    </span>

                  </div>

                )}

              </div>

            </div>

          </section>

        )}

        {!hasQrPublicProfileAccess && (
          <section className="commercial-dashboard-card commercial-dashboard-qr-card">
            <div className="commercial-dashboard-qr-content">
              <div>
                <p className="commercial-dashboard-eyebrow">
                  Digital Business Identity
                </p>

                <h2>
                  Commercial Profile QR Locked
                </h2>

                <p>
                  Your Commercial QR code and public profile are currently locked. They will unlock automatically once your KYC and payment are approved by the administrator.
                </p>

                <div style={{ marginTop: "12px" }}>
                  <span className="badge bg-warning text-dark px-3 py-2" style={{ borderRadius: "8px", fontWeight: "600", display: "inline-flex", alignItems: "center", gap: "6px" }}>
                    <i className="fas fa-clock" aria-hidden="true"></i>
                    {isBasic
                      ? "Awaiting Payment Admin Approval"
                      : !isPaymentApproved && !isKycApproved
                        ? "Awaiting Payment & KYC Admin Approval"
                        : !isPaymentApproved
                          ? "Awaiting Payment Admin Approval"
                          : "Awaiting KYC Admin Approval"}
                  </span>
                </div>
              </div>

              <div className="commercial-dashboard-qr-preview">
                <div className="commercial-dashboard-qr-placeholder" style={{ textAlign: "center", padding: "24px 16px" }}>
                  <i
                    className="fas fa-lock"
                    aria-hidden="true"
                    style={{ fontSize: "48px", color: "#f59e0b", marginBottom: "12px" }}
                  ></i>

                  <strong style={{ display: "block", fontSize: "16px", color: "#1e293b", marginBottom: "4px" }}>
                    QR Code Locked
                  </strong>

                  <span style={{ fontSize: "13px", color: "#64748b" }}>
                    {isBasic
                      ? "Pending Payment Approval"
                      : !isPaymentApproved && !isKycApproved
                        ? "Pending Payment & KYC Approval"
                        : !isPaymentApproved
                          ? "Pending Payment Approval"
                          : "Pending KYC Approval"}
                  </span>
                </div>
              </div>
            </div>
          </section>
        )}


        {/* =================================================
            ROYALTY / REWARDS - ₹1500 ONLY
        ================================================= */}

        <section className="commercial-dashboard-card">

          <div className="commercial-dashboard-card-header">
            <div>
              <span className="commercial-dashboard-card-icon">
                <i className="fas fa-gift" />
              </span>

              <div>
                <p>Royalty Program</p>
                <h2>Royalty & Rewards</h2>
              </div>
            </div>

            <span
              className={`commercial-dashboard-status ${
                hasRoyaltyRewardsAccess
                  ? "commercial-dashboard-status-approved"
                  : ""
              }`}
            >
              {hasRoyaltyRewardsAccess
                ? "Enabled"
                : "Locked"}
            </span>
          </div>

          {hasRoyaltyRewardsAccess ? (
            <div className="commercial-dashboard-info-list">
              <InfoRow
                label="Royalty Access"
                value="Enabled"
              />

              <InfoRow
                label="Royalty Slab"
                value={
                  toText(
                    commercialKyc?.commercial_royalty_slab_category ||
                    commercialKyc?.royalty_slab_category ||
                    member.commercial_royalty_slab_category ||
                    member.royalty_slab_category,
                    "Active"
                  )
                }
              />

              <InfoRow
                label="Rewards"
                value="Enabled for ₹2999 Profile Upgrade"
              />
            </div>
          ) : (
            <div className="commercial-dashboard-locked">
              <i className="fas fa-lock" />

              <div>
                <h3>Royalty & Rewards Locked</h3>
                <p>
                  Royalty and Rewards are available only for the
                  ₹2999 Profile Upgrade after admin approval.
                </p>
              </div>
            </div>
          )}

        </section>


        {/* =================================================
            PRIVACY
        ================================================= */}

        <section className="commercial-dashboard-card">

          <div className="commercial-dashboard-card-header">

            <div>

              <span className="commercial-dashboard-card-icon">

                <i className="fas fa-shield-halved" />

              </span>

              <div>

                <p>
                  Privacy Protection
                </p>

                <h2>
                  Commercial Profile Access
                </h2>

              </div>

            </div>

          </div>


          <div className="commercial-dashboard-info-list">

            <InfoRow
              label="Dashboard"
              value="Private Owner Access"
            />

            <InfoRow
              label="QR / Public Profile"
              value={
                hasQrPublicProfileAccess
                  ? "Enabled - Public Business Details Only"
                  : "Locked - ₹299 / ₹2999 Admin Approval Required"
              }
            />

            <InfoRow
              label="Aadhaar / PAN / Bank"
              value="Private"
            />

            <InfoRow
              label="Network / Royalty"
              value="Owner Access Only"
            />

          </div>

        </section>


      </div>

    </main>

  );

}


/* =========================================================
   INFO ROW
========================================================= */

function InfoRow({
  label,
  value,
}) {

  return (

    <div className="commercial-dashboard-info-row">

      <span>
        {label}
      </span>

      <strong>
        {value}
      </strong>

    </div>

  );

}


/* =========================================================
   NETWORK
========================================================= */

function NetworkStat({
  label,
  value,
  description,
  className,
}) {

  return (

    <article
      className={`commercial-dashboard-network-stat commercial-dashboard-network-${className}`}
    >

      <span>
        {label}
      </span>

      <strong>
        {value}
      </strong>

      <small>
        {description}
      </small>

    </article>

  );

}


/* =========================================================
   INFO BOX
========================================================= */

function InfoBox({
  label,
  value,
}) {

  return (

    <div className="commercial-dashboard-info-box">

      <span>
        {label}
      </span>

      <strong>
        {value}
      </strong>

    </div>

  );

}
