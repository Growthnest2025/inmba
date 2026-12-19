import React, {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  Link,
  useNavigate,
  useOutletContext,
  useParams,
} from "react-router-dom";

import {
  toast,
} from "react-toastify";

import {
  getAdminUserById,
  requestAdminUserOtp,
  verifyAdminUserOtp,
  verifyAdminMember,
} from "../../../services/admin.service";

import {
  getApiErrorMessage,
} from "../../../utils/apiError";

import AdminMemberVerification from "../../../components/admin/AdminMemberVerification";

import AdminMemberDangerZone from "../../../components/admin/AdminMemberDangerZone";

import "./AdminMemberDetails.css";
import { toText } from "../../../utils/commonHelpers";

/* =========================================================
   HELPERS
========================================================= */

const displayValue = (
  value
) => {
  if (
    Array.isArray(
      value
    )
  ) {
    const result =
      value
        .map(
          (item) =>
            toText(
              item
            )
        )
        .filter(
          Boolean
        )
        .join(", ");

    return (
      result ||
      "—"
    );
  }

  const text =
    toText(
      value
    );

  return (
    text ||
    "—"
  );
};

/* =========================================================
   DATE FORMAT
========================================================= */

const formatDate = (
  value
) => {
  if (!value) {
    return "—";
  }

  const s = String(value).trim();
  if (!s || s === "—" || s === "null" || s === "undefined") {
    return "—";
  }

  // YYYY-MM-DD
  const isoMatch = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    const yr = parseInt(isoMatch[1], 10);
    const mon = parseInt(isoMatch[2], 10) - 1;
    const day = parseInt(isoMatch[3], 10);
    const d = new Date(yr, mon, day);
    return d.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  }

  // DD-MM-YYYY or DD/MM/YYYY
  const dmyMatch = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  if (dmyMatch) {
    const day = parseInt(dmyMatch[1], 10);
    const mon = parseInt(dmyMatch[2], 10) - 1;
    const yr = parseInt(dmyMatch[3], 10);
    const d = new Date(yr, mon, day);
    return d.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  }

  const date = new Date(s);
  if (!Number.isNaN(date.getTime())) {
    return date.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  }

  return displayValue(value);
};

/* =========================================================
   AMOUNT FORMAT
========================================================= */

const formatAmount = (
  value
) => {
  if (
    value === null ||
    value === undefined ||
    value === ""
  ) {
    return "—";
  }

  const amount =
    Number(
      value
    );

  if (
    !Number.isFinite(
      amount
    )
  ) {
    return displayValue(
      value
    );
  }

  return new Intl.NumberFormat(
    "en-IN",
    {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 2,
    }
  ).format(
    amount
  );
};

/* =========================================================
   BACKEND ASSET URL
========================================================= */

const BACKEND_ORIGIN =
  String(
    process.env
      .REACT_APP_BACKEND_URL ||
      ""
  )
    .replace(
      /\/api\/?$/,
      ""
    )
    .replace(
      /\/+$/,
      ""
    );

/* =========================================================
   BUILD ASSET URL
========================================================= */

const buildAssetUrl = (
  value,
  {
    profile = false,
  } = {}
) => {
  const rawValue =
    toText(
      value
    );

  if (!rawValue) {
    return "";
  }

  /* Already complete URL */

  if (
    /^(https?:|data:|blob:)/i.test(
      rawValue
    )
  ) {
    return rawValue;
  }

  /* Absolute path */

  if (
    rawValue.startsWith(
      "/"
    )
  ) {
    return `${BACKEND_ORIGIN}${rawValue}`;
  }

  /* static/... */

  if (
    rawValue.startsWith(
      "static/"
    )
  ) {
    return `${BACKEND_ORIGIN}/${rawValue}`;
  }

  /* uploads/... */

  if (
    rawValue.startsWith(
      "uploads/"
    )
  ) {
    return `${BACKEND_ORIGIN}/${rawValue}`;
  }

  /* Other path already contains folder */

  if (
    rawValue.includes(
      "/"
    )
  ) {
    return `${BACKEND_ORIGIN}/${rawValue}`;
  }

  /* Only filename */

  const path =
    profile
      ? `/static/uploads/profile/${rawValue}`
      : `/static/uploads/${rawValue}`;

  return `${BACKEND_ORIGIN}${path}`;
};

/* =========================================================
   STATUS DETAILS
========================================================= */

const getStatusDetails = (
  value,
  restricted = false
) => {
  if (
    restricted
  ) {
    return {
      label:
        "Restricted",

      icon:
        "fas fa-lock",

      className:
        "inmba-admin-detail-status-restricted",
    };
  }

  const status =
    toText(
      value
    ).toLowerCase();

  if (
    status ===
    "approved"
  ) {
    return {
      label:
        "Approved",

      icon:
        "fas fa-circle-check",

      className:
        "inmba-admin-detail-status-approved",
    };
  }

  if (
    status ===
    "rejected"
  ) {
    return {
      label:
        "Rejected",

      icon:
        "fas fa-circle-xmark",

      className:
        "inmba-admin-detail-status-rejected",
    };
  }

  if (
    status ===
    "pending"
  ) {
    return {
      label:
        "Pending",

      icon:
        "fas fa-clock",

      className:
        "inmba-admin-detail-status-pending",
    };
  }

  return {
    label:
      status
        ? `${status
            .charAt(0)
            .toUpperCase()}${status.slice(
            1
          )}`
        : "Pending",

    icon:
      "fas fa-clock",

    className:
      "inmba-admin-detail-status-pending",
  };
};

/* =========================================================
   ADMIN MEMBER DETAILS
========================================================= */

