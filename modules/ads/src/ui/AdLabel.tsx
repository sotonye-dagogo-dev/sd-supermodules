import type { ReactNode } from "react";
import { DEFAULT_AD_LABEL } from "./types.js";

export interface AdLabelProps {
  readonly text?: string;
}

/**
 * Clear Sponsored label for native and house ads. The text comes from config
 * when supplied so hosts can translate it.
 */
export function AdLabel(props: AdLabelProps): ReactNode {
  const text =
    props.text !== undefined && props.text.trim().length > 0 ? props.text : DEFAULT_AD_LABEL;
  return <span className="ads-label">{text}</span>;
}
