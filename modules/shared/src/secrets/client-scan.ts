/**
 * Scan client source text for server-only secret names and key formats.
 * This function is a rule helper. It does not read environment variables.
 */

export interface SecretFinding {
  readonly line: number;
  readonly column: number;
  readonly rule: string;
  readonly message: string;
}

const identifierRule =
  /\b(api[_-]?key|secret[_-]?key|private[_-]?key|webhook[_-]?secret|client[_-]?secret|access[_-]?token)\b/gi;
const formatRule = /\b(sk_(?:live|test)_[A-Za-z0-9]{4,}|whsec_[A-Za-z0-9]{4,})\b/g;

function collectMatches(
  source: string,
  pattern: RegExp,
  rule: string,
  message: string,
  findings: SecretFinding[],
): void {
  for (const match of source.matchAll(pattern)) {
    const index = match.index ?? 0;
    const before = source.slice(0, index);
    const line = before.split("\n").length;
    const lastNewline = before.lastIndexOf("\n");
    const column = index - lastNewline;
    findings.push({ line, column, rule, message });
  }
}

export function scanClientSource(source: string): SecretFinding[] {
  const findings: SecretFinding[] = [];
  collectMatches(
    source,
    identifierRule,
    "secret-name",
    "Server secret names must not appear in client code",
    findings,
  );
  collectMatches(
    source,
    formatRule,
    "secret-format",
    "Secret key format must not appear in client code",
    findings,
  );
  return findings.sort((left, right) => left.line - right.line || left.column - right.column);
}

export function isClientSecretSafe(source: string): boolean {
  return scanClientSource(source).length === 0;
}
