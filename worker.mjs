// CSP script-src (CSP_SCRIPT_SRC wrangler var):
//   unset / anything else -> no script-src of either kind (the default). The
//                            enforced header still carries base-uri,
//                            object-src, frame-src, frame-ancestors and
//                            form-action on every response.
//   "enforce"             -> script-src joins the enforced header, by an
//                            explicit per-site decision.
// The default used to be Content-Security-Policy-Report-Only with no report
// endpoint: it enforced nothing, reported nowhere, and every browser logged a
// console error about it on every page, which the QA tester reported as the
// site's defect (Mashup Creator run_0a7bd2d5-2e9-infra-qa, 2026-11-14).
// Enforcing by default is not safe yet: the sites' ad and analytics tags load
// scripts the allowlist cannot foresee, and a blocked script is a broken tool
// or lost revenue that nothing on the page reports.
// The enforce allowlist comes from dist/__shipsite/csp.json (written by the
// postbuild generate-csp-manifest.mjs): per-route sha256 hashes for inline
// scripts plus the sanctioned external script hosts, with 'wasm-unsafe-eval'
// and blob: for the in-browser tools (WebAssembly decoders, blob-URL workers
// and audio worklets). A missing manifest or an unmapped route fails open: no
// script-src is sent for that response, with a console note so the gap is
// observable.
// The site's own API lives in this file (see handleApiRequest near the
// bottom). Sign-in and payments mount the platform kit first; the contact
// form and the page kit's events path are the site's own.
import { handleShipsiteAuth } from "./lib/shipsite-auth.mjs";
import { handleShipsiteRelay } from "./lib/shipsite-relay.mjs";

const cspManifestCache = new WeakMap();

// The site's analytics report through its own Content-Security-Policy. A
// feature that reaches another host (sign-in, payments, a model download)
// adds that host to the header's connect-src or script-src; the measurement
// hosts stay beside it, whatever else the header names. Pitch Changer
// (2026-12-10): the build that turned sign-in on wrote `connect-src 'self'`
// plus Google's sign-in hosts, and every GA4 and Plausible hit was refused
// while the page still carried both tags. withMeasurementHosts runs on the
// final header, so the header can grow anywhere above it. A directive the
// header leaves out allows everything already; with default-src only, the
// directive is spelled out from it. Must stay a superset of what
// shared/measurement-csp.ts reads on the live page.
const MEASUREMENT_SCRIPT_HOSTS = [
  "https://www.googletagmanager.com", "https://*.googletagmanager.com",
  "https://www.google-analytics.com", "https://*.google-analytics.com",
  "https://www.clarity.ms", "https://*.clarity.ms",
  "https://static.cloudflareinsights.com",
  "https://plausible.io",
];
const MEASUREMENT_CONNECT_HOSTS = [
  ...MEASUREMENT_SCRIPT_HOSTS,
  "https://*.analytics.google.com", "https://www.google.com",
  "https://cloudflareinsights.com",
];

/** `policy` with the measurement hosts (plus `extraHosts`: the site's own Plausible and ad hosts from csp.json) in its connect-src and script-src. */
export function withMeasurementHosts(policy, extraHosts = []) {
  const parts = String(policy ?? "").split(";").map((part) => part.trim()).filter(Boolean);
  const named = (name) => parts.findIndex((part) => part.split(/\s+/)[0].toLowerCase() === name);
  const fallback = named("default-src");
  for (const [directive, hosts] of [["connect-src", MEASUREMENT_CONNECT_HOSTS], ["script-src", MEASUREMENT_SCRIPT_HOSTS]]) {
    let at = named(directive);
    if (at < 0) {
      if (fallback < 0) continue;
      parts.push(`${directive} ${parts[fallback].split(/\s+/).slice(1).join(" ")}`.trim());
      at = parts.length - 1;
    }
    const [name, ...sources] = parts[at].split(/\s+/);
    const kept = sources.filter((source) => source.toLowerCase() !== "'none'");
    const have = new Set(kept.map((source) => source.toLowerCase()));
    const added = [...hosts, ...extraHosts.filter((host) => /^https:\/\/[a-z0-9*.-]+$/i.test(String(host)))].filter((host) => !have.has(host.toLowerCase()) && have.add(host.toLowerCase()));
    if (!added.length && kept.length === sources.length) continue;
    parts[at] = [name, ...(kept.length || added.length ? [...kept, ...added] : ["'none'"])].join(" ");
  }
  return parts.join("; ");
}

