import { KV_BINDING_NAME, SLUG_ALPHABET } from "./constants.js";
import { throwHttp } from "./responses.js";

export async function listLinks(env) {
  ensureKv(env);

  const links = [];
  let cursor;

  do {
    const page = await env[KV_BINDING_NAME].list({ cursor });
    const records = await Promise.all(
      page.keys.map(async ({ name }) => {
        const link = await getLink(env, name);
        return link ? { slug: name, ...link } : null;
      }),
    );

    links.push(...records.filter(Boolean));
    cursor = page.list_complete ? undefined : page.cursor;
  } while (cursor);

  return links.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}

export async function upsertLink(request, env) {
  ensureKv(env);

  let payload;
  try {
    payload = await request.json();
  } catch {
    throwHttp(400, "Invalid JSON body");
  }

  const url = normalizeTargetUrl(payload.url);
  const type = payload.type === "delayed" ? "delayed" : "direct";
  const requestedSlug = String(payload.slug || "").trim();
  const slug = requestedSlug || (await generateUniqueSlug(env));

  if (!isValidSlug(slug)) {
    throwHttp(400, "Slug can contain only letters, numbers, underscores and hyphens, 1-64 chars.");
  }

  const existing = await getLink(env, slug);
  const record = {
    url,
    type,
    delayMs: type === "delayed" ? normalizeDelayMs(payload.delaySeconds ?? payload.delayMs ?? existing?.delayMs) : normalizeDelayMs(existing?.delayMs),
    ad: type === "delayed" ? normalizeAdConfig(payload, existing?.ad) : normalizeAdConfig({}, existing?.ad),
    clicks: Number.isInteger(existing?.clicks) ? existing.clicks : 0,
    createdAt: existing?.createdAt || new Date().toISOString(),
  };

  await env[KV_BINDING_NAME].put(slug, JSON.stringify(record));

  return {
    link: {
      slug,
      ...record,
    },
  };
}

export async function deleteLink(env, slug) {
  ensureKv(env);

  if (!isValidSlug(slug)) {
    throwHttp(400, "Invalid slug");
  }

  const existing = await getLink(env, slug);
  if (!existing) {
    throwHttp(404, "Link not found");
  }

  await env[KV_BINDING_NAME].delete(slug);

  return { deleted: true, slug };
}

export async function getLink(env, slug) {
  ensureKv(env);

  const raw = await env[KV_BINDING_NAME].get(slug);
  if (!raw) return null;

  try {
    const link = JSON.parse(raw);
    if (!link?.url || !link?.type) return null;
    return {
      url: String(link.url),
      type: link.type === "delayed" ? "delayed" : "direct",
      clicks: Number.isInteger(link.clicks) ? link.clicks : 0,
      delayMs: normalizeDelayMs(link.delayMs),
      ad: normalizeAdConfig(link.ad || link),
      createdAt: link.createdAt || null,
    };
  } catch {
    return null;
  }
}

export async function incrementClicks(env, slug, link) {
  const fresh = (await getLink(env, slug)) || link;
  const next = {
    ...fresh,
    clicks: (Number.isInteger(fresh.clicks) ? fresh.clicks : 0) + 1,
  };

  await env[KV_BINDING_NAME].put(slug, JSON.stringify(next));
}

export function isValidSlug(value) {
  return /^[A-Za-z0-9_-]{1,64}$/.test(value);
}

function ensureKv(env) {
  if (!env[KV_BINDING_NAME]) {
    throw new Error(`Missing Cloudflare KV binding: ${KV_BINDING_NAME}`);
  }
}

async function generateUniqueSlug(env) {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const slug = randomSlug(5);
    if (!(await env[KV_BINDING_NAME].get(slug))) {
      return slug;
    }
  }

  return randomSlug(8);
}

function randomSlug(length) {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);

  return Array.from(bytes, (byte) => SLUG_ALPHABET[byte % SLUG_ALPHABET.length]).join("");
}

function normalizeAdConfig(payload = {}, fallback = {}) {
  const source = payload.ad && typeof payload.ad === "object" ? payload.ad : payload;
  const fallbackSource = fallback && typeof fallback === "object" ? fallback : {};
  const requestedPosition = source.adPosition || source.position || fallbackSource.position || "center";
  const position = ["left", "center", "right"].includes(requestedPosition) ? requestedPosition : "center";
  const html = String(source.adHtml ?? source.html ?? fallbackSource.html ?? "").trim();
  const enabled = Boolean(source.adEnabled ?? source.enabled ?? fallbackSource.enabled) && html.length > 0;

  return {
    enabled,
    position,
    html: html.slice(0, 12000),
  };
}

function normalizeDelayMs(value) {
  const fallback = 3000;
  const numeric = Number(value);

  if (!Number.isFinite(numeric) || numeric <= 0) return fallback;

  const milliseconds = numeric <= 120 ? numeric * 1000 : numeric;
  return Math.min(Math.max(Math.round(milliseconds), 1000), 120000);
}

function normalizeTargetUrl(value) {
  const raw = String(value || "").trim();

  try {
    const url = new URL(raw);
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      throw new Error("Unsupported protocol");
    }
    return url.toString();
  } catch {
    throwHttp(400, "Target URL must be a valid http(s) URL.");
  }
}
