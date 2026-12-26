import React, {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  useLocation,
  useNavigate,
} from "react-router-dom";

import "@fortawesome/fontawesome-free/css/all.min.css";

import {
  getPaymentPage,
  submitPayment,
} from "../../services/payment.service";

import "./ProfessionalPayment.css";
import { toText, asObject } from "../../utils/commonHelpers";
import PaymentDetailsCard from "../../components/PaymentDetailsCard/PaymentDetailsCard";
import RazorpayCard from "../../components/RazorpayCheckout/RazorpayCard";
import CashPaymentCard from "../../components/CashPayment/CashPaymentCard";

/* =========================================================
   PAYMENT CONSTANTS
========================================================= */

const NETWORK_MEMBERSHIP_AMOUNT =
  299;

const ROYALTY_MEMBERSHIP_AMOUNT =
  2999;

/* =========================================================
   STORAGE KEYS
========================================================= */

const MEMBERSHIP_STORAGE_KEY =
  "inmba_professional_membership_plan";

const KYC_COMPLETED_STORAGE_KEY =
  "inmba_professional_kyc_completed";

const KYC_CONFIRMED_STORAGE_KEY =
  "inmba_professional_kyc_confirmed";

const NEXT_ROUTE_STORAGE_KEY =
  "inmba_professional_next_route";

const PAYMENT_STATUS_STORAGE_KEY =
  "inmba_professional_payment_status";

const PAYMENT_RESULT_STORAGE_KEY =
  "inmba_professional_payment_result";

/* =========================================================
   MAIN FLOW
========================================================= */

const MAIN_FLOW_STEPS = [
  {
    key: "basic",
    label: "Basic KYC",
    icon: "fa-solid fa-user",
  },

  {
    key: "login",
    label: "Login",
    icon: "fa-solid fa-right-to-bracket",
  },

  {
    key: "payment",
    label: "Payment",
    icon: "fa-solid fa-credit-card",
  },

  {
    key: "full-kyc",
    label: "Full KYC",
    icon: "fa-solid fa-file-shield",
  },

  {
    key: "complete",
    label: "Dashboard",
    icon: "fa-solid fa-gauge",
  },
];

/* =========================================================
   PAYMENT METHODS
========================================================= */

const PAYMENT_METHODS = [
  {
    id: "UPI",

    title: "UPI",

    description:
      "Pay using any UPI application or QR code.",

    icon:
      "fa-solid fa-mobile-screen-button",
  },

  {
    id: "Bank Transfer",

    title: "Bank Transfer",

    description:
      "NEFT / IMPS / RTGS transfer.",

    icon:
      "fa-solid fa-building-columns",
  },

  {
    id: "Other",

    title: "Scan QR / Other",

    description:
      "Scan QR or use another payment method.",

    icon:
      "fa-solid fa-qrcode",
  },
];

/* =========================================================
   HELPERS
========================================================= */

/* =========================================================
   SAFE JSON
========================================================= */

const safeParse = (
  value
) => {
  try {
    return JSON.parse(
      value
    );
  } catch {
    return null;
  }
};

/* =========================================================
   OBJECT
========================================================= */

/* =========================================================
   ERROR TEXT
========================================================= */

const getErrorText = (
  error,
  fallback
) => {
  return (
    error?.apiMessage ||
    error?.response?.data
      ?.message ||
    error?.response?.data
      ?.error ||
    error?.message ||
    fallback
  );
};

/* =========================================================
   FILE VALIDATION
========================================================= */

const validatePaymentProof = (
  file
) => {
  if (!file) {
    return "";
  }

  const allowedTypes = [
    "application/pdf",
    "image/jpeg",
    "image/jpg",
    "image/png",
  ];

  if (
    file.type &&
    !allowedTypes.includes(
      file.type
    )
  ) {
    return "Only PDF, JPG and PNG files are allowed.";
  }

  const maxSize =
    5 *
    1024 *
    1024;

  if (
    file.size >
    maxSize
  ) {
    return "Payment proof must be below 5 MB.";
  }

  return "";
};

/* =========================================================
   CURRENT YEAR
========================================================= */

const getCurrentSubscriptionYear =
  () => {
    return String(
      new Date()
        .getFullYear()
    );
  };

/* =========================================================
   MAIN COMPONENT
========================================================= */

