import type { AdCandidate, AdPlacementType, AdSizeHints, AdSlotState } from "../types.js";

export { AD_PLACEMENT_TYPES } from "../types.js";
export type { AdCandidate, AdPlacementType, AdSizeHints, AdSlotState };

export interface AdSlotProps {
  readonly ad?: AdCandidate | null;
  readonly state?: AdSlotState;
  readonly label?: string;
  readonly sizeHints?: AdSizeHints;
  readonly onClick?: (ad: AdCandidate) => void;
  readonly className?: string;
}

export type AdPlacementComponentProps = AdSlotProps;

export const DEFAULT_AD_LABEL = "Sponsored";