function loadCspManifest(env, requestUrl) {
  let cached = cspManifestCache.get(env.ASSETS);
  if (!cached) {
    cached = env.ASSETS.fetch(new URL("/__shipsite/csp.json", requestUrl))
      .then(async (response) => {
        if (!response.ok) throw new Error(`status_${response.status}`);
        const manifest = await response.json();
        if (!manifest || typeof manifest !== "object" || typeof manifest.routes !== "object" || manifest.routes === null) {
          throw new Error("malformed_manifest");
        }
        return manifest;
      })
      .catch((error) => {
        console.warn(`csp-manifest-unavailable: withholding script-src (fail-open): ${error?.message ?? error}`);
        return null;
      });
    cspManifestCache.set(env.ASSETS, cached);
  }
  return cached;
}

// Request pathname -> manifest route key. Must stay behavior-identical to
// routeKeyForDistPath in scripts/generate-csp-manifest.mjs.
export function cspRouteKey(pathname) {
  let path = pathname;
  if (path.endsWith("/index.html")) path = path.slice(0, -"/index.html".length);
  else if (path.endsWith(".html")) path = path.slice(0, -".html".length);
  while (path.length > 1 && path.endsWith("/")) path = path.slice(0, -1);
  return path === "" ? "/" : path;
}

// huggingface.co answers a model download whose Referer is a *.workers.dev
// page with a 404 and no CORS header, while the same request with no Referer,
// or with a custom-domain or pages.dev Referer, gets its CDN redirect and
// Access-Control-Allow-Origin (measured 2026-11-17). Under
// strict-origin-when-cross-origin every preview's on-device model failed to
// load and the tool fell back silently (Mashup Creator HTDemucs). A page on
// workers.dev (previews, dev Workers, a site with no domain yet) therefore
// sends no Referer off its own origin; a site on its own domain keeps the
// default policy, so ad networks, partners' referral reports and API keys
// restricted by referrer still see where the visitor came from. Must stay
// behavior-identical to referrerPolicyFor in worker.backend.mjs.
export function referrerPolicyFor(requestUrl) {
  let host = "";
  try { host = new URL(requestUrl).hostname.toLowerCase(); } catch { /* unparsable: strictest */ return "same-origin"; }
  return host === "workers.dev" || host.endsWith(".workers.dev") ? "same-origin" : "strict-origin-when-cross-origin";
}

// Search hygiene the asset layer leaves out (claude-seo audit of Beat Maker,
// 2026-11-18). Must stay behavior-identical to the same functions in
// worker.backend.mjs.
// - A visitor or crawler on plain http is sent to https once, permanently.
//   HSTS only works after a first https visit, and http answered 200, so
//   every page also existed at a second, insecure URL. Local hosts
//   (wrangler dev, the local stack) keep http.
export function httpsRedirectFor(requestUrl) {
  let url;
  try { url = new URL(requestUrl); } catch { return null; }
  if (url.protocol !== "http:") return null;
  const host = url.hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".localhost") || /^[\d.]+$/.test(host) || host.startsWith("[")) return null;
  url.protocol = "https:";
  return url.toString();
}

// - A page or crawler request is moved with 301. Any other method (a
//   webhook or form POST sent to http) gets 308, because a 301 lets the
//   client resend it as a GET without its body.
export function httpsRedirectStatus(method) {
  return method === "GET" || method === "HEAD" ? 301 : 308;
}