export default function ProfessionalPayment() {
  const navigate =
    useNavigate();

  const location =
    useLocation();

  /* =======================================================
     MEMBERSHIP PLAN
  ======================================================= */

  const membershipSelection =
    useMemo(
      () => {
        const fromState =
          location.state
            ?.membershipSelection;

        if (
          fromState &&
          typeof fromState ===
            "object"
        ) {
          return fromState;
        }

        const stored =
          sessionStorage.getItem(
            MEMBERSHIP_STORAGE_KEY
          );

        return (
          safeParse(
            stored
          ) ||
          {}
        );
      },
      [
        location.state,
      ]
    );

  /* =======================================================
     SELECTED PLAN

     Priority:
     1. Navigation state
     2. Membership selection object
     3. Local storage
     4. Backend member response (loaded below)
  ======================================================= */

  const getInitialSelectedPlan =
    () => {
      const value =
        toText(
          location.state?.selectedPlan ||
            location.state?.selected_plan ||
            membershipSelection?.selectedPlan ||
            membershipSelection?.selected_plan ||
            membershipSelection?.amount ||
            localStorage.getItem(
              "professionalSelectedPlan"
            )
        );

      return [
        "299",
        "2999",
      ].includes(
        value
      )
        ? value
        : "299";
    };

  const [
    selectedPlan,
    setSelectedPlan,
  ] =
    useState(
      getInitialSelectedPlan
    );

  const validSelectedPlan =
    [
      "299",
      "2999",
    ].includes(
      selectedPlan
    )
      ? selectedPlan
      : "299";

  const isRoyaltyPlan =
    validSelectedPlan ===
    "2999";

  const paymentAmount =
    validSelectedPlan ===
    "2999"
      ? ROYALTY_MEMBERSHIP_AMOUNT
      : validSelectedPlan ===
          "299"
        ? NETWORK_MEMBERSHIP_AMOUNT
        : 0;

  const planName =
    validSelectedPlan ===
    "2999"
      ? "INMBA Network Royalty Member"
      : validSelectedPlan ===
          "299"
        ? "INMBA Network Member"
        : "Professional Membership";

  const membershipLevel =
    planName;

  const professionalFlow =
    "full_kyc_membership";

  /* =======================================================
     KYC STATE
  ======================================================= */

  const kycCompleted =
    location.state
      ?.kycCompleted ===
      true ||
    membershipSelection
      ?.kycCompleted ===
      true ||
    sessionStorage.getItem(
      KYC_COMPLETED_STORAGE_KEY
    ) ===
      "true" ||
    Boolean(sessionStorage.getItem("inmba_login_id") || sessionStorage.getItem("inmba_member_login_id"));

  const kycConfirmed =
    location.state
      ?.kycConfirmed ===
      true ||
    membershipSelection
      ?.kycConfirmed ===
      true ||
    sessionStorage.getItem(
      KYC_CONFIRMED_STORAGE_KEY
    ) ===
      "true" ||
    Boolean(sessionStorage.getItem("inmba_login_id") || sessionStorage.getItem("inmba_member_login_id"));

  /* =======================================================
     PAGE STATE
  ======================================================= */

  const [
    loading,
    setLoading,
  ] =
    useState(
      true
    );

  const [
    submitting,
    setSubmitting,
  ] =
    useState(
      false
    );

  const [
    pageError,
    setPageError,
  ] =
    useState(
      ""
    );

  const [
    successMessage,
    setSuccessMessage,
  ] =
    useState(
      ""
    );

  const [
    paymentCompleted,
    setPaymentCompleted,
  ] =
    useState(
      false
    );

  const [
    member,
    setMember,
  ] =
    useState(
      asObject(
        location.state
          ?.member
      )
    );

  const [
    paymentToken,
    setPaymentToken,
  ] =
    useState(
      toText(
        location.state
          ?.token
      )
    );

  /* =======================================================
     FORM
  ======================================================= */

  const [
    paymentMethod,
    setPaymentMethod,
  ] =
    useState(
      "upi_qr"
    );

  const [
    transactionId,
    setTransactionId,
  ] =
    useState(
      ""
    );

  const [
    paymentProof,
    setPaymentProof,
  ] =
    useState(
      null
    );

  const [
    fieldErrors,
    setFieldErrors,
  ] =
    useState(
      {}
    );

  const subscriptionYear =
    getCurrentSubscriptionYear();

  const isPaymentApproved =
    paymentCompleted ||
    ["approved", "paid", "completed", "success"].includes(
      String(member?.payment_status || "").toLowerCase()
    );

  /* =======================================================
     PAYMENT PAGE PROTECTION

     Both ₹300 and ₹1500 use the same Full KYC A–J + Review.
  ======================================================= */

  useEffect(
    () => {
      // Flow is basic registration -> payment -> kyc -> dashboard. Keep user on payment.
      if (!validSelectedPlan) {
        setSelectedPlan("299");
      }
    },
    [
      validSelectedPlan,
    ]
  );

  /* =======================================================
     LOAD MEMBER / PAYMENT DETAILS
  ======================================================= */

  const loadPaymentDetails =
    useCallback(
      async () => {
        setLoading(
          true
        );

        setPageError(
          ""
        );

        try {
          const response =
            await getPaymentPage();

          const responseMember =
            asObject(
              response?.member ||
                response?.data
                  ?.member
            );

          if (
            Object.keys(
              responseMember
            ).length >
            0
          ) {
            setMember(
              responseMember
            );

            const backendSelectedPlan =
              toText(
                responseMember
                  ?.selected_plan ||
                  responseMember
                    ?.selectedPlan
              );

            if (
              [
                "299",
                "2999",
              ].includes(
                backendSelectedPlan
              )
            ) {
              setSelectedPlan(
                backendSelectedPlan
              );

              localStorage.setItem(
                "professionalSelectedPlan",
                backendSelectedPlan
              );
            }
          }

          const token =
            toText(
              response?.token ||
                response?.data
                  ?.token
            );

          if (
            token
          ) {
            setPaymentToken(
              token
            );
          }
        } catch (
          error
        ) {
          setPageError(
            getErrorText(
              error,
              "Unable to load Professional payment details."
            )
          );
        } finally {
          setLoading(
            false
          );
        }
      },
      []
    );

  useEffect(
    () => {
      loadPaymentDetails();
    },
    [
      loadPaymentDetails,
    ]
  );

  /* =======================================================
     LOGIN ID
  ======================================================= */

  const loginId =
    toText(
      location.state
        ?.loginId ||
        membershipSelection
          ?.loginId ||
        member?.login_id
    );

  /* =======================================================
     MEMBER NAME
  ======================================================= */

  const memberName =
    toText(
      location.state
        ?.memberName ||
        membershipSelection
          ?.memberName
    ) ||
    [
      member?.first_name,
      member?.last_name,
    ]
      .filter(
        Boolean
      )
      .join(
        " "
      ) ||
    "Professional Member";

  /* =======================================================
     PAYMENT METHOD CHANGE
  ======================================================= */

  const handlePaymentMethodChange =
    (
      method
    ) => {
      setPaymentMethod(
        method
      );

      setFieldErrors(
        (
          previous
        ) => ({
          ...previous,

          paymentMethod:
            "",
        })
      );

      setPageError(
        ""
      );
    };

  /* =======================================================
     TRANSACTION CHANGE
  ======================================================= */

  const handleTransactionIdChange =
    (
      event
    ) => {
      setTransactionId(
        event.target
          .value
      );

      setFieldErrors(
        (
          previous
        ) => ({
          ...previous,

          transactionId:
            "",
        })
      );

      setPageError(
        ""
      );
    };

  /* =======================================================
     FILE CHANGE
  ======================================================= */

  const handlePaymentProofChange =
    (
      event
    ) => {
      const file =
        event.target
          .files?.[0] ||
        null;

      const error =
        validatePaymentProof(
          file
        );

      if (
        error
      ) {
        setPaymentProof(
          null
        );

        setFieldErrors(
          (
            previous
          ) => ({
            ...previous,

            paymentProof:
              error,
          })
        );

        event.target.value =
          "";

        return;
      }

      setPaymentProof(
        file
      );

      setFieldErrors(
        (
          previous
        ) => ({
          ...previous,

          paymentProof:
            "",
        })
      );

      setPageError(
        ""
      );
    };

  /* =======================================================
     REMOVE PAYMENT PROOF
  ======================================================= */

  const removePaymentProof =
    () => {
      setPaymentProof(
        null
      );

      setFieldErrors(
        (
          previous
        ) => ({
          ...previous,

          paymentProof:
            "",
        })
      );
    };

  /* =======================================================
     VALIDATION
  ======================================================= */

  const validateForm =
    () => {
      const nextErrors =
        {};

      if (
        !paymentMethod
      ) {
        nextErrors
          .paymentMethod =
          "Select a payment method.";
      }

      const proofError =
        validatePaymentProof(
          paymentProof
        );

      if (
        proofError
      ) {
        nextErrors
          .paymentProof =
          proofError;
      }

      setFieldErrors(
        nextErrors
      );

      return (
        Object.keys(
          nextErrors
        ).length ===
        0
      );
    };

  /* =======================================================
     SUBMIT PAYMENT
  ======================================================= */

  const handleSubmit =
    async (
      event
    ) => {
      event.preventDefault();

      if (
        submitting
      ) {
        return;
      }

      if (
        !validSelectedPlan
      ) {
        navigate(
          "/professional-membership",
          {
            replace: true,
          }
        );

        return;
      }

      if (
        (!kycCompleted || !kycConfirmed) &&
        !loginId
      ) {
        navigate(
          "/professional-review",
          {
            replace: true,
            state: {
              membershipSelection,
              selectedPlan:
                validSelectedPlan,
              selected_plan:
                validSelectedPlan,
            },
          }
        );

        return;
      }

      if (
        !validateForm()
      ) {
        return;
      }

      setSubmitting(
        true
      );

      setPageError(
        ""
      );

      setSuccessMessage(
        ""
      );

      try {
        const result =
          await submitPayment({
            payment_method:
              paymentMethod,

            subscription_year:
              subscriptionYear,

            amount:
              paymentAmount,

            selected_plan:
              validSelectedPlan,

            transaction_id:
              toText(
                transactionId
              ),

            payment_proof:
              paymentProof,
          });

        /* =================================================
           TOKEN

           Payment response token first priority.
           Existing payment page token fallback.
        ================================================= */

        const resultToken =
          toText(
            result?.token ||
              result?.data
                ?.token ||
              paymentToken
          );

        if (
          resultToken
        ) {
          setPaymentToken(
            resultToken
          );
        }

        /* =================================================
           PAYMENT RESULT
        ================================================= */

        const paymentResult = {
          success: true,

          planId:
            isRoyaltyPlan
              ? "network_royalty_member"
              : "network_member",

          selectedPlan:
            validSelectedPlan,

          selected_plan:
            validSelectedPlan,

          membershipLevel,

          planName,

          amount:
            paymentAmount,

          loginId,

          memberName,

          membershipType:
            "Professional Member",

          professionalFlow:
            professionalFlow,

          paymentMethod,

          subscriptionYear,

          transactionId:
            toText(
              transactionId
            ),

          token:
            resultToken,

          message:
            toText(
              result?.message,
              "Payment submitted successfully."
            ),

          paymentStatus:
            "pending",

          submittedAt:
            new Date()
              .toISOString(),
        };

        /* =================================================
           STORE PAYMENT STATUS
        ================================================= */

        sessionStorage.setItem(
          PAYMENT_STATUS_STORAGE_KEY,
          "submitted"
        );

        sessionStorage.setItem(
          PAYMENT_RESULT_STORAGE_KEY,
          JSON.stringify(
            paymentResult
          )
        );

        /* =================================================
           NEXT ROUTE

           PAYMENT
              ↓
           ACKNOWLEDGEMENT
        ================================================= */

        if (
          resultToken
        ) {
          sessionStorage.setItem(
            NEXT_ROUTE_STORAGE_KEY,
            `/acknowledgement/${resultToken}`
          );
        }

        setSuccessMessage(
          paymentResult
            .message
        );

        sessionStorage.setItem("inmba_professional_payment_submitted", "true");
        setPaymentCompleted(
          true
        );

        window.scrollTo({
          top: 0,

          behavior:
            "smooth",
        });
      } catch (
        error
      ) {
        setPageError(
          getErrorText(
            error,
            "Unable to submit Professional payment."
          )
        );

        window.scrollTo({
          top: 0,

          behavior:
            "smooth",
        });
      } finally {
        setSubmitting(
          false
        );
      }
    };

  /* =======================================================
     RAZORPAY SUCCESS HANDLER (AUTO-SUBMIT & COMPLETE)
  ======================================================= */
  const handleRazorpaySuccess = async (verifyResult, rzpResponse) => {
    const paymentId = rzpResponse?.razorpay_payment_id || transactionId;
    setTransactionId(paymentId);
    setPaymentMethod("Razorpay");
    setPageError("");

    setSubmitting(true);
    try {
      const result = await submitPayment({
        payment_method: "Razorpay",
        subscription_year: subscriptionYear || 1,
        amount: paymentAmount || 299,
        selected_plan: validSelectedPlan,
        transaction_id: paymentId,
        payment_proof: null,
      });

      const resultToken = toText(
        result?.token || result?.data?.token || paymentToken
      );
      if (resultToken) {
        setPaymentToken(resultToken);
      }

      const paymentResult = {
        success: true,
        planId: isRoyaltyPlan ? "network_royalty_member" : "network_member",
        selectedPlan: validSelectedPlan,
        selected_plan: validSelectedPlan,
        membershipLevel,
        planName,
        amount: paymentAmount || 299,
        loginId,
        memberName,
        membershipType: "Professional Member",
        professionalFlow: professionalFlow,
        paymentMethod: "Razorpay",
        subscriptionYear: subscriptionYear || 1,
        transactionId: paymentId,
        token: resultToken,
        message: "Razorpay payment verified and approved successfully!",
        paymentStatus: "approved",
        submittedAt: new Date().toISOString(),
      };

      sessionStorage.setItem(PAYMENT_STATUS_STORAGE_KEY, "approved");
      sessionStorage.setItem(PAYMENT_RESULT_STORAGE_KEY, JSON.stringify(paymentResult));
      if (resultToken) {
        sessionStorage.setItem(NEXT_ROUTE_STORAGE_KEY, `/acknowledgement/${resultToken}`);
      }

      setSuccessMessage("Payment verified and completed successfully!");
      setPaymentCompleted(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setPageError(getErrorText(err, "Payment verified, but error completing registration record."));
    } finally {
      setSubmitting(false);
    }
  };

  /* =======================================================
     BACK
  ======================================================= */

  const handleBack =
    () => {
      sessionStorage.setItem(
        NEXT_ROUTE_STORAGE_KEY,
        "/professional-review"
      );

      navigate(
        "/professional-review",
        {
          state: {
            membershipSelection,
            selectedPlan:
              validSelectedPlan,
            selected_plan:
              validSelectedPlan,
          },
        }
      );
    };

  /* =======================================================
     PAYMENT COMPLETE
     → ACKNOWLEDGEMENT
  ======================================================= */

  const handleGoAcknowledgement =
    () => {
      const token =
        toText(
          paymentToken || loginId
        );

      if (
        !token
      ) {
        navigate("/professional-dashboard", {
          state: { loginId },
        });
        return;
      }

      const acknowledgementPath =
        `/acknowledgement/${encodeURIComponent(
          token
        )}`;

      sessionStorage.setItem(
        NEXT_ROUTE_STORAGE_KEY,
        acknowledgementPath
      );

      navigate(
        acknowledgementPath,
        {
          state: {
            loginId,

            token,

            member,

            memberName,

            membershipType:
              "Professional Member",

            professionalFlow:
              professionalFlow,

            planId:
              isRoyaltyPlan
                ? "network_royalty_member"
                : "network_member",

            selectedPlan:
              validSelectedPlan,

            selected_plan:
              validSelectedPlan,

            membershipLevel,

            planName,

            amount:
              paymentAmount,

            subscriptionYear,

            paymentMethod,

            transactionId:
              toText(
                transactionId
              ),

            paymentStatus:
              "pending",

            paymentSubmitted:
              true,
          },
        }
      );
    };

  /* =======================================================
     LOADING
  ======================================================= */

  if (
    loading
  ) {
    return (
      <main className="professional-payment-loading-page">
        <section className="professional-payment-loading-card">
          <div className="professional-payment-spinner" />

          <h2>
            Loading Payment
          </h2>

          <p>
            Preparing your Professional
            membership payment...
          </p>
        </section>
      </main>
    );
  }

  /* =======================================================
     PAYMENT SUCCESS
  ======================================================= */

  if (
    paymentCompleted
  ) {
    return (
      <div className="professional-payment-page">
        {/* ===============================================
            HEADER
        =============================================== */}

        <header className="professional-payment-header">
          <div className="professional-payment-header-inner">
            <div className="professional-payment-brand">
              <div className="professional-payment-brand-icon">
                <i className="fa-solid fa-shield-halved" />
              </div>

              <div>
                <h1>
                  INMBA Professional
                </h1>

                <p>
                  Membership Payment
                </p>
              </div>
            </div>
          </div>
        </header>

        {/* ===============================================
            SUCCESS
        =============================================== */}

        <main className="professional-payment-success-wrapper">
          <section className="professional-payment-success-card">
            <div className="professional-payment-success-icon">
              <i className="fa-solid fa-check" />
            </div>

            <span className="professional-payment-success-label">
              PAYMENT SUBMITTED
            </span>

            <h2>
              Payment Submitted Successfully
            </h2>

            <p>
              {successMessage ||
                "Your payment has been submitted successfully and is pending verification."}
            </p>

            {/* ===========================================
                PAYMENT SUMMARY
            =========================================== */}

            <div className="professional-payment-success-summary">
              <div>
                <span>
                  Login ID
                </span>

                <strong>
                  {loginId ||
                    "—"}
                </strong>
              </div>

              <div>
                <span>
                  Membership Plan
                </span>

                <strong>
                  {planName}
                </strong>
              </div>

              <div>
                <span>
                  Amount
                </span>

                <strong>
                  ₹
                  {
                    paymentAmount
                  }
                </strong>
              </div>

              <div>
                <span>
                  Status
                </span>

                <strong className="pending">
                  Pending Verification
                </strong>
              </div>

              <div>
                <span>
                  Payment Method
                </span>

                <strong>
                  {
                    paymentMethod
                  }
                </strong>
              </div>

              <div>
                <span>
                  Transaction ID
                </span>

                <strong>
                  {toText(
                    transactionId,
                    "Not provided"
                  )}
                </strong>
              </div>
            </div>

            {/* ===========================================
                STATUS NOTE
            =========================================== */}

            <div className="professional-payment-success-note">
              <i className="fa-solid fa-circle-info" />

              <p>
                Your payment has been
                submitted for verification.
                Continue to the
                acknowledgement page to
                view your submission
                confirmation.
              </p>
            </div>

            <div style={{ display: "flex", gap: "12px", justifyContent: "center", flexWrap: "wrap", marginTop: "1.5rem" }}>
              <button
                type="button"
                className="professional-payment-dashboard-button"
                style={{ background: "#16a34a", color: "#ffffff", fontWeight: 700 }}
                onClick={() => navigate("/professional-kyc", { state: { loginId, selectedPlan: validSelectedPlan } })}
              >
                Proceed to Professional KYC
                <i className="fa-solid fa-arrow-right" style={{ marginLeft: "8px" }} />
              </button>

              <button
                type="button"
                className="professional-payment-dashboard-button"
                style={{ background: "#0d47a1" }}
                onClick={() => navigate("/professional-dashboard", { state: { loginId } })}
              >
                Go to Professional Dashboard
                <i className="fa-solid fa-gauge" style={{ marginLeft: "8px" }} />
              </button>

              <button
                type="button"
                className="professional-payment-dashboard-button"
                style={{ background: "#475569" }}
                onClick={handleGoAcknowledgement}
              >
                View Acknowledgement
                <i className="fa-solid fa-receipt" style={{ marginLeft: "8px" }} />
              </button>
            </div>
          </section>
        </main>
      </div>
    );
  }

  /* =======================================================
     PAYMENT PAGE
  ======================================================= */

  return (
    <div className="professional-payment-page">
      {/* =================================================
          HEADER
      ================================================= */}

      <header className="professional-payment-header">
        <div className="professional-payment-header-inner">
          <div className="professional-payment-brand">
            <div className="professional-payment-brand-icon">
              <i className="fa-solid fa-shield-halved" />
            </div>

            <div>
              <h1>
                INMBA Professional
              </h1>

              <p>
                Membership Payment
              </p>
            </div>
          </div>

          <div className="professional-payment-header-plan">
            <span>
              {planName}
            </span>

            <strong>
              ₹
              {
                paymentAmount
              }
            </strong>
          </div>
        </div>
      </header>

      {/* =================================================
          FLOW
      ================================================= */}

      {validSelectedPlan && (
        <section className="professional-payment-flow-wrapper">
          <div className="professional-payment-flow">
            {MAIN_FLOW_STEPS.map(
              (
                step,
                index
              ) => {
                const completed =
                  index <
                  2;

                const active =
                  step.key ===
                  "payment";

                return (
                  <React.Fragment
                    key={
                      step.key
                    }
                  >
                    <div
                      className={[
                        "professional-payment-flow-item",

                        completed
                          ? "completed"
                          : "",

                        active
                          ? "active"
                          : "",
                      ]
                        .filter(
                          Boolean
                        )
                        .join(
                          " "
                        )}
                    >
                      <div className="professional-payment-flow-icon">
                        {completed ? (
                          <i className="fa-solid fa-check" />
                        ) : (
                          <i
                            className={
                              step.icon
                            }
                          />
                        )}
                      </div>

                      <span>
                        {
                          step.label
                        }
                      </span>
                    </div>

                    {index <
                      MAIN_FLOW_STEPS.length -
                        1 && (
                      <div
                        className={[
                          "professional-payment-flow-line",

                          index <
                          2
                            ? "completed"
                            : "",
                        ]
                          .filter(
                            Boolean
                          )
                          .join(
                            " "
                          )}
                      />
                    )}
                  </React.Fragment>
                );
              }
            )}
          </div>
        </section>
      )}

      {/* =================================================
          MAIN
      ================================================= */}

      <main className="professional-payment-container">
        {/* ===============================================
            ERROR
        =============================================== */}

        {pageError && (
          <div className="professional-payment-error-box">
            <i className="fa-solid fa-circle-exclamation" />

            <span>
              {pageError}
            </span>

            <button
              type="button"
              onClick={() =>
                setPageError(
                  ""
                )
              }
            >
              <i className="fa-solid fa-xmark" />
            </button>
          </div>
        )}

        {/* ===============================================
            HEADING
        =============================================== */}

        <section className="professional-payment-heading">
          <div>
            <span>
              FINAL STEP
            </span>

            <h2>
              Complete Your Payment
            </h2>

            <p>
              {isRoyaltyPlan
                ? "Your Professional Full KYC and final review are complete. Submit the fixed ₹2999 Network Royalty membership payment."
                : "Your Professional Full KYC and final review are complete. Submit the fixed ₹299 Network membership payment."}
            </p>
          </div>

          {validSelectedPlan && (
            <div className="professional-payment-verified-badge">
              <i className="fa-solid fa-circle-check" />

              <div>
                <span>
                  KYC STATUS
                </span>

                <strong>
                  A–J Reviewed
                </strong>
              </div>
            </div>
          )}
        </section>

        {/* ===============================================
            LAYOUT
        =============================================== */}

        <div className="professional-payment-layout">
          {/* =============================================
              LEFT SUMMARY
          ============================================= */}

          <aside className="professional-payment-plan-card">
            <div className="professional-payment-plan-icon">
              <i className="fa-solid fa-gem" />
            </div>

            <span className="professional-payment-plan-label">
              SELECTED MEMBERSHIP
            </span>

            <h2>
              {planName}
            </h2>

            <div className="professional-payment-price">
              <span>
                ₹
              </span>

              <strong>
                {
                  paymentAmount
                }
              </strong>
            </div>

            <p className="professional-payment-plan-description">
              {isRoyaltyPlan
                ? "INMBA Network Royalty Member with completed A–J Full KYC."
                : "INMBA Network Member with completed A–J Full KYC."}
            </p>

            <div className="professional-payment-plan-divider" />

            <div className="professional-payment-member-details">
              <div>
                <span>
                  Member
                </span>

                <strong>
                  {memberName}
                </strong>
              </div>

              <div>
                <span>
                  Login ID
                </span>

                <strong>
                  {loginId ||
                    "—"}
                </strong>
              </div>

              <div>
                <span>
                  Membership
                </span>

                <strong>
                  Professional Member
                </strong>
              </div>

              <div>
                <span>
                  Subscription Year
                </span>

                <strong>
                  {
                    subscriptionYear
                  }
                </strong>
              </div>
            </div>

            {validSelectedPlan && (
              <div className="professional-payment-kyc-status">
                <i className="fa-solid fa-check-double" />

                <div>
                  <strong>
                    Full KYC Completed
                  </strong>

                  <span>
                    Sections A–J confirmed
                  </span>
                </div>
              </div>
            )}

            <div className="professional-payment-fixed-note">
              <i className="fa-solid fa-lock" />

              <span>
                Amount is fixed and cannot
                be edited.
              </span>
            </div>
          </aside>

          {/* =============================================
              RIGHT FORM
          ============================================= */}

          <section className="professional-payment-form-card">
            <div className="professional-payment-form-heading">
              <div className="professional-payment-form-heading-icon">
                <i className="fa-solid fa-credit-card" />
              </div>

              <div>
                <span>
                  SECURE PAYMENT
                </span>

                <h3>
                  Payment Information
                </h3>

                <p>
                  Enter your payment
                  details and submit for
                  verification.
                </p>
              </div>
            </div>

            <form
              onSubmit={
                handleSubmit
              }
              noValidate
            >
              {/* ========================================================
                  1. SUBMIT PAYMENT PROOF (TOP)
                  ======================================================== */}
              <div style={{ textAlign: "center", margin: "16px 0 24px 0", position: "relative" }}>
                <hr style={{ border: "none", borderTop: "1px solid #cbd5e1", margin: 0 }} />
                <span style={{ position: "absolute", top: "-10px", left: "50%", transform: "translateX(-50%)", background: "#ffffff", padding: "0 14px", color: "#166534", fontSize: "0.78rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.5px", whiteSpace: "nowrap" }}>
                  SUBMIT PAYMENT PROOF (AFTER BANK / UPI / QR TRANSFER)
                </span>
              </div>

              {/* =========================================
                  MEMBERSHIP PLAN SELECT (₹299 / ₹2999)
              ========================================= */}
              <div className="professional-payment-input-group full" style={{ marginBottom: "18px" }}>
                <label htmlFor="professional-plan-select" style={{ display: "flex", justifyContent: "space-between", fontWeight: 700, color: "#1e293b", marginBottom: "6px" }}>
                  <span>Membership Plan <span style={{ color: "#ef4444" }}>*</span></span>
                  <span style={{ color: "#166534", fontWeight: 700 }}>₹{paymentAmount}</span>
                </label>
                <div className="professional-payment-input-wrapper">
                  <i className="fa-solid fa-id-card" />
                  <select
                    id="professional-plan-select"
                    name="selected_plan"
                    value={validSelectedPlan}
                    onChange={(e) => {
                      const next = e.target.value;
                      setSelectedPlan(next);
                      try {
                        localStorage.setItem("professionalSelectedPlan", next);
                        sessionStorage.setItem("inmba_professional_membership_plan", JSON.stringify({
                          selectedPlan: next,
                          selected_plan: next,
                          amount: next === "2999" ? 2999 : 299
                        }));
                      } catch {}
                    }}
                    disabled={submitting || isPaymentApproved}
                    style={{
                      width: "100%",
                      height: "50px",
                      padding: "0 16px 0 44px",
                      borderRadius: "10px",
                      border: "1.5px solid #cbd5e1",
                      background: "#ffffff",
                      fontWeight: "600",
                      fontSize: "0.95rem",
                      color: "#0f172a",
                      cursor: "pointer"
                    }}
                  >
                    <option value="299">₹299 — Basic Starter Plan (1 Year)</option>
                    <option value="2999">₹2999 — Royalty / Pro Plan (1 Year)</option>
                  </select>
                </div>
              </div>

              {/* =========================================
                  YEAR + AMOUNT
              ========================================= */}

              <div className="professional-payment-form-grid">
                <div className="professional-payment-input-group">
                  <label>
                    Subscription Year
                  </label>

                  <div className="professional-payment-readonly-input">
                    <i className="fa-solid fa-calendar" />

                    <input
                      type="text"
                      value={
                        subscriptionYear
                      }
                      readOnly
                    />
                  </div>
                </div>

                <div className="professional-payment-input-group">
                  <label>
                    Payment Amount
                  </label>

                  <div className="professional-payment-readonly-input amount">
                    <span>
                      ₹
                    </span>

                    <input
                      type="text"
                      value={
                        paymentAmount
                      }
                      readOnly
                    />

                    <i className="fa-solid fa-lock" />
                  </div>
                </div>
              </div>

              {/* =========================================
                  TRANSACTION ID
              ========================================= */}

              <div className="professional-payment-input-group full">
                <label>
                  Transaction ID / UTR

                  <small>
                    Optional
                  </small>
                </label>

                <div className="professional-payment-input-wrapper">
                  <i className="fa-solid fa-receipt" />

                  <input
                    type="text"
                    value={
                      transactionId
                    }
                    placeholder="Enter Transaction ID / UTR number"
                    onChange={
                      handleTransactionIdChange
                    }
                    disabled={
                      submitting
                    }
                    maxLength={
                      100
                    }
                  />
                </div>

                {fieldErrors
                  .transactionId && (
                  <small className="professional-payment-field-error">
                    <i className="fa-solid fa-circle-exclamation" />

                    {
                      fieldErrors
                        .transactionId
                    }
                  </small>
                )}
              </div>

              {/* =========================================
                  PAYMENT PROOF
              ========================================= */}

              <div className="professional-payment-field-group">
                <label className="professional-payment-main-label">
                  Payment Proof

                  <small>
                    Optional
                  </small>
                </label>

                {paymentProof ? (
                  <div className="professional-payment-selected-file">
                    <div className="professional-payment-selected-file-icon">
                      <i className="fa-solid fa-file-shield" />
                    </div>

                    <div className="professional-payment-selected-file-info">
                      <strong>
                        {
                          paymentProof
                            .name
                        }
                      </strong>

                      <span>
                        Ready to upload
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={
                        removePaymentProof
                      }
                      disabled={
                        submitting
                      }
                    >
                      <i className="fa-solid fa-xmark" />
                    </button>
                  </div>
                ) : (
                  <label className="professional-payment-upload-box">
                    <input
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                      onChange={
                        handlePaymentProofChange
                      }
                      disabled={
                        submitting
                      }
                    />

                    <div className="professional-payment-upload-icon">
                      <i className="fa-solid fa-cloud-arrow-up" />
                    </div>

                    <strong>
                      Upload Payment Proof
                    </strong>

                    <span>
                      PDF / JPG / PNG · Max
                      5 MB
                    </span>
                  </label>
                )}

                {fieldErrors
                  .paymentProof && (
                  <small className="professional-payment-field-error">
                    <i className="fa-solid fa-circle-exclamation" />

                    {
                      fieldErrors
                        .paymentProof
                    }
                  </small>
                )}
              </div>

              {/* ========================================================
                  2. PAYMENT METHODS (FOLLOWING THE PROOF PART)
                  ======================================================== */}
              {/* DIVIDER: OFFICIAL PAYMENT METHODS */}
              <div className="inmba-payment-section-divider">
                <span className="inmba-payment-section-divider-text">
                  OFFICIAL PAYMENT DETAILS (BANK / UPI / QR CODE)
                </span>
              </div>

              {/* 1. OFFICIAL PAYMENT DETAILS CARD (NEXT) */}
              <PaymentDetailsCard
                amount={paymentAmount || 299}
                upiId="robertsonraja@barodampay"
                accountName="INMBA ORGANIZATION"
                accountNumber="70340200001467"
                ifsc="BARB0VJPACO"
                bankName="Bank of Baroda"
                branch="Chitlapakkam Branch, Chennai"
                qrUrl="/inmba-qr.png"
              />

              {/* DIVIDER: OR PAY VIA RAZORPAY */}
              <div className="inmba-payment-section-divider">
                <span className="inmba-payment-section-divider-text">
                  OR PAY INSTANTLY ONLINE (RAZORPAY)
                </span>
              </div>

              {/* 2. RAZORPAY INSTANT ONLINE PAYMENT */}
              <RazorpayCard
                amount={paymentAmount || 299}
                name="INMBA Professional Membership"
                description={`Professional Plan: ${planName} (₹${paymentAmount || 299})`}
                prefill={{
                  name: member?.name || member?.full_name || "",
                  email: member?.email || "",
                  contact: member?.phone || member?.mobile || "",
                }}
                onSuccess={handleRazorpaySuccess}
                onFailure={(err) => {
                  setPageError(err.message || "Payment cancelled or failed.");
                }}
                transactionId={transactionId}
                disabled={submitting || !paymentAmount}
              />

              {/* DIVIDER: OR PAY BY CASH */}
              <div className="inmba-payment-section-divider">
                <span className="inmba-payment-section-divider-text">
                  OR PAY BY CASH (MANUAL ADMIN VERIFICATION)
                </span>
              </div>

              {/* 3. CASH PAYMENT REQUEST */}
              <CashPaymentCard
                amount={paymentAmount || 299}
                planName={planName || "Professional Membership"}
                disabled={submitting}
              />

              {/* =========================================
                  SECURITY
              ========================================= */}

              <div className="professional-payment-security-note">
                <i className="fa-solid fa-lock" />

                <div>
                  <strong>
                    Secure Payment Submission
                  </strong>

                  <p>
                    Your payment details
                    and supporting proof
                    are securely submitted
                    to INMBA for
                    verification.
                  </p>
                </div>
              </div>

              {/* =========================================
                  DISCLAIMER
              ========================================= */}

              <div className="professional-payment-disclaimer-box">
                <div className="professional-payment-disclaimer-header">
                  <i className="fa-solid fa-triangle-exclamation" />
                  <strong>Membership Payment Disclaimer (₹{paymentAmount})</strong>
                </div>
                <p>
                  Professional membership payments (₹299 Network Member / ₹2,999 Network Royalty Member) are non-refundable one-time charges. Professional Member ID, verified directory badge, and royalty rewards are unlocked following administrative KYC verification within 24 hours.
                </p>
              </div>

              {/* =========================================
                  ACTIONS
              ========================================= */}

              <div className="professional-payment-actions">
                <button
                  type="button"
                  className="professional-payment-back-button"
                  onClick={
                    handleBack
                  }
                  disabled={
                    submitting
                  }
                >
                  <i className="fa-solid fa-arrow-left" />

                  Back to Review
                </button>

                <button
                  type="submit"
                  className="professional-payment-submit-button"
                  disabled={
                    submitting
                  }
                >
                  {submitting ? (
                    <>
                      <i className="fa-solid fa-spinner fa-spin" />

                      Submitting Payment...
                    </>
                  ) : (
                    <>
                      Submit ₹
                      {
                        paymentAmount
                      } Payment

                      <i className="fa-solid fa-arrow-right" />
                    </>
                  )}
                </button>
              </div>
            </form>
          </section>
        </div>
      </main>
    </div>
  );
}