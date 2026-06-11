import "server-only";
import { getValidTikTokAccessToken, refreshTikTokTokens } from "./tiktok-auth";

export interface SocialPost {
  id: string;
  platform: "instagram" | "tiktok";
  caption: string;
  thumbnail: string | null;
  permalink: string | null;
  timestamp: string;
  impressions: number;
  reach: number;
  likes: number;
  comments: number;
  shares: number;
  saves: number;
  engagementRate: number; // %
}

export interface SocialAccount {
  username: string | null;
  name: string | null;
  biography: string | null;
  profilePicture: string | null;
  followersCount: number | null;
  followsCount: number | null;
  mediaCount: number | null;
}

export interface SocialStory {
  id: string;
  mediaType: string | null;
  thumbnail: string | null;
  permalink: string | null;
  timestamp: string;
  impressions: number;
  reach: number;
  exits: number;
  replies: number;
  tapsForward: number;
  tapsBack: number;
}

export interface SocialSummary {
  configured: boolean;
  error?: string;
  account: SocialAccount | null;
  followers: number | null;
  posts: SocialPost[];
  stories: SocialStory[];
}

function engagement(
  interactions: number,
  reach: number
): number {
  if (!reach) return 0;
  return Math.round((interactions / reach) * 1000) / 10;
}

// ---------- Instagram Graph API ----------

interface IgMedia {
  id: string;
  caption?: string;
  media_url?: string;
  thumbnail_url?: string;
  permalink?: string;
  timestamp: string;
  like_count?: number;
  comments_count?: number;
}

interface IgStory {
  id: string;
  media_type?: string;
  media_url?: string;
  thumbnail_url?: string;
  permalink?: string;
  timestamp: string;
}

export async function fetchInstagram(): Promise<SocialSummary> {
  const token = process.env.INSTAGRAM_ACCESS_TOKEN;
  const userId = process.env.INSTAGRAM_USER_ID;
  if (!token || !userId) {
    return { configured: false, account: null, followers: null, posts: [], stories: [] };
  }

  try {
    const base = "https://graph.facebook.com/v21.0";
    const [profileRes, mediaRes, storiesRes] = await Promise.all([
      fetch(
        `${base}/${userId}?fields=username,name,biography,profile_picture_url,followers_count,follows_count,media_count&access_token=${token}`
      ),
      fetch(
        `${base}/${userId}/media?fields=id,caption,media_url,thumbnail_url,permalink,timestamp,like_count,comments_count&limit=25&access_token=${token}`
      ),
      fetch(
        `${base}/${userId}/stories?fields=id,media_type,media_url,thumbnail_url,permalink,timestamp&access_token=${token}`
      ),
    ]);
    if (!profileRes.ok || !mediaRes.ok) {
      throw new Error(`Instagram API: ${profileRes.status}/${mediaRes.status}`);
    }
    const profile = await profileRes.json();
    const media = await mediaRes.json();
    const storiesData = storiesRes.ok ? await storiesRes.json() : { data: [] };

    const stories: SocialStory[] = await Promise.all(
      ((storiesData.data ?? []) as IgStory[]).map(async (s) => {
        let impressions = 0;
        let reach = 0;
        let exits = 0;
        let replies = 0;
        let tapsForward = 0;
        let tapsBack = 0;
        try {
          const ins = await fetch(
            `${base}/${s.id}/insights?metric=impressions,reach,exits,replies,taps_forward,taps_back&access_token=${token}`
          );
          if (ins.ok) {
            const data = await ins.json();
            for (const metric of data.data ?? []) {
              const v = metric.values?.[0]?.value ?? 0;
              if (metric.name === "impressions") impressions = v;
              if (metric.name === "reach") reach = v;
              if (metric.name === "exits") exits = v;
              if (metric.name === "replies") replies = v;
              if (metric.name === "taps_forward") tapsForward = v;
              if (metric.name === "taps_back") tapsBack = v;
            }
          }
        } catch {
          // insights podem não estar disponíveis
        }
        return {
          id: s.id,
          mediaType: s.media_type ?? null,
          thumbnail: s.thumbnail_url ?? s.media_url ?? null,
          permalink: s.permalink ?? null,
          timestamp: s.timestamp,
          impressions,
          reach,
          exits,
          replies,
          tapsForward,
          tapsBack,
        };
      })
    );

    const posts: SocialPost[] = await Promise.all(
      ((media.data ?? []) as IgMedia[]).map(async (m) => {
        let impressions = 0;
        let reach = 0;
        let shares = 0;
        let saves = 0;
        try {
          const ins = await fetch(
            `${base}/${m.id}/insights?metric=impressions,reach,shares,saved&access_token=${token}`
          );
          if (ins.ok) {
            const data = await ins.json();
            for (const metric of data.data ?? []) {
              const v = metric.values?.[0]?.value ?? 0;
              if (metric.name === "impressions") impressions = v;
              if (metric.name === "reach") reach = v;
              if (metric.name === "shares") shares = v;
              if (metric.name === "saved") saves = v;
            }
          }
        } catch {
          // insights podem não estar disponíveis para todos os tipos de mídia
        }
        const likes = m.like_count ?? 0;
        const comments = m.comments_count ?? 0;
        return {
          id: m.id,
          platform: "instagram" as const,
          caption: m.caption ?? "",
          thumbnail: m.thumbnail_url ?? m.media_url ?? null,
          permalink: m.permalink ?? null,
          timestamp: m.timestamp,
          impressions,
          reach,
          likes,
          comments,
          shares,
          saves,
          engagementRate: engagement(likes + comments + shares + saves, reach),
        };
      })
    );

    return {
      configured: true,
      account: {
        username: profile.username ?? null,
        name: profile.name ?? null,
        biography: profile.biography ?? null,
        profilePicture: profile.profile_picture_url ?? null,
        followersCount: profile.followers_count ?? null,
        followsCount: profile.follows_count ?? null,
        mediaCount: profile.media_count ?? null,
      },
      followers: profile.followers_count ?? null,
      posts,
      stories,
    };
  } catch (e) {
    return {
      configured: true,
      error: e instanceof Error ? e.message : "Falha na API do Instagram",
      account: null,
      followers: null,
      posts: [],
      stories: [],
    };
  }
}

