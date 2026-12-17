export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || '/api/v1';

export class ApiError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
    public readonly requestId?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

const REFRESH_KEY = 'merp_refresh_token_v1';

let inMemoryAccessToken: string | null = null;
let refreshInFlight: Promise<boolean> | null = null;

export const tokenStore = {
  getAccessToken(): string | null {
    return inMemoryAccessToken;
  },
  setTokens(accessToken: string, refreshToken?: string): void {
    inMemoryAccessToken = accessToken;
    if (refreshToken && typeof window !== 'undefined') {
      try {
        window.sessionStorage.setItem(REFRESH_KEY, refreshToken);
      } catch {
        // ignore storage restrictions
      }
    }
  },
  getRefreshToken(): string | null {
    if (typeof window === 'undefined') return null;
    try {
      return window.sessionStorage.getItem(REFRESH_KEY);
    } catch {
      return null;
    }
  },
  clear(): void {
    inMemoryAccessToken = null;
    if (typeof window !== 'undefined') {
      try {
        window.sessionStorage.removeItem(REFRESH_KEY);
      } catch {
        // ignore
      }
    }
  },
};

export async function tryRefreshTokens(): Promise<boolean> {
  if (refreshInFlight) return refreshInFlight;
  const refreshToken = tokenStore.getRefreshToken();
  if (!refreshToken) return false;

  refreshInFlight = (async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      });
      if (!res.ok) {
        tokenStore.clear();
        return false;
      }
      const data = (await res.json()) as { accessToken: string; refreshToken: string };
      tokenStore.setTokens(data.accessToken, data.refreshToken);
      return true;
    } catch {
      tokenStore.clear();
      return false;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { skipAuth?: boolean } = {},
): Promise<T> {
  const { skipAuth, headers, ...rest } = options;
  const reqHeaders = new Headers(headers);
  const method = (rest.method || 'GET').toUpperCase();
  if (!reqHeaders.has('Content-Type') && rest.body && typeof rest.body === 'string') {
    reqHeaders.set('Content-Type', 'application/json');
  }
  if ((method === 'POST' || method === 'PATCH') && !reqHeaders.has('Idempotency-Key') && typeof crypto !== 'undefined' && crypto.randomUUID) {
    reqHeaders.set('Idempotency-Key', crypto.randomUUID());
  }

  if (!skipAuth && inMemoryAccessToken) {
    reqHeaders.set('Authorization', `Bearer ${inMemoryAccessToken}`);
  }

  let res = await fetch(`${API_BASE_URL}${path}`, { ...rest, headers: reqHeaders });

  if (res.status === 401 && !skipAuth) {
    const refreshed = await tryRefreshTokens();
    if (refreshed && inMemoryAccessToken) {
      reqHeaders.set('Authorization', `Bearer ${inMemoryAccessToken}`);
      res = await fetch(`${API_BASE_URL}${path}`, { ...rest, headers: reqHeaders });
    }
  }

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    let requestId: string | undefined = res.headers.get('x-request-id') ?? undefined;
    try {
      const errBody = (await res.json()) as { message?: string | string[]; requestId?: string };
      if (Array.isArray(errBody.message)) message = errBody.message.join(', ');
      else if (errBody.message) message = errBody.message;
      if (errBody.requestId) requestId = errBody.requestId;
    } catch {
      // non-JSON error body
    }
    throw new ApiError(res.status, message, requestId);
  }

  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

/** Direct-to-S3 presigned PUT upload with real XHR progress reporting. */
export function uploadToPresignedUrl(
  uploadUrl: string,
  file: File,
  onProgress?: (pct: number) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', uploadUrl);
    xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream');
    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && onProgress) {
        onProgress(Math.round((evt.loaded / evt.total) * 100));
      }
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve();
      else reject(new Error(`S3 upload failed with HTTP ${xhr.status}`));
    };
    xhr.onerror = () => reject(new Error('Network error during S3 upload'));
    xhr.send(file);
  });
}
