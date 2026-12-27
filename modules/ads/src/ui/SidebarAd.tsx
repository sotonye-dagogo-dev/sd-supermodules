import type { ReactNode } from "react";
import { AdSlot } from "./AdSlot.js";
import type { AdSlotProps } from "./types.js";

export function SidebarAd(props: AdSlotProps): ReactNode {
  return <AdSlot placement="sidebar" {...props} />;
}
