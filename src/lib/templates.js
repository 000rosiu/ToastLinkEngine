import { BRAND } from "./constants.js";

export function renderHomePage() {
  return `<!doctype html>
<html lang="en">
<head>
  ${baseHead("ToastLinkEngine")}
</head>
<body>
  <main class="center-shell">
    <section class="status-panel">
      <span class="status-dot"></span>
      <h1>ToastLinkEngine</h1>
      <p>Self-hosted short links for Cloudflare Workers.</p>
      <button class="button" type="button" onclick="goBack()">Back to previous page</button>
    </section>
  </main>
  ${backScript()}
</body>
</html>`;
}

export function renderAdminPage() {
  return `<!doctype html>
<html lang="en">
<head>
  ${baseHead("ToastLinkEngine Admin")}
</head>
<body>
  <main class="admin-shell">
    <header class="topbar">
      <div>
        <p class="eyebrow">ToastLinkEngine</p>
        <h1>Management panel</h1>
      </div>
      <button id="logoutButton" class="ghost-button hidden" type="button">Log out</button>
    </header>

    <section id="loginView" class="panel compact-panel">
      <p class="eyebrow">Authorization</p>
      <h2>Sign in</h2>
      <form id="loginForm" class="stack">
        <input id="tokenInput" type="password" autocomplete="current-password" placeholder="Enter token or password" required>
        <button class="button" type="submit">Sign in</button>
      </form>
      <p id="loginMessage" class="message"></p>
    </section>

    <section id="dashboardView" class="dashboard hidden">
      <form id="linkForm" class="panel form-grid">
        <div class="full-row">
          <p class="eyebrow">New short link</p>
          <h2>Generate link</h2>
        </div>
        <label>
          Slug
          <input id="slugInput" name="slug" maxlength="64" placeholder="optional, e.g. docs">
        </label>
        <label>
          Target URL
          <input id="urlInput" name="url" type="url" placeholder="https://example.org/example" required>
        </label>
        <fieldset>
          <legend>Redirect type</legend>
          <div class="switch-row">
            <label class="radio-pill"><input type="radio" name="type" value="direct" checked>Direct</label>
            <label class="radio-pill"><input type="radio" name="type" value="delayed">Delayed</label>
          </div>
        </fieldset>
        <label id="delayField" class="delay-field hidden">
          Wait (s)
          <input id="delayInput" name="delaySeconds" type="number" min="1" max="120" step="1" value="3">
        </label>
        <fieldset id="promoField" class="promo-field full-row">
          <legend>Advertisement on the redirect page</legend>
          <p class="field-note">This option works for delayed links.</p>
          <label class="checkbox-row"><input id="promoEnabledInput" name="adEnabled" type="checkbox">Enable ad box</label>
          <div class="promo-controls">
            <label>
              Position
              <select id="promoPositionInput" name="adPosition">
                <option value="center">Center</option>
                <option value="left">Left</option>
                <option value="right">Right</option>
              </select>
            </label>
            <label>
              Ad HTML
              <textarea id="promoHtmlInput" name="adHtml" rows="5" placeholder="AdSense code or custom HTML"></textarea>
            </label>
          </div>
        </fieldset>
        <button class="button submit-button" type="submit">Generate</button>
        <p id="formMessage" class="message full-row"></p>
      </form>

      <section class="panel">
        <div class="list-heading">
          <div>
            <p class="eyebrow">KV_NAMESPACE</p>
            <h2>Existing links</h2>
          </div>
          <button id="refreshButton" class="ghost-button" type="button">Refresh</button>
        </div>
        <div id="linksContainer" class="links-container"></div>
      </section>

      <section class="about-panel">
        <div>
          <p class="eyebrow">About</p>
          <h2>ToastLinkEngine</h2>
          <p>
            Lightweight self-hosted URL shortener built for Cloudflare Workers and KV.
            Created by <strong>000rosiu</strong> Released under the <strong>AGPLv3</strong> license.
          </p>
        </div>
      </section>
    </section>
  </main>
  ${adminScript()}
</body>
</html>`;
}

