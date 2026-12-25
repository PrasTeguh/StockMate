import { describe, expect, it } from "vitest";
import {
  createUuidV7,
  decodeBase64Aes256Key,
  decryptPushSecret,
  encryptPushSecret,
  formatUnitsToDecimalString,
  isUuidV7,
  parseDecimalToUnits,
  parseIdrWholeRupiah,
  rotatePushSecret,
} from "../../src/database/value-contracts";

describe("exact quantity and money contracts", () => {
  it("parses decimal quantities without floating-point arithmetic", () => {
    expect(parseDecimalToUnits("12.34", 2)).toBe(1234);
    expect(parseDecimalToUnits("0.000001", 6)).toBe(1);
    expect(parseDecimalToUnits("12", 3)).toBe(12000);
    expect(parseDecimalToUnits("-1.25", 2, { allowNegative: true })).toBe(-125);
    expect(formatUnitsToDecimalString(1200, 2)).toBe("12");
    expect(formatUnitsToDecimalString(1234, 2)).toBe("12.34");
  });

  it("rejects noncanonical, over-precision, negative, and unsafe quantities", () => {
    for (const value of ["", " 1", "01", "+1", "1e2", "1.0", "1.2300", "NaN"]) {
      expect(() => parseDecimalToUnits(value, 4)).toThrow();
    }
    expect(() => parseDecimalToUnits("1.234", 2)).toThrow();
    expect(() => parseDecimalToUnits("-1", 0)).toThrow();
    expect(() => parseDecimalToUnits("9007199254740992", 0)).toThrow();
    expect(() => parseDecimalToUnits("1", 7)).toThrow();
  });

  it("accepts only safe whole-rupiah IDR values", () => {
    expect(parseIdrWholeRupiah("0")).toBe(0);
    expect(parseIdrWholeRupiah("125000")).toBe(125000);
    for (const value of ["01", "1.5", "-1", "1e3", " 10", "9007199254740992"]) {
      expect(() => parseIdrWholeRupiah(value)).toThrow();
    }
  });
});

describe("UUIDv7 contract", () => {
  it("embeds the millisecond timestamp and RFC version/variant bits", () => {
    const id = createUuidV7(1_798_200_000_123);
    expect(isUuidV7(id)).toBe(true);
    expect(id.replaceAll("-", "").slice(0, 12)).toBe("01a2ad127e7b");
  });

  it("rejects timestamps outside the UUIDv7 field", () => {
    expect(() => createUuidV7(-1)).toThrow();
    expect(() => createUuidV7(Number.MAX_SAFE_INTEGER)).toThrow();
  });
});

describe("AES-256-GCM push-secret envelope and rotation", () => {
  it("encrypts, decrypts, and re-encrypts using an active key version", async () => {
    const v1 = crypto.getRandomValues(new Uint8Array(32));
    const v2 = crypto.getRandomValues(new Uint8Array(32));
    const keyring = { v1, v2 };
    expect(decodeBase64Aes256Key(btoa(String.fromCharCode(...v1)))).toEqual(v1);
    const original = await encryptPushSecret("https://push.example/secret", v1, "v1");
    expect(original.key_version).toBe("v1");
    expect(await decryptPushSecret(original, keyring)).toBe("https://push.example/secret");

    const rotated = await rotatePushSecret(original, keyring, "v2");
    expect(rotated.key_version).toBe("v2");
    expect(rotated.iv).not.toBe(original.iv);
    expect(await decryptPushSecret(rotated, keyring)).toBe("https://push.example/secret");
  });

  it("rejects missing keys, invalid key length, and tampered ciphertext", async () => {
    const key = crypto.getRandomValues(new Uint8Array(32));
    const envelope = await encryptPushSecret("secret", key, "v1");
    await expect(decryptPushSecret(envelope, {})).rejects.toThrow(/missing encryption key/);
    await expect(encryptPushSecret("secret", new Uint8Array(16), "v1")).rejects.toThrow(/32 bytes/);
    const tampered = { ...envelope, ciphertext: envelope.ciphertext.slice(0, -4) + "AAAA" };
    await expect(decryptPushSecret(tampered, { v1: key })).rejects.toThrow();
    await expect(decryptPushSecret({ ...envelope, key_version: "v2" }, { v2: key })).rejects.toThrow();
    expect(() => decodeBase64Aes256Key("not-a-key")).toThrow();
  });
});
