import { useCallback, useEffect, useRef, useState } from "react";
import { getBookBlob, subscribeOfflineBooks } from "@/lib/offline-books";
import { useOnline } from "@/hooks/use-online";

export type FreshnessState = "unknown" | "checking" | "fresh" | "stale";

interface UseOfflineBookFreshnessResult {
	state: FreshnessState;
	/** Server's Last-Modified timestamp (only set when state === 'stale') */
	serverUpdatedAt: string | null;
	/** Force a fresh check (e.g. on focus, or after dismissing a stale prompt). */
	recheck: () => void;
}

/**
 * Compares the cached book's stored `updatedAt` (Last-Modified at save time)
 * against the server's current Last-Modified header.
 *
 * Only fires when online + book is cached locally. HEAD request is cheap
 * (no body) and uses the same `/read` endpoint as the PDF fetch — same
 * cache headers, same auth, same Range support. We never block rendering on
 * this check; it surfaces a non-intrusive banner offering a refresh.
 */
export function useOfflineBookFreshness(
	slug: string | undefined,
): UseOfflineBookFreshnessResult {
	const [state, setState] = useState<FreshnessState>("unknown");
	const [serverUpdatedAt, setServerUpdatedAt] = useState<string | null>(null);
	const online = useOnline();
	const checkTokenRef = useRef(0);
	const activeScopeRef = useRef<{ slug: string | undefined; online: boolean } | null>(null);

	const performCheck = useCallback(async () => {
		if (!slug || !online || activeScopeRef.current?.slug !== slug || !activeScopeRef.current.online) return;
		const token = ++checkTokenRef.current;
		setState("checking");

		try {
			const cached = await getBookBlob(slug);
			if (token !== checkTokenRef.current) return;
			if (!cached) {
				setState("unknown");
				setServerUpdatedAt(null);
				return;
			}

			const response = await fetch(`/api/v1/books/${slug}/read`, {
				method: "HEAD",
				credentials: "include",
				cache: "no-store",
				headers: {
					"X-Dharma-Reader": "1",
					"X-Requested-With": "XMLHttpRequest",
				},
			});
			if (token !== checkTokenRef.current) return;
			if (!response.ok) {
				// Network or server error — leave state as 'unknown' so we don't
				// nag the user with a stale prompt based on incomplete info.
				setState("unknown");
				setServerUpdatedAt(null);
				return;
			}

			const lastModified = response.headers.get("Last-Modified");
			if (!lastModified) {
				setState("unknown");
				setServerUpdatedAt(null);
				return;
			}

			const cachedTime = parseDate(cached.updatedAt);
			const serverTime = parseDate(lastModified);

			if (cachedTime === null || serverTime === null) {
				// Couldn't parse one of the dates — fall back to string equality.
				if (cached.updatedAt === lastModified) {
					setState("fresh");
				} else {
					setState("unknown");
				}
				setServerUpdatedAt(null);
				return;
			}

			// Allow a small drift tolerance (5s). HTTP-date precision is seconds,
			// so server might round differently than client's ISO string.
			if (serverTime - cachedTime > 5_000) {
				setState("stale");
				setServerUpdatedAt(lastModified);
			} else {
				setState("fresh");
				setServerUpdatedAt(null);
			}
		} catch {
			if (token !== checkTokenRef.current) return;
			setState("unknown");
			setServerUpdatedAt(null);
		}
	}, [slug, online]);

	// Run the check on mount + when online state flips to true. Don't fire while
	// offline — HEAD will fail and pollute state.
	useEffect(() => {
		const checkToken = checkTokenRef;
		activeScopeRef.current = { slug, online };
		if (!slug || !online) {
			setState("unknown");
			setServerUpdatedAt(null);
		} else {
			void performCheck();
		}
		return () => {
			++checkToken.current;
			activeScopeRef.current = null;
		};
	}, [slug, online, performCheck]);

	// React to BroadcastChannel events: if this slug is re-saved (e.g. after
	// the user accepts the "perbarui" prompt), re-evaluate freshness. After a
	// successful re-save the cached updatedAt should match the server, so
	// state flips back to 'fresh'.
	useEffect(() => {
		if (!slug) return;
		return subscribeOfflineBooks((msg) => {
			if (msg.type === "cleared" || msg.slug === slug) {
				void performCheck();
			}
		});
	}, [slug, performCheck]);

	return { state, serverUpdatedAt, recheck: performCheck };
}

function parseDate(value: string | undefined | null): number | null {
	if (!value) return null;
	const normalized = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(value)
		? `${value.replace(" ", "T")}Z`
		: value;
	const t = Date.parse(normalized);
	return Number.isFinite(t) ? t : null;
}