export function renderDelayedPage(targetUrl, origin, delayMs = 3000, adConfig = null) {
  const ad = normalizeAdForRender(adConfig);
  const promoLayoutClass = ad ? "promo-" + ad.position : "promo-none";
  const safeDelayMs = Math.min(Math.max(Number(delayMs) || 3000, 1000), 120000);
  const target = new URL(targetUrl);
  const label = target.hostname.replace(/^www\./, "");

  return `<!doctype html>
<html lang="en">
<head>
  ${baseHead("Redirecting - ToastLinkEngine")}
</head>
<body>
  <main class="center-shell landing-shell">
    <div class="redirect-layout ${promoLayoutClass}">
      ${ad && ad.position === "left" ? renderAdBox(ad) : ""}
    <section class="countdown-panel">
      <p class="eyebrow">ToastLinkEngine Shortlink Service</p>
      <h1>Redirecting to:</h1>
      <p class="target">${escapeHtml(label)}</p>
      <div class="progress-ring" aria-live="polite">
        <svg viewBox="0 0 120 120" role="img" aria-label="Countdown">
          <circle class="track" cx="60" cy="60" r="52"></circle>
          <circle class="meter" cx="60" cy="60" r="52"></circle>
        </svg>
        <span id="count">${Math.ceil(safeDelayMs / 1000)}</span>
      </div>
      <p class="hint">You will be redirected automatically in a moment.</p>
    </section>
      ${ad && ad.position !== "left" ? renderAdBox(ad) : ""}
    </div>
  </main>
  <script>
    const targetUrl = ${JSON.stringify(targetUrl)};
    const count = document.querySelector("#count");
    const meter = document.querySelector(".meter");
    const duration = ${safeDelayMs};
    const startedAt = performance.now();
    const circumference = 2 * Math.PI * 52;

    meter.style.strokeDasharray = circumference;
    meter.style.strokeDashoffset = 0;

    function tick(now) {
      const elapsed = Math.min(now - startedAt, duration);
      const remaining = Math.max(0, duration - elapsed);
      const display = Math.max(1, Math.ceil(remaining / 1000));
      const progress = elapsed / duration;

      count.textContent = remaining <= 0 ? "0" : String(display);
      meter.style.strokeDashoffset = String(circumference * progress);

      if (elapsed < duration) {
        requestAnimationFrame(tick);
      } else {
        window.location.replace(targetUrl);
      }
    }

    requestAnimationFrame(tick);
  </script>
</body>
</html>`;
}

export function renderErrorPage(code, message) {
  return `<!doctype html>
<html lang="en">
<head>
  ${baseHead(`${code} - ToastLinkEngine`)}
</head>
<body>
  <main class="center-shell">
    <section class="status-panel error-panel">
      <p class="eyebrow">ToastLinkEngine</p>
      <h1>${escapeHtml(code)}</h1>
      <p>${escapeHtml(message)}</p>
      <button class="button" type="button" onclick="goBack()">Back to previous page</button>
    </section>
  </main>
  ${backScript()}
</body>
</html>`;
}