// - The asset layer's trailing-slash redirect (/pricing -> /pricing/) is a
//   307, which says "temporary"; the slash URL is the canonical one for
//   good, so the redirect says so (308 keeps the method like 307 does).
export function permanentRedirectStatus(status) {
  return status === 307 ? 308 : status;
}

// - Next's hashed build output (/_next/static/), and the platform files
//   emit-static-assets.mjs names by their hash (/__shipsite/static/), never
//   change under their name, yet they were served max-age=0, so every page
//   view re-checked every script and stylesheet. Hashed files are cached for
//   a year, on a 304 too, since a revalidation answer replaces the cached
//   headers.
export function cacheControlFor(pathname, status) {
  return (status === 200 || status === 304) && (pathname.startsWith("/_next/static/") || pathname.startsWith("/__shipsite/static/")) ? "public, max-age=31536000, immutable" : null;
}

export function publicHostRedirect(request, env) {
  if (env.SHIPSITE_ENVIRONMENT !== "production" || !["GET", "HEAD"].includes(request.method)) return null;
  const url = new URL(request.url);
  let site;
  try { site = new URL(env.NEXT_PUBLIC_SITE_URL); } catch { return null; }
  if (site.protocol !== "https:" || site.port || site.pathname !== "/" || url.port || url.protocol !== "https:" ||
      !site.hostname.includes(".") || /(?:^|\.)(?:workers\.dev|pages\.dev|localhost)$/.test(site.hostname)) return null;
  const twin = site.hostname.startsWith("www.") ? site.hostname.slice(4) : "www." + site.hostname;
  if (url.hostname !== twin || !/^\/(?:[a-z0-9-]+\/)*[a-z0-9-]*$|^\/(?:robots\.txt|sitemap\.xml)$/i.test(url.pathname) ||
      /\/(?:api|auth|oauth|callback|login|logout|sign-?in|sign-?up|account|billing|checkout|pay|payment|webhook|admin)(?:\/|$)/i.test(url.pathname) ||
      /(?:^|[?&])(?:code|token|state|session_id)=/i.test(url.search)) return null;
  url.hostname = site.hostname;
  return url.href;
}

// Keep only public content-addressed styles at the edge. Never substitute a
// different version for a replay, or cache the HTML of a missing asset.
async function retainedStyle(request, response, env, ctx) {
  const url = new URL(request.url);
  if (env.SHIPSITE_ENVIRONMENT !== "production" || request.method !== "GET" || url.search ||
      request.headers.has("Authorization") || request.headers.has("Range") ||
      !/^\/(?:_next\/static\/(?:chunks|css)|__shipsite\/static)\/(?:recipe\.)?[a-z0-9_-]{8,}\.css$/i.test(url.pathname)) return response;
  try {
    const cache = globalThis.caches?.default;
    if (!cache) return response;
    if (response.status === 404) {
      const old = await cache.match(url.href);
      if (old?.status === 200 && old.headers.get("X-Shipsite-Style") === "1" && /^text\/css\b/i.test(old.headers.get("Content-Type"))) return old;
    }
    if (ctx?.waitUntil && response.status === 200 && /^text\/css\b/i.test(response.headers.get("Content-Type")) &&
        !response.headers.has("Set-Cookie") && !/private|no-store/i.test(response.headers.get("Cache-Control"))) {
      const copy = new Response(response.clone().body, { headers: {
        "Content-Type": "text/css; charset=utf-8", "Cache-Control": "public, max-age=2592000, immutable", "X-Shipsite-Style": "1",
      } });
      ctx.waitUntil(cache.put(url.href, copy).catch(() => {}));
    }
  } catch { /* Cache availability never blocks asset delivery. */ }
  return response;
}

// ---------- The site's own API (declared by the plan's backend contract) ----------
// Free-first: the tools run in the visitor's browser and never call this
// Worker. These paths answer the platform's "not set up" states until the
// owner adds sign-in and payment keys, store contact messages in D1, and
// accept the page kit's event aggregates. A route a visitor could open
// answers with a human page, never raw JSON.

