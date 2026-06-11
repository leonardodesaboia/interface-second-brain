import "server-only";
import fs from "fs/promises";
import path from "path";

export interface TikTokTokens {
  accessToken: string;
  refreshToken: string;
  expiresAt?: number; // epoch ms
  refreshExpiresAt?: number; // epoch ms
}

const TOKENS_PATH = path.join(process.cwd(), "data", "tiktok-tokens.json");

async function readStored(): Promise<TikTokTokens | null> {
  try {
    const raw = await fs.readFile(TOKENS_PATH, "utf-8");
    const data = JSON.parse(raw);
    if (data?.accessToken && data?.refreshToken) return data;
    return null;
  } catch {
    return null;
  }
}

async function writeStored(tokens: TikTokTokens): Promise<void> {
  await fs.mkdir(path.dirname(TOKENS_PATH), { recursive: true });
  await fs.writeFile(TOKENS_PATH, JSON.stringify(tokens, null, 2), "utf-8");
}

/**
 * Tokens atuais: prioriza o arquivo (atualizado em runtime pelos refreshes);
 * cai para o .env.local na primeira execução.
 */
export async function getTikTokTokens(): Promise<TikTokTokens | null> {
  const stored = await readStored();
  if (stored) return stored;
  const accessToken = process.env.TIKTOK_ACCESS_TOKEN;
  const refreshToken = process.env.TIKTOK_REFRESH_TOKEN;
  if (!accessToken) return null;
  return { accessToken, refreshToken: refreshToken ?? "" };
}

/**
 * Renova o access token via refresh_token (precisa de TIKTOK_CLIENT_KEY e
 * TIKTOK_CLIENT_SECRET no .env.local). Persiste o novo par em
 * data/tiktok-tokens.json. Retorna null se a renovação não for possível.
 */
export async function refreshTikTokTokens(): Promise<TikTokTokens | null> {
  const clientKey = process.env.TIKTOK_CLIENT_KEY;
  const clientSecret = process.env.TIKTOK_CLIENT_SECRET;
  const current = await getTikTokTokens();
  if (!clientKey || !clientSecret || !current?.refreshToken) return null;

  try {
    const res = await fetch("https://open.tiktokapis.com/v2/oauth/token/", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_key: clientKey,
        client_secret: clientSecret,
        grant_type: "refresh_token",
        refresh_token: current.refreshToken,
      }),
    });
    const data = await res.json();
    if (!data.access_token) return null;

    const now = Date.now();
    const tokens: TikTokTokens = {
      accessToken: data.access_token,
      // o TikTok pode rotacionar o refresh token — usa o novo se vier
      refreshToken: data.refresh_token ?? current.refreshToken,
      expiresAt: now + (data.expires_in ?? 86400) * 1000,
      refreshExpiresAt: data.refresh_expires_in
        ? now + data.refresh_expires_in * 1000
        : current.refreshExpiresAt,
    };
    await writeStored(tokens);
    return tokens;
  } catch {
    return null;
  }
}

/**
 * Access token válido para uso imediato: renova proativamente se o token
 * estiver expirado (ou com expiração desconhecida e o refresh disponível).
 */
export async function getValidTikTokAccessToken(): Promise<string | null> {
  const tokens = await getTikTokTokens();
  if (!tokens) return null;

  const expired =
    tokens.expiresAt !== undefined && tokens.expiresAt < Date.now() + 60_000;
  if (expired) {
    const refreshed = await refreshTikTokTokens();
    if (refreshed) return refreshed.accessToken;
  }
  return tokens.accessToken;
}