export default function AdminMemberDetails() {
  const {
    id,
  } =
    useParams();

  const navigate =
    useNavigate();

  const outletContext =
    useOutletContext();

  const admin =
    outletContext?.admin ||
    {};

  const adminRole =
    toText(
      admin.role
    ).toLowerCase();

  /*
    Admin member details are server-authorized.
    Subadmin access is still protected by the existing OTP gate.
    Once access is granted, payment / KYC information is rendered.
  */

  const paymentRestricted = false;

  /* =======================================================
     MEMBER STATE
  ======================================================= */

  const [
    member,
    setMember,
  ] =
    useState(null);

  const [
    civilianKyc,
    setCivilianKyc,
  ] =
    useState(null);

  const [
    professionalKyc,
    setProfessionalKyc,
  ] =
    useState(null);

  const [
    commercialKyc,
    setCommercialKyc,
  ] =
    useState(null);

  const [
    payment,
    setPayment,
  ] =
    useState(null);

  const [
    loading,
    setLoading,
  ] =
    useState(true);

  const [
    error,
    setError,
  ] =
    useState("");

  /* =======================================================
     SUBADMIN MEMBER OTP
  ======================================================= */

  const [
    otpRequired,
    setOtpRequired,
  ] =
    useState(false);

  const [
    otpRequested,
    setOtpRequested,
  ] =
    useState(false);

  const [
    otp,
    setOtp,
  ] =
    useState("");

  const [
    requestingOtp,
    setRequestingOtp,
  ] =
    useState(false);

  const [
    verifyingOtp,
    setVerifyingOtp,
  ] =
    useState(false);

  const [
    secondsLeft,
    setSecondsLeft,
  ] =
    useState(0);

  const [
    approving,
    setApproving,
  ] =
    useState(false);

  const handleApproveMember = async () => {
    if (!window.confirm("Are you sure you want to approve this member?")) {
      return;
    }
    setApproving(true);
    try {
      await verifyAdminMember(id, { status: "approved" });
      toast.success("Member approved successfully!");
      await loadMember();
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Failed to approve member."));
    } finally {
      setApproving(false);
    }
  };

  /* =======================================================
     LOAD MEMBER

     GET /api/admin/user/:id
  ======================================================= */

  const loadMember =
    useCallback(
      async ({
        signal,
      } = {}) => {
        if (!id) {
          setError(
            "Member ID is required."
          );

          setLoading(
            false
          );

          return;
        }

        try {
          setLoading(
            true
          );

          setError("");

          const result =
            await getAdminUserById(
              id,
              {
                signal,
              }
            );

          setMember(
            result.member
          );

          setCivilianKyc(
            result.civilianKyc ??
              result.civilian_kyc ??
              null
          );

          setProfessionalKyc(
            result.professionalKyc ??
              result.professional_kyc ??
              null
          );

          setCommercialKyc(
            result.commercialKyc ??
              result.commercial_kyc ??
              null
          );

          setPayment(
            result.payment ??
              null
          );

          setOtpRequired(
            false
          );
        } catch (
          requestError
        ) {
          const cancelled =
            requestError?.code ===
              "ERR_CANCELED" ||
            requestError?.name ===
              "CanceledError" ||
            signal?.aborted;

          if (
            cancelled
          ) {
            return;
          }

          /* ===============================================
             SUBADMIN OTP REQUIRED
          =============================================== */

          if (
            requestError
              ?.otpRequired
          ) {
            setMember(
              null
            );

            setCivilianKyc(null);
            setProfessionalKyc(null);
            setCommercialKyc(null);
            setPayment(null);

            setOtpRequired(
              true
            );

            setError("");

            return;
          }

          /* ===============================================
             SESSION EXPIRED
          =============================================== */

          const statusCode =
            Number(
              requestError
                ?.statusCode ||
                requestError
                  ?.response
                  ?.status ||
                0
            );

          if (
            statusCode ===
            401
          ) {
            navigate(
              "/admin_login",
              {
                replace: true,

                state: {
                  from:
                    `/admin/member/${id}`,

                  error:
                    "Admin session expired. Please login again.",
                },
              }
            );

            return;
          }

          setMember(
            null
          );

          setCivilianKyc(null);
          setProfessionalKyc(null);
          setCommercialKyc(null);
          setPayment(null);

          setError(
            getApiErrorMessage(
              requestError,
              requestError
                ?.apiMessage ||
                "Unable to load member details."
            )
          );
        } finally {
          if (
            !signal?.aborted
          ) {
            setLoading(
              false
            );
          }
        }
      },
      [
        id,
        navigate,
      ]
    );

  /* =======================================================
     INITIAL LOAD
  ======================================================= */

  useEffect(
    () => {
      const controller =
        new AbortController();

      loadMember({
        signal:
          controller.signal,
      });

      return () => {
        controller.abort();
      };
    },
    [
      loadMember,
    ]
  );

  /* =======================================================
     OTP TIMER
  ======================================================= */

  useEffect(
    () => {
      if (
        !otpRequested ||
        secondsLeft <= 0
      ) {
        return undefined;
      }

      const timer =
        window.setInterval(
          () => {
            setSecondsLeft(
              (
                previous
              ) =>
                Math.max(
                  previous -
                    1,
                  0
                )
            );
          },
          1000
        );

      return () => {
        window.clearInterval(
          timer
        );
      };
    },
    [
      otpRequested,
      secondsLeft,
    ]
  );

  /* =======================================================
     OTP TIMER TEXT
  ======================================================= */

  const otpTimerText =
    useMemo(
      () => {
        const minutes =
          Math.floor(
            secondsLeft /
              60
          );

        const seconds =
          secondsLeft %
          60;

        return `${String(
          minutes
        ).padStart(
          2,
          "0"
        )}:${String(
          seconds
        ).padStart(
          2,
          "0"
        )}`;
      },
      [
        secondsLeft,
      ]
    );

  /* =======================================================
     REQUEST MEMBER OTP

     POST /api/admin/request-user-otp/:id
  ======================================================= */

  const handleRequestOtp =
    async () => {
      if (
        requestingOtp
      ) {
        return;
      }

      try {
        setRequestingOtp(
          true
        );

        setError("");

        const result =
          await requestAdminUserOtp(
            id
          );

        setOtpRequested(
          true
        );

        setSecondsLeft(
          300
        );

        setOtp("");

        toast.success(
          result.message ||
            "OTP sent to your registered admin email."
        );
      } catch (
        requestError
      ) {
        const message =
          getApiErrorMessage(
            requestError,
            requestError
              ?.apiMessage ||
              "Unable to request OTP."
          );

        setError(
          message
        );

        toast.error(
          message
        );
      } finally {
        setRequestingOtp(
          false
        );
      }
    };

  /* =======================================================
     OTP INPUT
  ======================================================= */

  const handleOtpChange = (
    event
  ) => {
    const value =
      event.target.value
        .replace(
          /\D/g,
          ""
        )
        .slice(
          0,
          6
        );

    setOtp(
      value
    );

    setError("");
  };

  /* =======================================================
     VERIFY MEMBER OTP

     POST /api/admin/verify-user-otp

     {
       user_id,
       otp
     }
  ======================================================= */

  const handleVerifyOtp =
    async (
      event
    ) => {
      event.preventDefault();

      if (
        verifyingOtp
      ) {
        return;
      }

      if (
        otp.length !==
        6
      ) {
        setError(
          "Enter the complete 6-digit OTP."
        );

        return;
      }

      if (
        secondsLeft <= 0
      ) {
        setError(
          "OTP expired. Request a new OTP."
        );

        return;
      }

      try {
        setVerifyingOtp(
          true
        );

        setError("");

        const result =
          await verifyAdminUserOtp({
            userId:
              id,

            otp,
          });

        toast.success(
          result.message ||
            "OTP verified successfully."
        );

        setOtpRequired(
          false
        );

        setOtpRequested(
          false
        );

        setOtp("");

        setSecondsLeft(
          0
        );

        await loadMember();
      } catch (
        requestError
      ) {
        /*
          Invalid member OTP may return 401.
          இங்கே admin login page-க்கு
          redirect செய்யக்கூடாது.
        */

        const message =
          getApiErrorMessage(
            requestError,
            requestError
              ?.apiMessage ||
              "Invalid or expired OTP."
          );

        setError(
          message
        );

        toast.error(
          message
        );
      } finally {
        setVerifyingOtp(
          false
        );
      }
    };

  /* =======================================================
     MEMBER NAME
  ======================================================= */

  const memberName =
    useMemo(
      () => {
        if (
          !member
        ) {
          return "";
        }

        const fullName =
          [
            member.first_name,
            member.last_name,
          ]
            .filter(
              Boolean
            )
            .join(" ")
            .trim();

        return (
          toText(
            civilianKyc?.full_legal_name
          ) ||
          fullName ||
          toText(
            member.full_name
          ) ||
          "INMBA Member"
        );
      },
      [
        member,
        civilianKyc,
      ]
    );

  /* =======================================================
     STATUS
  ======================================================= */

  const status =
    getStatusDetails(
      member?.payment_status,
      paymentRestricted
    );

  /* =======================================================
     REFERRAL TYPE
  ======================================================= */

  const referredBy =
    toText(
      member?.referred_by
    );

  const organizationJoin =
    !referredBy ||
    referredBy ===
      "7777777";

  const paymentDetails =
    payment &&
    typeof payment === "object"
      ? payment
      : member || {};

  const membershipTypeText =
    toText(
      member?.membership_type
    ).toLowerCase();

  const loginIdClean =
    toText(
      member?.login_id
    ).toUpperCase();

  const isProfessionalMember =
    membershipTypeText.includes("professional") ||
    loginIdClean.startsWith("PRO");

  const isCommercialMember =
    membershipTypeText.includes("commercial") ||
    loginIdClean.startsWith("COM");

  const isCivilianMember =
    !isProfessionalMember &&
    !isCommercialMember;

  const pv = (professionalKyc?.values || professionalKyc || {});
  const cv = (civilianKyc?.values || civilianKyc || {});
  const comv = (commercialKyc?.values || commercialKyc || {});
  const m = member || {};
  const pd = paymentDetails || {};

  const mergeNonEmpty = (...sources) => {
    const out = {};
    for (const src of sources) {
      if (!src || typeof src !== "object") continue;
      for (const [k, v] of Object.entries(src)) {
        if (v !== undefined && v !== null && String(v).trim() !== "") {
          out[k] = v;
        }
      }
    }
    return out;
  };

  const orderedSources = isCommercialMember
    ? [m, pv, cv, comv]
    : isProfessionalMember
      ? [m, comv, cv, pv]
      : [m, comv, pv, cv];

  const unifiedKyc = {
    ...mergeNonEmpty(...orderedSources),
    full_legal_name: (isProfessionalMember ? pv.full_legal_name : cv.full_legal_name) || cv.full_legal_name || pv.full_legal_name || memberName,
    father_name: pv.father_name || pv.father_spouse_name || cv.father_spouse_name || m.father_name || m.father_spouse_name,
    father_spouse_name: cv.father_spouse_name || pv.father_spouse_name || pv.father_name || m.father_spouse_name || m.father_name,
    dob: cv.dob || pv.dob || pv.date_of_birth || cv.date_of_birth || m.dob || m.date_of_birth,
    gender: cv.gender || pv.gender || m.gender,
    marital_status: cv.marital_status || pv.marital_status || m.marital_status,
    nationality: cv.nationality || pv.nationality || m.nationality || "Indian",
    aadhar_number: cv.aadhaar_number || pv.aadhar_number || pv.aadhar || m.aadhar || m.entity_aadhar_number,
    pan_number: cv.pan_number || pv.pan_number || pv.pan || m.pan_number,
    passport_number: cv.passport_number || pv.passport_number || m.passport_number,
    voter_id: cv.voter_id || pv.voter_id || m.voter_id,
    driving_license: cv.driving_license || pv.driving_license || m.driving_license,
    blood_group: cv.blood_group || pv.blood_group || m.blood_group,
    primary_mobile: cv.primary_mobile || pv.primary_mobile || m.phone || pv.phone,
    secondary_mobile: cv.secondary_mobile || pv.secondary_mobile || pv.contact_number || m.contact_number,
    primary_email: cv.primary_email || pv.primary_email || m.email || pv.email,
    whatsapp_number: cv.whatsapp_number || pv.whatsapp_number || pv.whatsapp || m.whatsapp_number,
    current_address: cv.current_address || pv.current_address || pv.address || m.address || m.current_address,
    permanent_address: cv.permanent_address || pv.permanent_address || m.permanent_address,
    city: cv.city || pv.city || m.city || m.entity_city,
    district: cv.district || pv.district || m.district || m.entity_district,
    state: cv.state || pv.state || m.state || m.entity_state,
    pincode: cv.pincode || pv.pincode || m.pincode || m.entity_pincode,
    occupation: cv.preferred_industry || pv.occupation || pv.profession || cv.occupation || m.occupation,
    highest_qualification: cv.highest_qualification || pv.highest_qualification || pv.education || m.highest_qualification || m.education,
    school_college_name: cv.school_college_name || pv.institution_name || pv.school_college_name || m.school_college_name || m.ug_college,
    degree_year: cv.degree_year || pv.degree_year || m.degree_year,
    specialization_major: cv.specialization_major || pv.specialization_major || m.specialization_major,
    skills: cv.skills || pv.skills || m.skills,
    bio: cv.bio || pv.bio || pv.professional_bio || m.bio,
    nominee_name: cv.nominee_name || pv.nominee_name || pv.nomini_name || m.nominee_name || m.nomini_name,
    nominee_dob: cv.nominee_dob || pv.nominee_dob || pv.nomini_dob || m.nominee_dob || m.nomini_dob,
    nominee_relationship: cv.nominee_relationship || pv.nominee_relationship || pv.nomini_relationship || pv.nomini_relation || m.nominee_relationship || m.relationship,
    nominee_aadhar: cv.nominee_aadhaar || pv.nominee_aadhar || pv.nomini_aadhar || m.nominee_aadhar || m.nomini_aadhar,
    account_holder: cv.account_holder_name || pv.account_holder || cv.account_holder || pd.account_holder || m.account_holder || memberName,
    account_holder_name: cv.account_holder_name || pv.account_holder || cv.account_holder || pd.account_holder || m.account_holder || memberName,
    bank_name: cv.bank_name || pv.bank_name || pd.bank_name || m.bank_name,
    account_number: cv.bank_account_number || pv.account_number || pv.bank_account_number || pd.account_number || m.account_number,
    ifsc_code: cv.ifsc_code || pv.ifsc_code || pv.ifsc || pd.ifsc || m.ifsc,
    bank_branch_name: cv.bank_branch_name || pv.branch || pv.bank_branch_name || m.branch_name || m.branch,
    upi_id: cv.upi_id || pv.upi_id || m.upi_id,
    gst_number: cv.gst_number || pv.gst_number || pv.professional_gst_number || m.gst_number,
    income_tax_slab: cv.income_tax_slab || pv.income_tax_declaration || m.income_tax_slab,
    awards_recognitions: cv.awards_recognitions || pv.awards_recognitions,
    publications: cv.publications || pv.publications,
    professional_certifications: cv.professional_certifications || pv.professional_certifications,
    key_milestones: cv.key_milestones || pv.key_milestones,
    media_mentions: cv.media_mentions || pv.media_mentions,
    testimonials: cv.testimonials || pv.reference_letters,
    emergency_contact_name: cv.emergency_contact_name || pv.emergency_contact_name || m.emergency_contact_name,
    emergency_contact_number: cv.emergency_contact_number || pv.emergency_contact_number || m.emergency_contact_number,
    emergency_relationship: cv.emergency_relationship || pv.emergency_relationship || m.emergency_relationship,
    selected_plan: cv.selected_plan || pv.selectedPlan || pv.selected_plan || pd.amount || m.amount || (isProfessionalMember ? "299" : "—"),
    status: (isProfessionalMember ? pv.kyc_status : cv.status) || cv.status || pv.kyc_status || m.payment_status || "draft",
    linkedin_url: cv.linkedin_url || pv.linkedin_url || pv.social_linkedin || cv.social_linkedin || m.social_linkedin || m.linkedin,
    instagram_url: cv.instagram_url || pv.instagram_url || pv.social_instagram || cv.social_instagram || m.social_instagram || m.instagram,
    facebook_url: cv.facebook_url || pv.facebook_url || pv.social_facebook || cv.social_facebook || m.social_facebook || m.facebook,
    twitter_url: cv.twitter_url || pv.twitter_url || pv.social_twitter || cv.social_twitter || m.social_twitter || m.twitter,
    youtube_url: cv.youtube_url || pv.youtube_url || pv.social_youtube || cv.social_youtube || m.social_youtube || m.youtube,
    website_portfolio: cv.website_portfolio || pv.website_portfolio || pv.website || pv.portfolio_url || cv.social_website || m.social_website || m.website,
  };

  /* =======================================================
     LOADING
  ======================================================= */

  if (
    loading
  ) {
    return (
      <section className="inmba-admin-member-details-state">
        <span className="inmba-admin-member-details-spinner"></span>

        <h2>
          Loading Member
        </h2>

        <p>
          Fetching full member information...
        </p>
      </section>
    );
  }

  /* =======================================================
     SUBADMIN OTP GATE
  ======================================================= */

  if (
    otpRequired
  ) {
    return (
      <section className="inmba-admin-member-otp-page">
        <Link
          to="/admin"
          className="inmba-admin-member-back"
        >
          <i
            className="fas fa-arrow-left"
            aria-hidden="true"
          ></i>

          Back to Members
        </Link>

        <div className="inmba-admin-member-otp-card">
          <span className="inmba-admin-member-otp-icon">
            <i
              className="fas fa-shield-halved"
              aria-hidden="true"
            ></i>
          </span>

          <p className="inmba-admin-member-otp-eyebrow">
            Sub Admin Security
          </p>

          <h2>
            OTP Verification Required
          </h2>

          <p>
            Member #{id} contains protected administrative
            information. Verify the OTP sent to your registered
            admin email before viewing this member.
          </p>

          {error && (
            <div
              className="inmba-admin-member-otp-error"
              role="alert"
            >
              <i
                className="fas fa-circle-exclamation"
                aria-hidden="true"
              ></i>

              <span>
                {error}
              </span>
            </div>
          )}

          {!otpRequested ? (
            <button
              type="button"
              className="inmba-admin-member-request-otp"
              onClick={
                handleRequestOtp
              }
              disabled={
                requestingOtp
              }
            >
              {requestingOtp ? (
                <>
                  <i
                    className="fas fa-spinner fa-spin"
                    aria-hidden="true"
                  ></i>

                  Sending OTP...
                </>
              ) : (
                <>
                  <i
                    className="fas fa-envelope"
                    aria-hidden="true"
                  ></i>

                  Send Access OTP
                </>
              )}
            </button>
          ) : (
            <form
              className="inmba-admin-member-otp-form"
              onSubmit={
                handleVerifyOtp
              }
            >
              <label htmlFor="admin-member-otp">
                Enter 6-digit OTP
              </label>

              <input
                id="admin-member-otp"
                type="text"
                value={
                  otp
                }
                onChange={
                  handleOtpChange
                }
                inputMode="numeric"
                maxLength={6}
                placeholder="000000"
                autoComplete="one-time-code"
                autoFocus
                disabled={
                  verifyingOtp ||
                  secondsLeft <=
                    0
                }
              />

              <div className="inmba-admin-member-otp-meta">
                <span>
                  {otp.length}/6
                </span>

                <strong
                  className={
                    secondsLeft <=
                    60
                      ? "inmba-admin-member-otp-expiring"
                      : ""
                  }
                >
                  <i
                    className="far fa-clock"
                    aria-hidden="true"
                  ></i>

                  {otpTimerText}
                </strong>
              </div>

              <button
                type="submit"
                disabled={
                  verifyingOtp ||
                  otp.length !==
                    6 ||
                  secondsLeft <=
                    0
                }
              >
                {verifyingOtp ? (
                  <>
                    <i
                      className="fas fa-spinner fa-spin"
                      aria-hidden="true"
                    ></i>

                    Verifying...
                  </>
                ) : (
                  <>
                    Verify & View Member

                    <i
                      className="fas fa-arrow-right"
                      aria-hidden="true"
                    ></i>
                  </>
                )}
              </button>

              <button
                type="button"
                className="inmba-admin-member-resend-otp"
                onClick={
                  handleRequestOtp
                }
                disabled={
                  requestingOtp ||
                  verifyingOtp
                }
              >
                <i
                  className={
                    requestingOtp
                      ? "fas fa-spinner fa-spin"
                      : "fas fa-rotate-right"
                  }
                  aria-hidden="true"
                ></i>

                Request New OTP
              </button>
            </form>
          )}

          <small>
            OTP is valid for 5 minutes and access is stored only
            for this member in the current admin session.
          </small>
        </div>
      </section>
    );
  }

  /* =======================================================
     ERROR
  ======================================================= */

  if (
    error ||
    !member
  ) {
    return (
      <section className="inmba-admin-member-details-state">
        <span className="inmba-admin-member-details-error-icon">
          <i
            className="fas fa-triangle-exclamation"
            aria-hidden="true"
          ></i>
        </span>

        <h2>
          Member Details Unavailable
        </h2>

        <p>
          {error ||
            "Member not found."}
        </p>

        <div>
          <button
            type="button"
            onClick={() =>
              loadMember()
            }
          >
            Try Again
          </button>

          <Link to="/admin">
            Back to Members
          </Link>
        </div>
      </section>
    );
  }

  /* =======================================================
     MEMBER DETAILS PAGE
  ======================================================= */

  return (
    <section className="inmba-admin-member-details-page">
      {/* =================================================
          PAGE HEADER
      ================================================= */}

      <header className="inmba-admin-member-details-header">
        <div>
          <Link
            to="/admin"
            className="inmba-admin-member-back"
          >
            <i
              className="fas fa-arrow-left"
              aria-hidden="true"
            ></i>

            Back to Members
          </Link>

          <p>
            Member Management
          </p>

          <h2>
            Member Details
          </h2>
        </div>

        <div className="inmba-admin-member-header-actions">
          {/* APPROVE */}
          {member?.payment_status !== "approved" && (
            <button
              type="button"
              onClick={handleApproveMember}
              disabled={approving}
              className="inmba-admin-member-approve-button"
              style={{
                backgroundColor: "#16a34a",
                color: "#fff",
                border: "none",
                padding: "8px 16px",
                borderRadius: "6px",
                fontWeight: 600,
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: "8px",
              }}
            >
              <i className="fas fa-check-circle" aria-hidden="true" />
              {approving ? "Approving..." : "Approve Member"}
            </button>
          )}

          {/* EDIT */}

          <Link
            to={`/admin/member/${id}/edit`}
            className="inmba-admin-member-edit-button"
          >
            <i
              className="fas fa-pen-to-square"
              aria-hidden="true"
            ></i>

            Edit Member
          </Link>

          {/* REFRESH */}

          <button
            type="button"
            onClick={() =>
              loadMember()
            }
            className="inmba-admin-member-refresh"
          >
            <i
              className="fas fa-rotate"
              aria-hidden="true"
            ></i>

            Refresh
          </button>
        </div>
      </header>

      {/* =================================================
          MEMBER SUMMARY
      ================================================= */}

      <section className="inmba-admin-member-summary">
        <div className="inmba-admin-member-summary-profile">
          {member.profile_pic ? (
            <img
              src={buildAssetUrl(
                member.profile_pic,
                {
                  profile: true,
                }
              )}
              alt={
                memberName
              }
            />
          ) : (
            <span>
              {toText(
                member.first_name,
                "M"
              )
                .charAt(0)
                .toUpperCase()}
            </span>
          )}

          <div>
            <p>
              Member #{member.id}
            </p>

            <h1>
              {memberName}
            </h1>

            <div className="inmba-admin-member-summary-tags">
              <span>
                <i
                  className="fas fa-id-card"
                  aria-hidden="true"
                ></i>

                {displayValue(
                  member.login_id
                )}
              </span>

              <span>
                <i
                  className="fas fa-user-tie"
                  aria-hidden="true"
                ></i>

                {displayValue(
                  member.membership_type
                )}
              </span>
            </div>
          </div>
        </div>

        <div className="inmba-admin-member-summary-right">
          <span
            className={`inmba-admin-detail-status ${status.className}`}
          >
            <i
              className={
                status.icon
              }
              aria-hidden="true"
            ></i>

            {status.label}
          </span>

          <div>
            <small>
              Network
            </small>

            <strong>
              {Number(
                member.direct_network ||
                  0
              )}
              :
              {Number(
                member.indirect_network ||
                  0
              )}
            </strong>
          </div>
        </div>
      </section>

      {/* =================================================
          ADMIN ROLE NOTICE
      ================================================= */}

      {false && paymentRestricted && (
        <div className="inmba-admin-member-role-notice">
          <i
            className="fas fa-lock"
            aria-hidden="true"
          ></i>

          <div>
            <strong>
              Payment Information Restricted
            </strong>

            <p>
              Your current Admin role cannot view payment,
              transaction or bank information. These values are
              restricted by the backend.
            </p>
          </div>
        </div>
      )}

      {/* =================================================
          DETAILS GRID
      ================================================= */}

      <div className="inmba-admin-member-detail-grid">
        {!isCommercialMember ? (
          <>
            {/* =================================================
                BASIC MEMBERSHIP DETAILS
            ================================================= */}

            <DetailCard
              icon="fas fa-id-badge"
              title="Basic Membership Details"
            >
              <InfoRow
                label="Full Name"
                value={
                  unifiedKyc?.full_legal_name ||
                  memberName
                }
              />

              <InfoRow
                label="Login ID"
                value={
                  unifiedKyc?.login_id ||
                  member.login_id
                }
              />

              <InfoRow
                label="Membership Type"
                value={
                  unifiedKyc?.membership_type ||
                  member.membership_type
                }
              />

              <InfoRow
                label="Registration Mobile"
                value={
                  unifiedKyc?.primary_mobile ||
                  unifiedKyc?.phone ||
                  member.phone
                }
              />

              <InfoRow
                label="Registration Email"
                value={
                  unifiedKyc?.primary_email ||
                  unifiedKyc?.email ||
                  member.email
                }
              />

              <InfoRow
                label="Referral ID"
                value={
                  unifiedKyc?.referral_id ||
                  member.referral_id
                }
              />

              <InfoRow
                label={
                  organizationJoin
                    ? "Organization / Referral"
                    : "Referred By"
                }
                value={
                  organizationJoin
                    ? toText(
                        member.referred_by,
                        "7777777"
                      )
                    : (unifiedKyc?.referred_by || member.referred_by)
                }
              />

              <InfoRow
                label="Selected Plan"
                value={
                  unifiedKyc?.selected_plan
                    ? (String(unifiedKyc.selected_plan).startsWith("₹")
                        ? unifiedKyc.selected_plan
                        : `₹${unifiedKyc.selected_plan}`)
                    : (isProfessionalMember ? "₹299" : "—")
                }
              />

              <InfoRow
                label="KYC Status"
                value={
                  unifiedKyc?.status ||
                  unifiedKyc?.kyc_status ||
                  "draft"
                }
              />
            </DetailCard>

            {/* =================================================
                SECTION A
            ================================================= */}

            <DetailCard
              icon="fas fa-address-card"
              title="A. Identity & KYC Details"
            >
              <InfoRow
                label="Full Legal Name"
                value={
                  unifiedKyc?.full_legal_name ||
                  memberName
                }
              />

              <InfoRow
                label="Father / Spouse Name"
                value={
                  unifiedKyc?.father_spouse_name ||
                  unifiedKyc?.father_name
                }
              />

              <InfoRow
                label="Date of Birth"
                value={
                  formatDate(
                    unifiedKyc?.dob ||
                    unifiedKyc?.date_of_birth
                  )
                }
              />

              <InfoRow
                label="Gender"
                value={
                  unifiedKyc?.gender
                }
              />

              <InfoRow
                label="Marital Status"
                value={
                  unifiedKyc?.marital_status
                }
              />

              <InfoRow
                label="Nationality"
                value={
                  unifiedKyc?.nationality ||
                  "Indian"
                }
              />

              <InfoRow
                label="Aadhaar Number"
                value={
                  unifiedKyc?.aadhar_number ||
                  unifiedKyc?.aadhar
                }
              />

              <InfoRow
                label="PAN Number"
                value={
                  unifiedKyc?.pan_number ||
                  unifiedKyc?.pan
                }
              />

              <InfoRow
                label="Passport Number"
                value={
                  unifiedKyc?.passport_number
                }
              />

              <InfoRow
                label="Voter ID"
                value={
                  unifiedKyc?.voter_id
                }
              />

              <InfoRow
                label="Driving License"
                value={
                  unifiedKyc?.driving_license
                }
              />

              <InfoRow
                label="Blood Group"
                value={
                  unifiedKyc?.blood_group
                }
              />
            </DetailCard>

            {/* =================================================
                SECTION B
            ================================================= */}

            <DetailCard
              icon="fas fa-phone"
              title="B. Contact & Address Details"
            >
              <InfoRow
                label="Primary Mobile"
                value={
                  unifiedKyc?.primary_mobile ||
                  unifiedKyc?.phone ||
                  member.phone
                }
              />

              <InfoRow
                label="Secondary Mobile"
                value={
                  unifiedKyc?.secondary_mobile ||
                  unifiedKyc?.contact_number ||
                  member.contact_number
                }
              />

              <InfoRow
                label="Primary Email"
                value={
                  unifiedKyc?.primary_email ||
                  unifiedKyc?.email ||
                  member.email
                }
              />

              <InfoRow
                label="WhatsApp Number"
                value={
                  unifiedKyc?.whatsapp_number ||
                  unifiedKyc?.whatsapp ||
                  member.whatsapp_number
                }
              />

              <InfoRow
                label="Current Address"
                value={
                  unifiedKyc?.current_address ||
                  unifiedKyc?.address ||
                  member.address
                }
              />

              <InfoRow
                label="Permanent Address"
                value={
                  unifiedKyc?.permanent_address
                }
              />

              <InfoRow
                label="City"
                value={
                  unifiedKyc?.city
                }
              />

              <InfoRow
                label="District"
                value={
                  unifiedKyc?.district
                }
              />

              <InfoRow
                label="State"
                value={
                  unifiedKyc?.state
                }
              />

              <InfoRow
                label="Pincode"
                value={
                  unifiedKyc?.pincode
                }
              />

              <InfoRow
                label="Google Map Location"
                value={
                  unifiedKyc?.google_map_location
                }
              />
            </DetailCard>

            {/* =================================================
                SECTION C
            ================================================= */}

            <DetailCard
              icon="fas fa-building-columns"
              title="C. Bank & Financial Details"
            >
              {paymentRestricted ? (
                <RestrictedContent />
              ) : (
                <>
                  <InfoRow
                    label="Account Holder Name"
                    value={
                      unifiedKyc?.account_holder ||
                      paymentDetails.account_holder ||
                      member.account_holder ||
                      memberName
                    }
                  />

                  <InfoRow
                    label="Bank Name"
                    value={
                      unifiedKyc?.bank_name ||
                      paymentDetails.bank_name ||
                      member.bank_name
                    }
                  />

                  <InfoRow
                    label="Bank Account Number"
                    value={
                      unifiedKyc?.account_number ||
                      unifiedKyc?.bank_account_number ||
                      paymentDetails.account_number ||
                      member.account_number
                    }
                  />

                  <InfoRow
                    label="IFSC Code"
                    value={
                      unifiedKyc?.ifsc_code ||
                      unifiedKyc?.ifsc ||
                      paymentDetails.ifsc ||
                      member.ifsc
                    }
                  />

                  <InfoRow
                    label="Bank Branch Name"
                    value={
                      unifiedKyc?.bank_branch_name ||
                      unifiedKyc?.branch ||
                      member.branch_name ||
                      member.branch
                    }
                  />

                  <InfoRow
                    label="UPI ID"
                    value={
                      unifiedKyc?.upi_id
                    }
                  />

                  <InfoRow
                    label="GST Number"
                    value={
                      unifiedKyc?.gst_number
                    }
                  />

                  <InfoRow
                    label="Income Tax Slab"
                    value={
                      unifiedKyc?.income_tax_slab
                    }
                  />

                  <InfoRow
                    label="Nominee Name"
                    value={
                      unifiedKyc?.nominee_name ||
                      unifiedKyc?.nomini_name
                    }
                  />

                  <InfoRow
                    label="Nominee Date of Birth"
                    value={
                      formatDate(
                        unifiedKyc?.nominee_dob ||
                        unifiedKyc?.nomini_dob
                      )
                    }
                  />

                  <InfoRow
                    label="Nominee Relationship"
                    value={
                      unifiedKyc?.nominee_relationship ||
                      unifiedKyc?.nomini_relationship ||
                      unifiedKyc?.nomini_relation
                    }
                  />

                  <InfoRow
                    label="Nominee Aadhaar"
                    value={
                      unifiedKyc?.nominee_aadhar ||
                      unifiedKyc?.nomini_aadhar
                    }
                  />
                </>
              )}
            </DetailCard>

            {/* =================================================
                SECTION D
            ================================================= */}

            <DetailCard
              icon="fas fa-graduation-cap"
              title="D. Education & Profession Details"
            >
              <InfoRow
                label="Occupation / Profession"
                value={
                  unifiedKyc?.occupation ||
                  unifiedKyc?.profession
                }
              />

              <InfoRow
                label="Highest Qualification"
                value={
                  unifiedKyc?.highest_qualification ||
                  unifiedKyc?.education
                }
              />

              <InfoRow
                label="School / College / Institution"
                value={
                  unifiedKyc?.school_college_name ||
                  unifiedKyc?.institution_name ||
                  unifiedKyc?.ug_college
                }
              />

              <InfoRow
                label="Degree Year"
                value={
                  unifiedKyc?.degree_year ||
                  unifiedKyc?.ug_year
                }
              />

              <InfoRow
                label="Specialization / Major"
                value={
                  unifiedKyc?.specialization_major
                }
              />

              <InfoRow
                label="Additional Certifications"
                value={
                  unifiedKyc?.additional_certifications
                }
              />

              <InfoRow
                label="Language Skills"
                value={
                  unifiedKyc?.language_skills
                }
              />
            </DetailCard>

            {/* =================================================
                SECTION E
            ================================================= */}

            <DetailCard
              icon="fas fa-award"
              title="E. Achievements & Recognition"
            >
              <InfoRow
                label="Awards & Recognitions"
                value={
                  unifiedKyc?.awards_recognitions
                }
              />

              <InfoRow
                label="Publications"
                value={
                  unifiedKyc?.publications
                }
              />

              <InfoRow
                label="Professional Certifications"
                value={
                  unifiedKyc?.professional_certifications
                }
              />

              <InfoRow
                label="Key Milestones"
                value={
                  unifiedKyc?.key_milestones
                }
              />

              <InfoRow
                label="Media Mentions"
                value={
                  unifiedKyc?.media_mentions
                }
              />

              <InfoRow
                label="Testimonials"
                value={
                  unifiedKyc?.testimonials
                }
              />
            </DetailCard>

            {/* =================================================
                SECTION F
            ================================================= */}

            <DetailCard
              icon="fas fa-user-pen"
              title="F. Profile & Social Details"
            >
              <InfoRow
                label="Bio"
                value={
                  unifiedKyc?.bio ||
                  unifiedKyc?.professional_bio
                }
              />

              <InfoRow
                label="Skills"
                value={
                  unifiedKyc?.skills
                }
              />

              <InfoRow
                label="Interest Categories"
                value={
                  unifiedKyc?.interest_categories
                }
              />

              <InfoRow
                label="Hobbies"
                value={
                  unifiedKyc?.hobbies
                }
              />

              <InfoRow
                label="Preferred Industry"
                value={
                  unifiedKyc?.preferred_industry
                }
              />

              <InfoRow
                label="Facebook"
                value={
                  unifiedKyc?.facebook_url ||
                  unifiedKyc?.social_facebook
                }
              />

              <InfoRow
                label="Instagram"
                value={
                  unifiedKyc?.instagram_url ||
                  unifiedKyc?.social_instagram
                }
              />

              <InfoRow
                label="LinkedIn"
                value={
                  unifiedKyc?.linkedin_url ||
                  unifiedKyc?.social_linkedin
                }
              />

              <InfoRow
                label="YouTube"
                value={
                  unifiedKyc?.youtube_url ||
                  unifiedKyc?.social_youtube
                }
              />

              <InfoRow
                label="Twitter / X"
                value={
                  unifiedKyc?.twitter_url ||
                  unifiedKyc?.social_twitter
                }
              />

              <InfoRow
                label="Website / Portfolio"
                value={
                  unifiedKyc?.website_portfolio ||
                  unifiedKyc?.website ||
                  unifiedKyc?.social_website
                }
              />
            </DetailCard>

            {/* =================================================
                SECTION G
            ================================================= */}

            <DetailCard
              icon="fas fa-network-wired"
              title="G. Network & Royalty Details"
            >
              <InfoRow
                label="Sponsor / Referral ID"
                value={
                  unifiedKyc?.sponsor_referral_id ||
                  member.referred_by
                }
              />

              <InfoRow
                label="Network Level / Rank"
                value={
                  unifiedKyc?.network_level ||
                  member.network_level ||
                  unifiedKyc?.network_level_rank
                }
              />

              <InfoRow
                label="Team Size"
                value={
                  unifiedKyc?.team_size ||
                  member.team_size
                }
              />

              <InfoRow
                label="Royalty Slab Category"
                value={
                  unifiedKyc?.royalty_slab_category ||
                  member.royalty_slab_category
                }
              />

              <InfoRow
                label="Preferred Payout Cycle"
                value={
                  unifiedKyc?.preferred_payout_cycle ||
                  member.preferred_payout_cycle
                }
              />

              <InfoRow
                label="Direct Network"
                value={
                  member.direct_network ??
                  0
                }
              />

              <InfoRow
                label="Indirect Network"
                value={
                  member.indirect_network ??
                  0
                }
              />
            </DetailCard>

            {/* =================================================
                SECTION H
            ================================================= */}

            <DetailCard
              icon="fas fa-phone-volume"
              title="H. Emergency Contact"
            >
              <InfoRow
                label="Emergency Contact Name"
                value={
                  unifiedKyc?.emergency_contact_name ||
                  member.emergency_contact_name
                }
              />

              <InfoRow
                label="Emergency Contact Number"
                value={
                  unifiedKyc?.emergency_contact_number ||
                  member.emergency_contact_number
                }
              />

              <InfoRow
                label="Relationship"
                value={
                  unifiedKyc?.emergency_relationship ||
                  member.emergency_relationship
                }
              />
            </DetailCard>

            {/* =================================================
                PAYMENT & MEMBERSHIP
            ================================================= */}

            <DetailCard
              icon="fas fa-credit-card"
              title="Payment & Membership"
            >
              <InfoRow
                label="Selected Plan"
                value={
                  unifiedKyc?.selected_plan
                    ? (String(unifiedKyc.selected_plan).startsWith("₹")
                        ? unifiedKyc.selected_plan
                        : `₹${unifiedKyc.selected_plan}`)
                    : (isProfessionalMember ? "₹299" : "—")
                }
              />

              <InfoRow
                label="Amount"
                value={
                  formatAmount(
                    paymentDetails.amount ??
                    member.amount ??
                    (isProfessionalMember ? 299 : null)
                  )
                }
              />

              <InfoRow
                label="Payment Method"
                value={
                  paymentDetails.payment_method ??
                  member.payment_method
                }
              />

              <InfoRow
                label="Transaction ID"
                value={
                  paymentDetails.transaction_id ??
                  member.transaction_id
                }
              />

              <InfoRow
                label="Payment Status"
                value={
                  paymentDetails.payment_status ??
                  member.payment_status
                }
              />

              <InfoRow
                label="Subscription"
                value={
                  paymentDetails.subscription_year
                    ? `${paymentDetails.subscription_year} Year`
                    : member.subscription_year
                      ? `${member.subscription_year} Year`
                      : "2026"
                }
              />

              <InfoRow
                label="Submitted At"
                value={
                  unifiedKyc?.submitted_at ||
                  member.created_at
                }
              />

              <InfoRow
                label="Approved At"
                value={
                  unifiedKyc?.approved_at
                }
              />

              {(paymentDetails.payment_proof ||
                member.payment_proof ||
                unifiedKyc.payment_proof) && (
                <ImageDocument
                  label="Payment Proof"
                  src={buildAssetUrl(
                    paymentDetails.payment_proof ||
                    member.payment_proof ||
                    unifiedKyc.payment_proof
                  )}
                />
              )}
            </DetailCard>

            {/* =================================================
                GOVERNMENT & PRIVATE KYC DOCUMENTS
            ================================================= */}

            <DetailCard
              icon="fas fa-file-shield"
              title="Government & Private KYC Documents"
            >
              {[
                { label: "Aadhaar Front", keys: ["aadhaar_front", "aadhar_front"] },
                { label: "Aadhaar Back", keys: ["aadhaar_back", "aadhar_back"] },
                { label: "PAN Card Document", keys: ["pan_card_scan", "pan_card_document", "pan_front"] },
                { label: "Address Proof", keys: ["address_proof"] },
                { label: "Education Certificate", keys: ["education_certificate"] },
                { label: "Achievement Certificate", keys: ["achievement_certificate"] },
                { label: "Professional License", keys: ["professional_license_document"] },
                { label: "Council Registration", keys: ["council_registration_document"] },
                { label: "Resume / CV", keys: ["resume_cv"] },
                { label: "Nominee ID Document", keys: ["nominee_id", "nomini_id_document"] },
                { label: "Passport Document", keys: ["passport_document"] },
                { label: "Driving License Document", keys: ["driving_license_document"] },
                { label: "Bank Passbook / Cheque", keys: ["bank_proof", "bank_passbook_cheque"] },
                { label: "Cover Photo", keys: ["cover_photo"] },
                { label: "Gallery Photo", keys: ["gallery_photo", "gallery_photos"] },
              ].map((doc) => {
                const val = doc.keys.map(k => unifiedKyc[k] || cv[k] || pv[k]).find(v => v && String(v).trim() && String(v).trim() !== "[{}]");
                if (!val) return null;
                const valStr = String(val);
                const isImg = /\.(jpg|jpeg|png|webp|gif)$/i.test(valStr) || valStr.startsWith("data:image/");
                const key = doc.keys[0];
                return isImg ? (
                  <ImageDocument
                    key={key}
                    label={doc.label}
                    src={buildAssetUrl(valStr)}
                  />
                ) : (
                  <DocumentLink
                    key={key}
                    label={doc.label}
                    value={valStr}
                  />
                );
              })}
            </DetailCard>

            {isProfessionalMember && (
              <GenericKycDetails
                title="Professional Full KYC Additional Metadata"
                icon="fas fa-briefcase"
                data={professionalKyc || member}
              />
            )}
          </>
        ) : (
          <>
            <DetailCard
              icon="fas fa-user-circle"
              title="Member Details"
            >
              <InfoRow
                label="Name"
                value={
                  memberName
                }
              />

              <InfoRow
                label="Login ID"
                value={
                  member.login_id
                }
              />

              <InfoRow
                label="Membership Type"
                value={
                  member.membership_type
                }
              />

              <InfoRow
                label="Email"
                value={
                  member.email
                }
              />

              <InfoRow
                label="Phone"
                value={
                  member.phone
                }
              />

              <InfoRow
                label="Payment Status"
                value={
                  paymentDetails.payment_status ??
                  member.payment_status
                }
              />
            </DetailCard>

            {isProfessionalMember && (
              <GenericKycDetails
                title="Professional Full KYC A–J"
                icon="fas fa-briefcase"
                data={professionalKyc || member}
              />
            )}

            {isCommercialMember && (
              <GenericKycDetails
                title="Commercial Full KYC"
                icon="fas fa-building"
                data={commercialKyc || member}
              />
            )}
          </>
        )}
      </div>

      {/* =================================================
          STEP 48.4
          MEMBER VERIFICATION
      ================================================= */}
<AdminMemberVerification
  member={
    member
  }
  memberId={
    id
  }
  onUpdated={
    loadMember
  }
/>

      {/* =================================================
          STEP 48.6
          SOFT DELETE
      ================================================= */}

      <AdminMemberDangerZone
        member={
          member
        }
      />

      {/* =================================================
          CURRENT STATUS INFO
      ================================================= */}

      <section className="inmba-admin-member-next-actions">
        <span>
          <i
            className="fas fa-circle-info"
            aria-hidden="true"
          ></i>
        </span>

        <div>
          <strong>
            Member Management
          </strong>

          <p>
            Member viewing, verification, editing and temporary
            deactivation are active. Restore and permanent deletion
            are handled from the Deleted Members workflow.
          </p>
        </div>
      </section>
    </section>
  );
}

