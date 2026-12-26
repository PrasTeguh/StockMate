const AUTH_BASE = "/api/auth";

export class AuthApiError extends Error {
  constructor(message, { status = 0, code = "AUTH_ERROR" } = {}) {
    super(message);
    this.name = "AuthApiError";
    this.status = status;
    this.code = code;
  }
}

async function send(path, payload, fetchImpl = fetch) {
  let response;
  try {
    response = await fetchImpl(`${AUTH_BASE}${path}`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(payload)
    });
  } catch {
    throw new AuthApiError("Tidak dapat terhubung. Periksa koneksi internet lalu coba lagi.", {
      code: "NETWORK_ERROR"
    });
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    // A malformed/non-JSON response is treated as an unsuccessful request below.
  }

  if (!response.ok) {
    const code = data?.code ?? data?.error?.code ?? "AUTH_REQUEST_FAILED";
    const safeMessages = {
      INVALID_EMAIL_OR_PASSWORD: "Email atau kata sandi salah.",
      EMAIL_NOT_VERIFIED: "Verifikasi email Anda sebelum masuk.",
      EMAIL_VERIFICATION_REQUIRED: "Verifikasi email Anda sebelum masuk.",
      USER_ALREADY_EXISTS: "Email sudah terdaftar. Silakan masuk."
    };
    const message = safeMessages[code] ??
      (response.status >= 500
        ? "Layanan autentikasi sedang bermasalah. Coba lagi nanti."
        : "Permintaan tidak dapat diproses. Periksa data Anda lalu coba lagi.");
    throw new AuthApiError(message, { status: response.status, code });
  }

  if (!data || typeof data !== "object") {
    throw new AuthApiError("Respons layanan tidak valid. Silakan coba lagi.", {
      status: response.status,
      code: "INVALID_RESPONSE"
    });
  }
  return data;
}

export function signInWithEmail({ email, password }, fetchImpl = fetch) {
  return send("/sign-in/email", { email: email.trim(), password }, fetchImpl);
}

export function signUpWithEmail({ name, email, password }, fetchImpl = fetch) {
  return send("/sign-up/email", { name: name.trim(), email: email.trim(), password }, fetchImpl);
}
