/**
 * Base URL for the API.
 *
 * NEXT_PUBLIC_* values are inlined at BUILD time. If this is missing in a
 * production build the app silently falls back to localhost, which in a browser
 * means every request goes to the user's own machine — the classic "frontend is
 * deployed but the backend is not wired up" symptom. Detect it loudly instead.
 */
const configuredApiUrl = process.env.NEXT_PUBLIC_API_URL;

export const API_URL = (configuredApiUrl ?? "http://localhost:5000/api").replace(
  /\/+$/,
  "",
);

/** False when a production build was shipped without NEXT_PUBLIC_API_URL. */
export const API_URL_CONFIGURED =
  Boolean(configuredApiUrl) && !configuredApiUrl?.includes("localhost");

if (typeof window !== "undefined" && !API_URL_CONFIGURED && process.env.NODE_ENV === "production") {
  console.error(
    "[api] NEXT_PUBLIC_API_URL is not set for this deployment. The app will call " +
      `${API_URL}, which is unreachable from a browser. Set NEXT_PUBLIC_API_URL to ` +
      "your backend URL (for example https://your-api.vercel.app/api) and redeploy the frontend.",
  );
}

const TOKEN_KEY = "lms_token";

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (typeof window === "undefined") return;
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const token = getStoredToken();
  const isFormData =
    typeof FormData !== "undefined" && options.body instanceof FormData;
  const headers: Record<string, string> = {
    ...(isFormData ? {} : { "Content-Type": "application/json" }),
    ...(options.headers as Record<string, string> | undefined),
  };

  if (token && !headers.Authorization) {
    headers.Authorization = `Bearer ${token}`;
  }

  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, { ...options, headers });
  } catch {
    throw new Error("Network error — could not reach the API");
  }

  if (res.status === 204) {
    return undefined as T;
  }

  const body = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) {
    throw new ApiError(res.status, body.error ?? `Request failed (${res.status})`);
  }

  return body as T;
}
