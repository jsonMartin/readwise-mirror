/**
 * The unit runner aliases the bare `obsidian` specifier to
 * `tests/mocks/obsidian.ts` when it bundles, so tests can import that mock's
 * test-only helpers. TypeScript knows nothing about the alias: it resolves the
 * real package, whose typings have no `__` helpers, and reports every such
 * import as missing.
 *
 * Declare them here so the test files typecheck against what they actually run.
 * The runtime behaviour still lives in the mock; this file adds no code.
 */
import type { RequestUrlParam, RequestUrlResponse } from "obsidian";

declare module "obsidian" {
	export interface CapturedNotice {
		message: string;
		timeout?: number;
	}

	type TestRequestUrlHandler = (
		options: RequestUrlParam,
	) => RequestUrlResponse | Promise<RequestUrlResponse>;

	/** Register a requestUrl handler whose predicate matches the request URL. */
	export function __registerRequestUrlHandler(
		predicate: (url: string) => boolean,
		handler: TestRequestUrlHandler,
	): void;

	/** Catch-all handler consulted only when no explicit handler matches. */
	export function __setDefaultRequestUrlHandler(handler: TestRequestUrlHandler): void;

	/** Remove all requestUrl handlers. */
	export function __resetRequestUrl(): void;

	/** Build a synthetic RequestUrlResponse. */
	export function __makeResponse(
		status: number,
		body: string | object,
		headers?: Record<string, string>,
	): RequestUrlResponse;

	/** Every Notice raised since the last reset. */
	export const __notices: CapturedNotice[];

	export function __resetNotices(): void;

	/** True when a captured Notice contains `needle`. */
	export function __hasNotice(needle: string): boolean;

	export function __setApiVersion(version: string): void;
}
