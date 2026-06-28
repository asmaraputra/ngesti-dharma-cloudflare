import { useRouteError, isRouteErrorResponse } from "react-router-dom";
import { useEffect } from "react";
import { errorReporter } from "@/lib/error-reporter";
import { ErrorFallback } from "./ErrorFallback";

export function RouteErrorBoundary() {
	const error = useRouteError();

	useEffect(() => {
		// Report the route error
		if (error) {
			let errorMessage: string;
			let errorStack = "";

			if (isRouteErrorResponse(error)) {
				errorMessage = `Route Error ${error.status}: ${error.statusText}`;
				if (error.data) {
					errorMessage += ` - ${JSON.stringify(error.data)}`;
				}
			} else if (error instanceof Error) {
				errorMessage = error.message;
				errorStack = error.stack || "";
			} else if (typeof error === "string") {
				errorMessage = error;
			} else {
				errorMessage = JSON.stringify(error);
			}

			errorReporter.report({
				message: errorMessage,
				stack: errorStack,
				url: window.location.href,
				timestamp: new Date().toISOString(),
				source: "react-router",
				error: error,
				level: "error",
			});
		}
	}, [error]);

	// Render error UI using shared ErrorFallback component
	if (isRouteErrorResponse(error)) {
		return (
			<ErrorFallback
				title={`${error.status} ${error.statusText}`}
				message="Maaf, terjadi kesalahan saat memuat halaman ini."
				error={
					error.data ? { message: JSON.stringify(error.data, null, 2) } : error
				}
				statusMessage="Kesalahan navigasi terdeteksi"
			/>
		);
	}

	return (
		<ErrorFallback
			title="Kesalahan Tidak Terduga"
			message="Terjadi kesalahan tak terduga saat memuat halaman ini."
			error={error}
			statusMessage="Kesalahan routing terdeteksi"
		/>
	);
}
