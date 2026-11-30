import { describe, expect, it, beforeEach, afterEach } from "vitest";
import {
  detectTrafficSource,
  formatDuration,
  getPeriodStartDate,
  TRAFFIC_SOURCES,
} from "@/lib/analytics";

describe("Analytics Module Unit Tests", () => {
  const originalLocation = window.location;
  const originalReferrer = document.referrer;

  beforeEach(() => {
    // Reset window.location and document.referrer
    delete (window as any).location;
    window.location = {
      ...originalLocation,
      search: "",
      pathname: "/",
    } as any;
    Object.defineProperty(document, "referrer", {
      value: "",
      configurable: true,
    });
  });

  afterEach(() => {
    window.location = originalLocation;
    Object.defineProperty(document, "referrer", {
      value: originalReferrer,
      configurable: true,
    });
  });

  it("formats duration correctly for various second intervals", () => {
    expect(formatDuration(0)).toBe("0s");
    expect(formatDuration(-10)).toBe("0s");
    expect(formatDuration(45)).toBe("45s");
    expect(formatDuration(60)).toBe("1m");
    expect(formatDuration(95)).toBe("1m 35s");
    expect(formatDuration(180)).toBe("3m");
  });

  it("calculates start dates for different period filters", () => {
    const today = getPeriodStartDate("today");
    expect(today).not.toBeNull();

    const d7 = getPeriodStartDate("7d");
    expect(d7).not.toBeNull();
    expect(d7!.getTime()).toBeLessThan(Date.now());

    const d30 = getPeriodStartDate("30d");
    expect(d30).not.toBeNull();
    expect(d30!.getTime()).toBeLessThan(d7!.getTime());

    const all = getPeriodStartDate("all");
    expect(all).toBeNull();
  });

  it("contains all expected traffic source categories", () => {
    expect(TRAFFIC_SOURCES).toContain("Google Meu Negócio");
    expect(TRAFFIC_SOURCES).toContain("Google (Busca)");
    expect(TRAFFIC_SOURCES).toContain("Instagram");
    expect(TRAFFIC_SOURCES).toContain("Facebook");
    expect(TRAFFIC_SOURCES).toContain("WhatsApp");
    expect(TRAFFIC_SOURCES).toContain("Meta Ads");
    expect(TRAFFIC_SOURCES).toContain("Acesso Direto");
  });

  it("defaults to Acesso Direto when no params or referrers exist", () => {
    expect(detectTrafficSource()).toBe("Acesso Direto");
  });

  it("detects Google Meu Negócio correctly", () => {
    window.location.search = "?utm_source=gmb";
    expect(detectTrafficSource()).toBe("Google Meu Negócio");

    window.location.search = "?utm_source=google_meu_negocio";
    expect(detectTrafficSource()).toBe("Google Meu Negócio");

    window.location.search = "?utm_source=google-business";
    expect(detectTrafficSource()).toBe("Google Meu Negócio");
  });

  it("detects Meta Ads correctly", () => {
    window.location.search = "?fbclid=IwAR123456";
    expect(detectTrafficSource()).toBe("Meta Ads");

    window.location.search = "?utm_source=instagram&utm_medium=cpc";
    expect(detectTrafficSource()).toBe("Meta Ads");

    window.location.search = "?utm_source=facebook&utm_medium=paid";
    expect(detectTrafficSource()).toBe("Meta Ads");

    window.location.search = "?utm_source=meta_ads";
    expect(detectTrafficSource()).toBe("Meta Ads");
  });

  it("detects Google (Busca) correctly", () => {
    window.location.search = "?utm_source=google";
    expect(detectTrafficSource()).toBe("Google (Busca)");

    window.location.search = "";
    Object.defineProperty(document, "referrer", {
      value: "https://www.google.com.br/",
      configurable: true,
    });
    expect(detectTrafficSource()).toBe("Google (Busca)");
  });

  it("detects Instagram organic correctly", () => {
    window.location.search = "?utm_source=instagram";
    expect(detectTrafficSource()).toBe("Instagram");

    window.location.search = "";
    Object.defineProperty(document, "referrer", {
      value: "https://l.instagram.com/",
      configurable: true,
    });
    expect(detectTrafficSource()).toBe("Instagram");
  });

  it("detects Facebook organic correctly", () => {
    window.location.search = "?utm_source=facebook";
    expect(detectTrafficSource()).toBe("Facebook");

    window.location.search = "";
    Object.defineProperty(document, "referrer", {
      value: "https://m.facebook.com/",
      configurable: true,
    });
    expect(detectTrafficSource()).toBe("Facebook");
  });

  it("detects WhatsApp correctly", () => {
    window.location.search = "?utm_source=whatsapp";
    expect(detectTrafficSource()).toBe("WhatsApp");

    window.location.search = "";
    Object.defineProperty(document, "referrer", {
      value: "https://web.whatsapp.com/",
      configurable: true,
    });
    expect(detectTrafficSource()).toBe("WhatsApp");
  });
});