function adminScript() {
  return `<script>
    const tokenKey = "toastlinkengine-token";
    const state = {
      token: localStorage.getItem(tokenKey) || "",
      links: [],
    };

    const loginView = document.querySelector("#loginView");
    const dashboardView = document.querySelector("#dashboardView");
    const loginForm = document.querySelector("#loginForm");
    const linkForm = document.querySelector("#linkForm");
    const logoutButton = document.querySelector("#logoutButton");
    const refreshButton = document.querySelector("#refreshButton");
    const linksContainer = document.querySelector("#linksContainer");
    const loginMessage = document.querySelector("#loginMessage");
    const formMessage = document.querySelector("#formMessage");
    const delayField = document.querySelector("#delayField");
    const delayInput = document.querySelector("#delayInput");
    const promoField = document.querySelector("#promoField");
    const promoEnabledInput = document.querySelector("#promoEnabledInput");
    const promoPositionInput = document.querySelector("#promoPositionInput");
    const promoHtmlInput = document.querySelector("#promoHtmlInput");

    loginForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      state.token = document.querySelector("#tokenInput").value.trim();
      localStorage.setItem(tokenKey, state.token);
      await loadLinks();
    });

    linkForm.querySelectorAll('input[name="type"]').forEach((input) => {
      input.addEventListener("change", toggleDelayField);
    });

    linkForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      formMessage.textContent = "";

      try {
        const formData = new FormData(linkForm);
        const result = await requestAdmin("/admin/links", {
          method: "POST",
          body: JSON.stringify({
            slug: String(formData.get("slug") || "").trim(),
            url: String(formData.get("url") || "").trim(),
            type: String(formData.get("type") || "direct"),
            delaySeconds: Number(formData.get("delaySeconds") || 3),
            adEnabled: promoEnabledInput.checked,
            adPosition: promoPositionInput.value,
            adHtml: promoHtmlInput.value,
          }),
        });

        formMessage.textContent = "Saved: /" + result.link.slug;
        linkForm.reset();
        linkForm.querySelector('input[value="direct"]').checked = true;
        delayInput.value = "3";
        promoEnabledInput.checked = false;
        promoPositionInput.value = "center";
        promoHtmlInput.value = "";
        toggleDelayField();
        await loadLinks();
      } catch (error) {
        formMessage.textContent = error.message;
      }
    });

    logoutButton.addEventListener("click", () => {
      localStorage.removeItem(tokenKey);
      state.token = "";
      state.links = [];
      render();
    });

    refreshButton.addEventListener("click", loadLinks);
    toggleDelayField();


    function toggleDelayField() {
      const delayed = linkForm.querySelector('input[name="type"]:checked')?.value === "delayed";
      delayField.classList.toggle("hidden", !delayed);
      delayInput.disabled = !delayed;
      promoField.dataset.disabled = String(!delayed);
      promoField.querySelectorAll("input, select, textarea").forEach((field) => {
        field.disabled = !delayed;
      });
    }

    async function loadLinks() {
      try {
        const data = await requestAdmin("/admin/links");
        state.links = data.links || [];
        loginMessage.textContent = "";
        render();
      } catch (error) {
        loginMessage.textContent = error.message;
        state.links = [];
        render();
      }
    }

    async function requestAdmin(path, options = {}) {
      const response = await fetch(path, {
        ...options,
        headers: {
          "content-type": "application/json",
          authorization: "Bearer " + state.token,
          ...(options.headers || {}),
        },
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.error || "Request failed");
      }

      return data;
    }

    function render() {
      const isLoggedIn = Boolean(state.token) && !loginMessage.textContent;
      loginView.classList.toggle("hidden", isLoggedIn);
      dashboardView.classList.toggle("hidden", !isLoggedIn);
      logoutButton.classList.toggle("hidden", !isLoggedIn);

      if (!isLoggedIn) return;

      if (!state.links.length) {
        linksContainer.innerHTML = '<div class="empty-state">No links in KV yet. Add the first short link above.</div>';
        return;
      }

      linksContainer.innerHTML =
        '<div class="table">' +
        '<div class="table-row table-head"><span>Short link</span><span>Target</span><span>Type</span><span>Clicks</span><span>Wait</span><span>Actions</span></div>' +
        state.links.map(renderLinkRow).join("") +
        '</div>';

      linksContainer.querySelectorAll(".link-button").forEach((button) => {
        button.addEventListener("click", () => {
          const link = state.links.find((item) => item.slug === button.dataset.slug);
          if (!link) return;
          linkForm.slug.value = link.slug;
          linkForm.url.value = link.url;
          linkForm.querySelector('input[value="' + link.type + '"]').checked = true;
          delayInput.value = String(Math.round((Number(link.delayMs) || 3000) / 1000));
          promoEnabledInput.checked = Boolean(link.ad?.enabled);
          promoPositionInput.value = link.ad?.position || "center";
          promoHtmlInput.value = link.ad?.html || "";
          toggleDelayField();
          formMessage.textContent = "Editing /" + link.slug;
        });
      });

      linksContainer.querySelectorAll(".delete-button").forEach((button) => {
        button.addEventListener("click", async () => {
          const slug = button.dataset.slug;
          if (!slug || !confirm("Delete link /" + slug + "?")) return;

          try {
            await requestAdmin("/admin/links/" + encodeURIComponent(slug), { method: "DELETE" });
            formMessage.textContent = "Deleted /" + slug;
            await loadLinks();
          } catch (error) {
            formMessage.textContent = error.message;
          }
        });
      });
    }

    function renderLinkRow(link) {
      return '<div class="table-row">' +
        '<button class="link-button" type="button" data-slug="' + escapeAttribute(link.slug) + '">/' + escapeHtml(link.slug) + '</button>' +
        '<a href="' + escapeAttribute(link.url) + '" target="_blank" rel="noreferrer">' + escapeHtml(link.url) + '</a>' +
        '<span class="type-badge">' + escapeHtml(link.type) + '</span>' +
        '<span>' + Number(link.clicks || 0).toLocaleString("en-US") + '</span>' +
        '<span>' + formatDelay(link) + '</span>' +
        '<button class="delete-button" type="button" data-slug="' + escapeAttribute(link.slug) + '">Delete</button>' +
        '</div>';
    }

    function formatDelay(link) {
      if (link.type !== "delayed") return "-";
      return Math.round((Number(link.delayMs) || 3000) / 1000) + "s";
    }

    function escapeHtml(value) {
      return String(value).replace(/[&<>"']/g, (character) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;",
      })[character]);
    }

    function escapeAttribute(value) {
      return escapeHtml(value).replace(/` + "`" + `/g, "&#096;");
    }

    if (state.token) {
      loadLinks();
    } else {
      render();
    }
  </script>`;
}