/* =========================================================
   GENERIC FULL KYC RENDERER
========================================================= */

const KYC_HIDDEN_FIELDS = new Set([
  "password",
  "password_hash",
  "otp",
  "otp_expires",
  "reset_token",
  "reset_token_expires",
  "token",
  "secret_key",
]);

const KYC_META_FIELDS = new Set([
  "id",
  "member_id",
  "created_at",
  "updated_at",
]);

const KYC_DOCUMENT_HINT = /(aadhaar|aadhar|pan.*scan|proof|certificate|license|licence|passport.*scan|photo|image|gallery|logo|video|cheque|document|file|marksheet|bonafide|govt_id)/i;

function humanizeKycKey(
  key
) {
  return String(
    key || ""
  )
    .replace(
      /_/g,
      " "
    )
    .replace(
      /\b\w/g,
      (character) =>
        character.toUpperCase()
    );
}

function normalizeKycDisplayValue(
  value
) {
  if (
    value === true ||
    value === 1 ||
    value === "1"
  ) {
    return "Yes";
  }

  if (
    value === false ||
    value === 0 ||
    value === "0"
  ) {
    return "No";
  }

  if (
    value &&
    typeof value === "object"
  ) {
    try {
      return JSON.stringify(
        value
      );
    } catch {
      return displayValue(
        value
      );
    }
  }

  return displayValue(
    value
  );
}

