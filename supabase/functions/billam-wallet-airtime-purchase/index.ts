
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const ALLOWED_ORIGIN = "https://tele-hub.pages.dev";

// SAFETY LOCK: Keep false until wallet, order, refund,
// and Billam response handling have been verified.
const LIVE_PURCHASES_ENABLED = false;

const NETWORKS = ["MTN", "AIRTEL", "GLO", "9MOBILE"];

function jsonResponse(
  body: Record<string, unknown>,
  status = 200,
  origin: string | null = null,
) {
  const headers = new Headers({
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
    "Vary": "Origin",
  });

  if (origin === ALLOWED_ORIGIN) {
    headers.set("Access-Control-Allow-Origin", ALLOWED_ORIGIN);
  }

  return new Response(JSON.stringify(body), { status, headers });
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("Origin");

  if (req.method === "OPTIONS") {
    const headers = new Headers({
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers":
        "authorization, apikey, content-type, x-client-info",
      "Access-Control-Max-Age": "86400",
      "Vary": "Origin",
    });

    if (origin === ALLOWED_ORIGIN) {
      headers.set("Access-Control-Allow-Origin", ALLOWED_ORIGIN);
    }

    return new Response(null, { status: 204, headers });
  }

  if (origin && origin !== ALLOWED_ORIGIN) {
    return jsonResponse(
      { success: false, error: "Origin not allowed." },
      403,
      origin,
    );
  }

  if (req.method !== "POST") {
    return jsonResponse(
      { success: false, error: "POST required." },
      405,
      origin,
    );
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const authorization = req.headers.get("Authorization");

  if (!supabaseUrl || !supabaseAnonKey || !authorization) {
    return jsonResponse(
      { success: false, error: "Authentication is required." },
      401,
      origin,
    );
  }

  const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    global: {
      headers: { Authorization: authorization },
    },
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  const { data: userData, error: authError } =
    await supabase.auth.getUser();

  if (authError || !userData.user) {
    return jsonResponse(
      { success: false, error: "Valid login required." },
      401,
      origin,
    );
  }

  let body: Record<string, unknown>;

  try {
    const parsed = await req.json();

    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("Invalid request");
    }

    body = parsed as Record<string, unknown>;
  } catch {
    return jsonResponse(
      { success: false, error: "A valid JSON request is required." },
      400,
      origin,
    );
  }

  const network =
    typeof body.network === "string"
      ? body.network.trim().toUpperCase()
      : "";

  const phone =
    typeof body.phone === "string"
      ? body.phone.trim()
      : "";

  const amount = body.amount;

  if (!NETWORKS.includes(network)) {
    return jsonResponse(
      { success: false, error: "Choose a supported network." },
      400,
      origin,
    );
  }

  if (!/^0[789][01]\d{8}$/.test(phone)) {
    return jsonResponse(
      { success: false, error: "Enter a valid Nigerian phone number." },
      400,
      origin,
    );
  }

  if (
    typeof amount !== "number" ||
    !Number.isFinite(amount) ||
    !Number.isInteger(amount) ||
    amount < 50 ||
    amount > 50000
  ) {
    return jsonResponse(
      {
        success: false,
        error: "Amount must be a whole number between ₦50 and ₦50,000.",
      },
      400,
      origin,
    );
  }

  // Do not accept a customer-supplied idempotency key as proof
  // that an order has been created or paid for.
  // The server must generate and persist a unique key per order.

  if (!LIVE_PURCHASES_ENABLED) {
    return jsonResponse(
      {
        success: false,
        code: "LIVE_BILLAM_AIRTIME_DISABLED",
        purchases_enabled: false,
        validated: true,
        message:
          "The request passed basic validation. " +
          "No wallet funds were deducted and no airtime was purchased.",
      },
      503,
      origin,
    );
  }

  // Intentionally unreachable while LIVE_PURCHASES_ENABLED is false.
  // Before enabling, implement and verify:
  // 1. Atomic wallet reservation and order creation.
  // 2. Server-generated idempotency key stored with that order.
  // 3. Billam request using BILLAM_API_KEY from server secrets.
  // 4. Provider response and order-status reconciliation.
  // 5. Safe refunds for definitive failures and handling of timeouts.
  // Never automatically refund an uncertain provider outcome.

  return jsonResponse(
    {
      success: false,
      code: "PURCHASE_INTEGRATION_NOT_READY",
      purchases_enabled: false,
    },
    503,
    origin,
  );
});