function normalizeAdForRender(ad) {
  if (!ad?.enabled || !ad?.html) return null;

  const position = ["left", "center", "right"].includes(ad.position) ? ad.position : "center";

  return {
    position,
    html: String(ad.html),
  };
}

function renderAdBox(ad) {
  return `<aside class="content-slot content-slot-${ad.position}" aria-label="Advertisement">${ad.html}</aside>`;
}

function backScript() {
  return `<script>
    function goBack() {
      if (window.history.length > 1) {
        window.history.back();
        return;
      }

      window.location.href = "/";
    }
  </script>`;
}

function baseHead(title) {
  return `<meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700&display=swap" rel="stylesheet">
  <style>
    :root {
      color-scheme: dark;
      --brand: ${BRAND};
      --bg: #0b0f12;
      --panel: #161b22;
      --text: #eef5f2;
      --muted: #91a09a;
      --border: rgba(255, 255, 255, 0.1);
    }

    * {
      box-sizing: border-box;
    }

    body {
      min-height: 100vh;
      margin: 0;
      overflow-x: hidden;
      background: var(--bg);
      color: var(--text);
      font-family: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    }

    a {
      color: var(--brand);
      text-decoration: none;
      transition: opacity 160ms ease;
    }

    a:hover {
      opacity: 0.78;
    }

    h1,
    h2,
    p {
      margin-top: 0;
    }

    h1 {
      margin-bottom: 0.65rem;
      font-size: clamp(2rem, 5vw, 4.2rem);
      line-height: 1;
    }

    h2 {
      margin-bottom: 1rem;
      font-size: 1.05rem;
    }

    input {
      width: 100%;
      min-height: 44px;
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 8px;
      background: #0f1418;
      color: var(--text);
      font: inherit;
      outline: none;
      padding: 0.8rem 0.9rem;
      transition: border-color 160ms ease, background 160ms ease;
    }

    select,
    textarea {
      width: 100%;
      min-height: 44px;
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 8px;
      background: #0f1418;
      color: var(--text);
      font: inherit;
      outline: none;
      padding: 0.8rem 0.9rem;
      transition: border-color 160ms ease, background 160ms ease;
    }

    textarea {
      min-height: 120px;
      resize: vertical;
    }

    input:focus,
    select:focus,
    textarea:focus {
      border-color: var(--brand);
      background: #111820;
    }

    label,
    legend {
      color: var(--muted);
      display: grid;
      gap: 0.55rem;
      font-size: 0.82rem;
    }

    fieldset {
      border: 0;
      margin: 0;
      padding: 0;
    }

    .promo-field {
      display: grid;
      gap: 0.75rem;
    }

    .promo-field[data-disabled="true"] {
      opacity: 0.58;
    }

    .field-note {
      color: var(--muted);
      font-size: 0.78rem;
      margin-bottom: 0;
    }

    .promo-controls {
      display: grid;
      grid-template-columns: minmax(150px, 0.35fr) minmax(0, 1fr);
      gap: 1rem;
    }

    .checkbox-row {
      align-items: center;
      display: flex;
      flex-direction: row;
      gap: 0.5rem;
    }

    .checkbox-row input {
      width: auto;
      min-height: auto;
      accent-color: var(--brand);
    }

    button {
      font: inherit;
    }

    .center-shell {
      width: 100%;
      min-height: 100vh;
      display: grid;
      place-items: center;
      padding: 1.25rem;
    }

    .admin-shell {
      width: min(1120px, calc(100% - 2rem));
      margin: 0 auto;
      padding: 2rem 0;
    }

    .topbar,
    .list-heading {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      margin-bottom: 1rem;
    }

    .topbar h1 {
      font-size: clamp(1.8rem, 4vw, 3.3rem);
    }

    .panel,
    .status-panel,
    .countdown-panel {
      border: 1px solid var(--border);
      border-radius: 8px;
      background: var(--panel);
    }

    .panel {
      padding: 1.25rem;
    }

    .status-panel,
    .countdown-panel {
      width: min(620px, 100%);
      padding: clamp(1.4rem, 4vw, 2.25rem);
      text-align: center;
    }

    .status-panel {
      display: grid;
      justify-items: center;
    }

    .status-panel > *,
    .countdown-panel > * {
      max-width: 100%;
    }

    .status-panel h1,
    .countdown-panel h1 {
      max-width: 100%;
      overflow-wrap: anywhere;
      font-size: clamp(1.65rem, 9vw, 2.8rem);
      line-height: 1.08;
    }

    .status-panel p,
    .hint {
      color: var(--muted);
    }

    .status-dot {
      display: inline-block;
      width: 0.8rem;
      height: 0.8rem;
      margin-bottom: 1rem;
      border-radius: 999px;
      background: var(--brand);
    }

    .button,
    .ghost-button,
    .link-button,
    .delete-button {
      border-radius: 8px;
      cursor: pointer;
      transition: border-color 160ms ease, background 160ms ease, opacity 160ms ease;
    }

    .button {
      display: inline-flex;
      justify-content: center;
      align-items: center;
      min-height: 44px;
      border: 1px solid var(--brand);
      background: var(--brand);
      color: #06100d;
      font-weight: 700;
      padding: 0.85rem 1.1rem;
    }

    .button:hover,
    .ghost-button:hover,
    .link-button:hover,
    .delete-button:hover {
      opacity: 0.82;
    }

    .ghost-button {
      min-height: 40px;
      border: 1px solid rgba(255, 255, 255, 0.12);
      background: transparent;
      color: var(--text);
      padding: 0.65rem 0.9rem;
    }

    .link-button,
    .delete-button {
      border: 1px solid transparent;
      background: transparent;
      padding: 0.35rem 0.5rem;
      text-align: left;
    }

    .link-button {
      color: var(--brand);
    }

    .delete-button {
      color: #ff7b72;
    }

    .dashboard {
      display: grid;
      gap: 1rem;
    }

    .compact-panel {
      width: min(480px, 100%);
      margin: 3rem auto 0;
    }

    .stack {
      display: grid;
      gap: 0.8rem;
    }

    .form-grid {
      display: grid;
      grid-template-columns: minmax(0, 0.7fr) minmax(0, 1.3fr) auto minmax(100px, 0.45fr) auto;
      gap: 1rem;
      align-items: end;
    }

    .full-row {
      grid-column: 1 / -1;
    }

    .switch-row {
      display: flex;
      min-height: 44px;
      gap: 0.5rem;
    }

    .radio-pill {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 0.35rem;
      min-width: 108px;
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 8px;
      background: #0f1418;
      color: var(--text);
      padding: 0.6rem 0.75rem;
    }

    .delay-field input {
      max-width: 120px;
    }

    .radio-pill input {
      width: auto;
      min-height: auto;
      accent-color: var(--brand);
    }

    .submit-button {
      min-width: 126px;
    }

    .message {
      min-height: 1.4rem;
      margin: 0;
      color: var(--brand);
      font-size: 0.82rem;
    }

    .links-container {
      overflow-x: auto;
    }

    .table {
      min-width: 940px;
      display: grid;
      gap: 0.45rem;
    }

    .table-row {
      display: grid;
      grid-template-columns: 1fr minmax(280px, 2.2fr) 0.65fr 0.65fr 0.65fr 0.55fr;
      gap: 0.8rem;
      align-items: center;
      border: 1px solid rgba(255, 255, 255, 0.07);
      border-radius: 8px;
      background: #0f1418;
      padding: 0.75rem;
    }

    .table-head {
      color: var(--muted);
      background: transparent;
      border-color: transparent;
      font-size: 0.78rem;
    }

    .table-row a {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .type-badge {
      width: fit-content;
      border: 1px solid var(--border);
      border-radius: 999px;
      color: var(--brand);
      padding: 0.24rem 0.5rem;
    }

    .empty-state {
      border: 1px dashed var(--border);
      border-radius: 8px;
      color: var(--muted);
      padding: 1rem;
      text-align: center;
    }

    .about-panel {
      border: 1px solid rgba(255, 255, 255, 0.07);
      border-radius: 8px;
      color: var(--muted);
      padding: 1rem;
      font-size: 0.78rem;
    }

    .about-panel p {
      margin-bottom: 0;
    }

    .about-panel h2 {
      color: var(--text);
      margin-bottom: 0.45rem;
    }

    .about-panel strong {
      color: var(--text);
      font-weight: 700;
    }

    .eyebrow {
      margin-bottom: 0.5rem;
      color: var(--brand);
      overflow-wrap: anywhere;
      font-size: 0.78rem;
      font-weight: 700;
      letter-spacing: 0;
      text-transform: uppercase;
    }

    .hidden {
      display: none !important;
    }

    .landing-shell {
      background: var(--bg);
    }

    .redirect-layout {
      width: min(1040px, 100%);
      display: grid;
      gap: 1rem;
      align-items: center;
    }

    .redirect-layout.promo-left,
    .redirect-layout.promo-right {
      grid-template-columns: minmax(220px, 0.7fr) minmax(320px, 1fr);
    }

    .redirect-layout.promo-right {
      grid-template-columns: minmax(320px, 1fr) minmax(220px, 0.7fr);
    }

    .content-slot {
      width: 100%;
      min-height: 140px;
      border: 1px dashed var(--border);
      border-radius: 8px;
      background: #0f1418;
      padding: 1rem;
      overflow-wrap: anywhere;
    }

    .countdown-panel {
      position: relative;
      z-index: 1;
    }

    .target {
      max-width: 100%;
      color: var(--brand);
      font-size: clamp(1.2rem, 7vw, 2.2rem);
      font-weight: 700;
      overflow-wrap: anywhere;
      word-break: break-word;
    }

    .progress-ring {
      position: relative;
      width: 160px;
      height: 160px;
      margin: 1.5rem auto;
    }

    .progress-ring svg {
      width: 100%;
      height: 100%;
      transform: rotate(-90deg);
    }

    .progress-ring circle {
      fill: none;
      stroke-width: 8;
    }

    .track {
      stroke: rgba(255, 255, 255, 0.08);
    }

    .meter {
      stroke: var(--brand);
      stroke-linecap: round;
      transition: stroke-dashoffset 100ms linear;
    }

    #count {
      position: absolute;
      inset: 0;
      display: grid;
      place-items: center;
      color: var(--text);
      font-size: 3.5rem;
      font-weight: 700;
    }

    @media (max-width: 860px) {
      .form-grid {
        grid-template-columns: 1fr;
      }

      .promo-controls,
      .redirect-layout.promo-left,
      .redirect-layout.promo-right {
        grid-template-columns: 1fr;
      }

      .topbar,
      .list-heading {
        align-items: flex-start;
        flex-direction: column;
      }

      .submit-button {
        width: 100%;
      }
    }
  </style>`;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;",
  })[character]);
}
