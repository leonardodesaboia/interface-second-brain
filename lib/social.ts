import "server-only";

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

export interface SocialSummary {
  configured: boolean;
  error?: string;
  followers: number | null;
  posts: SocialPost[];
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

export async function fetchInstagram(): Promise<SocialSummary> {
  const token = process.env.INSTAGRAM_ACCESS_TOKEN;
  const userId = process.env.INSTAGRAM_USER_ID;
  if (!token || !userId) {
    return { configured: false, followers: null, posts: [] };
  }

  try {
    const base = "https://graph.facebook.com/v21.0";
    const [profileRes, mediaRes] = await Promise.all([
      fetch(`${base}/${userId}?fields=followers_count&access_token=${token}`),
      fetch(
        `${base}/${userId}/media?fields=id,caption,media_url,thumbnail_url,permalink,timestamp,like_count,comments_count&limit=25&access_token=${token}`
      ),
    ]);
    if (!profileRes.ok || !mediaRes.ok) {
      throw new Error(`Instagram API: ${profileRes.status}/${mediaRes.status}`);
    }
    const profile = await profileRes.json();
    const media = await mediaRes.json();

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
      followers: profile.followers_count ?? null,
      posts,
    };
  } catch (e) {
    return {
      configured: true,
      error: e instanceof Error ? e.message : "Falha na API do Instagram",
      followers: null,
      posts: [],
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

export async function fetchTikTok(): Promise<SocialSummary> {
  const token = process.env.TIKTOK_ACCESS_TOKEN;
  if (!token) {
    return { configured: false, followers: null, posts: [] };
  }

  try {
    const res = await fetch(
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

    return { configured: true, followers: null, posts };
  } catch (e) {
    return {
      configured: true,
      error: e instanceof Error ? e.message : "Falha na API do TikTok",
      followers: null,
      posts: [],
    };
  }
}
