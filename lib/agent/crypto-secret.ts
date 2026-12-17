import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { resolveAuthSecret } from "./auth";

function encryptionKey(): Buffer {
  // Must match session/password secret derivation so hosted apps stay consistent when AUTH_SECRET is unset.
  return createHash("sha256").update(`oauth:${resolveAuthSecret()}`).digest();
}

/** Encrypt a secret for oauth_tokens storage. Never log plaintext. */
export function encryptSecret(plaintext: string): { ciphertext: string; iv: string; authTag: string } {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  return {
    ciphertext: encrypted.toString("base64"),
    iv: iv.toString("base64"),
    authTag: cipher.getAuthTag().toString("base64"),
  };
}

export function decryptSecret(input: { ciphertext: string; iv: string; authTag: string }): string {
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), Buffer.from(input.iv, "base64"));
  decipher.setAuthTag(Buffer.from(input.authTag, "base64"));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(input.ciphertext, "base64")),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}
