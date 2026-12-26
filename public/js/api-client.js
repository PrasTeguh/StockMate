const API_BASE = "/api/v1";
const PATH_ORIGIN = "https://stockmate.invalid";

const SAFE_MESSAGES = {
  400: "Permintaan tidak dapat diproses. Periksa data Anda.",
  401: "Sesi Anda telah berakhir. Silakan masuk kembali.",
  403: "Anda tidak memiliki izin untuk melakukan tindakan ini.",
  404: "Data atau layanan yang diminta tidak ditemukan.",
  409: "Data berubah atau terjadi konflik. Muat ulang lalu coba lagi.",
  422: "Beberapa data belum valid. Periksa kembali masukan Anda.",
  429: "Terlalu banyak permintaan. Tunggu sebentar lalu coba lagi."
};

export class ApiError extends Error {
  constructor(message, { status = 0, code = "API_ERROR", retryable = false } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.retryable = retryable;
  }
}

function normalizePath(path) {
  if (typeof path !== "string" || !path.startsWith("/") ||
      path.startsWith("//") || path.includes("\\") || path.includes("#")) {
    throw new TypeError("API path must be a safe absolute path.");
  }

  // Reject traversal after decoding each segment, including repeatedly encoded dots.
  // Encoded separators are rejected because intermediaries may decode them differently.
  if (/%(?:2f|5c)/i.test(path)) {
    throw new TypeError("API path must be a safe absolute path.");
  }
  for (const rawSegment of path.split("?", 1)[0].split("/")) {
    let segment = rawSegment;
    for (let pass = 0; pass < 8; pass += 1) {
      try {
        const decoded = decodeURIComponent(segment);
        if (decoded === segment) break;
        segment = decoded;
        if (pass === 7) {
          throw new TypeError("API path must be a safe absolute path.");
        }
      } catch {
        throw new TypeError("API path must be a safe absolute path.");
      }
    }
    if (segment === "." || segment === ".." || segment.includes("/") || segment.includes("\\")) {
      throw new TypeError("API path must be a safe absolute path.");
    }
  }

  const resolved = new URL(`${API_BASE}${path}`, PATH_ORIGIN);
  if (resolved.origin !== PATH_ORIGIN ||
      !(resolved.pathname === API_BASE || resolved.pathname.startsWith(`${API_BASE}/`))) {
    throw new TypeError("API path must remain inside the versioned API.");
  }
  return `${resolved.pathname}${resolved.search}`;
}

function safeError(status) {
  if (status >= 500) return "Layanan sedang bermasalah. Coba lagi nanti.";
  return SAFE_MESSAGES[status] ?? "Permintaan tidak dapat diproses. Coba lagi.";
}

async function readJson(response, method) {
  if (method === "HEAD" || response.status === 204) return null;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("application/json")) {
    throw new ApiError("Respons layanan tidak valid. Silakan coba lagi.", {
      status: response.status,
      code: "INVALID_RESPONSE"
    });
  }
  try {
    return await response.json();
  } catch {
    throw new ApiError("Respons layanan tidak valid. Silakan coba lagi.", {
      status: response.status,
      code: "INVALID_RESPONSE"
    });
  }
}

/**
 * Sends one same-origin API request. No automatic retries or local data caching.
 * Retry safety is exposed to the caller; only GET/HEAD are marked retryable by default.
 */
export async function apiRequest(path, {
  method = "GET",
  body,
  headers = {},
  signal,
  idempotencyKey,
  fetchImpl = fetch,
  onUnauthorized
} = {}) {
  const url = normalizePath(path);
  const verb = String(method).toUpperCase();
  const requestHeaders = new Headers(headers);
  if (!requestHeaders.has("Accept")) requestHeaders.set("Accept", "application/json");
  const options = {
    method: verb,
    credentials: "include",
    cache: "no-store",
    redirect: "error",
    headers: requestHeaders,
    signal
  };

  if (body !== undefined) {
    requestHeaders.set("Content-Type", "application/json");
    options.body = JSON.stringify(body);
  }
  if (idempotencyKey) requestHeaders.set("Idempotency-Key", idempotencyKey);

  let response;
  try {
    response = await fetchImpl(url, options);
  } catch (error) {
    if (error?.name === "AbortError") throw error;
    throw new ApiError("Tidak dapat terhubung. Periksa koneksi internet lalu coba lagi.", {
      code: "NETWORK_ERROR",
      retryable: verb === "GET" || verb === "HEAD"
    });
  }

  let data;
  try {
    data = await readJson(response, verb);
  } catch (error) {
    if (response.ok) throw error;
    data = null;
  }

  if (!response.ok) {
    const code = typeof data?.error?.code === "string" ? data.error.code : `HTTP_${response.status}`;
    const error = new ApiError(safeError(response.status), {
      status: response.status,
      code,
      retryable: response.status >= 500 && (verb === "GET" || verb === "HEAD")
    });
    if (response.status === 401) onUnauthorized?.(error);
    throw error;
  }

  return data;
}
