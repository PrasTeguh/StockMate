const MAX_SAFE = BigInt(Number.MAX_SAFE_INTEGER);
const UUID_TIMESTAMP_MAX = (1n << 48n) - 1n;

export function parseDecimalToUnits(
  value: string,
  scale: number,
  options: { allowNegative?: boolean } = {},
): number {
  if (!Number.isInteger(scale) || scale < 0 || scale > 6) {
    throw new RangeError("scale must be an integer between 0 and 6");
  }
  if (typeof value !== "string" || value.length === 0 || value.trim() !== value) {
    throw new TypeError("quantity must be a canonical decimal string");
  }

  const allowNegative = options.allowNegative === true;
  const negative = value.startsWith("-");
  if (negative && !allowNegative) throw new RangeError("negative quantity is not allowed");
  const unsigned = negative ? value.slice(1) : value;
  const match = /^(0|[1-9][0-9]*)(?:\.([0-9]*[1-9]))?$/.exec(unsigned);
  if (!match) throw new TypeError("quantity must use canonical decimal notation");

  const fraction = match[2] ?? "";
  if (fraction.length > scale) throw new RangeError("quantity exceeds item precision");
  const factor = 10n ** BigInt(scale);
  const whole = BigInt(match[1]);
  const fractional = fraction.length
    ? BigInt(fraction.padEnd(scale, "0"))
    : 0n;
  let units = whole * factor + fractional;
  if (negative) units = -units;
  if (units > MAX_SAFE || units < -MAX_SAFE) {
    throw new RangeError("quantity exceeds JavaScript safe integer range");
  }
  return Number(units);
}

export function parseIdrWholeRupiah(value: string): number {
  if (typeof value !== "string" || !/^(0|[1-9][0-9]*)$/.test(value)) {
    throw new TypeError("IDR price must be a canonical whole-rupiah integer string");
  }
  const amount = BigInt(value);
  if (amount > MAX_SAFE) throw new RangeError("IDR price exceeds JavaScript safe integer range");
  return Number(amount);
}

export function formatUnitsToDecimalString(units: number, scale: number): string {
  if (!Number.isSafeInteger(units)) throw new RangeError("units must be a safe integer");
  if (!Number.isInteger(scale) || scale < 0 || scale > 6) {
    throw new RangeError("scale must be an integer between 0 and 6");
  }
  const negative = units < 0;
  const absolute = BigInt(Math.abs(units));
  const factor = 10n ** BigInt(scale);
  const whole = absolute / factor;
  const fraction = scale ? (absolute % factor).toString().padStart(scale, "0").replace(/0+$/, "") : "";
  return `${negative ? "-" : ""}${whole.toString()}${fraction ? `.${fraction}` : ""}`;
}

export function createUuidV7(
  nowMs = Date.now(),
  cryptoSource: Crypto = globalThis.crypto,
): string {
  if (!Number.isSafeInteger(nowMs) || nowMs < 0 || BigInt(nowMs) > UUID_TIMESTAMP_MAX) {
    throw new RangeError("timestamp must fit the UUIDv7 48-bit millisecond field");
  }
  const bytes = new Uint8Array(16);
  cryptoSource.getRandomValues(bytes);
  let timestamp = BigInt(nowMs);
  for (let i = 5; i >= 0; i--) {
    bytes[i] = Number(timestamp & 0xffn);
    timestamp >>= 8n;
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x70;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function isUuidV7(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

export interface PushSecretEnvelope {
  format_version: 1;
  key_version: string;
  iv: string;
  ciphertext: string;
}

export type PushKeyring = Record<string, Uint8Array>;

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

export function decodeBase64Aes256Key(value: string): Uint8Array {
  if (!/^[A-Za-z0-9+/]{43}=$/.test(value)) throw new TypeError("AES-256-GCM key must be canonical base64");
  const bytes = fromBase64(value);
  if (bytes.byteLength !== 32) throw new RangeError("AES-256-GCM key must decode to 32 bytes");
  return bytes;
}

function fromBase64(value: string): Uint8Array {
  const binary = atob(value);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

async function importAesKey(rawKey: Uint8Array, cryptoSource: Crypto): Promise<CryptoKey> {
  if (rawKey.byteLength !== 32) throw new RangeError("AES-256-GCM key must be 32 bytes");
  return cryptoSource.subtle.importKey("raw", toArrayBuffer(rawKey), { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
}

export async function encryptPushSecret(
  plaintext: string,
  rawKey: Uint8Array,
  keyVersion: string,
  cryptoSource: Crypto = globalThis.crypto,
): Promise<PushSecretEnvelope> {
  if (!keyVersion || keyVersion.length > 64) throw new TypeError("invalid encryption key version");
  const key = await importAesKey(rawKey, cryptoSource);
  const iv = cryptoSource.getRandomValues(new Uint8Array(12));
  const ciphertext = await cryptoSource.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: new TextEncoder().encode(`1:${keyVersion}`) },
    key,
    new TextEncoder().encode(plaintext),
  );
  return {
    format_version: 1,
    key_version: keyVersion,
    iv: toBase64(iv),
    ciphertext: toBase64(new Uint8Array(ciphertext)),
  };
}

export async function decryptPushSecret(
  envelope: PushSecretEnvelope,
  keyring: PushKeyring,
  cryptoSource: Crypto = globalThis.crypto,
): Promise<string> {
  if (envelope.format_version !== 1) throw new TypeError("unsupported push-secret envelope version");
  const rawKey = keyring[envelope.key_version];
  if (!rawKey) throw new Error(`missing encryption key version: ${envelope.key_version}`);
  const key = await importAesKey(rawKey, cryptoSource);
  const plaintext = await cryptoSource.subtle.decrypt(
    { name: "AES-GCM", iv: toArrayBuffer(fromBase64(envelope.iv)), additionalData: toArrayBuffer(new TextEncoder().encode(`${envelope.format_version}:${envelope.key_version}`)) },
    key,
    toArrayBuffer(fromBase64(envelope.ciphertext)),
  );
  return new TextDecoder().decode(plaintext);
}

export async function rotatePushSecret(
  envelope: PushSecretEnvelope,
  keyring: PushKeyring,
  activeKeyVersion: string,
  cryptoSource: Crypto = globalThis.crypto,
): Promise<PushSecretEnvelope> {
  const activeKey = keyring[activeKeyVersion];
  if (!activeKey) throw new Error(`missing active encryption key version: ${activeKeyVersion}`);
  const plaintext = await decryptPushSecret(envelope, keyring, cryptoSource);
  return encryptPushSecret(plaintext, activeKey, activeKeyVersion, cryptoSource);
}
