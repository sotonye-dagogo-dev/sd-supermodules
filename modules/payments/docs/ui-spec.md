# Payments Checkout and Wallet UI Spec

Status: complete for v1.
Last updated: 2026-12-26.

## Scope

This spec covers the checkout summary, payment method selector, bank transfer proof form, wallet balance card, and transaction list. Components live in `modules/payments/src/ui/` and use CSS classes in `modules/payments/styles/payments.css`.

## States

| State     | Checkout summary                        | Wallet balance card                  | Transaction list                        | Proof form                                     |
| --------- | --------------------------------------- | ------------------------------------ | --------------------------------------- | ---------------------------------------------- |
| `loading` | Busy region with loading text           | Busy region with loading text        | Busy region with loading text           | Submit button disabled with loading text       |
| `empty`   | Says no payment details are available   | Says no wallet balance yet           | Says no transactions yet                | Shows the proof reference field                |
| `pending` | Says the provider step is still pending | Shows the current balance            | Shows history or the empty message      | Submit button disabled with review text        |
| `success` | Says the payment is confirmed           | Shows the balance                    | Shows transactions or the empty message | Disabled after verified or rejected            |
| `failure` | Shows error text with `role="alert"`    | Shows error text with `role="alert"` | Shows error text with `role="alert"`    | Shows field error linked by `aria-describedby` |
| `retry`   | Shows safe retry button when `onRetry`  | Shows retry button when `onRetry`    | Shows retry button when `onRetry`       | Shows the current proof error                  |

Proof review states show clear words: `PENDING` shows `Pending review`, `VERIFIED` shows `Verified`, and `REJECTED` shows `Rejected`.

## Props

- `CheckoutSummary`: `amountMinor`, `currency`, `state`, `merchantName?`, `methodLabel?`, `errorMessage?`, `retryLabel?`, `onRetry?`, `children?`.
- `PaymentMethodSelector`: `methods`, `selected`, `onSelect`, `legend?`, `disabled?`. Method ids are `card`, `wallet`, and `bank_transfer`.
- `BankTransferProofForm`: `state`, `proofStatus?`, `onSubmit?`, `errorMessage?`, `disabled?`. The submitted value is `{ proofReference }`.
- `WalletBalanceCard`: `balanceMinor`, `currency`, `state`, `title?`, `errorMessage?`, `onRetry?`.
- `TransactionList`: `items`, `state`, `title?`, `emptyMessage?`, `errorMessage?`, `onRetry?`. Each item has `id`, `label`, `amountMinor`, `currency`, and `direction`.

All money props use integer minor units. Components never call providers or contain provider logic.

## Tokens

The components use shared CSS variable tokens only. They do not declare raw colors, fixed widths, or custom font families.

- Color: `--color-surface`, `--color-background`, `--color-text-primary`, `--color-text-muted`, `--color-border`, `--color-focus`, `--color-primary`, `--color-text-on-primary`, `--color-danger`, `--color-text-on-danger`, `--color-success`, `--color-text-on-success`, `--color-warning`, `--color-text-on-warning`.
- Spacing: `--spacing-1` to `--spacing-12`.
- Radius: `--radius-md`, `--radius-lg`, `--radius-full`.
- Type: `--font-sans`, `--text-sm` to `--text-3xl`, `--leading-tight`, `--leading-normal`, `--font-weight-medium`, `--font-weight-semibold`.
- Motion: `--motion-duration-fast`, `--motion-easing-standard`.
- Elevation: `--elevation-1`.

## Accessibility and responsive targets

- Text contrast uses the shared theme pairs that pass WCAG AA in light and dark modes.
- Form fields have labels. Errors link with `aria-describedby` and use `role="alert"`.
- Status regions use `aria-live="polite"`, busy regions use `aria-busy`, and loading text uses `role="status"`.
- Interactive controls use `:focus-visible` outlines with `--color-focus`.
- DOM order matches reading order. No positive `tabindex` exists.
- Transitions stop under `prefers-reduced-motion: reduce`.
- Layouts use fluid grids with `min-width: 0`, `overflow-wrap`, and one column below `30rem`.
- Target widths: mobile 360px, tablet 768px, desktop 1280px.

## UI quality gate

UI gate · static · payments checkout and wallet UI

- Contrast math: passed (declared token pairs from `modules/shared/docs/default-theme.md` pass WCAG AA in light and dark modes).
- Token use: passed (CSS uses shared variables only; no raw colors, fixed widths, `100vw`, or `transition: all`).
- Focus order in markup: passed (source order matches reading order; `:focus-visible` styles cover buttons, inputs, and radios).
- Reduced motion: passed (transitions stop under `prefers-reduced-motion: reduce`; no keyframes).
- Responsive rules: passed (fluid grid, `min-width: 0`, `overflow-wrap`, one column under `30rem`; pixel behavior still needs a live pass).
- Verdict: ship (static only; a live browser check remains open when a browser is available).
