import { supabase } from "@/integrations/supabase/client";

export type AnalyticsEventType = "page_view" | "property_view" | "photo_swipe" | "whatsapp_click";

export interface AnalyticsRecord {
  id: string;
  session_id: string;
  event_type: AnalyticsEventType | string;
  page_path: string;
  property_id?: string | null;
  traffic_source: string;
  duration_seconds: number;
  created_at: string;
}

const analyticsClient = supabase;

export type PeriodFilter = "today" | "7d" | "30d" | "all";

export const TRAFFIC_SOURCES = [
  "Google Meu Negócio",
  "Google (Busca)",
  "Instagram",
  "Facebook",
  "WhatsApp",
  "Meta Ads",
  "Acesso Direto",
] as const;

export type TrafficSource = (typeof TRAFFIC_SOURCES)[number];

let inMemorySessionId: string | null = null;

export function getSessionId(): string {
  if (typeof window === "undefined") return "ssr-session";

  if (inMemorySessionId) return inMemorySessionId;

  try {
    const stored = window.sessionStorage.getItem("mf_analytics_session_id");
    if (stored) {
      inMemorySessionId = stored;
      return stored;
    }
    const newId = crypto.randomUUID();
    window.sessionStorage.setItem("mf_analytics_session_id", newId);
    inMemorySessionId = newId;
    return newId;
  } catch {
    if (!inMemorySessionId) {
      inMemorySessionId = crypto.randomUUID();
    }
    return inMemorySessionId;
  }
}

export function detectTrafficSource(): TrafficSource {
  if (typeof window === "undefined") return "Acesso Direto";

  try {
    const urlParams = new URLSearchParams(window.location.search);
    const utmSource = (urlParams.get("utm_source") || "").toLowerCase().trim();
    const utmMedium = (urlParams.get("utm_medium") || "").toLowerCase().trim();
    const hasFbclid = urlParams.has("fbclid");
    const hasGclid = urlParams.has("gclid");
    const referrer = (typeof document !== "undefined" ? document.referrer || "" : "").toLowerCase().trim();

    // 1. Meta Ads (fbclid presente ou utm_medium contendo cpc, paid, ads vindo de Meta/Facebook/Instagram)
    if (
      hasFbclid ||
      utmSource.includes("meta") ||
      utmSource.includes("facebook_ads") ||
      utmSource.includes("fb_ads") ||
      utmSource.includes("ig_ads") ||
      utmSource.includes("instagram_ads") ||
      ((utmSource === "facebook" ||
        utmSource === "instagram" ||
        utmSource === "fb" ||
        utmSource === "ig") &&
        (utmMedium.includes("cpc") || utmMedium.includes("paid") || utmMedium.includes("ads"))) ||
      (referrer &&
        (referrer.includes("facebook.com") ||
          referrer.includes("l.facebook.com") ||
          referrer.includes("instagram.com") ||
          referrer.includes("l.instagram.com")) &&
        (utmMedium.includes("cpc") || utmMedium.includes("paid") || utmMedium.includes("ads")))
    ) {
      return "Meta Ads";
    }

    // 2. Google Meu Negócio (utm_source contendo gmb, google_meu_negocio ou google-business)
    if (
      utmSource.includes("gmb") ||
      utmSource.includes("google_meu_negocio") ||
      utmSource.includes("google-business") ||
      utmSource.includes("google_my_business") ||
      utmSource.includes("meu_negocio") ||
      utmSource.includes("meunegocio") ||
      utmSource.includes("google_maps") ||
      utmMedium.includes("gmb") ||
      (referrer && (referrer.includes("maps.google") || referrer.includes("business.google")))
    ) {
      return "Google Meu Negócio";
    }

    // 3. WhatsApp (referrer contendo whatsapp.com ou wa.me, ou utm_source contendo whatsapp)
    if (
      utmSource.includes("whatsapp") ||
      utmSource === "wa" ||
      (referrer &&
        (referrer.includes("whatsapp.com") ||
          referrer.includes("wa.me") ||
          referrer.includes("api.whatsapp.com") ||
          referrer.includes("web.whatsapp.com")))
    ) {
      return "WhatsApp";
    }

    // 4. Instagram (referrer contendo instagram.com ou l.instagram.com, ou utm_source=instagram)
    if (
      utmSource.includes("instagram") ||
      utmSource === "ig" ||
      (referrer && (referrer.includes("instagram.com") || referrer.includes("l.instagram.com")))
    ) {
      return "Instagram";
    }

    // 5. Facebook (referrer contendo facebook.com, m.facebook.com, l.facebook.com, ou utm_source=facebook sem cpc/ads)
    if (
      utmSource.includes("facebook") ||
      utmSource === "fb" ||
      (referrer &&
        (referrer.includes("facebook.com") ||
          referrer.includes("m.facebook.com") ||
          referrer.includes("l.facebook.com") ||
          referrer.includes("fb.com")))
    ) {
      return "Facebook";
    }

    // 6. Google (Busca) (referrer google. sem utm pago/GMB, ou utm_source=google)
    if (
      utmSource.includes("google") ||
      hasGclid ||
      (referrer && referrer.includes("google."))
    ) {
      return "Google (Busca)";
    }
  } catch {
    // Silencioso em caso de erro de parsing
  }

  return "Acesso Direto";
}

