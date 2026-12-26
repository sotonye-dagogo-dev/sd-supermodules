"use client";

import { useId, useState, type FormEvent, type ReactNode } from "react";
import type { CheckoutViewState } from "./types.js";

export type BankTransferProofStatus = "PENDING" | "VERIFIED" | "REJECTED";

export interface BankTransferProofFormProps {
  readonly state: CheckoutViewState;
  readonly proofStatus?: BankTransferProofStatus;
  readonly onSubmit?: (values: { readonly proofReference: string }) => void;
  readonly errorMessage?: string;
  readonly disabled?: boolean;
}

function proofStatusLabel(status: BankTransferProofStatus): string {
  if (status === "PENDING") return "Pending review";
  if (status === "VERIFIED") return "Verified";
  return "Rejected";
}

export function BankTransferProofForm(props: BankTransferProofFormProps): ReactNode {
  const groupId = useId();
  const [proofReference, setProofReference] = useState("");
  const [localError, setLocalError] = useState<string | undefined>(undefined);
  const inputId = `${groupId}-proof-reference`;
  const helpId = `${inputId}-help`;
  const errorId = `${inputId}-error`;
  const errorText = localError ?? props.errorMessage;
  const busy =
    props.state === "loading" ||
    props.state === "pending" ||
    props.state === "success" ||
    props.disabled === true ||
    props.proofStatus === "VERIFIED" ||
    props.proofStatus === "REJECTED";

  const handleSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    if (proofReference.trim().length === 0) {
      setLocalError("Enter the bank transfer proof reference.");
      return;
    }
    setLocalError(undefined);
    props.onSubmit?.({ proofReference: proofReference.trim() });
  };

  return (
    <section
      className="payments-card payments-proof"
      data-state={props.state}
      aria-busy={props.state === "loading"}
    >
      <h2 className="payments-heading">Bank transfer proof</h2>
      <p className="payments-text-muted">
        Upload or enter the transfer proof reference for manual review.
      </p>
      {props.proofStatus ? (
        <p className={`payments-status payments-status--${props.proofStatus.toLowerCase()}`}>
          {proofStatusLabel(props.proofStatus)}
        </p>
      ) : null}
      <form className="payments-form" onSubmit={handleSubmit} noValidate>
        <div className="payments-field">
          <label className="payments-label" htmlFor={inputId}>
            Transfer proof reference
          </label>
          <input
            className="payments-input"
            id={inputId}
            name="proofReference"
            type="text"
            value={proofReference}
            required
            disabled={busy}
            aria-invalid={errorText !== undefined}
            aria-describedby={errorText === undefined ? helpId : `${helpId} ${errorId}`}
            onChange={(event) => setProofReference(event.target.value)}
          />
          <p className="payments-help" id={helpId}>
            Use the reference from the bank receipt or transfer confirmation.
          </p>
          {errorText ? (
            <p className="payments-field-error" id={errorId} role="alert">
              {errorText}
            </p>
          ) : null}
        </div>
        <button type="submit" className="payments-button payments-button--primary" disabled={busy}>
          {props.state === "loading" ? "Submitting proof..." : "Submit proof"}
        </button>
      </form>
    </section>
  );
}
