"use client";

import type { CSSProperties, ReactNode } from "react";
import type { AdCandidate, AdPlacementType, AdSizeHints, AdSlotState } from "../types.js";
import { AdLabel } from "./AdLabel.js";
import { DEFAULT_AD_LABEL } from "./types.js";

export interface AdSlotComponentProps {
  readonly placement: AdPlacementType;
  readonly ad?: AdCandidate | null;
  readonly state?: AdSlotState;
  readonly label?: string;
  readonly sizeHints?: AdSizeHints;
  readonly onClick?: (ad: AdCandidate) => void;
  readonly className?: string;
}

function reservedStyle(hints: AdSizeHints): CSSProperties {
  const style: CSSProperties = {};
  const minHeight = hints.minHeight ?? hints.height;
  if (minHeight !== undefined) {
    style.minHeight = `${minHeight}px`;
  }
  if (hints.aspectRatio !== undefined) {
    style.aspectRatio = hints.aspectRatio.replace(":", " / ");
  }
  if (hints.width !== undefined) {
    style.maxWidth = `${hints.width}px`;
  }
  return style;
}

function resolveState(ad: AdCandidate | null, state: AdSlotState | undefined): AdSlotState {
  if (state === undefined) {
    return ad ? "filled" : "empty";
  }
  if (state === "filled" && !ad) {
    return "empty";
  }
  return state;
}

function NetworkPlaceholder(props: {
  readonly ad: AdCandidate;
  readonly label: string;
}): ReactNode {
  return (
    <div
      className="ads-network"
      data-ad-network="true"
      data-provider={props.ad.provider}
      aria-label={`${props.label} advertisement`}
    >
      <span className="ads-network-reserve" aria-hidden="true" />
    </div>
  );
}

function CreativeBody(props: { readonly ad: AdCandidate; readonly label: string }): ReactNode {
  const creative = props.ad.creative;
  if (!creative) {
    return null;
  }
  const altText = creative.altText ?? creative.headline ?? creative.body ?? props.label;
  return (
    <span className="ads-creative">
      {creative.type === "image" && creative.url ? (
        <img
          className="ads-image"
          src={creative.url}
          alt={altText}
          loading="lazy"
          decoding="async"
        />
      ) : null}
      {creative.headline ? <span className="ads-headline">{creative.headline}</span> : null}
      {creative.body ? <span className="ads-body">{creative.body}</span> : null}
    </span>
  );
}

/**
 * Host-neutral native ad slot renderer. Every placement reserves space from
 * the slot size hints, shows a clear Sponsored label, and never injects
 * third-party network code.
 */
export function AdSlot(props: AdSlotComponentProps): ReactNode {
  const ad = props.ad ?? null;
  const state = resolveState(ad, props.state);
  const hints = props.sizeHints ?? ad?.reservedSize ?? {};
  const labelText =
    props.label !== undefined && props.label.trim().length > 0
      ? props.label
      : ad?.label !== undefined && ad.label.trim().length > 0
        ? ad.label
        : DEFAULT_AD_LABEL;
  const className = [
    "ads-slot",
    `ads-slot--${props.placement}`,
    state === "filled" ? "ads-slot--filled" : null,
    props.className ?? null,
  ]
    .filter((value): value is string => value !== null)
    .join(" ");
  const style = reservedStyle(hints);

  return (
    <section
      className={className}
      data-ad-placement={props.placement}
      data-ad-state={state}
      data-provider={ad?.provider}
      data-ad-slot={ad?.slotId}
      aria-busy={state === "loading"}
      aria-live="polite"
      style={style}
    >
      {state === "loading" ? (
        <p className="ads-placeholder" role="status">
          Loading ad
        </p>
      ) : null}
      {state === "failed" ? (
        <p className="ads-placeholder" role="status">
          Advertisement unavailable
        </p>
      ) : null}
      {state === "empty" ? <span className="ads-empty" aria-hidden="true" /> : null}
      {state === "filled" && ad ? (
        <>
          <AdLabel text={labelText} />
          {ad.network || ad.script ? (
            <NetworkPlaceholder ad={ad} label={labelText} />
          ) : ad.targetUrl ? (
            <a
              className="ads-link"
              href={ad.targetUrl}
              rel="sponsored noopener noreferrer"
              target="_blank"
              onClick={() => props.onClick?.(ad)}
            >
              <CreativeBody ad={ad} label={labelText} />
            </a>
          ) : (
            <div className="ads-link ads-link--static">
              <CreativeBody ad={ad} label={labelText} />
            </div>
          )}
        </>
      ) : null}
    </section>
  );
}