const PAY_KEYS = ["PAYMENT_SECRET_KEY", "PAYMENT_LIVE_SECRET_KEY", "PAYMENT_API_KEY"];

function payKeysBound(env) {
  return PAY_KEYS.some((name) => typeof env?.[name] === "string" && env[name].length >= 20);
}

function wantsHtml(request) {
  return (request.headers.get("accept") ?? "").includes("text/html");
}

function apiJson(body, status = 200, extra = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "Strict-Transport-Security": "max-age=31536000; includeSubDomains; preload",
      ...extra,
    },
  });
}

function humanPage(env, { status = 503, title, lead, note }) {
  const preview = env?.SHIPSITE_ENVIRONMENT === "preview";
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${preview ? '<meta name="robots" content="noindex, nofollow">' : ""}<title>${title} – Free BPM Finder Online</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#101826;color:#e8edf5;font:16px/1.6 system-ui,-apple-system,'Segoe UI',sans-serif}main{max-width:34rem;padding:3rem 2rem}mark{background:none;color:#ffb43a}h1{font-size:1.6rem;line-height:1.25;margin:.5rem 0 .75rem}p{margin:.5rem 0;color:#b7c2d4}a{color:#ffb43a;font-weight:600}small{color:#8a97ab;display:block;margin-top:1.5rem}</style></head><body><main><mark>&#9679;</mark><h1>${title}</h1><p>${lead}</p><p><a href="/pricing/">See the plans</a> &middot; <a href="/">Back to the BPM finder</a></p>${note ? `<small>${note}</small>` : ""}</main></body></html>`;
  return new Response(html, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "Strict-Transport-Security": "max-age=31536000; includeSubDomains; preload",
      "Referrer-Policy": "no-referrer",
      ...(preview ? { "X-Robots-Tag": "noindex, nofollow" } : {}),
    },
  });
}

// The pricing contract's tiers, verbatim in number: free browser analysis,
// Pro at $5.99/month, the same Pro billed yearly at $39 ($3.25 a month).
const PLAN_CATALOG = {
  free: {
    id: "free",
    name: "Free",
    price_usd: 0,
    period: "month",
    limits: { files_per_run: 1, batch_runs_per_day: 0, csv_exports_per_day: null, runs_in_browser: true, cloud_precision: false, priority_queue: false },
    features: [
      "Unlimited single-song BPM, key and Camelot detection, free",
      "Half/double tempo, 4/4 vs 3/4 and honest low-confidence warnings",
      "Runs in your browser — files never leave your device",
    ],
  },
  pro: {
    id: "pro",
    name: "Pro",
    price_usd: 5.99,
    period: "month",
    limits: { files_per_run: 100, batch_runs_per_day: 50, csv_exports_per_day: 200, runs_in_browser: true, cloud_precision: true, priority_queue: true },
    features: [
      "Analyze a whole folder of up to 100 files per run",
      "Up to 50 batch runs and 200 CSV exports a day",
      "High-precision cloud re-check for tricky tracks",
    ],
  },
  "pro-yearly": {
    id: "pro-yearly",
    name: "Pro",
    price_usd: 39,
    period: "year",
    equivalent_monthly_usd: 3.25,
    limits: { files_per_run: 100, batch_runs_per_day: 50, csv_exports_per_day: 200, runs_in_browser: true, cloud_precision: true, priority_queue: true },
    features: [
      "Everything in Pro monthly",
      "One yearly payment of $39 — $3.25 a month equivalent",
      "Save 45% against paying monthly",
    ],
  },
};

function payStatus(env) {
  const bound = payKeysBound(env);
  const live = PAY_KEYS.some((name) => String(env?.[name] ?? "").startsWith("sk_live_"));
  return apiJson({
    keysBound: bound,
    mode: bound ? (live ? "live" : "test") : env?.SHIPSITE_ENVIRONMENT === "production" ? "live" : "test",
    project: typeof env?.SHIPSITE_PROJECT_ID === "string" ? env.SHIPSITE_PROJECT_ID : null,
    products: {},
  });
}

