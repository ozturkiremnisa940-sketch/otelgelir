import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "node:crypto";
import type { EncryptedEnvelope } from "@/domain/security/types";

export interface ManagedSecretMaterial {
  readonly keyAlias: string;
  readonly version: number;
  readonly rawSecret: string;
  readonly status: "ACTIVE" | "ROTATED" | "REVOKED";
  readonly createdAtUtc: string;
}

/**
 * Veriyi AES-256-GCM ile beklemede (at-rest) şifreler.
 */
export function encryptAtRest(
  plaintext: string,
  masterKey: string,
  keyAlias: string,
  keyVersion: number
): EncryptedEnvelope {
  const salt = `${keyAlias}:v${keyVersion}`;
  const key = scryptSync(masterKey, salt, 32);
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return {
    keyAlias,
    keyVersion,
    algorithm: "AES-256-GCM",
    ivBase64: iv.toString("base64"),
    authTagBase64: authTag.toString("base64"),
    ciphertextBase64: ciphertext.toString("base64")
  };
}

/**
 * AES-256-GCM zarfını verilen anahtar sürümüyle çözer.
 */
export function decryptAtRest(envelope: EncryptedEnvelope, masterKey: string): string {
  const salt = `${envelope.keyAlias}:v${envelope.keyVersion}`;
  const key = scryptSync(masterKey, salt, 32);
  const iv = Buffer.from(envelope.ivBase64, "base64");
  const authTag = Buffer.from(envelope.authTagBase64, "base64");
  const ciphertext = Buffer.from(envelope.ciphertextBase64, "base64");

  const decipher = createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(authTag);
  const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return plaintext.toString("utf8");
}

/**
 * Secrets yöneticisi ve sıfır kesintili anahtar döndürme (key rotation) deposu.
 */
export class InMemorySecretsManager {
  private readonly keys = new Map<string, ManagedSecretMaterial[]>();

  registerInitialKey(keyAlias: string, rawSecret: string, nowUtc: string): ManagedSecretMaterial {
    const list = this.keys.get(keyAlias) ?? [];
    if (list.length > 0) {
      return list[list.length - 1]!;
    }
    const material: ManagedSecretMaterial = {
      keyAlias,
      version: 1,
      rawSecret,
      status: "ACTIVE",
      createdAtUtc: nowUtc
    };
    this.keys.set(keyAlias, [material]);
    return material;
  }

  getActiveKey(keyAlias: string): ManagedSecretMaterial {
    const list = this.keys.get(keyAlias) ?? [];
    const active = list.find((k) => k.status === "ACTIVE");
    if (!active) {
      throw new Error(`Aktif anahtar bulunamadı: ${keyAlias}`);
    }
    return active;
  }

  getKeyVersion(keyAlias: string, version: number): ManagedSecretMaterial {
    const list = this.keys.get(keyAlias) ?? [];
    const found = list.find((k) => k.version === version && k.status !== "REVOKED");
    if (!found) {
      throw new Error(`Anahtar sürümü bulunamadı veya iptal edildi: ${keyAlias} v${version}`);
    }
    return found;
  }

  rotateKey(
    keyAlias: string,
    nowUtc: string
  ): {
    readonly previousVersion: number;
    readonly newMaterial: ManagedSecretMaterial;
  } {
    const list = this.keys.get(keyAlias) ?? [];
    const current = this.getActiveKey(keyAlias);
    const updatedList: ManagedSecretMaterial[] = list.map((item) =>
      item.version === current.version ? { ...item, status: "ROTATED" } : item
    );
    const nextMaterial: ManagedSecretMaterial = {
      keyAlias,
      version: current.version + 1,
      rawSecret: randomBytes(32).toString("hex"),
      status: "ACTIVE",
      createdAtUtc: nowUtc
    };
    updatedList.push(nextMaterial);
    this.keys.set(keyAlias, updatedList);
    return {
      previousVersion: current.version,
      newMaterial: nextMaterial
    };
  }

  reencryptEnvelope(envelope: EncryptedEnvelope): EncryptedEnvelope {
    const oldKey = this.getKeyVersion(envelope.keyAlias, envelope.keyVersion);
    const plaintext = decryptAtRest(envelope, oldKey.rawSecret);
    const activeKey = this.getActiveKey(envelope.keyAlias);
    return encryptAtRest(plaintext, activeKey.rawSecret, activeKey.keyAlias, activeKey.version);
  }
}