/**
 * Registra um evento de forma silenciosa na tabela site_analytics.
 * Nunca lança exceções para não interromper a navegação do usuário.
 */
export async function trackAnalyticsEvent(payload: {
  eventType: AnalyticsEventType;
  pagePath?: string | undefined;
  propertyId?: string | null | undefined;
  durationSeconds?: number | undefined;
}): Promise<string | null> {
  if (typeof window === "undefined") return null;

  const path = payload.pagePath || window.location.pathname;

  // Ignorar rotas /admin, /login e /auth para não poluir os dados com acessos internos
  if (
    path.startsWith("/admin") ||
    path.startsWith("/login") ||
    path.startsWith("/auth")
  ) {
    return null;
  }

  const eventId = crypto.randomUUID();
  const sessionId = getSessionId();
  const trafficSource = detectTrafficSource();
  const userAgent = typeof navigator !== "undefined" ? navigator.userAgent.slice(0, 500) : null;

  try {
    const insertData: Record<string, any> = {
      id: eventId,
      session_id: sessionId,
      event_type: payload.eventType,
      page_path: path,
      property_id: payload.propertyId || null,
      traffic_source: trafficSource,
      referrer: trafficSource,
      user_agent: userAgent,
      duration_seconds: 0,
    };

    let { error } = await analyticsClient.from("site_analytics").insert(insertData);

    // Se a coluna traffic_source não existir no schema cache, faz fallback sem ela
    if (error && (error.message?.includes("traffic_source") || error.code === "PGRST204")) {
      delete insertData.traffic_source;
      const retry = await analyticsClient.from("site_analytics").insert(insertData);
      error = retry.error;
    }

    if (error) {
      return null;
    }
    return eventId;
  } catch {
    return null;
  }
}

/**
 * Atualiza silenciosamente os segundos de permanência de um evento de page_view.
 */
export async function updateAnalyticsDuration(eventId: string, seconds: number): Promise<void> {
  if (!eventId || seconds <= 0) return;

  const boundedSeconds = Math.min(Math.max(Math.round(seconds), 0), 86400);

  try {
    // 1. Tenta a função segura RPC update_analytics_duration
    const { error: rpcError } = await analyticsClient.rpc("update_analytics_duration", {
      _id: eventId,
      _seconds: boundedSeconds,
    });

    if (!rpcError) return;

    // 2. Fallback direto se a RPC ainda não tiver sido criada no Supabase
    await analyticsClient
      .from("site_analytics")
      .update({ duration_seconds: boundedSeconds })
      .eq("id", eventId);
  } catch {
    // Silencioso
  }
}

export interface AnalyticsSummary {
  totalVisits: number;
  averageDurationSeconds: number;
  totalPhotosViewed: number;
  totalWhatsappClicks: number;
  trafficSources: {
    source: TrafficSource;
    count: number;
    percentage: number;
  }[];
  topProperties: {
    propertyId: string;
    viewsCount: number;
    photoSwipesCount: number;
    whatsappClicksCount: number;
  }[];
}

export function getPeriodStartDate(period: PeriodFilter): Date | null {
  const now = new Date();
  if (period === "today") {
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return today;
  }
  if (period === "7d") {
    const d = new Date();
    d.setDate(d.getDate() - 7);
    return d;
  }
  if (period === "30d") {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return d;
  }
  return null;
}

