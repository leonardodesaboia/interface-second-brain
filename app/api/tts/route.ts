import { NextRequest, NextResponse } from "next/server";

// Voz padrão ("Rachel") usada quando ELEVENLABS_VOICE_ID não é definido
const DEFAULT_VOICE_ID = "21m00Tcm4TlvDq8ikWAM";

// Proxy para ElevenLabs TTS; 503 quando não configurado (cliente usa fallback nativo)
export async function POST(req: NextRequest) {
  const apiKey = process.env.ELEVENLABS_API_KEY;
  const voiceId = process.env.ELEVENLABS_VOICE_ID || DEFAULT_VOICE_ID;
  if (!apiKey) {
    return NextResponse.json(
      { error: "ElevenLabs não configurado" },
      { status: 503 }
    );
  }

  const body = await req.json().catch(() => null);
  if (!body || typeof body.text !== "string" || !body.text.trim()) {
    return NextResponse.json({ error: "Texto ausente" }, { status: 400 });
  }

  const res = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`,
    {
      method: "POST",
      headers: {
        "xi-api-key": apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        text: body.text.slice(0, 2000),
        model_id: "eleven_multilingual_v2",
        voice_settings: { stability: 0.5, similarity_boost: 0.7 },
      }),
    }
  );

  if (!res.ok) {
    return NextResponse.json(
      { error: `ElevenLabs retornou ${res.status}` },
      { status: 502 }
    );
  }

  return new Response(res.body, {
    headers: { "Content-Type": "audio/mpeg" },
  });
}
