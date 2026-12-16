import { createServerClient } from "@supabase/ssr";
import { getCookies, getRequest, setCookie, setResponseHeader } from "@tanstack/react-start/server";
import type { Database } from "./database.types";

export function authConfig() {
  if (process.env.SYMGO_AUTH_ENABLED !== "true") return null;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  const app = process.env.SYMGO_APP_ORIGIN;
  if (!url || !key?.startsWith("sb_publishable_") || !app) return null;

  try {
    const project = new URL(url);
    const origin = new URL(app);
    if (project.protocol !== "https:" || project.origin !== url) return null;
    const secure = origin.protocol === "https:";
    const local = origin.hostname === "localhost" || origin.hostname === "127.0.0.1";
    if ((!secure && !(local && origin.protocol === "http:")) || origin.origin !== app) return null;
    return {
      url,
      key,
      origin: origin.origin,
      secure,
      google: process.env.SYMGO_GOOGLE_ENABLED === "true",
      signup: process.env.SYMGO_SIGNUP_ENABLED === "true",
    };
  } catch {
    return null;
  }
}

export function noStoreAuth() {
  setResponseHeader("Cache-Control", "private, no-store");
  setResponseHeader("Referrer-Policy", "no-referrer");
  setResponseHeader("Vary", "Cookie, Authorization");
}

export function createAuthClient() {
  noStoreAuth();
  const config = authConfig();
  if (!config) throw new Error("Authentication configuration unavailable");
  return createServerClient<Database>(config.url, config.key, {
    cookieOptions: {
      name: config.secure ? "__Host-symgo-auth" : "symgo-dev-auth",
      path: "/",
      sameSite: "lax",
      secure: config.secure,
      httpOnly: true,
    },
    cookies: {
      getAll() {
        return Object.entries(getCookies()).map(([name, value]) => ({ name, value }));
      },
      setAll(cookies, headers) {
        for (const { name, value, options } of cookies) {
          setCookie(name, value, {
            ...options,
            domain: undefined,
            path: "/",
            sameSite: "lax",
            secure: config.secure,
            httpOnly: true,
          });
        }
        for (const [name, value] of Object.entries(headers ?? {})) {
          setResponseHeader(name, value);
        }
        noStoreAuth();
      },
    },
  });
}

export function requireAuthOrigin() {
  const config = authConfig();
  const requestOrigin = getRequest().headers.get("origin");
  if (!config || requestOrigin !== config.origin) {
    throw new Error("Invalid authentication origin");
  }
  return config;
}

export function setRecoveryUser(userId: string | null) {
  const config = authConfig();
  const name = config?.secure === false ? "symgo-dev-recovery" : "__Host-symgo-recovery";
  setCookie(name, userId ?? "", {
    path: "/",
    httpOnly: true,
    secure: config?.secure ?? true,
    sameSite: "lax",
    maxAge: userId ? 600 : 0,
  });
}

export function recoveryUser() {
  const name = authConfig()?.secure === false ? "symgo-dev-recovery" : "__Host-symgo-recovery";
  return getCookies()[name];
}
