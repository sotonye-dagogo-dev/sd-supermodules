import type { AdTargeting } from "@sd-supermodules/shared";
import type { AdTargetingContext } from "./types.js";

function normalize(value: string): string {
  return value.trim().toLowerCase();
}

/**
 * Match an ad targeting rule against the slot targeting context.
 * Missing or empty rule lists match every context value.
 */
export function matchesTargeting(
  targeting: AdTargeting | undefined,
  context: AdTargetingContext,
): boolean {
  if (!targeting) return true;
  if (targeting.pages && targeting.pages.length > 0) {
    if (context.page === undefined) return false;
    const page = normalize(context.page);
    if (!targeting.pages.some((candidate) => normalize(candidate) === page)) return false;
  }
  if (targeting.categories && targeting.categories.length > 0) {
    const contextCategories = new Set((context.categories ?? []).map(normalize));
    if (contextCategories.size === 0) return false;
    const matched = targeting.categories.some((category) =>
      contextCategories.has(normalize(category)),
    );
    if (!matched) return false;
  }
  if (targeting.locales && targeting.locales.length > 0) {
    if (context.locale === undefined) return false;
    const locale = normalize(context.locale);
    if (!targeting.locales.some((candidate) => normalize(candidate) === locale)) return false;
  }
  return true;
}
