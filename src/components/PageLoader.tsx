export function PageLoader() {
	return (
		<div
			className="flex min-h-screen items-center justify-center"
			role="status"
			aria-live="polite"
		>
			<span className="sr-only">Memuat halaman…</span>
			<div
				className="h-12 w-12 animate-spin rounded-full border-b-2 border-t-2 border-brand-accent"
				aria-hidden="true"
			/>
		</div>
	);
}
