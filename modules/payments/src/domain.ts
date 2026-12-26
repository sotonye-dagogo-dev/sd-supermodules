/**
 * Shared domain types for the payments core.
 */

export const PAYMENT_PROVIDERS = ["paystack", "monnify"] as const;

export type PaymentProviderId = (typeof PAYMENT_PROVIDERS)[number];

export type AccountKind =
  "user_wallet" | "merchant_wallet" | "platform_revenue" | "provider_clearing" | "escrow_holding";

export type WalletDestination =
  | { readonly kind: "user_wallet"; readonly userId: string }
  | { readonly kind: "merchant_wallet"; readonly merchantId: string }
  | { readonly kind: "escrow_holding"; readonly escrowId: string };

export type PaymentMethod = "provider" | "bank_transfer";

export interface WalletPolicy {
  readonly allowOverdraft?: boolean;
  readonly maxOverdraftMinor?: number;
}
