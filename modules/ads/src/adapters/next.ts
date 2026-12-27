/**
 * Next.js App Router adapter for the framework-neutral ads HTTP handlers.
 * No Next.js package import is needed. The host exports the returned handlers.
 */

import type { AdFillResult, AdSlotDescriptor, AdTargetingContext } from "../types.js";
import type { FillEngine } from "../fill.js";
import {
  createAdsHttpHandlers,
  type AdsHttpHandlersOptions,
  type AdsHttpRequest,
  type AdsHttpResponse,
} from "../http.js";

export interface NextRouteContext {
  readonly params?:
    | Record<string, string | readonly string[] | undefined>
    | Promise<Record<string, string | readonly string[] | undefined>>;
}

export type NextRouteHandler = (request: Request, context?: NextRouteContext) => Promise<Response>;

function requestHeaders(request: Request): Record<string, string> {
  const headers: Record<string, string> = {};
  request.headers.forEach((value, key) => {
    headers[key] = value;
  });
  return headers;
}

export function toAdsHttpRequest(request: Request): AdsHttpRequest {
  const url = new URL(request.url);
  const query: Record<string, string> = {};
  url.searchParams.forEach((value, key) => {
    query[key] = value;
  });
  return {
    method: request.method,
    path: url.pathname,
    headers: requestHeaders(request),
    body: request,
    query,
  };
}

export function toWebResponse(response: AdsHttpResponse): Response {
  const headers = new Headers();
  for (const [key, value] of Object.entries(response.headers)) {
    headers.set(key, value);
  }
  return new Response(response.body, {
    status: response.statusCode,
    headers,
  });
}

export function toNextRouteHandler(
  handler: (request: AdsHttpRequest) => Promise<AdsHttpResponse>,
): NextRouteHandler {
  return async (request: Request) => {
    const response = await handler(toAdsHttpRequest(request));
    return toWebResponse(response);
  };
}

export function createNextAdsHandler(options: AdsHttpHandlersOptions): NextRouteHandler {
  const handlers = createAdsHttpHandlers(options);
  return toNextRouteHandler(handlers.handle);
}

/**
 * Server-side fill helper for Next.js server components and route handlers.
 */
export function createNextServerFill(
  fillEngine: FillEngine,
): (slot: AdSlotDescriptor, context?: AdTargetingContext) => Promise<AdFillResult> {
  return (slot, context) => fillEngine.fill(slot, context);
}
