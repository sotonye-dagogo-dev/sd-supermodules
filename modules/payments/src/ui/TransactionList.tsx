"use client";

import type { ReactNode } from "react";
import { formatMoney, type CheckoutViewState, type WalletTransactionItem } from "./types.js";

export interface TransactionListProps {
  readonly items: readonly WalletTransactionItem[];
  readonly state: CheckoutViewState;
  readonly title?: string;
  readonly emptyMessage?: string;
  readonly errorMessage?: string;
  readonly onRetry?: () => void;
}

export function TransactionList(props: TransactionListProps): ReactNode {
  const showRetry = (props.state === "failure" || props.state === "retry") && props.onRetry;
  return (
    <section
      className={`payments-card payments-transactions payments-transactions--${props.state}`}
      data-state={props.state}
      aria-busy={props.state === "loading"}
    >
      <h2 className="payments-heading">{props.title ?? "Wallet activity"}</h2>
      {props.state === "loading" ? (
        <p className="payments-state" role="status">
          Loading transactions...
        </p>
      ) : null}
      {(props.state === "failure" || props.state === "retry") && props.errorMessage ? (
        <p className="payments-error" role="alert">
          {props.errorMessage}
        </p>
      ) : null}
      {showRetry ? (
        <button
          type="button"
          className="payments-button payments-button--primary"
          onClick={props.onRetry}
        >
          Retry
        </button>
      ) : null}
      {props.state === "success" && props.items.length === 0 ? (
        <p className="payments-state" role="status">
          {props.emptyMessage ?? "No transactions yet."}
        </p>
      ) : null}
      {props.items.length > 0 && props.state !== "loading" ? (
        <ul className="payments-transaction-list">
          {props.items.map((item) => (
            <li
              className={`payments-transaction payments-transaction--${item.direction}`}
              key={item.id}
            >
              <div className="payments-transaction-body">
                <p className="payments-transaction-label">{item.label}</p>
                <p className="payments-transaction-meta">
                  {item.direction === "credit" ? "Money in" : "Money out"}
                  {item.status ? ` · ${item.status}` : ""}
                </p>
              </div>
              <p className="payments-transaction-amount">
                {item.direction === "credit" ? "+" : "-"}
                {formatMoney(item.amountMinor, item.currency)}
              </p>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