export async function fetchAnalyticsData(period: PeriodFilter): Promise<AnalyticsSummary> {
  try {
    let query = analyticsClient.from("site_analytics").select("*");

    const startDate = getPeriodStartDate(period);
    if (startDate) {
      query = query.gte("created_at", startDate.toISOString());
    }

    const { data, error } = await query;

    if (error || !data) {
      return {
        totalVisits: 0,
        averageDurationSeconds: 0,
        totalPhotosViewed: 0,
        totalWhatsappClicks: 0,
        trafficSources: TRAFFIC_SOURCES.map((source) => ({ source, count: 0, percentage: 0 })),
        topProperties: [],
      };
    }

    const records = data as AnalyticsRecord[];

    const pageViews = records.filter((r) => r.event_type === "page_view");
    const totalVisits = pageViews.length;

    // Tempo médio de permanência dos page_views
    const totalDuration = pageViews.reduce((acc, curr) => acc + (curr.duration_seconds || 0), 0);
    const averageDurationSeconds = totalVisits > 0 ? Math.round(totalDuration / totalVisits) : 0;

    const totalPhotosViewed = records.filter((r) => r.event_type === "photo_swipe").length;
    const totalWhatsappClicks = records.filter((r) => r.event_type === "whatsapp_click").length;

    // Origens de tráfego (baseado nos page_views)
    const sourceCounts: Record<string, number> = {};
    TRAFFIC_SOURCES.forEach((s) => {
      sourceCounts[s] = 0;
    });

    pageViews.forEach((pv) => {
      const rawSrc = pv.traffic_source || (pv as any).referrer || "Acesso Direto";
      const src = (TRAFFIC_SOURCES.includes(rawSrc as any) ? rawSrc : "Acesso Direto") as TrafficSource;
      const current = sourceCounts[src] ?? 0;
      sourceCounts[src] = current + 1;
    });

    const trafficSources = TRAFFIC_SOURCES.map((source) => {
      const count = sourceCounts[source] || 0;
      const percentage = totalVisits > 0 ? Math.round((count / totalVisits) * 100) : 0;
      return { source, count, percentage };
    }).sort((a, b) => b.count - a.count);

    // Ranking de Imóveis Mais Vistos
    const propertyMap: Record<
      string,
      { viewsCount: number; photoSwipesCount: number; whatsappClicksCount: number }
    > = {};

    records.forEach((r) => {
      let pid = r.property_id;
      if (!pid && r.page_path && r.page_path.includes("/imovel/")) {
        const parts = r.page_path.split("/imovel/");
        if (parts[1]) {
          pid = parts[1].split("/")[0].split("?")[0].trim();
        }
      }
      if (!pid) return;
      let entry = propertyMap[pid];
      if (!entry) {
        entry = { viewsCount: 0, photoSwipesCount: 0, whatsappClicksCount: 0 };
        propertyMap[pid] = entry;
      }
      if (
        r.event_type === "property_view" ||
        (r.event_type === "page_view" && r.page_path.includes("/imovel/"))
      ) {
        entry.viewsCount += 1;
      } else if (r.event_type === "photo_swipe") {
        entry.photoSwipesCount += 1;
      } else if (r.event_type === "whatsapp_click") {
        entry.whatsappClicksCount += 1;
      }
    });

    const topProperties = Object.entries(propertyMap)
      .map(([propertyId, stats]) => ({
        propertyId,
        viewsCount: stats.viewsCount,
        photoSwipesCount: stats.photoSwipesCount,
        whatsappClicksCount: stats.whatsappClicksCount,
      }))
      .sort((a, b) => b.viewsCount - a.viewsCount);

    return {
      totalVisits,
      averageDurationSeconds,
      totalPhotosViewed,
      totalWhatsappClicks,
      trafficSources,
      topProperties,
    };
  } catch {
    return {
      totalVisits: 0,
      averageDurationSeconds: 0,
      totalPhotosViewed: 0,
      totalWhatsappClicks: 0,
      trafficSources: TRAFFIC_SOURCES.map((source) => ({ source, count: 0, percentage: 0 })),
      topProperties: [],
    };
  }
}

export function formatDuration(seconds: number): string {
  if (!seconds || seconds <= 0) return "0s";
  if (seconds < 60) return `${seconds}s`;
  const mins = Math.floor(seconds / 60);
  const remSecs = seconds % 60;
  return remSecs > 0 ? `${mins}m ${remSecs}s` : `${mins}m`;
}
