import type { ReactNode } from "react";
import { AdSlot } from "./AdSlot.js";
import type { AdSlotProps } from "./types.js";

export function GalleryCardAd(props: AdSlotProps): ReactNode {
  return <AdSlot placement="gallery_card" {...props} />;
}
