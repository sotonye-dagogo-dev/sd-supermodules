import type { ReactNode } from "react";
import { AdSlot } from "./AdSlot.js";
import type { AdSlotProps } from "./types.js";

export function FeedPostAd(props: AdSlotProps): ReactNode {
  return <AdSlot placement="feed_post" {...props} />;
}
