
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const ORIGIN = "https://tele-hub.pages.dev";
const BASE = "https://billam.com.ng/api/";

function obj(v: unknown): Record<string, any> {
  return v && typeof v === "object" && !Array.isArray(v)
    ? v as Record<string, any>
    : {};
}

function reply(
  data: unknown,
  status = 200,
  origin: string | null = null
) {
  const h = new Headers({
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
    "Vary": "Origin"
  });

  if (origin === ORIGIN) {
    h.set("Access-Control-Allow-Origin", ORIGIN);
  }

  return new Response(JSON.stringify(data), {
    status,
    headers: h
  });
}

async function billam(
  path: string,
  key: string,
  init: RequestInit = {}
) {
  const r = await fetch(BASE + path, {
    ...init,
    headers: {
      Authorization: `Bearer ${key}`,
      Accept: "application/json",
      "Content-Type": "application/json",
      ...(init.headers || {})
    },
    signal: AbortSignal.timeout(15000)
  });

  const raw = await r.text();
  let data: unknown;

  try {
    data = JSON.parse(raw);
  } catch {
    throw new Error("Billam returned an unreadable response.");
  }

  return {
    status: r.status,
    ok: r.ok,
    data: obj(data)
  };
}

async function authenticate(req: Request) {
  const url = Deno.env.get("SUPABASE_URL");
  const anon = Deno.env.get("SUPABASE_ANON_KEY");
  const auth = req.headers.get("Authorization") || "";
  const token = auth.replace(/^Bearer\s+/i, "");

  if (!url || !anon || !token || token === auth) {
    return false;
  }

  const c = createClient(url, anon, {
    global: {
      headers: { Authorization: `Bearer ${token}` }
    },
    auth: {
      persistSession: false,
      autoRefreshToken: false
    }
  });

  const { data, error } = await c.auth.getUser(token);
  return !error && !!data.user;
}

function cors(req: Request) {
  const origin = req.headers.get("Origin");

  if (req.method === "OPTIONS") {
    const h = new Headers({
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers":
        "authorization, apikey, content-type, x-client-info",
      "Access-Control-Max-Age": "86400",
      "Vary": "Origin"
    });

    if (origin === ORIGIN) {
      h.set("Access-Control-Allow-Origin", ORIGIN);
    }

    return new Response(null, { status: 204, headers: h });
  }

  return null;
}

Deno.serve(async (req: Request) => {
  const pre = cors(req);
  if (pre) return pre;

  const origin = req.headers.get("Origin");

  if (origin && origin !== ORIGIN) {
    return reply(
      { success: false, error: "Origin not allowed." },
      403,
      origin
    );
  }

  if (req.method !== "POST") {
    return reply(
      { success: false, error: "POST required." },
      405,
      origin
    );
  }

  if (!await authenticate(req)) {
    return reply(
      { success: false, error: "Sign in is required." },
      401,
      origin
    );
  }

  const key = Deno.env.get("BILLAM_API_KEY");

  if (!key) {
    return reply(
      { success: false, error: "Billam server key is not configured." },
      503,
      origin
    );
  }

  try {
    const out = await billam("reseller-airtime-networks.php", key);

    if (!out.ok || out.data.success !== true) {
      return reply({
        success: false,
        error:
          "Billam could not load airtime networks. Check API key scopes and account access.",
        provider_status: out.status
      }, 502, origin);
    }

    return reply({
      success: true,
      provider: "Billam",
      purchases_enabled: false,
      networks: Array.isArray(out.data.networks)
        ? out.data.networks
        : []
    }, 200, origin);
  } catch {
    return reply({
      success: false,
      error: "Could not reach Billam. No purchase was made."
    }, 502, origin);
  }
});
