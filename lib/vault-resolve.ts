import "server-only";
import fs from "fs/promises";
import path from "path";

const VAULT_PATH = process.env.VAULT_PATH ?? "";

export async function resolveVaultDir(
  candidates: readonly string[]
): Promise<string> {
  for (const candidate of candidates) {
    if (!VAULT_PATH) break;
    try {
      await fs.access(path.join(VAULT_PATH, candidate));
      return candidate;
    } catch {
      // tenta a próxima candidata
    }
  }
  return candidates[0];
}
