import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import {
  createFrequencyCapService,
  createMemoryClientStorage,
  type AdCandidate,
  type AdPlacementType,
} from "@sd-supermodules/ads";
import {
  AdSlot,
  BannerAd,
  CommentItemAd,
  FeedPostAd,
  GalleryCardAd,
  SidebarAd,
  type AdSlotProps,
} from "@sd-supermodules/ads/ui";
import {
  BankTransferProofForm,
  CheckoutSummary,
  PaymentMethodSelector,
  TransactionList,
  WalletBalanceCard,
  formatMoney,
  reconcileStoredPayments,
  type CheckoutViewState,
  type PaymentMethodId,
  type PaymentProviderId,
  type ReconciliationReport,
  type TransferProofRecord,
  type WalletTransactionItem,
} from "@sd-supermodules/payments/browser";
import { buildTailwindThemeCss, type AnyEvent, type TokenMode } from "@sd-supermodules/shared";
import {
  DEFAULT_ADS_CONTROLS,
  createAdsRepositorySession,
  createClickEventForAd,
  runAdFill,
  type AdsControls,
} from "./ads-demo.js";
import {
  createPlaygroundPaymentsRuntime,
  proofStateLabel,
  replayFakeWebhook,
  simulateFakeCheckout,
  type FakeCheckoutSummary,
  type PlaygroundPaymentsRuntime,
} from "./payments-demo.js";
import {
  FAKE_HOUSE_ADS,
  PLAYGROUND_COMMENTS,
  PLAYGROUND_FEED_POSTS,
  PLAYGROUND_THEMES,
  PLAYGROUND_WALLET_USERS,
  getPlaygroundTheme,
  resolvePlaygroundTheme,
  type PlaygroundThemeId,
} from "@sd-supermodules/playground-shared";

const TABS = ["Ads", "Payments", "Theming", "Events and ledger"] as const;
type TabId = (typeof TABS)[number];

interface LogEntry {
  readonly id: string;
  readonly time: string;
  readonly name: string;
  readonly source: string;
  readonly detail: string;
  readonly dedupeKey?: string;
  readonly pageViewId?: string;
}

interface SlotView {
  readonly placement: AdPlacementType;
  readonly state: "empty" | "loading" | "filled" | "failed";
  readonly ad: AdCandidate | null;
  readonly reason: string;
  readonly source: string | null;
}

interface EscrowView {
  readonly id: string;
  readonly status: string;
  readonly amountMinor: number;
  readonly capturedMinor: number;
  readonly releasedMinor: number;
}

const EMPTY_SLOTS: Record<AdPlacementType, SlotView> = {
  banner: { placement: "banner", state: "loading", ad: null, reason: "loading", source: null },
  sidebar: { placement: "sidebar", state: "loading", ad: null, reason: "loading", source: null },
  feed_post: {
    placement: "feed_post",
    state: "loading",
    ad: null,
    reason: "loading",
    source: null,
  },
  comment_item: {
    placement: "comment_item",
    state: "loading",
    ad: null,
    reason: "loading",
    source: null,
  },
  gallery_card: {
    placement: "gallery_card",
    state: "loading",
    ad: null,
    reason: "loading",
    source: null,
  },
};

const AD_COMPONENTS: Record<AdPlacementType, (props: AdSlotProps) => ReactNode> = {
  banner: BannerAd,
  sidebar: SidebarAd,
  feed_post: FeedPostAd,
  comment_item: CommentItemAd,
  gallery_card: GalleryCardAd,
};

function createWalletTransactionItems(
  runtime: PlaygroundPaymentsRuntime,
  userId: string,
  currency: string,
): WalletTransactionItem[] {
  const accountId = runtime.ledger.walletAccountId(userId, currency);
  const items: WalletTransactionItem[] = [];
  for (const transaction of runtime.ledger.ledger.transactions) {
    const entry = transaction.entries.find((item) => item.accountId === accountId);
    if (!entry) continue;
    items.push({
      id: entry.id,
      label: transaction.memo ?? "Ledger transaction",
      amountMinor: entry.amount,
      currency: entry.currency,
      direction: entry.direction === "credit" ? "credit" : "debit",
      status: entry.direction === "credit" ? "credit" : "debit",
      createdAt: transaction.postedAt,
    });
  }
  return items;
}

interface LedgerSnapshot {
  readonly debitsByCurrency: Record<string, number>;
  readonly creditsByCurrency: Record<string, number>;
  readonly transactionCount: number;
  readonly balanced: boolean;
}

function computeLedgerSnapshot(runtime: PlaygroundPaymentsRuntime): LedgerSnapshot {
  const debitsByCurrency: Record<string, number> = {};
  const creditsByCurrency: Record<string, number> = {};
  for (const transaction of runtime.ledger.ledger.transactions) {
    for (const entry of transaction.entries) {
      if (entry.direction === "debit") {
        debitsByCurrency[entry.currency] = (debitsByCurrency[entry.currency] ?? 0) + entry.amount;
      } else {
        creditsByCurrency[entry.currency] = (creditsByCurrency[entry.currency] ?? 0) + entry.amount;
      }
    }
  }
  const currencies = new Set([...Object.keys(debitsByCurrency), ...Object.keys(creditsByCurrency)]);
  let balanced = true;
  for (const currency of currencies) {
    if ((debitsByCurrency[currency] ?? 0) !== (creditsByCurrency[currency] ?? 0)) {
      balanced = false;
    }
  }
  return {
    debitsByCurrency,
    creditsByCurrency,
    transactionCount: runtime.ledger.ledger.transactions.length,
    balanced,
  };
}

function previewEventLog(entries: readonly LogEntry[], limit: number): readonly LogEntry[] {
  return entries.slice(-limit).reverse();
}

function themeStyle(themeId: PlaygroundThemeId, mode: TokenMode): CSSProperties {
  const resolved = resolvePlaygroundTheme(getPlaygroundTheme(themeId), mode);
  const style: Record<string, string> = {};
  for (const [name, value] of Object.entries(resolved.tokens)) {
    style[name] = value;
  }
  return style as CSSProperties;
}

function ThemePreview(props: {
  readonly themeId: PlaygroundThemeId;
  readonly mode: TokenMode;
}): ReactNode {
  const theme = getPlaygroundTheme(props.themeId);
  const resolved = resolvePlaygroundTheme(theme, props.mode);
  const sampleAd = FAKE_HOUSE_ADS[0];
  const ad: AdCandidate = {
    id: "preview-ad",
    provider: "house",
    slotId: "preview-slot",
    placement: "banner",
    label: "Sponsored",
    sponsored: true,
    reservedSize: {},
    creative: {
      type: "text",
      headline: sampleAd?.headline ?? "Sample notebook set",
      body: sampleAd?.body ?? "Fake house ad for the playground banner.",
    },
  };
  return (
    <div
      className="playground-theme-preview"
      style={themeStyle(props.themeId, props.mode)}
      data-preview-theme={props.themeId}
      data-preview-mode={props.mode}
    >
      <h3 className="playground-subheading">
        {theme.name} {props.mode}
      </h3>
      <AdSlot placement="banner" ad={ad} state="filled" sizeHints={{}} />
      <WalletBalanceCard
        balanceMinor={125000}
        currency="NGN"
        state="success"
        title="Preview wallet"
      />
      <p
        className="playground-token-line"
        data-testid={`preview-token-${props.themeId}-${props.mode}`}
      >
        Background: {resolved.tokens["--color-background"]}, text:{" "}
        {resolved.tokens["--color-text-primary"]}
      </p>
    </div>
  );
}

