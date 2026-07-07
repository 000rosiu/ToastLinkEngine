import { isAuthorized } from "./lib/auth.js";
import { deleteLink, getLink, incrementClicks, isValidSlug, listLinks, upsertLink } from "./lib/links.js";
import { html, json } from "./lib/responses.js";
import { renderAdminPage, renderDelayedPage, renderErrorPage, renderHomePage } from "./lib/templates.js";

export default {
  async fetch(request, env, ctx) {
    try {
      return await handleRequest(request, env, ctx);
    } catch (error) {
      if (error.status && error.status >= 400 && error.status < 500) {
        return json({ error: error.message }, error.status);
      }

      console.error(error);
      return html(renderErrorPage("500", "Internal server error."), 500);
    }
  },
};

async function handleRequest(request, env, ctx) {
  const url = new URL(request.url);
  const { pathname } = url;

  if (pathname === "/") {
    return html(renderHomePage());
  }

  if (pathname === "/admin") {
    return html(renderAdminPage());
  }

  if (pathname === "/admin/links" || pathname.startsWith("/admin/links/")) {
    return handleAdminLinks(request, env, pathname);
  }

  if (request.method !== "GET" && request.method !== "HEAD") {
    return json({ error: "Method not allowed" }, 405, { allow: "GET, HEAD" });
  }

  const slug = pathname.slice(1);
  if (!isValidSlug(slug)) {
    return html(renderErrorPage("404", "Short link not found."), 404);
  }

  return handleSlug(slug, request, env, ctx);
}

async function handleAdminLinks(request, env, pathname) {
  if (!(await isAuthorized(request, env))) {
    return json({ error: "Unauthorized" }, 401);
  }

  if (pathname !== "/admin/links") {
    const slug = pathname.slice("/admin/links/".length);

    if (!isValidSlug(slug)) {
      return json({ error: "Invalid slug" }, 400);
    }

    if (request.method === "DELETE") {
      return json(await deleteLink(env, slug));
    }

    return json({ error: "Method not allowed" }, 405, { allow: "DELETE" });
  }

  if (request.method === "GET") {
    return json({ links: await listLinks(env) });
  }

  if (request.method === "POST") {
    return json(await upsertLink(request, env), 201);
  }

  return json({ error: "Method not allowed" }, 405, { allow: "GET, POST" });
}

async function handleSlug(slug, request, env, ctx) {
  const link = await getLink(env, slug);

  if (!link) {
    return html(renderErrorPage("404", "Short link not found."), 404);
  }

  ctx.waitUntil(incrementClicks(env, slug, link));

  if (link.type === "direct") {
    return Response.redirect(link.url, 302);
  }

  if (link.type === "delayed") {
    return html(renderDelayedPage(link.url, new URL(request.url).origin, link.delayMs, link.ad));
  }

  return html(renderErrorPage("500", "Unknown redirect type."), 500);
}