function GenericKycDetails({
  title,
  icon,
  data,
}) {
  if (
    !data ||
    typeof data !== "object"
  ) {
    return (
      <DetailCard
        icon={icon}
        title={title}
      >
        <NoDocument
          text="Full KYC data is not available for this member."
        />
      </DetailCard>
    );
  }

  const flattenedData = {
    ...data,
    ...(data.values || {}),
  };
  delete flattenedData.values;
  delete flattenedData.sections;
  delete flattenedData.valuesBySection;
  delete flattenedData.kyc_data;

  const entries =
    Object.entries(
      flattenedData
    ).filter(
      ([key, value]) =>
        !KYC_HIDDEN_FIELDS.has(
          key
        ) &&
        !KYC_META_FIELDS.has(
          key
        ) &&
        value !== null &&
        value !== undefined &&
        value !== ""
    );

  if (
    entries.length === 0
  ) {
    return (
      <DetailCard
        icon={icon}
        title={title}
      >
        <NoDocument
          text="No Full KYC values found."
        />
      </DetailCard>
    );
  }

  const regularEntries =
    entries.filter(
      ([key]) =>
        !KYC_DOCUMENT_HINT.test(
          key
        )
    );

  const documentEntries =
    entries.filter(
      ([key]) =>
        KYC_DOCUMENT_HINT.test(
          key
        )
    );

  return (
    <DetailCard
      icon={icon}
      title={title}
    >
      {regularEntries.map(
        ([key, value]) => (
          <InfoRow
            key={key}
            label={
              humanizeKycKey(
                key
              )
            }
            value={
              normalizeKycDisplayValue(
                value
              )
            }
          />
        )
      )}

      {documentEntries.length > 0 && (
        <div className="inmba-admin-member-kyc-documents">
          <h4>Uploaded Documents</h4>

          <div className="inmba-admin-member-document-grid">
            {documentEntries.map(
              ([key, value]) => {
                let parsedArr = null;
                if (Array.isArray(value)) {
                  parsedArr = value;
                } else if (typeof value === "string" && value.trim().startsWith("[")) {
                  try {
                    const tmp = JSON.parse(value.trim());
                    if (Array.isArray(tmp)) parsedArr = tmp;
                  } catch {}
                }

                if (parsedArr) {
                  return parsedArr.map(
                    (item, index) => (
                      <DocumentLink
                        key={`${key}-${index}`}
                        label={`${humanizeKycKey(
                          key
                        )} ${index + 1}`}
                        value={item}
                      />
                    )
                  );
                }

                if (
                  typeof value === "string" &&
                  (
                    value.startsWith("data:") ||
                    value.includes("/") ||
                    value.includes("\\") ||
                    /\.(jpg|jpeg|png|webp|gif|pdf|doc|docx|mp4|webm|mov)$/i.test(value)
                  )
                ) {
                  if (value.startsWith("data:video/") || /video/i.test(key) || /\.(mp4|webm|mov)(\?|$)/i.test(value)) {
                    return (
                      <div key={key} className="inmba-admin-member-document-link" style={{ flexDirection: "column", alignItems: "flex-start", gap: "8px" }}>
                        <strong>{humanizeKycKey(key)}</strong>
                        <video
                          controls
                          src={buildAssetUrl(value)}
                          style={{ width: "100%", maxWidth: "340px", maxHeight: "220px", borderRadius: "8px", background: "#000" }}
                        />
                        <a href={buildAssetUrl(value)} target="_blank" rel="noreferrer" style={{ fontSize: "12px" }}>
                          Open video in new tab
                        </a>
                      </div>
                    );
                  }
                  if (value.startsWith("data:image/") || /\.(jpg|jpeg|png|webp|gif)(\?|$)/i.test(value) || /logo/i.test(key)) {
                    return (
                      <ImageDocument
                        key={key}
                        label={humanizeKycKey(key)}
                        src={buildAssetUrl(value)}
                      />
                    );
                  }
                  return (
                    <DocumentLink
                      key={key}
                      label={
                        humanizeKycKey(
                          key
                        )
                      }
                      value={value}
                    />
                  );
                }

                return (
                  <InfoRow
                    key={key}
                    label={
                      humanizeKycKey(
                        key
                      )
                    }
                    value={
                      normalizeKycDisplayValue(
                        value
                      )
                    }
                  />
                );
              }
            )}
          </div>
        </div>
      )}
    </DetailCard>
  );
}

