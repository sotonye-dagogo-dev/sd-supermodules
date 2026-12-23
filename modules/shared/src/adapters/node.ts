import { createMemoryStorage } from "../storage/memory.js";
import type { StorageAdapter } from "../storage/interfaces.js";

/**
 * Node runtime adapter. It uses in-memory repositories for tests and local use.
 * Hosts replace it with their own storage implementation.
 */
export function createNodeAdapter(): StorageAdapter {
  return createMemoryStorage();
}
