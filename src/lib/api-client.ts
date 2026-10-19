import { ApiResponse } from "../../shared/types";

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
	const res = await fetch(path, {
		headers: { "Content-Type": "application/json" },
		credentials: "include", // Include cookies for auth
		...init,
	});

	return parseApiResponse<T>(path, res);
}

/**
 * POST a FormData body (file uploads) and parse the response with the same
 * guards as `api()`.
 *
 * Uploads cannot go through `api()` because it forces
 * `Content-Type: application/json`; FormData needs the browser to set the
 * multipart boundary itself. Before this helper each upload call site ran its
 * own `fetch` + bare `response.json()`, so a non-JSON reply (413 from an edge
 * proxy, 502, or a path that fell through to the SPA shell) surfaced as
 * "Unexpected end of JSON input" instead of the real status.
 */
export async function uploadFormData<T>(
	path: string,
	formData: FormData,
	{ signal }: { signal?: AbortSignal } = {},
): Promise<T> {
	// No Content-Type header on purpose — fetch derives the multipart boundary.
	const res = await fetch(path, {
		method: "POST",
		body: formData,
		credentials: "include",
		signal,
	});

	return parseApiResponse<T>(path, res);
}

async function parseApiResponse<T>(path: string, res: Response): Promise<T> {
	// Check if response is JSON before parsing
	const contentType = res.headers.get("content-type");
	if (!contentType || !contentType.includes("application/json")) {
		// Response is not JSON (e.g., "Internal Server Error" text)
		const text = await res.text();
		console.error(`[API Error] Non-JSON response from ${path}:`, {
			status: res.status,
			statusText: res.statusText,
			contentType,
			body: text.substring(0, 200), // Log first 200 chars
		});
		throw new Error(
			res.status >= 500
				? "Server error. Please try again later."
				: text || `Request failed with status ${res.status}`,
		);
	}

	let json: ApiResponse<T>;
	try {
		json = (await res.json()) as ApiResponse<T>;
	} catch (parseError) {
		console.error(`[API Error] Failed to parse JSON from ${path}:`, parseError);
		throw new Error("Server returned invalid response. Please try again.", {
			cause: parseError,
		});
	}

	if (!res.ok || !json.success || json.data === undefined) {
		throw new Error(json.error || "Request failed");
	}

	return json.data;
}