/* =========================================================
   DETAIL CARD
========================================================= */

function DetailCard({
  icon,
  title,
  children,
}) {
  return (
    <article className="inmba-admin-member-detail-card">
      <header>
        <span>
          <i
            className={
              icon
            }
            aria-hidden="true"
          ></i>
        </span>

        <h3>
          {title}
        </h3>
      </header>

      <div>
        {children}
      </div>
    </article>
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
    <div className="inmba-admin-member-info-row">
      <span>
        {label}
      </span>

      <strong>
        {displayValue(
          value
        )}
      </strong>
    </div>
  );
}

/* =========================================================
   RESTRICTED CONTENT
========================================================= */

function RestrictedContent() {
  return (
    <div className="inmba-admin-member-restricted-content">
      <i
        className="fas fa-lock"
        aria-hidden="true"
      ></i>

      <strong>
        Restricted
      </strong>

      <p>
        This information is hidden for your current admin role.
      </p>
    </div>
  );
}

/* =========================================================
   NO DOCUMENT
========================================================= */

function NoDocument({
  text,
}) {
  return (
    <div className="inmba-admin-member-no-document">
      <i
        className="fas fa-file-circle-xmark"
        aria-hidden="true"
      ></i>

      <span>
        {text}
      </span>
    </div>
  );
}

