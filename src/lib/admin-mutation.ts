import {
	useMutation,
	useQueryClient,
	type QueryKey,
	type UseMutationResult,
} from "@tanstack/react-query";
import { toast } from "@/components/ui/goey-toaster";

interface AdminMutationOptions<TData, TVars> {
	/** The request itself. Throw to fail. */
	run: (vars: TVars) => Promise<TData>;
	/**
	 * Query key prefixes to invalidate on success. Pass every resource the
	 * mutation can change, so a list never renders a row the server dropped.
	 */
	invalidates: QueryKey[];
	/** Success toast. A function receives the result and the variables. */
	success: string | ((data: TData, vars: TVars) => string);
	/**
	 * Error toast. Defaults to the thrown Error's message, which is what the
	 * worker put in the response envelope.
	 */
	error?: string | ((err: unknown, vars: TVars) => string);
	/** Runs after invalidation, e.g. closing a dialog or navigating away. */
	onDone?: (data: TData, vars: TVars) => void;
}

export function resolveErrorMessage(err: unknown, fallback: string): string {
	return err instanceof Error && err.message ? err.message : fallback;
}

/**
 * One seam for admin writes: run the request, toast the outcome, invalidate
 * every affected resource. Invalidation is a property of the mutation, not of
 * the page that happens to call it, so a new caller cannot forget it.
 */
export function useAdminMutation<TData = unknown, TVars = void>({
	run,
	invalidates,
	success,
	error,
	onDone,
}: AdminMutationOptions<TData, TVars>): UseMutationResult<TData, unknown, TVars> {
	const queryClient = useQueryClient();

	return useMutation<TData, unknown, TVars>({
		mutationFn: run,
		onSuccess: (data, vars) => {
			toast.success(typeof success === "function" ? success(data, vars) : success);
			for (const queryKey of invalidates) {
				void queryClient.invalidateQueries({ queryKey });
			}
			onDone?.(data, vars);
		},
		onError: (err, vars) => {
			if (typeof error === "function") {
				toast.error(error(err, vars));
				return;
			}
			toast.error(resolveErrorMessage(err, error ?? "Terjadi kesalahan."));
		},
	});
}
