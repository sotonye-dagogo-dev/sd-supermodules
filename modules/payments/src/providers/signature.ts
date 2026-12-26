import { Buffer } from "node:buffer";
import { timingSafeEqual } from "node:crypto";

/**
 * Compare two hex signatures without leaking their contents through timing.
 * Length and character checks run first because timingSafeEqual throws on
 * mismatched buffer lengths.
 */
export function timingSafeHexEqual(expectedHex: string, providedHex: string): boolean {
  const expected = expectedHex.toLowerCase();
  const provided = providedHex.trim().toLowerCase();
  if (expected.length === 0 || provided.length !== expected.length) {
    return false;
  }
  if (!/^[0-9a-f]+$/.test(provided)) {
    return false;
  }
  const expectedBuffer = Buffer.from(expected, "utf8");
  const providedBuffer = Buffer.from(provided, "utf8");
  return (
    expectedBuffer.length === providedBuffer.length &&
    timingSafeEqual(expectedBuffer, providedBuffer)
  );
}
