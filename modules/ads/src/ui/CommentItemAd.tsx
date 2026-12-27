import type { ReactNode } from "react";
import { AdSlot } from "./AdSlot.js";
import type { AdSlotProps } from "./types.js";

export function CommentItemAd(props: AdSlotProps): ReactNode {
  return <AdSlot placement="comment_item" {...props} />;
}
