/**
 * Consent gate for third-party ad scripts. No network script may load before
 * the configured consent category is allowed.
 */

export interface ConsentSnapshot {
  readonly categories: Readonly<Record<string, boolean>>;
}

export interface ConsentAdapter {
  getSnapshot(): ConsentSnapshot;
  hasConsent(category: string): boolean;
  subscribe?(listener: () => void): () => void;
}

export type ConsentSource = ConsentSnapshot | (() => ConsentSnapshot);

function freezeSnapshot(categories: Record<string, boolean>): ConsentSnapshot {
  return Object.freeze({ categories: Object.freeze({ ...categories }) });
}

/**
 * Adapter for a category consent tool with named categories.
 */
export function createCategoryConsentAdapter(source: ConsentSource): ConsentAdapter {
  const read = (): ConsentSnapshot => {
    const value = typeof source === "function" ? source() : source;
    const copy: Record<string, boolean> = {};
    for (const [key, allowed] of Object.entries(value.categories)) {
      copy[key] = allowed === true;
    }
    return freezeSnapshot(copy);
  };
  return {
    getSnapshot: read,
    hasConsent(category: string) {
      return read().categories[category] === true;
    },
  };
}

export function createStaticConsentAdapter(categories: Record<string, boolean>): ConsentAdapter {
  return createCategoryConsentAdapter(freezeSnapshot(categories));
}

export interface ParsedCookie {
  readonly name: string;
  readonly value: string;
}

export function parseCookieHeader(cookieHeader: string): ParsedCookie[] {
  const cookies: ParsedCookie[] = [];
  for (const part of cookieHeader.split(";")) {
    const trimmed = part.trim();
    if (trimmed.length === 0) continue;
    const index = trimmed.indexOf("=");
    if (index <= 0) continue;
    const name = trimmed.slice(0, index).trim();
    const rawValue = trimmed.slice(index + 1).trim();
    let value = rawValue;
    try {
      value = decodeURIComponent(rawValue);
    } catch {
      value = rawValue;
    }
    cookies.push({ name, value });
  }
  return cookies;
}

export function readCookieValue(cookieHeader: string, name: string): string | undefined {
  return parseCookieHeader(cookieHeader).find((cookie) => cookie.name === name)?.value;
}

interface DocumentLike {
  cookie?: string;
}

/**
 * Adapter for the Along single-cookie banner pattern.
 * Along stores `cookieConsent=true` and has no category consent yet.
 */
export function createAlongCookieConsentAdapter(
  options: {
    readonly cookieName?: string;
    readonly category?: string;
    readonly getCookieHeader?: () => string | undefined;
  } = {},
): ConsentAdapter {
  const cookieName = options.cookieName ?? "cookieConsent";
  const category = options.category ?? "advertising";
  const readHeader = (): string => {
    if (options.getCookieHeader) {
      return options.getCookieHeader() ?? "";
    }
    const documentValue = (globalThis as { document?: DocumentLike }).document;
    return documentValue?.cookie ?? "";
  };
  const allowed = (): boolean => readCookieValue(readHeader(), cookieName) === "true";
  const snapshot = (): ConsentSnapshot => {
    const categories: Record<string, boolean> = {};
    categories[category] = allowed();
    return freezeSnapshot(categories);
  };
  return {
    getSnapshot: snapshot,
    hasConsent(requestedCategory: string) {
      return requestedCategory === category && allowed();
    },
  };
}

/**
 * Gate around third-party script loading. The gate refuses the action when
 * consent is missing and returns a typed reason.
 */
export function createConsentGate(adapter: ConsentAdapter, category: string) {
  return {
    isAllowed(): boolean {
      return adapter.hasConsent(category);
    },
    canLoadNetworkScript(): boolean {
      return adapter.hasConsent(category);
    },
    assertAllowed(action: string): void {
      if (!adapter.hasConsent(category)) {
        throw new Error(`Consent for ${category} is required before ${action}.`);
      }
    },
    async runIfConsented<T>(action: string, run: () => Promise<T> | T): Promise<T> {
      if (!adapter.hasConsent(category)) {
        throw new Error(`Consent for ${category} is required before ${action}.`);
      }
      return run();
    },
  };
}
