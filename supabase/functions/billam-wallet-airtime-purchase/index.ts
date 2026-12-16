
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const ORIGIN = "https://tele-hub.pages.dev";

// Keep purchases disabled during setup and testing.
const LIVE_BILLAM_AIRTIME_PURCHASES_ENABLED = false;

function reply(
  data: unknown,
  status = 200,
  origin: string | null = null,
) {
  const headers = new Headers({
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
    "Vary": "Origin",
  });

  if (origin === ORIGIN) {
    headers.set("Access-Control-Allow-Origin", ORIGIN);
  }

  return new Response(JSON.stringify(data), { status, headers });
}

function cors(req: Request) {
  const origin = req.headers.get("Origin");

  if (req.method === "OPTIONS") {
    const headers = new Headers({
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers":
        "authorization, apikey, content-type, x-client-info",
      "Access-Control-Max-Age": "86400",
      "Vary": "Origin",
    });

    if (origin === ORIGIN) {
      headers.set("Access-Control-Allow-Origin", ORIGIN);
    }

    return new Response(null, { status: 204, headers });
  }

  return null;
}

Deno.serve(async (req: Request) => {
  const preflight = cors(req);
  if (preflight) return preflight;

  const origin = req.headers.get("Origin");

  if (origin && origin !== ORIGIN) {
    return reply(
      { success: false, error: "Origin not allowed." },
      403,
      origin,
    );
  }

  if (req.method !== "POST") {
    return reply(
      { success: false, error: "POST required." },
      405,
      origin,
    );
  }

  // SAFETY LOCK:
  // No wallet deductions and no provider purchase requests.
  if (!LIVE_BILLAM_AIRTIME_PURCHASES_ENABLED) {
    return reply({
      success: false,
      code: "LIVE_BILLAM_AIRTIME_DISABLED",
      purchases_enabled: false,
      error:
        "Billam live airtime purchases are disabled. " +
        "No wallet funds were deducted and no provider purchase was sent.",
    }, 503, origin);
  }

  // Live purchase integration is intentionally not enabled here.
  // Before implementing it, verify Billam's official API documentation,
  // authentication method, required request fields, response statuses,
  // wallet reservation, idempotency and refund/reconciliation handling.
  return reply({
    success: false,
    purchases_enabled: false,
    error:
      "Purchase integration requires verification before activation.",
  }, 503, origin);
});