/* =========================================================
   IMAGE DOCUMENT
========================================================= */

function ImageDocument({
  label,
  src,
  large = false,
}) {
  if (
    !src
  ) {
    return null;
  }

  return (
    <a
      href={
        src
      }
      target="_blank"
      rel="noreferrer"
      className={`inmba-admin-member-image-document ${
        large
          ? "inmba-admin-member-image-document-large"
          : ""
      }`}
    >
      <small>
        {label}
      </small>

      <img
        src={
          src
        }
        alt={
          label
        }
      />

      <span>
        <i
          className="fas fa-up-right-from-square"
          aria-hidden="true"
        ></i>

        Open File
      </span>
    </a>
  );
}

/* =========================================================
   DOCUMENT LINK
========================================================= */

function DocumentLink({
  label,
  value,
}) {
  const src =
    buildAssetUrl(
      value
    );

  if (
    !src
  ) {
    return null;
  }

  return (
    <a
      href={
        src
      }
      target="_blank"
      rel="noreferrer"
      className="inmba-admin-member-document-link"
    >
      <span>
        <i
          className="fas fa-file"
          aria-hidden="true"
        ></i>
      </span>

      <div>
        <strong>
          {label}
        </strong>

        <small>
          View uploaded document
        </small>
      </div>

      <i
        className="fas fa-arrow-up-right-from-square"
        aria-hidden="true"
      ></i>
    </a>
  );
}