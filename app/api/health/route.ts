import { NextResponse } from "next/server";
import { vaultOk } from "@/lib/vault";

export async function GET() {
  return NextResponse.json({
    vault: await vaultOk(),
    claude: Boolean(process.env.ANTHROPIC_API_KEY),
    instagram: Boolean(
      process.env.INSTAGRAM_ACCESS_TOKEN && process.env.INSTAGRAM_USER_ID
    ),
    tiktok: Boolean(process.env.TIKTOK_ACCESS_TOKEN),
    elevenlabs: Boolean(process.env.ELEVENLABS_API_KEY),
  });
}
