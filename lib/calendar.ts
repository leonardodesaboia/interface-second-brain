import "server-only";
import { createSign } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";

export interface CalendarEvent {
  id: string;
  title: string;
  description: string | null;
  location: string | null;
  start: string; // ISO
  end: string; // ISO
  allDay: boolean;
  link: string | null;
  meetLink: string | null;
}

export interface CalendarSummary {
  configured: boolean;
  error?: string;
  timeZone: string | null;
  events: CalendarEvent[];
}

interface ServiceAccount {
  client_email: string;
  private_key: string;
  token_uri: string;
}

interface GoogleEvent {
  id: string;
  summary?: string;
  description?: string;
  location?: string;
  htmlLink?: string;
  hangoutLink?: string;
  start?: { dateTime?: string; date?: string };
  end?: { dateTime?: string; date?: string };
}

let cachedToken: { value: string; expiresAt: number } | null = null;

function loadCredentials(): ServiceAccount | null {
  const credPath =
    process.env.GOOGLE_CREDENTIALS_PATH ??
    path.join(process.cwd(), "google-credentials.json");
  try {
    return JSON.parse(readFileSync(credPath, "utf8"));
  } catch {
    return null;
  }
}

async function getAccessToken(creds: ServiceAccount): Promise<string> {
  if (cachedToken && cachedToken.expiresAt > Date.now() + 60_000) {
    return cachedToken.value;
  }

  const b64url = (obj: object) =>
    Buffer.from(JSON.stringify(obj)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const header = b64url({ alg: "RS256", typ: "JWT" });
  const claims = b64url({
    iss: creds.client_email,
    scope: "https://www.googleapis.com/auth/calendar.events",
    aud: creds.token_uri,
    iat: now,
    exp: now + 3600,
  });
  const signer = createSign("RSA-SHA256");
  signer.update(`${header}.${claims}`);
  const signature = signer.sign(creds.private_key, "base64url");

  const res = await fetch(creds.token_uri, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: `${header}.${claims}.${signature}`,
    }),
  });
  const data = await res.json();
  if (!data.access_token) {
    throw new Error(`Google OAuth: ${data.error ?? res.status}`);
  }
  cachedToken = {
    value: data.access_token,
    expiresAt: Date.now() + (data.expires_in ?? 3600) * 1000,
  };
  return data.access_token;
}

export async function fetchCalendar(days = 14): Promise<CalendarSummary> {
  const timeMin = new Date().toISOString();
  const timeMax = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
  return fetchCalendarRange(timeMin, timeMax);
}

export async function fetchCalendarRange(
  timeMin: string,
  timeMax: string
): Promise<CalendarSummary> {
  const calendarId = process.env.GOOGLE_CALENDAR_ID;
  const creds = loadCredentials();
  if (!calendarId || !creds) {
    return { configured: false, timeZone: null, events: [] };
  }

  try {
    const token = await getAccessToken(creds);
    const params = new URLSearchParams({
      singleEvents: "true",
      orderBy: "startTime",
      maxResults: "50",
      timeMin,
      timeMax,
    });
    const res = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(
        calendarId
      )}/events?${params}`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    if (!res.ok) throw new Error(`Google Calendar API: ${res.status}`);
    const data = await res.json();

    const events: CalendarEvent[] = ((data.items ?? []) as GoogleEvent[]).map(
      (e) => {
        const allDay = !!e.start?.date;
        return {
          id: e.id,
          title: e.summary ?? "(sem título)",
          description: e.description ?? null,
          location: e.location ?? null,
          start: e.start?.dateTime ?? e.start?.date ?? "",
          end: e.end?.dateTime ?? e.end?.date ?? "",
          allDay,
          link: e.htmlLink ?? null,
          meetLink: e.hangoutLink ?? null,
        };
      }
    );

    return { configured: true, timeZone: data.timeZone ?? null, events };
  } catch (e) {
    return {
      configured: true,
      error: e instanceof Error ? e.message : "Falha na API do Google Calendar",
      timeZone: null,
      events: [],
    };
  }
}

export interface CreateEventInput {
  title: string;
  description?: string;
  location?: string;
  allDay: boolean;
  // allDay: "YYYY-MM-DD" (data do evento); senão: ISO datetime
  start: string;
  end: string;
}

export async function createCalendarEvent(
  input: CreateEventInput
): Promise<{ ok: boolean; error?: string }> {
  const calendarId = process.env.GOOGLE_CALENDAR_ID;
  const creds = loadCredentials();
  if (!calendarId || !creds) {
    return { ok: false, error: "Google Calendar não configurado" };
  }

  try {
    const token = await getAccessToken(creds);

    let start: { date: string } | { dateTime: string };
    let end: { date: string } | { dateTime: string };
    if (input.allDay) {
      // end é exclusivo na API: dia seguinte
      const next = new Date(`${input.start}T00:00:00`);
      next.setDate(next.getDate() + 1);
      start = { date: input.start };
      end = { date: next.toISOString().slice(0, 10) };
    } else {
      start = { dateTime: input.start };
      end = { dateTime: input.end };
    }

    const res = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(
        calendarId
      )}/events`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          summary: input.title,
          description: input.description || undefined,
          location: input.location || undefined,
          start,
          end,
        }),
      }
    );
    if (!res.ok) {
      const body = await res.text();
      throw new Error(`Google Calendar API: ${res.status} ${body.slice(0, 200)}`);
    }
    return { ok: true };
  } catch (e) {
    return {
      ok: false,
      error: e instanceof Error ? e.message : "Falha ao criar evento",
    };
  }
}
