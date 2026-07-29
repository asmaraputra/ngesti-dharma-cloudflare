/**
 * Value accepted by `D1PreparedStatement.bind`. The installed
 * `@cloudflare/workers-types` does not export a `D1BindValue` alias (its `bind`
 * signature is `unknown[]`), so the contract is spelled out here rather than
 * widened to `unknown`, which would let an object through.
 */
export type D1BindValue = string | number | boolean | null | ArrayBuffer;

export interface PaginationOptions {
	defaultLimit: number;
	maxLimit: number;
}

export interface Pagination {
	page: number;
	limit: number;
	offset: number;
}

/**
 * Single clamp for every paginated list route: page >= 1, 1 <= limit <= maxLimit,
 * unparsable input falls back to the route default.
 */
export function resolvePagination(
	raw: { page?: string | null; limit?: string | null },
	options: PaginationOptions,
): Pagination {
	const page = Math.max(Number.parseInt(raw.page ?? "", 10) || 1, 1);
	const parsedLimit =
		Number.parseInt(raw.limit ?? "", 10) || options.defaultLimit;
	const limit = Math.min(Math.max(parsedLimit, 1), options.maxLimit);
	return { page, limit, offset: (page - 1) * limit };
}

export interface UpdateSet {
	/** Assignment list including the `updated_at` bump, e.g. "title = ?, updated_at = CURRENT_TIMESTAMP". */
	assignments: string;
	values: D1BindValue[];
}

/**
 * Build the SET clause of a dynamic UPDATE from a patch object.
 * Keys are hard-coded column names from the calling store (never request input);
 * every value is bound, never interpolated. Returns null when the patch touches
 * no column, so callers can short-circuit to "nothing to update".
 */
export function buildUpdateSet(
	patch: Record<string, D1BindValue | undefined>,
): UpdateSet | null {
	const assignments: string[] = [];
	const values: D1BindValue[] = [];

	for (const [column, value] of Object.entries(patch)) {
		if (value === undefined) continue;
		assignments.push(`${column} = ?`);
		values.push(value);
	}

	if (assignments.length === 0) return null;

	assignments.push("updated_at = CURRENT_TIMESTAMP");
	return { assignments: assignments.join(", "), values };
}