function payPlan(env, url) {
  const sessionId = url.searchParams.get("session_id");
  if (sessionId) {
    // Orders exist only after the owner connects payments. An unknown
    // session stays honestly pending; nothing is granted from a query
    // string alone.
    return apiJson({ status: "pending", plan: null, paid: false });
  }
  return apiJson({
    paid: false,
    plan: null,
    limits: PLAN_CATALOG.free.limits,
    used: {},
    plans: PLAN_CATALOG,
    selling: payKeysBound(env),
    keysBound: payKeysBound(env),
  });
}

function payNotConfigured(request, env, path) {
  const pages = {
    "/api/pay/checkout": { status: 503, title: "Checkout isn't open yet", lead: "Paid plans aren't on sale yet, so there is nothing to check out. Nothing was charged.", note: "When the owner switches payments on, this page becomes the checkout. The tools stay free." },
    "/api/pay/return": { status: 503, title: "No payment was taken", lead: "This page is where checkout returns to after a purchase. Paid plans aren't on sale yet, so no payment happened here.", note: "The tools stay free and run in your browser." },
    "/api/pay/portal": { status: 503, title: "The billing portal isn't open yet", lead: "Subscriptions aren't on sale yet, so there is no billing portal to manage.", note: "When subscriptions start, this page opens the billing portal for signed-in buyers." },
  };
  const page = pages[path] ?? { status: 503, title: "Payments aren't set up yet", lead: "Paid plans aren't on sale yet.", note: "" };
  if (wantsHtml(request)) return humanPage(env, page);
  return apiJson({ error: "payments_not_configured" }, 503);
}

async function payWebhook(request, env) {
  // No payment keys exist yet, so no provider event can be verified or
  // granted. Acknowledge without side effects.
  try { await request.text(); } catch {}
  return apiJson({ error: "payments_not_configured" }, 400);
}

async function authFallback(request, env, path) {
  if (path === "/api/auth/config") {
    // The platform's bridge secrets aren't bound, so sign-in is genuinely
    // not connected: the plan shows as coming soon.
    return apiJson({ sign_in_ready: false, provider: "google", reason: "auth_not_configured" });
  }
  if (path === "/api/auth/me") return apiJson({ signed_in: false, plan: null });
  if (path === "/api/auth/logout") return apiJson({ ok: true, signed_in: false });
  if (path === "/api/auth/google/start") {
    if (wantsHtml(request)) return humanPage(env, { status: 503, title: "Sign-in isn't connected yet", lead: "This site runs free-first, so you don't need an account to find a song's BPM.", note: "Sign-in arrives when the owner connects Google sign-in." });
    return apiJson({ error: "auth_not_configured" }, 503);
  }
  if (path === "/api/auth/google/callback") return apiJson({ error: "auth_not_configured" }, 400);
  return apiJson({ error: "not_found" }, 404);
}

async function sha256Hex(text) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function contactPost(request, env) {
  if (!env.DB) return apiJson({ error: "storage_unavailable" }, 503);
  let payload = null;
  try { payload = await request.json(); } catch {}
  const message = String(payload?.message ?? "").trim();
  const email = String(payload?.email ?? "").trim();
  const path = String(payload?.path ?? "/contact/").slice(0, 300);
  if (!message || !email) return apiJson({ error: "missing_fields", detail: "A message and a reply email are both required." }, 400);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) return apiJson({ error: "invalid_email", detail: "That email address doesn't look valid." }, 400);
  if (message.length > 5000) return apiJson({ error: "too_long", detail: "Please keep the message under 5000 characters." }, 400);
  const ipHash = await sha256Hex(`${request.headers.get("cf-connecting-ip") ?? "unknown"}|free-bpm-finder-online`);
  const hourBucket = Math.floor(Date.now() / 3600000);
  let count = 0;
  try {
    const row = await env.DB
      .prepare("INSERT INTO shipsite_contact_rate (ip_hash, hour_bucket, count) VALUES (?, ?, 1) ON CONFLICT (ip_hash, hour_bucket) DO UPDATE SET count = count + 1 RETURNING count")
      .bind(ipHash, hourBucket)
      .first();
    count = Number(row?.count ?? 1);
  } catch (error) {
    console.error("contact_rate_error", error?.message ?? error);
    return apiJson({ error: "storage_unavailable" }, 503);
  }
  if (count > 12) {
    return apiJson({ error: "rate_limited", detail: "Too many messages in this hour — please try again later." }, 429, { "Retry-After": "3600" });
  }
  await env.DB
    .prepare("INSERT INTO shipsite_contact_messages (email, message, path, ip_hash, created_at) VALUES (?, ?, ?, ?, ?)")
    .bind(email, message.slice(0, 5000), path, ipHash, Date.now())
    .run();
  return apiJson({ ok: true, stored: true });
}

