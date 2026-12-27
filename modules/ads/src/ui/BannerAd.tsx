import type { ReactNode } from "react";
import { AdSlot } from "./AdSlot.js";
import type { AdSlotProps } from "./types.js";

export function BannerAd(props: AdSlotProps): ReactNode {
  return <AdSlot placement="banner" {...props} />;
}
