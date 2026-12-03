"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import DashboardHeader, { DashboardFilters } from "../../_components/DashboardHeader";
import { paymentAPI } from "@/app/lib/api/payment";
import { resourceAPI } from "@/app/lib/api/resource";
import { pathwayAPI } from "@/app/lib/api/pathway";
import { hubAPI } from "@/app/lib/api/hub";
import { formatPrice } from "@/app/hooks/useDashboardData";
import styles from "./page.module.css";

type ItemType = "Resource" | "Pathway" | "Hub";
type ViewState = "loading" | "success" | "failed" | "pending" | "invalid";

interface ItemSummary {
  name: string;
  type: ItemType;
  id: string;
}

const CheckIcon = () => (
  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="20 6 9 17 4 12" />
  </svg>
);

const XIcon = () => (
  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
    <line x1="18" y1="6" x2="6" y2="18" />
    <line x1="6" y1="6" x2="18" y2="18" />
  </svg>
);

const ClockIcon = () => (
  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10" />
    <polyline points="12 6 12 12 16 14" />
  </svg>
);

const AlertIcon = () => (
  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <line x1="12" y1="8" x2="12" y2="13" />
    <circle cx="12" cy="16.5" r="0.5" fill="white" />
    <circle cx="12" cy="12" r="10" />
  </svg>
);

function itemRoute(type: ItemType, id: string) {
  if (type === "Pathway") return `/pathways/${id}`;
  if (type === "Hub") return `/hubs/${id}`;
  return `/resources/${id}`;
}

function itemTypeLabel(type: ItemType) {
  return type;
}

function PaymentCallbackContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const reference = searchParams.get("reference") || searchParams.get("trxref");

  const [filters, setFilters] = useState<DashboardFilters>({
    searchQuery: "",
    worldwide: [],
    industry: [],
    experience: [],
  });

  const [state, setState] = useState<ViewState>(reference ? "loading" : "invalid");
  const [amountLabel, setAmountLabel] = useState<string>("");
  const [item, setItem] = useState<ItemSummary | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fetchItemName = useCallback(async (type: ItemType, id: string): Promise<string> => {
    try {
      if (type === "Pathway") {
        const res = await pathwayAPI.getSinglePathway(id);
        return res.data?.name || "your pathway";
      }
      if (type === "Hub") {
        const res = await hubAPI.getSingleHub(id);
        return res.data?.name || "your hub";
      }
      const res = await resourceAPI.getSingleResource(id);
      return res.data?.name || "your resource";
    } catch {
      return type === "Pathway" ? "your pathway" : type === "Hub" ? "your hub" : "your resource";
    }
  }, []);

  const runVerification = useCallback(async () => {
    if (!reference) {
      setState("invalid");
      return;
    }

    setState("loading");
    setErrorMessage(null);

    try {
      const res = await paymentAPI.verifyPayment(reference);

      if (!res.success || !res.data) {
        setErrorMessage("Payment was not completed. Please try again.");
        setState("failed");
        return;
      }

      const { status, amount, currency, item: itemId, itemType } = res.data;

      setAmountLabel(formatPrice(false, amount, currency || "NGN"));

      if (itemId && itemType) {
        const name = await fetchItemName(itemType, itemId);
        setItem({ name, type: itemType, id: itemId });
      }

      if (status === "success") {
        setState("success");
      } else if (status === "pending") {
        setErrorMessage("Your payment is still being processed. Please check back shortly.");
        setState("pending");
      } else {
        setErrorMessage("Payment was not completed. Please try again.");
        setState("failed");
      }
    } catch (err) {
      console.error("Payment verification failed:", err);
      setErrorMessage("We could not verify your payment. If you were charged, please contact support.");
      setState("failed");
    }
  }, [reference, fetchItemName]);

  useEffect(() => {
    void runVerification();
    // Only re-run if the reference itself changes; runVerification is stable per-reference.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reference]);

  const goHome = () => router.push("/");
  const goToPurchases = () => router.push("/purchased");
  const goToExplore = () => router.push("/explore");
  const retryPurchase = () => {
    if (item) router.push(itemRoute(item.type, item.id));
    else goHome();
  };

  return (
    <div className={styles.pageContainer}>
      <DashboardHeader filters={filters} onFiltersChange={setFilters} />

      <div className={styles.callbackContent}>
        {state === "loading" && (
          <div className={`${styles.stateCard} ${styles.loadingCard}`}>
            <div className={styles.spinner} />
            <h2 className={styles.title}>Verifying your payment...</h2>
            <p className={styles.subtitle}>
              Hang tight while we confirm this with our payment provider. This should only take a moment.
            </p>
          </div>
        )}

        {state === "success" && (
          <div className={`${styles.stateCard} ${styles.successCard}`}>
            <div className={styles.iconWrapper}>
              <div className={styles.checkCircle}>
                <CheckIcon />
              </div>
            </div>
            <h2 className={styles.title}>Payment Successful</h2>
            <p className={styles.subtitle}>
              Thank you for your purchase.<br />
              {item ? <>Your <strong>{item.type.toLowerCase()}</strong> is ready!</> : "Your item is ready!"}
            </p>

            {item && (
              <div className={styles.summaryCard}>
                <div className={styles.summaryRow}>
                  <span className={styles.summaryLabel}>Item</span>
                  <span className={styles.summaryValue}>{item.name}</span>
                </div>
                <div className={styles.summaryRow}>
                  <span className={styles.summaryLabel}>Type</span>
                  <span className={styles.typePill}>{itemTypeLabel(item.type)}</span>
                </div>
                <div className={styles.summaryRow}>
                  <span className={styles.summaryLabel}>Amount Paid</span>
                  <span className={styles.summaryValue}>{amountLabel}</span>
                </div>
                <div className={styles.summaryRow}>
                  <span className={styles.summaryLabel}>Reference</span>
                  <span className={styles.referenceValue}>{reference}</span>
                </div>
              </div>
            )}

            <div className={styles.buttonGroup}>
              <button className={styles.primaryBtn} onClick={goHome}>
                Go to Home
              </button>
              <button className={styles.secondaryBtn} onClick={goToPurchases}>
                View My Purchases
              </button>
            </div>
          </div>
        )}

        {state === "failed" && (
          <div className={`${styles.stateCard} ${styles.failedCard}`}>
            <div className={styles.iconWrapper}>
              <div className={styles.xCircle}>
                <XIcon />
              </div>
            </div>
            <h2 className={styles.title}>Payment Failed</h2>
            <p className={styles.subtitle}>
              {errorMessage || "Payment was not completed. Please try again."}
            </p>

            {item && (
              <div className={styles.summaryCard}>
                <div className={styles.summaryRow}>
                  <span className={styles.summaryLabel}>Item</span>
                  <span className={styles.summaryValue}>{item.name}</span>
                </div>
                {reference && (
                  <div className={styles.summaryRow}>
                    <span className={styles.summaryLabel}>Reference</span>
                    <span className={styles.referenceValue}>{reference}</span>
                  </div>
                )}
              </div>
            )}

            <div className={styles.buttonGroup}>
              <button className={styles.primaryBtn} onClick={retryPurchase}>
                Try Again
              </button>
              <button className={styles.secondaryBtn} onClick={goHome}>
                Go to Home
              </button>
            </div>
          </div>
        )}

        {state === "pending" && (
          <div className={`${styles.stateCard} ${styles.pendingCard}`}>
            <div className={styles.iconWrapper}>
              <div className={styles.clockCircle}>
                <ClockIcon />
              </div>
            </div>
            <h2 className={styles.title}>Payment Pending</h2>
            <p className={styles.subtitle}>
              {errorMessage || "Your payment is still being processed. Please check back shortly."}
            </p>

            {item && (
              <div className={styles.summaryCard}>
                <div className={styles.summaryRow}>
                  <span className={styles.summaryLabel}>Item</span>
                  <span className={styles.summaryValue}>{item.name}</span>
                </div>
                {reference && (
                  <div className={styles.summaryRow}>
                    <span className={styles.summaryLabel}>Reference</span>
                    <span className={styles.referenceValue}>{reference}</span>
                  </div>
                )}
              </div>
            )}

            <div className={styles.buttonGroup}>
              <button className={styles.primaryBtn} onClick={() => void runVerification()}>
                Check Again
              </button>
              <button className={styles.secondaryBtn} onClick={goHome}>
                Go to Home
              </button>
            </div>
          </div>
        )}

        {state === "invalid" && (
          <div className={`${styles.stateCard} ${styles.invalidCard}`}>
            <div className={styles.iconWrapper}>
              <div className={styles.alertCircle}>
                <AlertIcon />
              </div>
            </div>
            <h2 className={styles.title}>Invalid Payment Link</h2>
            <p className={styles.subtitle}>
              We couldn&apos;t find a payment reference in this link. If you completed a purchase,
              check your purchases — otherwise, try the purchase again.
            </p>

            <div className={styles.buttonGroup}>
              <button className={styles.primaryBtn} onClick={goHome}>
                Go to Home
              </button>
              <button className={styles.secondaryBtn} onClick={goToExplore}>
                Browse Resources
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function CallbackFallback() {
  return (
    <div className={styles.pageContainer}>
      <div className={styles.callbackContent}>
        <div className={`${styles.stateCard} ${styles.loadingCard}`}>
          <div className={styles.spinner} />
          <h2 className={styles.title}>Verifying your payment...</h2>
        </div>
      </div>
    </div>
  );
}

export default function PaymentCallbackPage() {
  return (
    <Suspense fallback={<CallbackFallback />}>
      <PaymentCallbackContent />
    </Suspense>
  );
}
