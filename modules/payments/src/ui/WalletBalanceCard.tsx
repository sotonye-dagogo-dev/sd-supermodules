"use client";

import type { ReactNode } from "react";
import { formatMoney, type CheckoutViewState } from "./types.js";

export interface WalletBalanceCardProps {
  readonly balanceMinor: number;
  readonly currency: string;
  readonly state: CheckoutViewState;
  readonly title?: string;
  readonly errorMessage?: string;
  readonly onRetry?: () => void;
}

export function WalletBalanceCard(props: WalletBalanceCardProps): ReactNode {
  const showRetry = (props.state === "failure" || props.state === "retry") && props.onRetry;
  return (
    <section
      className={`payments-card payments-wallet payments-wallet--${props.state}`}
      data-state={props.state}
      aria-busy={props.state === "loading"}
      aria-live="polite"
    >
      <h2 className="payments-heading">{props.title ?? "Wallet balance"}</h2>
      {props.state === "loading" ? (
        <p className="payments-state" role="status">
          Loading wallet balance...
        </p>
      ) : null}
      {props.state === "empty" ? (
        <p className="payments-state" role="status">
          No wallet balance yet. Add funds to start.
        </p>
      ) : null}
      {props.state === "success" || props.state === "pending" ? (
        <p className="payments-amount">{formatMoney(props.balanceMinor, props.currency)}</p>
      ) : null}
      {props.state === "failure" || props.state === "retry" ? (
        <>
          <p className="payments-error" role="alert">
            {props.errorMessage ?? "Wallet balance could not be loaded."}
          </p>
          {showRetry ? (
            <button
              type="button"
              className="payments-button payments-button--primary"
              onClick={props.onRetry}
            >
              Retry
            </button>
          ) : null}
        </>
      ) : null}
    </section>
  );
}