// ---------- TikTok API ----------

interface TikTokVideo {
  id: string;
  title?: string;
  cover_image_url?: string;
  share_url?: string;
  create_time: number;
  view_count?: number;
  like_count?: number;
  comment_count?: number;
  share_count?: number;
}

function tiktokVideoList(token: string): Promise<Response> {
  return fetch(
    "https://open.tiktokapis.com/v2/video/list/?fields=id,title,cover_image_url,share_url,create_time,view_count,like_count,comment_count,share_count",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ max_count: 20 }),
    }
  );
}

export async function fetchTikTok(): Promise<SocialSummary> {
  const token = await getValidTikTokAccessToken();
  if (!token) {
    return { configured: false, account: null, followers: null, posts: [], stories: [] };
  }

  try {
    let res = await tiktokVideoList(token);
    // token expirou (24h): renova via refresh token e tenta de novo
    if (res.status === 401) {
      const refreshed = await refreshTikTokTokens();
      if (refreshed) {
        res = await tiktokVideoList(refreshed.accessToken);
      } else {
        throw new Error(
          "TikTok API: 401 — token expirado. Preencha TIKTOK_CLIENT_KEY e TIKTOK_CLIENT_SECRET no .env.local para renovação automática."
        );
      }
    }
    if (!res.ok) throw new Error(`TikTok API: ${res.status}`);
    const data = await res.json();

    const posts: SocialPost[] = ((data.data?.videos ?? []) as TikTokVideo[]).map(
      (v) => {
        const likes = v.like_count ?? 0;
        const comments = v.comment_count ?? 0;
        const shares = v.share_count ?? 0;
        const views = v.view_count ?? 0;
        return {
          id: v.id,
          platform: "tiktok" as const,
          caption: v.title ?? "",
          thumbnail: v.cover_image_url ?? null,
          permalink: v.share_url ?? null,
          timestamp: new Date(v.create_time * 1000).toISOString(),
          impressions: views,
          reach: views,
          likes,
          comments,
          shares,
          saves: 0,
          engagementRate: engagement(likes + comments + shares, views),
        };
      }
    );

    return { configured: true, account: null, followers: null, posts, stories: [] };
  } catch (e) {
    return {
      configured: true,
      error: e instanceof Error ? e.message : "Falha na API do TikTok",
      account: null,
      followers: null,
      posts: [],
      stories: [],
    };
  }
}