async function eventsPost(request) {
  // Aggregate mode: the page kit's task and funnel events are accepted and
  // dropped. No analytics route or storage exists until the owner connects
  // one, and nothing here retains sid or attempt ids.
  try { await request.text(); } catch {}
  return new Response(null, { status: 204, headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
}

async function handleApiRequest(request, env, ctx) {
  let url;
  try { url = new URL(request.url); } catch { return null; }
  const path = url.pathname.replace(/\/+$/, "") || "/";
  if (!path.startsWith("/api/")) return null;
  try {
    if (path.startsWith("/api/auth/")) {
      const auth = await handleShipsiteAuth(request, env);
      if (auth) return auth;
      return authFallback(request, env, path);
    }
    if (path === "/api/pay/relay") {
      const relay = await handleShipsiteRelay(request, env, { projectId: env?.SHIPSITE_PROJECT_ID, host: url.hostname });
      if (relay) return relay;
      return apiJson({ error: "relay_unconfigured" }, 503);
    }
    if (path === "/api/pay/status") return payStatus(env);
    if (path === "/api/pay/plan") return payPlan(env, url);
    if (path === "/api/pay/webhook") {
      if (request.method !== "POST") {
        if (wantsHtml(request)) return humanPage(env, { status: 405, title: "Nothing to see here", lead: "This address receives payment notifications from our payment provider, not visitors.", note: "" });
        return apiJson({ error: "method_not_allowed" }, 405, { Allow: "POST" });
      }
      return payWebhook(request, env);
    }
    if (path === "/api/pay/checkout" || path === "/api/pay/return" || path === "/api/pay/portal") {
      return payNotConfigured(request, env, path);
    }
    if (path === "/api/_site/contact") {
      if (request.method !== "POST") {
        if (wantsHtml(request)) return humanPage(env, { status: 405, title: "Nothing to see here", lead: "This address receives the site's contact form, not visitors.", note: "The contact form itself lives on the contact page." });
        return apiJson({ error: "method_not_allowed" }, 405, { Allow: "POST" });
      }
      return contactPost(request, env);
    }
    if (path === "/api/_site/events") {
      if (request.method !== "POST") return apiJson({ error: "method_not_allowed" }, 405, { Allow: "POST" });
      return eventsPost(request);
    }
    if (wantsHtml(request)) return humanPage(env, { status: 404, title: "Page not found", lead: "There's no page at this address.", note: "" });
    return apiJson({ error: "not_found" }, 404);
  } catch (error) {
    console.error("api_error", path, error?.message ?? error);
    return apiJson({ error: "internal_error" }, 500);
  }
}

export default {
  async fetch(request, env, ctx) {
    const noindexPreview = env.SHIPSITE_ENVIRONMENT === "preview" ? { "X-Robots-Tag": "noindex, nofollow" } : {};
    const secureUrl = httpsRedirectFor(request.url);
    if (secureUrl) return new Response(null, { status: httpsRedirectStatus(request.method), headers: { Location: secureUrl, "Cache-Control": "public, max-age=3600", ...noindexPreview } });
    const canonical = publicHostRedirect(request, env);
    if (canonical) return new Response(null, { status: 308, headers: { Location: canonical, ...noindexPreview } });
    const api = await handleApiRequest(request, env, ctx);
    if (api) return api;
    const response = await retainedStyle(request, await env.ASSETS.fetch(request), env, ctx);
    const headers = new Headers(response.headers);
    const cacheControl = cacheControlFor(new URL(request.url).pathname, response.status);
    if (cacheControl) headers.set("Cache-Control", cacheControl);
    // The assets layer answers a miss (404) with no Content-Type header at
    // all. Paired with the nosniff header this worker always sets, firefox
    // reports any such script/style miss as `blocked due to MIME type ("")
    // mismatch` — which reads like a serving bug and buried a propagation
    // 404 behind a MIME mystery (run_2873ca24-9c0-infra, 2026-08-12). A body
    // without a declared type is served as plain text, so the block message
    // names an honest type and the 404 stays diagnosable as a 404.
    if (!headers.has("Content-Type")) headers.set("Content-Type", "text/plain; charset=utf-8");
    const preview = env.SHIPSITE_ENVIRONMENT === "preview";
    if (preview) headers.set("X-Robots-Tag", "noindex, nofollow");
    headers.set("Content-Security-Policy", `base-uri 'self'; object-src 'none'; frame-src 'self' https://www.youtube-nocookie.com; frame-ancestors ${preview ? "https://shipsite.ai https://www.shipsite.ai" : "'none'"}; form-action 'self' https://accounts.google.com https://connect.stripe.com`);
    headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains; preload");
    headers.set("X-Content-Type-Options", "nosniff");
    if (!preview) headers.set("X-Frame-Options", "DENY");
    else headers.delete("X-Frame-Options");
    headers.set("Referrer-Policy", referrerPolicyFor(request.url));
    headers.set("Permissions-Policy", "camera=(), microphone=(self), geolocation=()");
    if (env.CF_VERSION_METADATA?.id) headers.set("X-Shipsite-Worker-Version", env.CF_VERSION_METADATA.id);
    const enforceScriptSrc = String(env.CSP_SCRIPT_SRC ?? "").toLowerCase() === "enforce";
    if (enforceScriptSrc && (headers.get("Content-Type") ?? "").toLowerCase().includes("text/html")) {
      const manifest = await loadCspManifest(env, request.url);
      // Unknown paths serve the exported 404 page, so its hashes are the
      // right ones for every 404 response regardless of the requested path.
      const routeKey = response.status === 404 ? "/404" : cspRouteKey(new URL(request.url).pathname);
      const hashes = manifest?.routes?.[routeKey];
      if (Array.isArray(hashes)) {
        const hosts = Array.isArray(manifest.hosts) ? manifest.hosts : [];
        const scriptSrc = ["script-src 'self' 'wasm-unsafe-eval' blob:", ...hosts, ...hashes.map((hash) => `'${hash}'`)].join(" ");
        headers.set("Content-Security-Policy", `${headers.get("Content-Security-Policy")}; ${scriptSrc}; worker-src 'self' blob:`);
      } else if (manifest) {
        console.warn(`csp-route-unmapped:${routeKey} — withholding script-src (fail-open)`);
      }
    }
    const policy = headers.get("Content-Security-Policy") ?? "";
    if (/(^|;)\s*(connect-src|script-src|default-src)\s/i.test(policy) && (headers.get("Content-Type") ?? "").toLowerCase().includes("text/html")) {
      const manifest = await loadCspManifest(env, request.url);
      headers.set("Content-Security-Policy", withMeasurementHosts(policy, Array.isArray(manifest?.hosts) ? manifest.hosts : []));
    }
    const status = permanentRedirectStatus(response.status);
    return new Response(response.body, { status, statusText: status === response.status ? response.statusText : "Permanent Redirect", headers });
  },
};
