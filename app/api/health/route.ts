import { NextResponse } from "next/server";
import { vaultOk } from "@/lib/vault";
import { chatMode } from "@/lib/claude";

export async function GET() {
  return NextResponse.json({
    vault: await vaultOk(),
    claude: (await chatMode()) !== null,
    instagram: Boolean(
      process.env.INSTAGRAM_ACCESS_TOKEN && process.env.INSTAGRAM_USER_ID
    ),
    tiktok: Boolean(process.env.TIKTOK_ACCESS_TOKEN),
    elevenlabs: Boolean(process.env.ELEVENLABS_API_KEY),
  });
}
