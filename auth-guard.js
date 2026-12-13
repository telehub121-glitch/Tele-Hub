
(function () {
  "use strict";

  // Tele-Hub Supabase configuration
  const SUPABASE_URL =
    "https://klgsiayrnvsdssyzghaw.supabase.co";

  // Use the same public publishable key already used
  // in your existing Tele-Hub HTML files.
  const SUPABASE_PUBLISHABLE_KEY =
    "sb_publishable_ME4oLs5hwqCKikYFoVTE0A_ysfdR0Np";

  // These pages require a signed-in customer.
  const PROTECTED_PAGES = new Set([
    "dashboard.html",
    "data.html",
    "airtime.html",
    "cable.html",
    "electricity.html",
    "fund.html",
    "history.html",
    "orders.html",
    "profile.html",
    "admin.html"
  ]);

  const page =
    window.location.pathname.split("/").pop() || "index.html";

  // Leave the homepage, signup and login public.
  if (!PROTECTED_PAGES.has(page)) {
    return;
  }

  // Prevent this guard from starting more than once.
  if (window.__teleHubAuthGuardStarted) {
    return;
  }

  window.__teleHubAuthGuardStarted = true;

  function redirectToLogin() {
    const requestedPage =
      page + window.location.search + window.location.hash;

    window.location.replace(
      "login.html?next=" + encodeURIComponent(requestedPage)
    );
  }

  async function checkAuthentication() {
    try {
      // Wait for the Supabase SDK if the page hasn't loaded it yet.
      if (
        !window.supabase ||
        typeof window.supabase.createClient !== "function"
      ) {
        await new Promise(function (resolve, reject) {
          const existingScript = document.querySelector(
            'script[src*="supabase-js"]'
          );

          if (existingScript) {
            existingScript.addEventListener("load", resolve, {
              once: true
            });

            existingScript.addEventListener(
              "error",
              function () {
                reject(new Error("Supabase SDK failed to load."));
              },
              { once: true }
            );

            return;
          }

          const script = document.createElement("script");
          script.src =
            "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2";
          script.onload = resolve;
          script.onerror = function () {
            reject(new Error("Supabase SDK failed to load."));
          };

          document.head.appendChild(script);
        });
      }

      if (
        !SUPABASE_PUBLISHABLE_KEY ||
        SUPABASE_PUBLISHABLE_KEY.includes("PASTE_YOUR")
      ) {
        throw new Error("Supabase publishable key is missing.");
      }

      const client = window.supabase.createClient(
        SUPABASE_URL,
        SUPABASE_PUBLISHABLE_KEY
      );

      const { data, error } = await client.auth.getUser();

      if (error || !data || !data.user) {
        redirectToLogin();
        return;
      }

      // The customer has a valid signed-in session.
      document.documentElement.dataset.authenticated = "true";

      // Admin authorization must still be checked securely
      // by your existing admin logic and database policies.
    } catch (error) {
      console.error("Tele-Hub authentication check failed:", error);
      redirectToLogin();
    }
  }

  // Hide the page until the authentication check completes.
  document.documentElement.style.visibility = "hidden";

  checkAuthentication().finally(function () {
    // If navigation has not started, show the page.
    // Redirects above replace the current page.
    if (
      document.documentElement.dataset.authenticated === "true"
    ) {
      document.documentElement.style.visibility = "";
    }
  });
})();