export function App(): ReactNode {
  const [activeTab, setActiveTab] = useState<TabId>("Ads");
  const [resetKey, setResetKey] = useState(0);
  const [runtime, setRuntime] = useState<PlaygroundPaymentsRuntime>(() =>
    createPlaygroundPaymentsRuntime(),
  );
  const [eventLog, setEventLog] = useState<LogEntry[]>([]);
  const [storedEvents, setStoredEvents] = useState<readonly AnyEvent[]>([]);
  const logCounterRef = useRef(0);
  const runTokenRef = useRef(0);
  const pageViewCounterRef = useRef(0);
  const [pageViewId, setPageViewId] = useState("pv-1");
  const impressionsSeenRef = useRef<Set<string>>(new Set());
  const adsSessionRef = useRef(createAdsRepositorySession());
  const capStorageRef = useRef(createMemoryClientStorage());

  const [adsControls, setAdsControls] = useState<AdsControls>(DEFAULT_ADS_CONTROLS);
  const [slots, setSlots] = useState<Record<AdPlacementType, SlotView>>(EMPTY_SLOTS);
  const [fillSummary, setFillSummary] = useState("Ready to fill slots.");
  const [layoutShift, setLayoutShift] = useState(0);

  const [themeId, setThemeId] = useState<PlaygroundThemeId>("default");
  const [themeMode, setThemeMode] = useState<TokenMode>("light");

  const [selectedUserId, setSelectedUserId] = useState("user-ada");
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethodId>("card");
  const [providerId, setProviderId] = useState<PaymentProviderId>("paystack");
  const [checkoutOutcome, setCheckoutOutcome] = useState<"success" | "failure">("success");
  const [lastCheckout, setLastCheckout] = useState<FakeCheckoutSummary | null>(null);
  const [replayResult, setReplayResult] = useState<FakeCheckoutSummary | null>(null);
  const [paymentsMessage, setPaymentsMessage] = useState("No payment action yet.");
  const [paymentsError, setPaymentsError] = useState<string | null>(null);
  const [doubleClickResult, setDoubleClickResult] = useState<{
    readonly sameTransaction: boolean;
    readonly transactionId: string;
    readonly newTransactions: number;
    readonly balanceMinor: number;
  } | null>(null);
  const [walletActionMessage, setWalletActionMessage] = useState("No wallet action yet.");
  const [escrowHold, setEscrowHold] = useState<EscrowView | null>(null);
  const [escrowMessage, setEscrowMessage] = useState("No escrow hold yet.");
  const [bankProof, setBankProof] = useState<TransferProofRecord | null>(null);
  const [bankMessage, setBankMessage] = useState("No bank transfer proof yet.");
  const [reconciliation, setReconciliation] = useState<ReconciliationReport | null>(null);
  const [ledgerVersion, setLedgerVersion] = useState(0);

  const checkoutCounterRef = useRef(0);
  const proofCounterRef = useRef(0);
  const holdCounterRef = useRef(0);
  const idempotencyCounterRef = useRef(0);

  const appendLog = (entry: {
    readonly name: string;
    readonly source: string;
    readonly detail: string;
    readonly dedupeKey?: string;
    readonly pageViewId?: string;
  }): void => {
    logCounterRef.current += 1;
    const next: LogEntry = {
      id: `log-${logCounterRef.current}`,
      time: new Date().toISOString(),
      name: entry.name,
      source: entry.source,
      detail: entry.detail,
      ...(entry.dedupeKey === undefined ? {} : { dedupeKey: entry.dedupeKey }),
      ...(entry.pageViewId === undefined ? {} : { pageViewId: entry.pageViewId }),
    };
    setEventLog((previous) => [...previous, next].slice(-200));
  };

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.playgroundTheme = themeId;
    root.dataset.theme = themeMode;
    const resolved = resolvePlaygroundTheme(getPlaygroundTheme(themeId), themeMode);
    for (const [name, value] of Object.entries(resolved.tokens)) {
      root.style.setProperty(name, value);
    }
  }, [themeId, themeMode, resetKey]);

  useEffect(() => {
    setLayoutShift(0);
    if (typeof PerformanceObserver === "undefined") {
      return undefined;
    }
    let total = 0;
    const observer = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        const shift = entry as PerformanceEntry & {
          readonly value?: number;
          readonly hadRecentInput?: boolean;
        };
        if (shift.hadRecentInput === true) continue;
        total += shift.value ?? 0;
        setLayoutShift(Number(total.toFixed(4)));
      }
    });
    try {
      observer.observe({ type: "layout-shift" });
    } catch {
      return undefined;
    }
    return () => observer.disconnect();
  }, [resetKey]);

  const runAdsFill = async (isAuto = false): Promise<void> => {
    runTokenRef.current += 1;
    const token = runTokenRef.current;
    const session = adsSessionRef.current;
    setSlots(EMPTY_SLOTS);
    setFillSummary(isAuto ? "Filling initial slots..." : "Filling slots...");
    await session.ready;
    const frequencyService = createFrequencyCapService({
      config: {
        viewer: { maxImpressions: adsControls.frequencyCap, windowMs: 86_400_000 },
        session: { maxImpressions: adsControls.frequencyCap },
      },
      storage: capStorageRef.current,
    });
    const result = await runAdFill({
      repo: session.repo,
      controls: adsControls,
      pageViewId,
      frequencyService,
      impressionsSeen: impressionsSeenRef.current,
      onLog: appendLog,
    });
    if (token !== runTokenRef.current) return;
    const nextSlots: Record<AdPlacementType, SlotView> = { ...EMPTY_SLOTS };
    for (const slot of result.slots) {
      nextSlots[slot.placement] = {
        placement: slot.placement,
        state: slot.state,
        ad: slot.ad,
        reason: slot.reason,
        source: slot.source,
      };
    }
    setSlots(nextSlots);
    const first = result.slots[0];
    setFillSummary(
      first
        ? `Last fill: ${first.state} from ${first.source ?? "none"} (${first.reason}). Page view ${pageViewId}.`
        : "No slots filled.",
    );
  };

  useEffect(() => {
    void runAdsFill(true);
    // The effect runs once per reset. Controls are read when the fill starts.
  }, [resetKey]);

  const startNewPageView = (): void => {
    pageViewCounterRef.current += 1;
    const nextId = `pv-${pageViewCounterRef.current + 1}`;
    setPageViewId(nextId);
    setFillSummary(`Page view ${nextId} is ready for a new fill.`);
    appendLog({
      name: "playground.page_view",
      source: "playground",
      detail: `Started page view ${nextId}`,
      pageViewId: nextId,
    });
  };

  const handleAdClick = (ad: AdCandidate): void => {
    const click = createClickEventForAd(ad, pageViewId);
    appendLog({
      name: click.name,
      source: click.source,
      detail: `Click recorded for ${ad.id}`,
      dedupeKey: click.dedupeKey,
      pageViewId: click.pageViewId,
    });
  };

  const resetAll = (): void => {
    runTokenRef.current += 1;
    pageViewCounterRef.current = 0;
    logCounterRef.current = 0;
    checkoutCounterRef.current = 0;
    proofCounterRef.current = 0;
    holdCounterRef.current = 0;
    idempotencyCounterRef.current = 0;
    impressionsSeenRef.current = new Set();
    adsSessionRef.current = createAdsRepositorySession();
    capStorageRef.current = createMemoryClientStorage();
    setRuntime(createPlaygroundPaymentsRuntime());
    setEventLog([]);
    setStoredEvents([]);
    setActiveTab("Ads");
    setAdsControls(DEFAULT_ADS_CONTROLS);
    setSlots(EMPTY_SLOTS);
    setFillSummary("Ready to fill slots.");
    setLayoutShift(0);
    setThemeId("default");
    setThemeMode("light");
    setSelectedUserId("user-ada");
    setSelectedMethod("card");
    setProviderId("paystack");
    setCheckoutOutcome("success");
    setLastCheckout(null);
    setReplayResult(null);
    setPaymentsMessage("No payment action yet.");
    setPaymentsError(null);
    setDoubleClickResult(null);
    setWalletActionMessage("No wallet action yet.");
    setEscrowHold(null);
    setEscrowMessage("No escrow hold yet.");
    setBankProof(null);
    setBankMessage("No bank transfer proof yet.");
    setReconciliation(null);
    setPageViewId("pv-1");
    setLedgerVersion((value) => value + 1);
    setResetKey((value) => value + 1);
  };

  const bumpLedger = (): void => {
    setLedgerVersion((value) => value + 1);
  };

  const refreshStoredEvents = async (): Promise<void> => {
    const page = await runtime.events.list({ limit: 100 });
    setStoredEvents(page.items);
  };

  const runCheckout = async (
    outcome: "success" | "failure",
    forcedProvider?: PaymentProviderId,
  ): Promise<void> => {
    setPaymentsError(null);
    try {
      checkoutCounterRef.current += 1;
      const summary = await simulateFakeCheckout(
        runtime,
        forcedProvider ?? providerId,
        outcome,
        checkoutCounterRef.current,
        selectedUserId,
      );
      setLastCheckout(summary);
      setReplayResult(null);
      setPaymentsMessage(
        `Checkout ${summary.reference} is ${summary.status}. Duplicate: ${String(summary.duplicate)}.`,
      );
      appendLog({
        name: summary.status === "succeeded" ? "payment.succeeded" : "payment.failed",
        source: "payments",
        detail: `${summary.provider} ${summary.reference} ${summary.status}`,
      });
      await refreshStoredEvents();
      bumpLedger();
    } catch (error) {
      setPaymentsError(error instanceof Error ? error.message : "Checkout failed.");
    }
  };

  const runWalletAction = async (
    action: "topup" | "spend" | "transfer" | "withdrawal",
  ): Promise<void> => {
    setPaymentsError(null);
    try {
      idempotencyCounterRef.current += 1;
      const key = `wallet-${action}-${idempotencyCounterRef.current}`;
      if (action === "topup") {
        await runCheckout("success", "paystack");
        const detail = `Wallet top-up through fake Paystack checkout for ${selectedUserId}.`;
        setWalletActionMessage(detail);
        appendLog({
          name: "ledger.wallet.topup",
          source: "payments",
          detail,
        });
        return;
      }
      const recipient =
        PLAYGROUND_WALLET_USERS.find((user) => user.id !== selectedUserId) ??
        PLAYGROUND_WALLET_USERS[0];
      const amountMinor = action === "spend" ? 10_000 : action === "transfer" ? 5_000 : 10_000;
      await ensureWalletFunds(amountMinor);
      let detail = "";
      if (action === "spend") {
        const result = await runtime.ledger.spend({
          userId: selectedUserId,
          amountMinor,
          currency: "NGN",
          idempotencyKey: key,
          merchantId: "merchant-sample",
          memo: "Playground spend",
        });
        detail = `Spent ${formatMoney(amountMinor, "NGN")}. New balance ${formatMoney(result.balanceMinor, "NGN")}.`;
      } else if (action === "transfer") {
        const result = await runtime.ledger.transfer({
          fromUserId: selectedUserId,
          toUserId: recipient?.id ?? "user-bola",
          amountMinor,
          currency: "NGN",
          idempotencyKey: key,
          memo: "Playground transfer",
        });
        detail = `Transferred ${formatMoney(amountMinor, "NGN")} to ${recipient?.name ?? recipient?.id}. New balance ${formatMoney(result.balanceMinor, "NGN")}.`;
      } else {
        const result = await runtime.ledger.requestWithdrawal({
          userId: selectedUserId,
          amountMinor,
          currency: "NGN",
          idempotencyKey: key,
          destination: "Fake bank account ending 0000",
        });
        detail = `Withdrawal request ${result.withdrawal.id} is ${result.withdrawal.status}. New balance ${formatMoney(result.balanceMinor, "NGN")}.`;
      }
      setWalletActionMessage(detail);
      appendLog({
        name: `ledger.wallet.${action}`,
        source: "payments",
        detail,
      });
      bumpLedger();
    } catch (error) {
      setPaymentsError(error instanceof Error ? error.message : "Wallet action failed.");
    }
  };

  const replayLastWebhook = async (): Promise<void> => {
    if (!lastCheckout || lastCheckout.status !== "succeeded") return;
    setPaymentsError(null);
    try {
      checkoutCounterRef.current += 1;
      const result = await replayFakeWebhook(runtime, lastCheckout, checkoutCounterRef.current);
      setReplayResult(result);
      setPaymentsMessage(
        `Webhook replay for ${result.reference}. Duplicate: ${String(result.duplicate)}.`,
      );
      appendLog({
        name: "webhook.replay",
        source: "payments",
        detail: `Duplicate webhook replay returned duplicate=${String(result.duplicate)} for ${result.reference}`,
      });
      await refreshStoredEvents();
      bumpLedger();
    } catch (error) {
      setPaymentsError(error instanceof Error ? error.message : "Webhook replay failed.");
    }
  };

  const runDoubleClickTopUp = async (): Promise<void> => {
    setPaymentsError(null);
    try {
      idempotencyCounterRef.current += 1;
      const key = `double-click-${idempotencyCounterRef.current}`;
      const before = runtime.ledger.ledger.transactions.length;
      const input = {
        userId: selectedUserId,
        amountMinor: 100_000,
        currency: "NGN",
        idempotencyKey: key,
        memo: "Double-click top-up",
      };
      const [first, second] = await Promise.all([
        runtime.ledger.topUp(input),
        runtime.ledger.topUp(input),
      ]);
      const after = runtime.ledger.ledger.transactions.length;
      const result = {
        sameTransaction: first.transaction.id === second.transaction.id,
        transactionId: first.transaction.id,
        newTransactions: after - before,
        balanceMinor: runtime.ledger.walletBalance(selectedUserId, "NGN"),
      };
      setDoubleClickResult(result);
      setPaymentsMessage(
        `Double-click result: same transaction ${String(result.sameTransaction)}, new transactions ${result.newTransactions}.`,
      );
      appendLog({
        name: "ledger.idempotency",
        source: "payments",
        detail: `Double-click top-up posted ${result.newTransactions} transaction(s) for ${result.transactionId}`,
      });
      bumpLedger();
    } catch (error) {
      setPaymentsError(error instanceof Error ? error.message : "Double-click top-up failed.");
    }
  };

  const ensureWalletFunds = async (requiredMinor: number): Promise<void> => {
    if (runtime.ledger.walletBalance(selectedUserId, "NGN") >= requiredMinor) return;
    await runtime.ledger.topUp({
      userId: selectedUserId,
      amountMinor: 200_000,
      currency: "NGN",
      idempotencyKey: `escrow-fund-${++holdCounterRef.current}`,
      memo: "Escrow demo top-up",
    });
  };

  const runEscrowAction = async (
    action: "create" | "release" | "capture" | "refund",
  ): Promise<void> => {
    setPaymentsError(null);
    try {
      if (action === "create") {
        await ensureWalletFunds(100_000);
        holdCounterRef.current += 1;
        const result = await runtime.escrow.createHold({
          userId: selectedUserId,
          amountMinor: 100_000,
          currency: "NGN",
          idempotencyKey: `hold-${holdCounterRef.current}`,
          reference: "Sample escrow order",
        });
        setEscrowHold(result.hold);
        setEscrowMessage(
          `Escrow hold ${result.hold.status} for ${formatMoney(result.hold.amountMinor, "NGN")}.`,
        );
      } else if (action === "release") {
        if (!escrowHold) {
          setEscrowMessage("Create a hold first.");
          return;
        }
        holdCounterRef.current += 1;
        const result = await runtime.escrow.releaseHold({
          holdId: escrowHold.id,
          amountMinor: 25_000,
          idempotencyKey: `release-${holdCounterRef.current}`,
        });
        setEscrowHold(result.hold);
        setEscrowMessage(`Escrow hold ${result.hold.status} after partial release.`);
      } else if (action === "capture") {
        if (!escrowHold) {
          setEscrowMessage("Create a hold first.");
          return;
        }
        const remaining =
          escrowHold.amountMinor - escrowHold.capturedMinor - escrowHold.releasedMinor;
        if (remaining <= 0) {
          setEscrowMessage("The current hold has no remaining amount.");
          return;
        }
        holdCounterRef.current += 1;
        const result = await runtime.escrow.captureHold({
          holdId: escrowHold.id,
          merchantId: "merchant-sample",
          amountMinor: remaining,
          currency: "NGN",
          idempotencyKey: `capture-${holdCounterRef.current}`,
        });
        setEscrowHold(result.hold);
        setEscrowMessage(
          `Escrow hold ${result.hold.status}. Merchant received ${formatMoney(result.merchantMinor, "NGN")}.`,
        );
      } else {
        await ensureWalletFunds(40_000);
        holdCounterRef.current += 1;
        const created = await runtime.escrow.createHold({
          userId: selectedUserId,
          amountMinor: 40_000,
          currency: "NGN",
          idempotencyKey: `refund-hold-${holdCounterRef.current}`,
          reference: "Sample refund hold",
        });
        holdCounterRef.current += 1;
        const refunded = await runtime.escrow.refundHold(
          created.hold.id,
          `refund-${holdCounterRef.current}`,
        );
        setEscrowHold(refunded.hold);
        setEscrowMessage(`Escrow hold refunded. Final hold status: ${refunded.hold.status}.`);
      }
      appendLog({
        name: "escrow.action",
        source: "payments",
        detail: `Escrow action ${action} completed for ${selectedUserId}`,
      });
      bumpLedger();
    } catch (error) {
      setPaymentsError(error instanceof Error ? error.message : "Escrow action failed.");
    }
  };

  const submitBankProof = async (values: { readonly proofReference: string }): Promise<void> => {
    setPaymentsError(null);
    try {
      proofCounterRef.current += 1;
      const proof = await runtime.bankTransfer.submitProof({
        orderId: `order-${proofCounterRef.current}`,
        reference: `BANK-${proofCounterRef.current}`,
        amountMinor: 250_000,
        currency: "NGN",
        proofReference: values.proofReference,
        uploadedBy: selectedUserId,
        paymentMethod: "bank_transfer",
      });
      setBankProof(proof);
      setBankMessage(`Proof submitted with status ${proof.status}.`);
      appendLog({
        name: "bank_transfer.submitted",
        source: "payments",
        detail: `Proof ${proof.id} submitted with status ${proof.status}`,
      });
      bumpLedger();
    } catch (error) {
      setPaymentsError(error instanceof Error ? error.message : "Proof submit failed.");
    }
  };

  const reviewBankProof = async (action: "acknowledge" | "verify" | "reject"): Promise<void> => {
    if (!bankProof) return;
    setPaymentsError(null);
    try {
      const input = { proofId: bankProof.id, actorId: "admin-sample" };
      const updated =
        action === "acknowledge"
          ? await runtime.bankTransfer.acknowledgeProof(input)
          : action === "verify"
            ? await runtime.bankTransfer.verifyProof(input)
            : await runtime.bankTransfer.rejectProof({
                ...input,
                reason: "Fake rejection reason from playground",
              });
      setBankProof(updated);
      setBankMessage(`Proof ${updated.status.toLowerCase()} by ${input.actorId}.`);
      appendLog({
        name: `bank_transfer.${action}`,
        source: "payments",
        detail: `Proof ${updated.id} moved to ${updated.status}`,
      });
      bumpLedger();
    } catch (error) {
      setPaymentsError(error instanceof Error ? error.message : "Proof review failed.");
    }
  };

  const submitAndRejectBankProof = async (): Promise<void> => {
    setPaymentsError(null);
    try {
      proofCounterRef.current += 1;
      const proof = await runtime.bankTransfer.submitProof({
        orderId: `order-reject-${proofCounterRef.current}`,
        reference: `BANK-REJECT-${proofCounterRef.current}`,
        amountMinor: 100_000,
        currency: "NGN",
        proofReference: "BANK-REJECT-SAMPLE",
        uploadedBy: selectedUserId,
        paymentMethod: "bank_transfer",
      });
      const rejected = await runtime.bankTransfer.rejectProof({
        proofId: proof.id,
        actorId: "admin-sample",
        reason: "Fake rejection reason from playground",
      });
      setBankProof(rejected);
      setBankMessage(`Proof rejected with reason ${rejected.rejectionReason ?? "not supplied"}.`);
      appendLog({
        name: "bank_transfer.rejected",
        source: "payments",
        detail: `Proof ${rejected.id} moved to ${rejected.status}`,
      });
      bumpLedger();
    } catch (error) {
      setPaymentsError(error instanceof Error ? error.message : "Proof rejection failed.");
    }
  };

  const runReconciliation = async (): Promise<void> => {
    setPaymentsError(null);
    try {
      let records = (await runtime.storage.payments.listPayments({ limit: 200 })).items.filter(
        (payment) => payment.provider === "paystack",
      );
      while (records.length < 2) {
        checkoutCounterRef.current += 1;
        await simulateFakeCheckout(runtime, "paystack", "success", checkoutCounterRef.current);
        records = (await runtime.storage.payments.listPayments({ limit: 200 })).items.filter(
          (payment) => payment.provider === "paystack",
        );
      }
      await refreshStoredEvents();
      const providerRecords: Array<{
        readonly reference: string;
        readonly amountMinor: number;
        readonly currency: string;
        readonly status: "success" | "pending" | "failed";
      }> = records.map((payment, index) => {
        const status: "success" | "pending" | "failed" =
          payment.status === "succeeded"
            ? "success"
            : payment.status === "failed"
              ? "failed"
              : "pending";
        if (index === 0) {
          return {
            reference: payment.reference,
            amountMinor: payment.amountMinor + 500,
            currency: payment.currency,
            status,
          };
        }
        if (index === 1) {
          return {
            reference: payment.reference,
            amountMinor: payment.amountMinor,
            currency: payment.currency,
            status: status === "success" ? "failed" : "success",
          };
        }
        return {
          reference: payment.reference,
          amountMinor: payment.amountMinor,
          currency: payment.currency,
          status,
        };
      });
      providerRecords.push({
        reference: "PAY-MISSING-LEDGER",
        amountMinor: 5_000,
        currency: "NGN",
        status: "success",
      });
      const result = await reconcileStoredPayments(runtime.storage, {
        provider: "paystack",
        providerRecords,
      });
      setReconciliation(result.report);
      setPaymentsMessage(
        `Reconciliation report ${result.report.reportId} has ${result.report.mismatches.length} mismatch(es).`,
      );
      appendLog({
        name: "reconciliation.report",
        source: "payments",
        detail: `Reconciliation found ${result.report.mismatches.length} mismatch(es)`,
      });
      bumpLedger();
    } catch (error) {
      setPaymentsError(error instanceof Error ? error.message : "Reconciliation failed.");
    }
  };

  const ledgerSnapshot = useMemo(() => computeLedgerSnapshot(runtime), [runtime, ledgerVersion]);
  const walletBalance = runtime.ledger.walletBalance(selectedUserId, "NGN");
  const selectedUser =
    PLAYGROUND_WALLET_USERS.find((user) => user.id === selectedUserId) ??
    PLAYGROUND_WALLET_USERS[0];
  const transactionItems = useMemo(
    () => createWalletTransactionItems(runtime, selectedUserId, "NGN"),
    [runtime, selectedUserId, ledgerVersion],
  );
  const currentTheme = getPlaygroundTheme(themeId);
  const resolvedTheme = resolvePlaygroundTheme(currentTheme, themeMode);
  const tailwindExample = [
    '@import "@sd-supermodules/shared/styles/tailwind-v4.css";',
    "",
    buildTailwindThemeCss({ tokens: {} }).trim(),
  ].join("\n");

  const renderSlot = (placement: AdPlacementType): ReactNode => {
    const Component = AD_COMPONENTS[placement];
    const slot = slots[placement];
    return (
      <div className={`playground-slot playground-slot--${placement}`}>
        <Component ad={slot.ad} state={slot.state} sizeHints={{}} onClick={handleAdClick} />
        <p className="playground-slot-note">
          {slot.reason} from {slot.source ?? "none"}
        </p>
      </div>
    );
  };

  const checkoutState: CheckoutViewState = lastCheckout
    ? lastCheckout.status === "succeeded"
      ? "success"
      : "failure"
    : "empty";

  const bankProofState: CheckoutViewState = !bankProof
    ? "empty"
    : bankProof.status === "VERIFIED"
      ? "success"
      : bankProof.status === "REJECTED"
        ? "failure"
        : "pending";
  const bankProofStatusProp =
    bankProof &&
    (bankProof.status === "PENDING" ||
      bankProof.status === "VERIFIED" ||
      bankProof.status === "REJECTED")
      ? bankProof.status
      : undefined;

  const paymentMethods = [
    { id: "card" as const, label: "Fake card provider", description: "Local fake provider only." },
    { id: "wallet" as const, label: "Wallet top-up", description: "Uses the in-memory ledger." },
    {
      id: "bank_transfer" as const,
      label: "Bank transfer proof",
      description: "Manual proof review flow.",
    },
  ];

  return (
    <div className="playground-app" data-playground-root="react">
      <header className="playground-header">
        <div className="playground-header-text">
          <h1 className="playground-title">SD Supermodules Playground</h1>
          <p className="playground-banner" role="status">
            Test playground. Fake data. Not a product.
          </p>
        </div>
        <div className="playground-toolbar" aria-label="Playground controls">
          <label className="playground-control">
            <span>Theme</span>
            <select
              value={themeId}
              onChange={(event) => setThemeId(event.target.value as PlaygroundThemeId)}
            >
              <option value="default">Default</option>
              <option value="host-a">Host A</option>
              <option value="host-b">Host B</option>
            </select>
          </label>
          <button
            type="button"
            className="playground-button"
            onClick={() => setThemeMode(themeMode === "light" ? "dark" : "light")}
            aria-pressed={themeMode === "dark"}
          >
            {themeMode === "light" ? "Switch to dark" : "Switch to light"}
          </button>
          <button
            type="button"
            className="playground-button playground-button--danger"
            onClick={resetAll}
          >
            Reset
          </button>
        </div>
      </header>

      <nav className="playground-tabs" role="tablist" aria-label="Playground sections">
        {TABS.map((tab) => (
          <button
            key={tab}
            type="button"
            role="tab"
            id={`tab-${tab.toLowerCase().replaceAll(" ", "-")}`}
            aria-selected={activeTab === tab}
            aria-controls={`panel-${tab.toLowerCase().replaceAll(" ", "-")}`}
            className="playground-tab"
            onClick={() => setActiveTab(tab)}
          >
            {tab}
          </button>
        ))}
      </nav>

      <main className="playground-main">
        <section
          id="panel-ads"
          role="tabpanel"
          aria-labelledby="tab-ads"
          hidden={activeTab !== "Ads"}
          onClickCapture={(event) => {
            if (event.target instanceof Element && event.target.closest("a.ads-link")) {
              event.preventDefault();
            }
          }}
        >
          <div className="playground-panel-head">
            <h2 className="playground-heading">Ads</h2>
            <p className="playground-text" data-testid="layout-shift-meter">
              Layout shift: {layoutShift.toFixed(4)} (target under 0.1)
            </p>
            <p className="playground-text" role="status" data-testid="ads-fill-summary">
              {fillSummary}
            </p>
            <p className="playground-text" data-testid="current-page-view">
              Page view: {pageViewId}
            </p>
          </div>

          <div className="playground-controls-grid">
            <fieldset className="playground-fieldset">
              <legend>Ad controls</legend>
              <label className="playground-control">
                <span>Consent mode</span>
                <select
                  value={adsControls.consentMode}
                  onChange={(event) =>
                    setAdsControls({
                      ...adsControls,
                      consentMode: event.target.value as AdsControls["consentMode"],
                    })
                  }
                >
                  <option value="off">Consent off</option>
                  <option value="analytics">Analytics only</option>
                  <option value="all">All on</option>
                </select>
              </label>
              <label className="playground-check">
                <input
                  type="checkbox"
                  checked={adsControls.adBlock}
                  onChange={(event) =>
                    setAdsControls({ ...adsControls, adBlock: event.target.checked })
                  }
                />
                Simulate ad blocker
              </label>
              <label className="playground-check">
                <input
                  type="checkbox"
                  checked={adsControls.slowSource}
                  onChange={(event) =>
                    setAdsControls({ ...adsControls, slowSource: event.target.checked })
                  }
                />
                Slow source timeout
              </label>
              <label className="playground-control">
                <span>Fake network mode</span>
                <select
                  value={adsControls.networkMode}
                  onChange={(event) =>
                    setAdsControls({
                      ...adsControls,
                      networkMode: event.target.value as AdsControls["networkMode"],
                    })
                  }
                >
                  <option value="fill">Fill with fake network unit</option>
                  <option value="no-fill">Return no fill</option>
                  <option value="fail">Return failure</option>
                </select>
              </label>
              <label className="playground-control">
                <span>House source</span>
                <select
                  value={adsControls.houseMode}
                  onChange={(event) =>
                    setAdsControls({
                      ...adsControls,
                      houseMode: event.target.value as AdsControls["houseMode"],
                    })
                  }
                >
                  <option value="fill">Fill house ads</option>
                  <option value="empty">Return no fill (empty state)</option>
                </select>
              </label>
              <label className="playground-control">
                <span>Frequency cap: {adsControls.frequencyCap}</span>
                <input
                  type="range"
                  min="1"
                  max="20"
                  value={adsControls.frequencyCap}
                  onChange={(event) =>
                    setAdsControls({
                      ...adsControls,
                      frequencyCap: Number(event.target.value),
                    })
                  }
                />
              </label>
              <div className="playground-actions">
                <button
                  type="button"
                  className="playground-button"
                  onClick={() => void runAdsFill()}
                >
                  Run ad fill
                </button>
                <button type="button" className="playground-button" onClick={startNewPageView}>
                  New page view
                </button>
              </div>
            </fieldset>

            <div className="playground-fake-network" data-testid="fake-network-unit">
              <h3 className="playground-subheading">Fake network ad (stand-in for AdSense)</h3>
              <p className="playground-text">
                Local fake provider unit. No real AdSense or Ad Manager script loads. Consent mode
                is {adsControls.consentMode}.
              </p>
              <p className="playground-text" data-testid="consent-state">
                Consent gate:{" "}
                {adsControls.consentMode === "all"
                  ? "open"
                  : adsControls.consentMode === "analytics"
                    ? "analytics only"
                    : "closed"}
              </p>
            </div>
          </div>

          <div className="playground-ads-mock">
            <div className="playground-banner-wrap">{renderSlot("banner")}</div>
            <div className="playground-ads-columns">
              <div className="playground-feed">
                {PLAYGROUND_FEED_POSTS.map((post, index) => (
                  <article className="playground-post" key={post.id}>
                    <h3 className="playground-subheading">{post.title}</h3>
                    <p className="playground-post-meta">
                      {post.author} {post.authorHandle}
                    </p>
                    <p className="playground-text">{post.body}</p>
                    <img className="playground-post-image" src={post.imagePath} alt="" />
                    {index === 0 ? renderSlot("feed_post") : null}
                    {index === 0
                      ? PLAYGROUND_COMMENTS.filter((comment) => comment.postId === post.id).map(
                          (comment) => (
                            <div className="playground-comment" key={comment.id}>
                              <p className="playground-post-meta">{comment.author}</p>
                              <p className="playground-text">{comment.body}</p>
                              {renderSlot("comment_item")}
                            </div>
                          ),
                        )
                      : null}
                  </article>
                ))}
              </div>
              <aside className="playground-sidebar" aria-label="Sidebar ad mock">
                {renderSlot("sidebar")}
                <div className="playground-gallery">
                  <h3 className="playground-subheading">Sample gallery</h3>
                  <img
                    className="playground-post-image"
                    src="/images/ad-print.svg"
                    alt="Fake art print illustration"
                  />
                </div>
              </aside>
            </div>
            <div className="playground-gallery-card-wrap">{renderSlot("gallery_card")}</div>
          </div>

          <div className="playground-card">
            <h3 className="playground-subheading">Recent ad events</h3>
            {eventLog.length === 0 ? (
              <p className="playground-text">No events yet.</p>
            ) : (
              <ul className="playground-event-list" aria-label="Recent ad events">
                {previewEventLog(eventLog, 8).map((entry) => (
                  <li key={entry.id}>
                    <strong>{entry.name}</strong> {entry.detail}
                    {entry.dedupeKey ? <span> Key: {entry.dedupeKey}</span> : null}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <section
          id="panel-payments"
          role="tabpanel"
          aria-labelledby="tab-payments"
          hidden={activeTab !== "Payments"}
        >
          <div className="playground-panel-head">
            <h2 className="playground-heading">Payments</h2>
            <p className="playground-text" data-testid="payments-message" role="status">
              {paymentsMessage}
            </p>
            {paymentsError ? (
              <p className="payments-error" role="alert">
                {paymentsError}
              </p>
            ) : null}
          </div>

          <div className="playground-payments-grid">
            <div className="playground-card">
              <h3 className="playground-subheading">Fake checkout</h3>
              <label className="playground-control">
                <span>Fake wallet user</span>
                <select
                  value={selectedUserId}
                  onChange={(event) => setSelectedUserId(event.target.value)}
                >
                  {PLAYGROUND_WALLET_USERS.map((user) => (
                    <option key={user.id} value={user.id}>
                      {user.name} ({user.email})
                    </option>
                  ))}
                </select>
              </label>
              <PaymentMethodSelector
                methods={paymentMethods}
                selected={selectedMethod}
                onSelect={setSelectedMethod}
              />
              <label className="playground-control">
                <span>Fake provider</span>
                <select
                  value={providerId}
                  onChange={(event) => setProviderId(event.target.value as PaymentProviderId)}
                >
                  <option value="paystack">Fake Paystack</option>
                  <option value="monnify">Fake Monnify (test-mode only)</option>
                </select>
              </label>
              {providerId === "monnify" ? (
                <p className="playground-note" data-testid="monnify-test-label">
                  Test-mode-only fake Monnify. No live keys or provider script are used.
                </p>
              ) : null}
              <label className="playground-control">
                <span>Simulation outcome</span>
                <select
                  value={checkoutOutcome}
                  onChange={(event) =>
                    setCheckoutOutcome(event.target.value as "success" | "failure")
                  }
                >
                  <option value="success">Success</option>
                  <option value="failure">Failure</option>
                </select>
              </label>
              <div className="playground-actions">
                <button
                  type="button"
                  className="payments-button payments-button--primary"
                  onClick={() => void runCheckout(checkoutOutcome)}
                >
                  Run fake checkout
                </button>
                <button
                  type="button"
                  className="payments-button payments-button--secondary"
                  onClick={() => void replayLastWebhook()}
                  disabled={lastCheckout?.status !== "succeeded"}
                >
                  Replay last webhook
                </button>
              </div>
              <p className="playground-note" data-testid="signature-note">
                Signature check is covered by the unit tests.
              </p>
              {lastCheckout ? (
                <p className="playground-text" data-testid="last-checkout">
                  {lastCheckout.provider} {lastCheckout.reference}: {lastCheckout.status}, duplicate{" "}
                  {String(lastCheckout.duplicate)}
                </p>
              ) : null}
              {replayResult ? (
                <p className="playground-text" data-testid="webhook-replay-result">
                  Replay duplicate: {String(replayResult.duplicate)}
                </p>
              ) : null}
            </div>

            <CheckoutSummary
              amountMinor={lastCheckout?.amountMinor ?? 125_000}
              currency={lastCheckout?.currency ?? "NGN"}
              state={checkoutState}
              merchantName="Sample Merchant"
              methodLabel={
                providerId === "monnify"
                  ? "Test-mode-only fake Monnify"
                  : "Fake Paystack local provider"
              }
              errorMessage={
                lastCheckout?.failureReason ?? "The fake provider declined the payment."
              }
            />

            <div className="playground-card">
              <h3 className="playground-subheading">Wallet actions</h3>
              <p className="playground-text" data-testid="wallet-action-result" role="status">
                {walletActionMessage}
              </p>
              <div className="playground-actions">
                <button
                  type="button"
                  className="payments-button payments-button--primary"
                  onClick={() => void runWalletAction("topup")}
                >
                  Top up with fake Paystack
                </button>
                <button
                  type="button"
                  className="payments-button payments-button--secondary"
                  onClick={() => void runWalletAction("spend")}
                >
                  Spend 10,000
                </button>
                <button
                  type="button"
                  className="payments-button payments-button--secondary"
                  onClick={() => void runWalletAction("transfer")}
                >
                  Transfer 5,000
                </button>
                <button
                  type="button"
                  className="payments-button payments-button--secondary"
                  onClick={() => void runWalletAction("withdrawal")}
                >
                  Request withdrawal 10,000
                </button>
              </div>
            </div>

            <div className="playground-card">
              <h3 className="playground-subheading">Double-click idempotency</h3>
              <p className="playground-text">
                Sends two ledger top-ups with the same idempotency key at the same time.
              </p>
              <button
                type="button"
                className="payments-button payments-button--primary"
                onClick={() => void runDoubleClickTopUp()}
              >
                Run double-click top-up
              </button>
              {doubleClickResult ? (
                <div className="playground-result" data-testid="double-click-result">
                  <p>Same transaction: {String(doubleClickResult.sameTransaction)}</p>
                  <p>Transaction id: {doubleClickResult.transactionId}</p>
                  <p>New transactions: {doubleClickResult.newTransactions}</p>
                  <p>Balance: {formatMoney(doubleClickResult.balanceMinor, "NGN")}</p>
                </div>
              ) : null}
            </div>

            <div className="playground-card">
              <h3 className="playground-subheading">Escrow hold flow</h3>
              <p className="playground-text" data-testid="escrow-status">
                {escrowMessage}
              </p>
              {escrowHold ? (
                <p className="playground-text" data-testid="escrow-hold-state">
                  Hold {escrowHold.id}: {escrowHold.status}, amount{" "}
                  {formatMoney(escrowHold.amountMinor, "NGN")}, captured{" "}
                  {formatMoney(escrowHold.capturedMinor, "NGN")}, released{" "}
                  {formatMoney(escrowHold.releasedMinor, "NGN")}
                </p>
              ) : null}
              <div className="playground-actions">
                <button
                  type="button"
                  className="payments-button payments-button--primary"
                  onClick={() => void runEscrowAction("create")}
                >
                  Create escrow hold
                </button>
                <button
                  type="button"
                  className="payments-button payments-button--secondary"
                  onClick={() => void runEscrowAction("release")}
                >
                  Release partial
                </button>
                <button
                  type="button"
                  className="payments-button payments-button--secondary"
                  onClick={() => void runEscrowAction("capture")}
                >
                  Capture remainder
                </button>
                <button
                  type="button"
                  className="payments-button payments-button--secondary"
                  onClick={() => void runEscrowAction("refund")}
                >
                  Refund demo hold
                </button>
              </div>
            </div>

            <div className="playground-bank-transfer">
              <BankTransferProofForm
                state={bankProofState}
                disabled={bankProof?.status === "ACKNOWLEDGED"}
                onSubmit={(values) => void submitBankProof(values)}
                {...(paymentsError === null ? {} : { errorMessage: paymentsError })}
                {...(bankProofStatusProp === undefined ? {} : { proofStatus: bankProofStatusProp })}
              />
              <div className="playground-card">
                <h3 className="playground-subheading">Bank transfer states</h3>
                <p className="playground-text" data-testid="bank-transfer-status">
                  Proof state: {bankProof ? bankProof.status : "NONE"}
                </p>
                <p className="playground-text" data-testid="bank-transfer-message">
                  {bankMessage}
                </p>
                {bankProof ? (
                  <>
                    <p className="playground-text">Label: {proofStateLabel(bankProof)}</p>
                    <p className="playground-text">
                      History: {bankProof.history.map((item) => item.action).join(", ")}
                    </p>
                  </>
                ) : null}
                <div className="playground-actions">
                  <button
                    type="button"
                    className="payments-button payments-button--secondary"
                    onClick={() => void reviewBankProof("acknowledge")}
                    disabled={
                      !bankProof ||
                      (bankProof.status !== "PENDING" && bankProof.status !== "ACKNOWLEDGED")
                    }
                  >
                    Acknowledge proof
                  </button>
                  <button
                    type="button"
                    className="payments-button payments-button--primary"
                    onClick={() => void reviewBankProof("verify")}
                    disabled={
                      !bankProof ||
                      (bankProof.status !== "PENDING" && bankProof.status !== "ACKNOWLEDGED")
                    }
                  >
                    Verify proof
                  </button>
                  <button
                    type="button"
                    className="payments-button payments-button--secondary"
                    onClick={() => void reviewBankProof("reject")}
                    disabled={
                      !bankProof ||
                      (bankProof.status !== "PENDING" && bankProof.status !== "ACKNOWLEDGED")
                    }
                  >
                    Reject proof
                  </button>
                  <button
                    type="button"
                    className="payments-button payments-button--secondary"
                    onClick={() => void submitAndRejectBankProof()}
                  >
                    Submit and reject sample
                  </button>
                </div>
              </div>
            </div>

            <div className="playground-card">
              <h3 className="playground-subheading">Reconciliation mismatch report</h3>
              <p className="playground-text">
                Compares stored payments with a fake provider export. The ledger is not edited.
              </p>
              <button
                type="button"
                className="payments-button payments-button--primary"
                onClick={() => void runReconciliation()}
              >
                Run reconciliation
              </button>
              {reconciliation ? (
                <div data-testid="reconciliation-report">
                  <p>Report: {reconciliation.reportId}</p>
                  <p>Matched records: {reconciliation.matchedCount}</p>
                  <p>
                    Difference: {formatMoney(Math.abs(reconciliation.differenceMinor), "NGN")} (
                    {reconciliation.differenceMinor} minor units)
                  </p>
                  <p>Mismatches: {reconciliation.mismatches.length}</p>
                  <ul className="playground-event-list">
                    {reconciliation.mismatches.map((mismatch, index) => (
                      <li key={`${mismatch.type}-${mismatch.reference}-${index}`}>
                        <strong>{mismatch.type}</strong> {mismatch.reference}: {mismatch.message}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>

            <div className="playground-wallet-column">
              <WalletBalanceCard
                balanceMinor={walletBalance}
                currency="NGN"
                state="success"
                title={`Wallet balance: ${selectedUser?.name ?? "Sample user"}`}
              />
              <TransactionList
                items={transactionItems}
                state={transactionItems.length > 0 ? "success" : "empty"}
                title="Wallet activity"
                emptyMessage="No wallet transactions yet."
              />
            </div>

            <div className="playground-card">
              <h3 className="playground-subheading">Ledger balance check</h3>
              <p className="playground-text" data-testid="ledger-transaction-count">
                Transactions: {ledgerSnapshot.transactionCount}
              </p>
              {Array.from(
                new Set([
                  "NGN",
                  ...Object.keys(ledgerSnapshot.debitsByCurrency),
                  ...Object.keys(ledgerSnapshot.creditsByCurrency),
                ]),
              ).map((currency) => {
                const debit = ledgerSnapshot.debitsByCurrency[currency] ?? 0;
                const credit = ledgerSnapshot.creditsByCurrency[currency] ?? 0;
                return (
                  <p className="playground-text" key={currency}>
                    {currency} debits: <span data-testid={`ledger-debit-${currency}`}>{debit}</span>
                    , credits: <span data-testid={`ledger-credit-${currency}`}>{credit}</span>
                  </p>
                );
              })}
              <p className="playground-text" data-testid="ledger-balance-check">
                Balance check: {ledgerSnapshot.balanced ? "balanced" : "not balanced"}
              </p>
            </div>
          </div>
        </section>

        <section
          id="panel-theming"
          role="tabpanel"
          aria-labelledby="tab-theming"
          hidden={activeTab !== "Theming"}
        >
          <div className="playground-panel-head">
            <h2 className="playground-heading">Theming</h2>
            <p className="playground-text">
              Current theme: {currentTheme.name}, mode: {themeMode}.
            </p>
          </div>

          <div className="playground-preview-grid">
            {PLAYGROUND_THEMES.flatMap((theme) =>
              (["light", "dark"] as const).map((mode) => (
                <ThemePreview key={`${theme.id}-${mode}`} themeId={theme.id} mode={mode} />
              )),
            )}
          </div>

          <div className="playground-theming-grid">
            <div className="playground-card">
              <h3 className="playground-subheading">Alias map for {currentTheme.name}</h3>
              {Object.keys(currentTheme.aliases).length === 0 ? (
                <p className="playground-text">No aliases for the default theme.</p>
              ) : (
                <div className="playground-table-wrap">
                  <table className="playground-table">
                    <caption>Module token to host variable aliases</caption>
                    <thead>
                      <tr>
                        <th scope="col">Module token</th>
                        <th scope="col">Host variable</th>
                      </tr>
                    </thead>
                    <tbody>
                      {Object.entries(currentTheme.aliases).map(([token, hostVar]) => (
                        <tr key={token}>
                          <td>{token}</td>
                          <td>{hostVar}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {resolvedTheme.warnings.length > 0 ? (
                <ul className="playground-event-list" aria-label="Theme warnings">
                  {resolvedTheme.warnings.map((warning) => (
                    <li key={warning}>{warning}</li>
                  ))}
                </ul>
              ) : null}
            </div>

            <div className="playground-card">
              <h3 className="playground-subheading">Discovered tokens</h3>
              <div
                className="playground-table-wrap playground-token-table"
                tabIndex={0}
                aria-label="Resolved token values"
              >
                <table className="playground-table">
                  <caption>
                    Resolved token values for {currentTheme.name} {themeMode}
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">Token</th>
                      <th scope="col">Value</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.entries(resolvedTheme.tokens).map(([name, value]) => (
                      <tr key={name}>
                        <td>{name}</td>
                        <td>{value}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="playground-card">
              <h3 className="playground-subheading">Tailwind v4 import example</h3>
              <pre className="playground-code" tabIndex={0} aria-label="Tailwind v4 theme example">
                {tailwindExample}
              </pre>
            </div>
          </div>
        </section>

        <section
          id="panel-events-and-ledger"
          role="tabpanel"
          aria-labelledby="tab-events-and-ledger"
          hidden={activeTab !== "Events and ledger"}
        >
          <div className="playground-panel-head">
            <h2 className="playground-heading">Events and ledger</h2>
            <p className="playground-text" data-testid="event-count">
              Local event log entries: {eventLog.length}
            </p>
          </div>

          <div className="playground-events-grid">
            <div className="playground-card">
              <h3 className="playground-subheading">Event log</h3>
              <div data-testid="event-log">
                {eventLog.length === 0 ? (
                  <p className="playground-text">No events yet.</p>
                ) : (
                  <ol className="playground-event-list">
                    {eventLog.map((entry) => (
                      <li key={entry.id} data-event-name={entry.name}>
                        <strong>{entry.name}</strong> <span>{entry.source}</span>{" "}
                        <span>{entry.time}</span>
                        <div>{entry.detail}</div>
                        {entry.dedupeKey ? <div>Key: {entry.dedupeKey}</div> : null}
                        {entry.pageViewId ? <div>Page view: {entry.pageViewId}</div> : null}
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            </div>

            <div className="playground-card">
              <h3 className="playground-subheading">Stored payment events</h3>
              {storedEvents.length === 0 ? (
                <p className="playground-text">No stored payment events yet.</p>
              ) : (
                <ul className="playground-event-list">
                  {storedEvents.map((event) => (
                    <li key={event.id}>
                      <strong>{event.name}</strong> {event.source} {event.occurredAt}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="playground-card">
              <h3 className="playground-subheading">Ledger transactions</h3>
              {runtime.ledger.ledger.transactions.length === 0 ? (
                <p className="playground-text">No ledger transactions yet.</p>
              ) : (
                <ul className="playground-event-list">
                  {runtime.ledger.ledger.transactions.map((transaction) => (
                    <li key={transaction.id}>
                      <strong>{transaction.memo ?? "Ledger transaction"}</strong> {transaction.id}{" "}
                      {transaction.currency} {transaction.entries.length} entries
                    </li>
                  ))}
                </ul>
              )}
              <p className="playground-text">
                Ledger check: {ledgerSnapshot.balanced ? "balanced" : "not balanced"}
              </p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
