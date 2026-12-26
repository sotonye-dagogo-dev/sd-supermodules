/**
 * Next.js App Router adapter for the framework-neutral payments HTTP handlers.
 * No Next.js package import is needed. The host exports the returned handlers.
 */

import { createPaymentsHttpHandlers, type PaymentsHttpHandlersOptions } from "../http.js";
import type { PaymentsHttpRequest, PaymentsHttpResponse } from "../http.js";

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

export function toPaymentsHttpRequest(request: Request): PaymentsHttpRequest {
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

export function toWebResponse(response: PaymentsHttpResponse): Response {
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
  handler: (request: PaymentsHttpRequest) => Promise<PaymentsHttpResponse>,
): NextRouteHandler {
  return async (request: Request) => {
    const response = await handler(toPaymentsHttpRequest(request));
    return toWebResponse(response);
  };
}

export function createNextPaymentsHandler(options: PaymentsHttpHandlersOptions): NextRouteHandler {
  const handlers = createPaymentsHttpHandlers(options);
  return toNextRouteHandler(handlers.handle);
}
