import { fromMinorUnits } from "../money.js";

export type CheckoutViewState = "loading" | "empty" | "pending" | "success" | "failure" | "retry";

export type PaymentMethodId = "card" | "wallet" | "bank_transfer";

export interface PaymentMethodOption {
  readonly id: PaymentMethodId;
  readonly label: string;
  readonly description?: string;
  readonly disabled?: boolean;
}

export interface WalletTransactionItem {
  readonly id: string;
  readonly label: string;
  readonly amountMinor: number;
  readonly currency: string;
  readonly direction: "credit" | "debit";
  readonly status?: string;
  readonly createdAt?: string;
}

export function formatMoney(amountMinor: number, currency: string): string {
  const amount = fromMinorUnits(amountMinor, currency);
  try {
    return new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}
