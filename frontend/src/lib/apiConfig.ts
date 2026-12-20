export interface ViteApiEnv {
  VITE_API_BASE_URL?: string;
  VITE_API_URL?: string;
}

/**
 * Resolves the backend API base URL for browser requests.
 * Supports both VITE_API_BASE_URL and VITE_API_URL, trimming whitespace
 * and trailing slashes so paths like `${API_BASE_URL}/api/...` always align.
 * Returns "" in local dev so Vite's /api proxy handles requests.
 */
export function resolveApiBaseUrl(env?: ViteApiEnv): string {
  const source =
    env ??
    (
      import.meta as { env?: ViteApiEnv }
    ).env;
  const configured =
    source?.VITE_API_BASE_URL?.trim() || source?.VITE_API_URL?.trim() || "";
  return configured.replace(/\/+$/, "");
}

export const API_BASE_URL = resolveApiBaseUrl();
