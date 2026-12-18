(() => {
  "use strict";

  const REPO = "36aMkpK/visuewbd";
  const BRANCH = "main";
  const API = "https://api.github.com/repos/" + REPO;
  const $ = (id) => document.getElementById(id);

  const DEFAULT_GENRES = [
    { hy: "Դրամա", ru: "Драма", en: "Drama" },
    { hy: "Կատակերգություն", ru: "Комедия", en: "Comedy" },
    { hy: "Մարտաֆիլմ", ru: "Боевик", en: "Action" },
    { hy: "Թրիլեր", ru: "Триллер", en: "Thriller" },
    { hy: "Մելոդրամա", ru: "Мелодрама", en: "Melodrama" },
    { hy: "Քրեական", ru: "Криминал", en: "Crime" },
    { hy: "Արկածային", ru: "Приключения", en: "Adventure" },
    { hy: "Ֆանտաստիկա", ru: "Фантастика", en: "Sci-Fi" },
    { hy: "Սարսափ", ru: "Ужасы", en: "Horror" },
    { hy: "Ընտանեկան", ru: "Семейный", en: "Family" },
    { hy: "Մուլտֆիլմ", ru: "Мультфильм", en: "Animation" },
    { hy: "Փաստագրական", ru: "Документальный", en: "Documentary" }
  ];

  const state = {
    token: "",
    files: {},
    channels: [],
    series: [],
    movies: [],
watchpages: [],
    genres: [],
    settings: {},
    donation: {},
    ads: {},
    watchAds: {},
    schedule: [],
    editor: null,
    uploadTarget: null
  };

  const tabTitles = {
    dashboard: "Գլխավոր վահանակ",
    channels: "Հեռուստաալիքներ",
    series: "Սերիալներ",
    movies: "Ֆիլմեր և մուլտֆիլմեր",
    schedule: "Ժամանակացույց",
    watchpages: "Տելեգրամ / Գաղտնի էջեր",
    donations: "Նվիրատվություններ",
    settings: "Հիմնական կարգավորումներ",
    seo: "SEO կարգավորումներ"
  };

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/>/g, "&gt;").replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function showToast(message, type) {
    const el = $("toast");
    el.textContent = message;
    el.className = "toast show" + (type === "error" ? " error" : "");
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(() => { el.className = "toast"; }, 3600);
  }

  function setBusy(button, busy, label) {
    if (!button) return;
    button.disabled = !!busy;
    if (busy) {
      button.dataset.oldText = button.textContent;
      button.textContent = label || "Պահպանվում է…";
    } else if (button.dataset.oldText) {
      button.textContent = button.dataset.oldText;
      delete button.dataset.oldText;
    }
  }

  function b64ToText(input) {
    const binary = atob(String(input || "").replace(/\s/g, ""));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return new TextDecoder("utf-8").decode(bytes);
  }

  function textToB64(value) {
    const bytes = new TextEncoder().encode(String(value));
    let binary = "";
    for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
    return btoa(binary);
  }

  function encodeB64(str) {
    const raw = String(str == null ? "" : str);
    if (!raw) return "";
    return textToB64(raw);
  }

  function decodeB64(str) {
    const raw = String(str == null ? "" : str).trim();
    if (!raw) return "";
    try { return b64ToText(raw); }
    catch (_) { return ""; }
  }

  function generatePageToken() { const used = new Set([].concat(state.movies || [], state.series || []).map((x) => String((x && (x.pageToken || x.id)) || "")).filter(Boolean)); for (let i = 0; i < 200; i++) { const token = String(7001 + Math.floor(Math.random() * 92999)); if (!used.has(token)) return token; } return String(10000 + Math.floor(Math.random() * 89999)); }

  function decodeLink(value) {
    try { return value ? b64ToText(value) : ""; }
    catch (_) { return ""; }
  }

  function parseEncodedArray(source, globalName) {
    const re = new RegExp("window\\." + globalName + "_B64\\s*=\\s*(['\"])([\\s\\S]*?)\\1");
    const match = source.match(re);
    if (!match) throw new Error(globalName + " կոդավորված տվյալը չի գտնվել։");
    const parsed = JSON.parse(b64ToText(match[2]));
    if (!Array.isArray(parsed)) throw new Error(globalName + " տվյալը զանգված չէ։");
    return parsed;
  }

  function stripComments(source) {
    let out = "";
    let quote = "";
    let escaped = false;
    let lineComment = false;
    let blockComment = false;

    for (let i = 0; i < source.length; i++) {
      const ch = source[i];
      const next = source[i + 1];

      if (lineComment) {
        if (ch === "\n") {
          lineComment = false;
          out += "\n";
        }
        continue;
      }
      if (blockComment) {
        if (ch === "*" && next === "/") {
          blockComment = false;
          i++;
          out += " ";
        }
        continue;
      }
      if (quote) {
        out += ch;
        if (escaped) escaped = false;
        else if (ch === "\\") escaped = true;
        else if (ch === quote) quote = "";
        continue;
      }
      if (ch === '"' || ch === "'") {
        quote = ch;
        out += ch;
        continue;
      }
      if (ch === "/" && next === "/") {
        lineComment = true;
        i++;
        continue;
      }
      if (ch === "/" && next === "*") {
        blockComment = true;
        i++;
        continue;
      }
      out += ch;
    }
    return out;
  }

  function extractBalanced(source, start, openChar, closeChar) {
    let depth = 0;
    let quote = "";
    let escaped = false;
    for (let i = start; i < source.length; i++) {
      const ch = source[i];
      if (quote) {
        if (escaped) escaped = false;
        else if (ch === "\\") escaped = true;
        else if (ch === quote) quote = "";
        continue;
      }
      if (ch === '"' || ch === "'") {
        quote = ch;
        continue;
      }
      if (ch === openChar) depth++;
      if (ch === closeChar) {
        depth--;
        if (depth === 0) return source.slice(start, i + 1);
      }
    }
    throw new Error("Տվյալների փակագծերը սխալ են։");
  }

  function parseJsObjectAssignment(source, variableName) {
    const clean = stripComments(source);
    const marker = "window." + variableName;
    const assignment = clean.indexOf(marker);
    if (assignment < 0) throw new Error(variableName + " կարգավորումը չի գտնվել։");
    const start = clean.indexOf("{", assignment);
    if (start < 0) throw new Error(variableName + " օբյեկտը սխալ է։");
    let literal = extractBalanced(clean, start, "{", "}");
    literal = literal.replace(/,\s*([}\]])/g, "$1");
    literal = literal.replace(/([{,]\s*)([A-Za-z_$][\w$]*)(\s*:)/g, '$1"$2"$3');
    return JSON.parse(literal);
  }

  function parseSchedule(source) {
    const clean = stripComments(source);
    const marker = "window.HAYEROV_SCHEDULE";
    const at = clean.indexOf(marker);
    if (at < 0) throw new Error("Ժամանակացույցի տվյալը չի գտնվել։");
    const start = clean.indexOf("[", at);
    if (start < 0) throw new Error("Ժամանակացույցի զանգվածը սխալ է։");
    const literal = extractBalanced(clean, start, "[", "]").replace(/,\s*([}\]])/g, "$1");
    const result = JSON.parse(literal);
    if (!Array.isArray(result)) throw new Error("Ժամանակացույցը պետք է լինի JSON զանգված։");
    return result;
  }

  function readStringProperty(source, key, fallback) {
    const re = new RegExp("\\b" + key + "\\s*:\\s*(['\"])([\\s\\S]*?)\\1");
    const match = source.match(re);
    return match ? match[2] : (fallback || "");
  }

  function readNumberProperty(source, key, fallback) {
    const re = new RegExp("\\b" + key + "\\s*:\\s*(-?\\d+(?:\\.\\d+)?)");
    const match = source.match(re);
    return match ? Number(match[1]) : fallback;
  }

  function parseSettings(source) {
    const blockMatch = source.match(/linksB64\s*:\s*\{([\s\S]*?)\}/);
    const block = blockMatch ? blockMatch[1] : "";
    const links = {};
    ["telegramChannel", "supportBot", "adsBot", "email"].forEach((key) => {
      const re = new RegExp("\\b" + key + "\\s*:\\s*(['\"])([\\s\\S]*?)\\1");
      const match = block.match(re);
      links[key] = match ? decodeLink(match[2]) : "";
    });
    return {
      siteName: readStringProperty(source, "siteName", "KINO KA"),
      defaultLang: readStringProperty(source, "defaultLang", "hy"),
      redirectDelayMs: readNumberProperty(source, "redirectDelayMs", 1900),
      dayStartHour: readNumberProperty(source, "dayStartHour", 6),
      nightStartHour: readNumberProperty(source, "nightStartHour", 18),
      links: links
    };
  }

  function encodeListFile(variableName, items, exposedName) {
    const encoded = textToB64(JSON.stringify(items, null, 2));
    return "window." + variableName + "_B64 = \"" + encoded + "\";\n" +
      "window." + exposedName + " = window.HayerovCodec ? window.HayerovCodec.decodeJSON(window." + variableName + "_B64) : [];\n";
  }

  function decodeLegacyStream(value) {
    let decoded = decodeLink(value);
    if (decoded && !/^https?:\/\//i.test(decoded)) {
      const secondPass = decodeLink(decoded);
      if (/^https?:\/\//i.test(secondPass)) decoded = secondPass;
    }
    return decoded;
  }

  function splitAndShuffleLink(url) {
    const encoded = textToB64(String(url || ""));
    if (!encoded) return null;
    const chunkSize = Math.max(12, Math.ceil(encoded.length / 5));
    const original = encoded.match(new RegExp(".{1," + chunkSize + "}", "g")) || [];
    const indexed = original.map((value, index) => ({ index, value }));
    for (let i = indexed.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [indexed[i], indexed[j]] = [indexed[j], indexed[i]];
    }
    return { v: 1, order: indexed.map(x => x.index), chunks: indexed.map(x => x.value) };
  }

  function joinShuffledLink(record) {
    try {
      if (!record || record.v !== 1 || !Array.isArray(record.order) || !Array.isArray(record.chunks) || record.order.length !== record.chunks.length) return "";
      const ordered = new Array(record.chunks.length);
      record.chunks.forEach((part, i) => { ordered[record.order[i]] = part; });
      return decodeLink(ordered.join(""));
    } catch (_) { return ""; }
  }

  function encodeChannels() {
    const items = state.channels.map((item) => {
      const output = Object.assign({}, item);
      const streamUrl = output._streamUrl || "";
      delete output._streamUrl;
      delete output.streamB64;
      output.streamParts = splitAndShuffleLink(streamUrl); output.showOnHome = item.showOnHome !== false; output.enabled = item.enabled !== false;
      if (output._iframeUrl !== undefined) {
        const iframeUrl = String(output._iframeUrl || "").trim();
        delete output._iframeUrl;
        if (iframeUrl) output.iframeB64 = encodeB64(iframeUrl);
        else delete output.iframeB64;
      }
      return output;
    });
    return encodeListFile("HAYEROV_CHANNELS", items, "HAYEROV_CHANNELS");
  }

  function encodeSeries() {
    const items = state.series.map((item) => {
      const output = Object.assign({}, item);
      const telegramUrl = output._telegramUrl || "";
      delete output._telegramUrl;
      delete output.telegramUrl;
      output.telegramB64 = encodeB64(telegramUrl); output.seoKeywords = item.seoKeywords || ""; output.seoDescription = item.seoDescription || "";
      if (output._iframeUrl !== undefined) {
        output.iframeB64 = encodeB64(output._iframeUrl);
        delete output._iframeUrl;
      } else if (!output.iframeB64 && output.iframeUrl) {
        output.iframeB64 = encodeB64(extractIframeSrc(output.iframeUrl));
      }
      delete output.iframeUrl;
      if (Array.isArray(output.episodesList)) {
        output.episodesList = output.episodesList.map((ep) => {
          const epOut = Object.assign({}, ep);
          if (epOut._iframeUrl !== undefined) {
            epOut.iframeB64 = encodeB64(epOut._iframeUrl);
            delete epOut._iframeUrl;
          } else if (!epOut.iframeB64 && epOut.iframeUrl) {
            epOut.iframeB64 = encodeB64(extractIframeSrc(epOut.iframeUrl));
          }
          delete epOut.iframeUrl;
          return epOut;
        });
      }
      return output;
    });
    return encodeListFile("HAYEROV_SERIES", items, "HAYEROV_SERIES");
  }

  function encodeWatchPages() { const items = (state.watchpages || []).map((item) => { const output = Object.assign({}, item); if (output._iframeUrl !== undefined) { const iframeUrl = String(output._iframeUrl || "").trim(); delete output._iframeUrl; if (iframeUrl) output.iframeB64 = encodeB64(iframeUrl); else delete output.iframeB64; } if (output._telegramUrl !== undefined) { const tgUrl = String(output._telegramUrl || "").trim(); delete output._telegramUrl; if (tgUrl) output.telegramB64 = encodeB64(tgUrl); else delete output.telegramB64; } if (Array.isArray(output.episodesList)) { output.episodesList = output.episodesList.map((ep) => { const epOut = Object.assign({}, ep); if (epOut._iframeUrl !== undefined) { epOut.iframeB64 = encodeB64(epOut._iframeUrl); delete epOut._iframeUrl; } else if (!epOut.iframeB64 && epOut.iframeUrl) { epOut.iframeB64 = encodeB64(extractIframeSrc(epOut.iframeUrl)); } delete epOut.iframeUrl; return epOut; }); } output.showOnHome = false; output.secretOnly = true; return output; }); return "window.HAYEROV_WATCHPAGES = " + JSON.stringify(items, null, 2) + ";\n"; }  function encodeJsObject(variableName, value) {
    return "window." + variableName + " = " + JSON.stringify(value, null, 2) + ";\n";
  }

  function fileUrl(path) {
    return path.split("/").map(encodeURIComponent).join("/");
  }

  async function ghRequest(method, path, body) {
    const options = {
      method: method,
      headers: {
        "Accept": "application/vnd.github+json",
        "Authorization": "Bearer " + state.token,
        "X-GitHub-Api-Version": "2022-11-28"
      }
    };
    if (body !== undefined) {
      options.headers["Content-Type"] = "application/json";
      options.body = JSON.stringify(body);
    }
    const response = await fetch(API + path, options);
    const raw = await response.text();
    let data = {};
    try { data = raw ? JSON.parse(raw) : {}; }
    catch (_) { data = { message: raw }; }

    if (!response.ok) {
      let message = data.message || ("API error " + response.status);
      if (response.status === 401) message = "Token-ը սխալ է կամ ժամկետանց է։";
      if (response.status === 403) message = "Մուտքը մերժվեց․ ստուգեք իրավունքները։";
      if (response.status === 404) message = "Ֆայլը կամ ռեպոզիտորին չի գտնվել։";
      throw new Error(message);
    }
    return data;
  }

  async function readFile(path, optional) {
    try {
      const data = await ghRequest("GET", "/contents/" + fileUrl(path) + "?ref=" + encodeURIComponent(BRANCH));
      const file = {
        path: path,
        sha: data.sha,
        text: b64ToText(data.content || ""),
        size: data.size
      };
      state.files[path] = file;
      return file;
    } catch (error) {
      if (optional && /չի գտնվել|Not Found|404/i.test(error.message)) return null;
      throw error;
    }
  }

  async function writeContents(path, base64Content, message, sha) {
    const payload = { message: message, content: base64Content, branch: BRANCH };
    if (sha) payload.sha = sha;
    const result = await ghRequest("PUT", "/contents/" + fileUrl(path), payload);
    const contentSha = result.content && result.content.sha
      ? result.content.sha
      : (result.commit && result.commit.sha);
    state.files[path] = { path: path, sha: contentSha, text: null };
    return result;
  }

  async function saveText(path, source, message) {
    const old = state.files[path] || await readFile(path, true);
    const result = await writeContents(path, textToB64(source), message, old && old.sha);
    state.files[path].text = source;
    return result;
  }

  async function removeRepoFile(path) {
    const file = await readFile(path, true);
    if (!file) return;
    await ghRequest("DELETE", "/contents/" + fileUrl(path), {
      message: "Remove " + path + " via HDFilms admin",
      sha: file.sha,
      branch: BRANCH
    });
    delete state.files[path];
  }

  function normalizeGenreEntry(entry) {
    if (!entry) return null;
    if (typeof entry === "string") {
      const clean = entry.trim();
      return clean ? { hy: clean, ru: "", en: "" } : null;
    }
    if (typeof entry === "object") {
      const hy = String(entry.hy || "").trim();
      const ru = String(entry.ru || "").trim();
      const en = String(entry.en || "").trim();
      if (!hy && !ru && !en) return null;
      return { hy: hy || en || ru, ru: ru, en: en };
    }
    return null;
  }

  function mergeGenresList(baseList, mediaItems) {
    const map = new Map();
    function add(entry) {
      const norm = normalizeGenreEntry(entry);
      if (!norm) return;
      const key = norm.hy.toLowerCase();
      if (!map.has(key)) {
        map.set(key, norm);
      } else {
        const cur = map.get(key);
        if (!cur.ru && norm.ru) cur.ru = norm.ru;
        if (!cur.en && norm.en) cur.en = norm.en;
      }
    }
    DEFAULT_GENRES.forEach(add);
    (Array.isArray(baseList) ? baseList : []).forEach(add);
    (Array.isArray(mediaItems) ? mediaItems : []).forEach((item) => {
      if (!item || !item.genre) return;
      if (typeof item.genre === "string") {
        item.genre.split(",").forEach((part) => add(part));
      } else if (typeof item.genre === "object") {
        const hyParts = String(item.genre.hy || "").split(",").map((s) => s.trim()).filter(Boolean);
        const ruParts = String(item.genre.ru || "").split(",").map((s) => s.trim());
        const enParts = String(item.genre.en || "").split(",").map((s) => s.trim());
        hyParts.forEach((hy, idx) => add({ hy: hy, ru: ruParts[idx] || "", en: enParts[idx] || "" }));
      }
    });
    return Array.from(map.values());
  }

  async function saveGenresFile() {
    const content = "window.HAYEROV_GENRES = " + JSON.stringify(state.genres, null, 2) + ";\n";
    await saveText("data/genres.js", content, "Update genres via HDFilms admin");
  }

  function parseGenreTokens(val) {
    return String(val || "").split(",").map((s) => s.trim()).filter(Boolean);
  }

  function getGenreFieldIds(prefix) {
    return prefix === "m_genre"
      ? { hy: "m_genre_hy", ru: "m_genre_ru", en: "m_genre_en" }
      : { hy: "f-genre-hy", ru: "f-genre-ru", en: "f-genre-en" };
  }

  function renderGenreChipsHtml(prefix) {
    const ids = getGenreFieldIds(prefix);
    const hyInput = $(ids.hy);
    const selected = new Set(parseGenreTokens(hyInput ? hyInput.value : "").map((s) => s.toLowerCase()));
    return (state.genres || []).map((g) => {
      const isSelected = selected.has((g.hy || "").toLowerCase());
      const style = isSelected
        ? "border-color:#ff6900;background:rgba(255,105,0,0.2);color:#fff;"
        : "border-color:rgba(255,255,255,0.16);background:rgba(255,255,255,0.06);color:inherit;";
      return '<button type="button" class="btn btn-sm genre-chip-btn' + (isSelected ? " active" : "") + '" ' +
        'data-genre-prefix="' + escapeHtml(prefix) + '" ' +
        'data-genre-hy="' + escapeHtml(g.hy || "") + '" ' +
        'data-genre-ru="' + escapeHtml(g.ru || "") + '" ' +
        'data-genre-en="' + escapeHtml(g.en || "") + '" ' +
        'style="padding:5px 11px;border-radius:999px;border:1px solid;' + style + '">' +
        escapeHtml(g.hy || g.en || g.ru) +
      '</button>';
    }).join("");
  }

  function makeGenrePicker(prefix) {
    return '<div class="field-block full-field" data-genre-picker="' + escapeHtml(prefix) + '">' +
      '<label>Ժանրերի արագ ընտրություն և կառավարում</label>' +
      '<div id="genreChipsWrap" style="display:flex;flex-wrap:wrap;gap:8px;margin:6px 0 10px;">' +
        renderGenreChipsHtml(prefix) +
      '</div>' +
      '<div style="display:grid;grid-template-columns:1fr 1fr 1fr auto;gap:8px;align-items:center;">' +
        '<input type="text" class="text-input" id="newGenreHy" placeholder="Նոր ժանր (Հայ.)">' +
        '<input type="text" class="text-input" id="newGenreRu" placeholder="На русском (необяз.)">' +
        '<input type="text" class="text-input" id="newGenreEn" placeholder="In English (opt.)">' +
        '<button type="button" class="btn btn-secondary" id="addNewGenreBtn" data-genre-prefix="' + escapeHtml(prefix) + '">+ Ավելացնել ժանր</button>' +
      '</div>' +
      '<small>Սեղմեք ժանրի վրա՝ նշելու/հանելու համար, կամ գրեք ներքևի դաշտերում։ Նոր ժանրը պահպանվում է data/genres.js-ում։</small>' +
    '</div>';
  }

  function refreshGenreChipsInModal(prefix) {
    const wrap = $("genreChipsWrap");
    if (wrap) wrap.innerHTML = renderGenreChipsHtml(prefix);
  }

  function syncCustomGenreToState(genreObj) {
    if (!genreObj || !genreObj.hy) return false;
    const hyList = parseGenreTokens(genreObj.hy);
    const ruList = parseGenreTokens(genreObj.ru);
    const enList = parseGenreTokens(genreObj.en);
    let changed = false;
    hyList.forEach((hy, idx) => {
      const exists = (state.genres || []).some((g) => (g.hy || "").toLowerCase() === hy.toLowerCase());
      if (!exists) {
        state.genres.push({ hy: hy, ru: ruList[idx] || "", en: enList[idx] || "" });
        changed = true;
      }
    });
    return changed;
  }

  async function loadAllData() {
    const paths = [
      "data/channels.js",
      "data/series.js",
      "config/settings.js",
      "config/ads.json",
      "data/donation/donation-config.js",
      "data/schedule.js",
      "index.html",
      "pages/landing/luse.html"
    ];
    const files = await Promise.all(paths.map((path) => readFile(path, false)));
    const map = {};
    files.forEach((file, index) => { map[paths[index]] = file; });

    function b64ToBytesVault(str) {
      const bin = atob(String(str || "").replace(/\s+/g, ""));
      const out = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
      return out;
    }
    function decodeXorB64Vault(payload) {
      if (!payload || typeof payload !== "object" || !payload.d || !payload.k) return "";
      try {
        const dataBytes = b64ToBytesVault(payload.d);
        const keyBytes = b64ToBytesVault(payload.k);
        if (!keyBytes.length) return "";
        const out = new Uint8Array(dataBytes.length);
        for (let i = 0; i < dataBytes.length; i++) out[i] = dataBytes[i] ^ keyBytes[i % keyBytes.length];
        return new TextDecoder("utf-8").decode(out);
      } catch (_) { return ""; }
    }
    let tvVault = {};
    try {
      const vaultFile = await readFile("data/tv-vault.js", true);
      if (vaultFile && vaultFile.text && /KINOKA_TV_VAULT\s*=\s*\{/.test(vaultFile.text)) {
        const vs = vaultFile.text.indexOf("{");
        const ve = vaultFile.text.lastIndexOf("}");
        if (vs !== -1 && ve > vs) tvVault = JSON.parse(vaultFile.text.slice(vs, ve + 1)) || {};
      }
    } catch (_) { tvVault = {}; }

    state.channels = parseEncodedArray(map["data/channels.js"].text, "HAYEROV_CHANNELS").map((item) => {
      const copy = Object.assign({}, item);
      const chKey = copy.slug || (copy.id != null ? String(copy.id) : "");
      copy._streamUrl =
        (chKey && tvVault[chKey] ? decodeXorB64Vault(tvVault[chKey]) : "") ||
        (copy.streamXor ? decodeXorB64Vault(copy.streamXor) : "") ||
        (copy.streamParts ? joinShuffledLink(copy.streamParts) : "") ||
        decodeLegacyStream(copy.streamB64) ||
        copy.streamUrl ||
        "";
      if (copy.iframeB64) copy._iframeUrl = decodeB64(copy.iframeB64);
      else if (copy.iframeUrl) copy._iframeUrl = copy.iframeUrl;
      return copy;
    });
    state.series = parseEncodedArray(map["data/series.js"].text, "HAYEROV_SERIES").map((item) => {
      const copy = Object.assign({}, item);
      copy._telegramUrl = decodeB64(copy.telegramB64);
      if (copy.iframeB64) copy._iframeUrl = decodeB64(copy.iframeB64);
      return copy;
    });
    const moviesFile = await readFile("data/movies.js", true);
    state.movies = [];
    if (moviesFile && moviesFile.text && /window\.HAYEROV_MOVIES\s*=\s*\[/.test(moviesFile.text)) {
      const startIdx = moviesFile.text.indexOf("[");
      const endIdx = moviesFile.text.lastIndexOf("]");
      if (startIdx !== -1 && endIdx > startIdx) {
        try {
          const parsed = JSON.parse(moviesFile.text.slice(startIdx, endIdx + 1));
          state.movies = Array.isArray(parsed) ? parsed : [];
        } catch (e) {
          state.movies = [];
        }
      }
    }
    const wpFile = await readFile("data/watchpages.js", true); state.watchpages = []; if (wpFile && wpFile.text && /window\.HAYEROV_WATCHPAGES\s*=\s*\[/.test(wpFile.text)) { const sIdx = wpFile.text.indexOf("["); const eIdx = wpFile.text.lastIndexOf("]"); if (sIdx !== -1 && eIdx > sIdx) { try { const parsedWp = JSON.parse(wpFile.text.slice(sIdx, eIdx + 1)); state.watchpages = Array.isArray(parsedWp) ? parsedWp : []; } catch (e) { state.watchpages = []; } } }  const genresFile = await readFile("data/genres.js", true);
    let parsedGenres = [];
    if (genresFile && genresFile.text && /window\.HAYEROV_GENRES\s*=\s*\[/.test(genresFile.text)) {
      const startIdx = genresFile.text.indexOf("[");
      const endIdx = genresFile.text.lastIndexOf("]");
      if (startIdx !== -1 && endIdx > startIdx) {
        try {
          const parsed = JSON.parse(genresFile.text.slice(startIdx, endIdx + 1));
          if (Array.isArray(parsed)) parsedGenres = parsed;
        } catch (_) {}
      }
    }
    state.genres = mergeGenresList(parsedGenres, [].concat(state.movies, state.series));
    state.settings = parseSettings(map["config/settings.js"].text);
    state.ads = JSON.parse(map["config/ads.json"].text);
    const watchAdsFile = await readFile("config/watch-ads.json", true);
    state.watchAds = {};
    if (watchAdsFile && watchAdsFile.text) {
      try {
        const parsedWatchAds = JSON.parse(watchAdsFile.text);
        if (parsedWatchAds && typeof parsedWatchAds === "object") state.watchAds = parsedWatchAds;
      } catch (_) {
        state.watchAds = {};
      }
    }
    state.donation = parseJsObjectAssignment(map["data/donation/donation-config.js"].text, "HAYEROV_DONATION");
    state.schedule = parseSchedule(map["data/schedule.js"].text);
    renderAll();
    fillSeo();
  }

  function imageSrc(path) {
    if (!path) return "";
    return /^https?:\/\//i.test(path) ? path : "../../../../" + path.replace(/^\.?\//, "");
  }

  function renderDashboard() {
    $("statChannels").textContent = state.channels.length;
    $("statSeries").textContent = state.series.length;
    $("statSchedule").textContent = state.schedule.length;
    $("statDonations").textContent = (state.donation.methods || []).length;
    $("channelNavCount").textContent = state.channels.length;
    $("seriesNavCount").textContent = state.series.length;
    if ($("statMovies")) $("statMovies").textContent = state.movies.length;
    if ($("moviesNavCount")) $("moviesNavCount").textContent = state.movies.length;

    const recentSeries = state.series.slice(0, 3).map((item) =>
      '<div class="recent-item"><b>' + escapeHtml(item.title) + '</b><small>Սերիալ · ' + escapeHtml(item.year || "—") + '</small></div>'
    ).join("");
    const recentChannels = state.channels.slice(0, 3).map((item) =>
      '<div class="recent-item"><b>' + escapeHtml(item.title) + '</b><small>Հեռուստաալիք · ' + escapeHtml(item.quality || "—") + '</small></div>'
    ).join("");
    $("recentSummary").innerHTML = recentSeries + recentChannels;
    $("syncLabel").textContent = "Տվյալները բեռնված են · " +
      new Date().toLocaleTimeString("hy-AM", { hour: "2-digit", minute: "2-digit" });
  }

  function renderChannels() {
    const search = ($("channelSearch").value || "").trim().toLowerCase();
    const items = state.channels.filter((item) => (item.title + " " + item.slug).toLowerCase().includes(search));
    $("channelCountLabel").textContent = items.length + " / " + state.channels.length + " ալիք";
    if (!items.length) {
      $("channelsTable").innerHTML = '<tr><td colspan="5" class="empty-row">Հեռուստաալիք չի գտնվել։</td></tr>';
      return;
    }
    $("channelsTable").innerHTML = items.map((item) => {
      const index = state.channels.indexOf(item);
      const image = item.remotePoster || item.logo;
      const isEnabled = item.enabled !== false;
      const enabledTag = isEnabled
        ? '<span class="tag tag-green">Միացված է</span>'
        : '<span class="tag" style="background:rgba(224,98,98,.18);color:#ff8a8a;border-color:rgba(224,98,98,.35);">Անջատված է</span>';
      const streamTag = item._streamUrl ? '<span class="tag tag-green">Հղումը կա</span>' : '<span class="tag">Հղում չկա</span>';
      const status = '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">' + enabledTag + streamTag + '</div>';
      const toggleLabel = isEnabled ? 'Անջատել' : 'Միացնել';
      const toggleStyle = isEnabled
        ? 'border-color:rgba(224,98,98,.4);color:#ff8a8a;'
        : 'border-color:rgba(0,153,168,.45);color:#39d0dd;';
      const thumb = image
        ? '<img class="table-thumb" src="' + escapeHtml(imageSrc(image)) + '" alt="" onerror="this.style.visibility=\'hidden\'">'
        : '<span class="table-thumb"></span>';
      return '<tr style="' + (isEnabled ? '' : 'opacity:.65;') + '"><td><div class="table-item">' + thumb +
        '<div><b>' + escapeHtml(item.title) + '</b><small>' + escapeHtml(item.slug) + '</small><div style="margin-top:6px;display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:12px;"><code style="opacity:.85;word-break:break-all;">' + escapeHtml(window.location.origin + "/tv/" + encodeURIComponent(item.slug || item.id) + ".html") + '</code><button class="btn btn-secondary btn-sm" type="button" data-copy-link="' + escapeHtml(window.location.origin + "/tv/" + encodeURIComponent(item.slug || item.id) + ".html") + '">Պատճենել հղումը</button></div></div></div></td>' +
        '<td><span class="category-pill">' + escapeHtml(item.categoryName || item.category || "—") + '</span></td>' +
        '<td>' + escapeHtml(item.quality || "—") + '</td><td>' + status + '</td>' +
        '<td class="action-cell" style="white-space:nowrap;"><button class="btn btn-secondary btn-sm" type="button" data-toggle-channel="' + index + '" style="margin-right:6px;' + toggleStyle + '">' + toggleLabel + '</button>' +
        '<button class="icon-action" data-edit-channel="' + index + '" title="Խմբագրել">✎</button>' +
        '<button class="icon-action delete" data-delete-channel="' + index + '" title="Ջնջել">×</button></td></tr>';
    }).join("");
  }

  function renderSeries() {
    const search = ($("seriesSearch").value || "").trim().toLowerCase();
    const items = state.series.filter((item) =>
      (item.title + " " + (item.originalTitle || "") + " " + item.slug).toLowerCase().includes(search)
    );
    $("seriesCountLabel").textContent = items.length + " / " + state.series.length + " սերիալ";
    if (!items.length) {
      $("seriesTable").innerHTML = '<tr><td colspan="5" class="empty-row">Սերիալ չի գտնվել։</td></tr>';
      return;
    }
    $("seriesTable").innerHTML = items.map((item) => {
      const index = state.series.indexOf(item);
      const image = item.remotePoster || item.poster;
      const status = item._telegramUrl ? '<span class="tag tag-green">Կապակցված է</span>' : '<span class="tag">Հղում չկա</span>';
      const thumb = image
        ? '<img class="table-thumb" src="' + escapeHtml(imageSrc(image)) + '" alt="" onerror="this.style.visibility=\'hidden\'">'
        : '<span class="table-thumb"></span>';
      return '<tr><td><div class="table-item">' + thumb +
        '<div><b>' + escapeHtml(item.title) + '</b><small>' + escapeHtml(item.slug) + '</small><div style="margin-top:6px;display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:12px;"><code style="opacity:.85;word-break:break-all;">' + escapeHtml(window.location.origin + "/series/" + encodeURIComponent(item.slug || item.id) + ".html") + '</code><button class="btn btn-secondary btn-sm" type="button" data-copy-link="' + escapeHtml(window.location.origin + "/series/" + encodeURIComponent(item.slug || item.id) + ".html") + '">Պատճենել հղումը</button></div></div></div></td>' +
        '<td>' + escapeHtml(item.year || "—") + '</td><td>' + escapeHtml(item.episodes || "—") + '</td><td>' + status + '</td>' +
        '<td class="action-cell"><button class="icon-action" data-edit-series="' + index + '" title="Խմբագրել">✎</button>' +
        '<button class="icon-action delete" data-delete-series="' + index + '" title="Ջնջել">×</button></td></tr>';
    }).join("");
  }

  function fillSettings() {
    $("siteName").value = state.settings.siteName || "";
    $("defaultLang").value = state.settings.defaultLang || "hy";
    $("redirectDelay").value = state.settings.redirectDelayMs;
    $("dayStart").value = state.settings.dayStartHour;
    $("nightStart").value = state.settings.nightStartHour;
    $("linkTelegram").value = state.settings.links.telegramChannel || "";
    $("linkSupport").value = state.settings.links.supportBot || "";
    $("linkAds").value = state.settings.links.adsBot || "";
    $("linkEmail").value = state.settings.links.email || "";
    $("adScriptCode").value = state.ads.script || "";
  }

  function renderDonation() {
    const donation = state.donation;
    $("donationEnabled").checked = !!donation.enabled;
    $("donationButton").value = donation.buttonLabel || "";
    $("donationTitle").value = donation.modalTitle || "";
    $("donationDescription").value = donation.description || "";
    $("donationFooter").value = donation.footerNote || "";
    renderWallets();
  }

  function renderWallets() {
    const methods = state.donation.methods || [];
    $("walletList").innerHTML = methods.map((method, index) => {
      const icons = ["usdt", "dash", "ltc", "sol"];
      return '<div class="wallet-row" data-wallet-row="' + index + '">' +
        '<select class="text-input wallet-icon">' +
        icons.map((icon) => '<option value="' + icon + '"' + (method.icon === icon ? " selected" : "") + '>' + icon.toUpperCase() + '</option>').join("") +
        '</select><input class="text-input wallet-name" aria-label="Անվանում" placeholder="Անվանում" value="' + escapeHtml(method.name || "") + '">' +
        '<input class="text-input wallet-address" aria-label="Հասցե" placeholder="Դրամապանակի հասցե" value="' + escapeHtml(method.address || "") + '">' +
        '<button class="wallet-delete" type="button" data-wallet-delete="' + index + '" title="Հեռացնել">×</button></div>';
    }).join("") || '<div class="empty-row">Դրամապանակներ դեռ ավելացված չեն։</div>';
  }

  function collectWallets() {
    return Array.from($("walletList").querySelectorAll(".wallet-row")).map((row) => {
      const icon = row.querySelector(".wallet-icon").value;
      const palette = { usdt: "#26a17b", dash: "#008ce7", ltc: "#345d9d", sol: "#9945ff" };
      const old = (state.donation.methods || [])[Number(row.dataset.walletRow)] || {};
      return {
        icon: icon,
        badge: old.badge || icon.toUpperCase(),
        color: palette[icon],
        name: row.querySelector(".wallet-name").value.trim(),
        address: row.querySelector(".wallet-address").value.trim()
      };
    }).filter((item) => item.name || item.address);
  }

  function fillWatchAds() {
    const cfg = state.watchAds || {};
    const elEnabled = document.getElementById("watchAdsEnabled");
    const elOverlay = document.getElementById("watchAdsOverlay");
    const elScript = document.getElementById("watchAdsScript");
    if (elEnabled) elEnabled.checked = !!cfg.enabled;
    if (elOverlay) elOverlay.checked = cfg.overlay !== undefined ? !!cfg.overlay : !!cfg.overlayClick;
    if (elScript) elScript.value = cfg.scriptB64 ? decodeB64(cfg.scriptB64) : (cfg.script || "");
  }

  async function saveWatchAds() {
    const elEnabled = document.getElementById("watchAdsEnabled");
    const elOverlay = document.getElementById("watchAdsOverlay");
    const elScript = document.getElementById("watchAdsScript");
    const enabled = elEnabled ? elEnabled.checked : false;
    const overlay = elOverlay ? elOverlay.checked : false;
    const script = elScript ? elScript.value.trim() : "";
    const config = {
      enabled: enabled,
      overlay: overlay,
      scriptB64: encodeB64(script)
    };
    await saveText("config/watch-ads.json", JSON.stringify(config, null, 2) + "\n", "Update watch ads config via admin");
    state.watchAds = config;
    showToast("Գաղտնի էջերի գովազդը պահպանվեց։");
  }

  function renderWatchPages() { const listEl = document.getElementById("watchPagesList"); if (!listEl) return; const entries = (state.watchpages || []).map((item, index) => { if (!item) return null; const token = item.pageToken || item.id || ""; const title = (item.title && typeof item.title === "object") ? (item.title.hy || item.title.en || item.title.ru || item.slug) : (item.title || item.slug); const typeLabel = item.type === "cartoon" ? "Մուլտֆիլմ" : (item.type === "series" ? "Սերիալ" : "Ֆիլմ"); return { index: index, title: title || "Անանուն", typeLabel: typeLabel, poster: item.remotePoster || item.poster || "", watchUrl: token ? (window.location.origin + "/movie.html?type=watch&slug=" + encodeURIComponent(token)) : "" }; }).filter(Boolean); if (!entries.length) { listEl.innerHTML = '<div class="empty-row">Տելեգրամ / Գաղտնի էջեր դեռ չկան։</div>'; return; } listEl.innerHTML = entries.map((entry) => { const thumb = entry.poster ? '<img class="table-thumb" src="' + escapeHtml(imageSrc(entry.poster)) + '" alt="" onerror="this.style.opacity=0">' : '<div class="table-thumb"></div>'; return '<div class="table-item" style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 0;border-bottom:1px solid rgba(255,255,255,.08);flex-wrap:wrap;"><div class="table-main" style="display:flex;align-items:center;gap:12px;">' + thumb + '<div><strong>' + escapeHtml(entry.title) + '</strong><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:4px;font-size:12px;opacity:.85;"><span class="tag">' + escapeHtml(entry.typeLabel) + '</span><span class="tag">Միայն գաղտնի հղում</span></div>' + (entry.watchUrl ? '<div style="margin-top:6px;display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:12px;"><code style="opacity:.85;word-break:break-all;">' + escapeHtml(entry.watchUrl) + '</code></div>' : '') + '</div></div><div class="table-actions" style="display:flex;gap:8px;flex-wrap:wrap;"><button class="btn btn-secondary btn-sm" type="button" data-copy-link="' + escapeHtml(entry.watchUrl) + '">Պատճենել հղումը</button><a class="btn btn-secondary btn-sm" href="' + escapeHtml(entry.watchUrl) + '" target="_blank" rel="noopener">Բացել</a><button class="btn btn-secondary btn-sm" type="button" data-edit-wp-index="' + entry.index + '">Խմբագրել</button><button class="btn btn-danger btn-sm" type="button" data-delete-wp-index="' + entry.index + '">Ջնջել</button></div></div>'; }).join(""); }

  function openWatchPageCreator() { openWatchPageEditor(null); }

  function openWatchPageEditor(index) { const isNew = index == null; const old = isNew ? {} : (state.watchpages[index] || {}); const titleVal = (old.title && typeof old.title === "object") ? (old.title.hy || old.title.en || old.title.ru || "") : (old.title || ""); const genreVal = (old.genre && typeof old.genre === "object") ? (old.genre.hy || old.genre.en || old.genre.ru || "") : (old.genre || ""); const descVal = (old.description && typeof old.description === "object") ? (old.description.hy || old.description.en || old.description.ru || "") : (old.description || ""); const iframeVal = old._iframeUrl !== undefined ? old._iframeUrl : (old.iframeB64 ? decodeB64(old.iframeB64) : (old.iframeUrl || "")); const tgVal = old._telegramUrl !== undefined ? old._telegramUrl : (old.telegramB64 ? decodeB64(old.telegramB64) : (old.telegramUrl || "")); const episodesList = Array.isArray(old.episodesList) ? old.episodesList : []; const isSeries = (old.type === "series") || episodesList.length > 0; const episodesHtml = episodesList.map((ep, idx) => makeSeriesEpisodeRow(ep, idx)).join(""); const body = '<div class="form-grid">' + [ makeField("Անվանում", "f-title", titleVal), makeSelect("Տեսակ", "f-wp-type", old.type || "movie", [{ value: "movie", label: "Ֆիլմ" }, { value: "cartoon", label: "Մուլտֆիլմ" }, { value: "series", label: "Սերիալ" }]), makeField("Տարի", "f-year", old.year || "", "օր.՝ 2024"), makeField("Ժանր", "f-genre-hy", genreVal), makeTextArea("Նկարագրություն", "f-desc-hy", descVal), makeField("Շապիկի հղում / Poster", "f-remote-poster", old.remotePoster || old.poster || "", "https://..."), makeField("Iframe հղում", "f-iframeUrl", iframeVal, "https://..."), makeField("Telegram հղում", "f-telegram", tgVal, "Telegram...") ].join("") + '<div class="field-block full-field" id="wpEpisodesWrap" style="display:' + (isSeries ? 'block' : 'none') + ';"><div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:8px;"><label style="margin:0;">Սերիաներ (episodesList)</label><button type="button" class="btn btn-secondary" id="addSeriesEpisodeBtn">+ Ավելացնել սերիա</button></div><div id="seriesEpisodesList">' + episodesHtml + '</div></div></div>'; openModal(isNew ? "Նոր գաղտնի էջ (KINO KA)" : "Խմբագրել գաղտնի էջը", body, saveWatchPageFromModal, "watchpage", index); const wpTypeEl = document.getElementById("f-wp-type"); const wpEpWrap = document.getElementById("wpEpisodesWrap"); if (wpTypeEl && wpEpWrap) { wpTypeEl.addEventListener("change", function () { const hasEps = document.querySelectorAll("#seriesEpisodesList .series-episode-row").length > 0; wpEpWrap.style.display = (wpTypeEl.value === "series" || hasEps) ? "block" : "none"; }); } }

  async function saveWatchPageFromModal() { const index = state.editor ? state.editor.index : null; const old = index == null ? {} : (state.watchpages[index] || {}); const titleEl = document.getElementById("f-title"); const title = (titleEl ? titleEl.value : "").trim(); if (!title) throw new Error("Մուտքագրեք անվանումը"); const typeEl = document.getElementById("f-wp-type"); const wpType = typeEl ? typeEl.value : "movie"; const yearEl = document.getElementById("f-year"); const yearRaw = (yearEl ? yearEl.value : "").trim(); const year = (yearRaw.length === 4 && !Number.isNaN(Number(yearRaw))) ? Number(yearRaw) : yearRaw; const genreEl = document.getElementById("f-genre-hy"); const genreHy = (genreEl ? genreEl.value : "").trim(); const descEl = document.getElementById("f-desc-hy"); const descHy = (descEl ? descEl.value : "").trim(); const posterEl = document.getElementById("f-remote-poster"); const poster = (posterEl ? posterEl.value : "").trim(); const iframeEl = document.getElementById("f-iframeUrl"); const iframeRaw = (iframeEl ? iframeEl.value : "").trim(); const iframeUrl = typeof extractIframeSrc === "function" ? extractIframeSrc(iframeRaw) : iframeRaw; const tgEl = document.getElementById("f-telegram"); const tgUrl = (tgEl ? tgEl.value : "").trim(); const pageToken = old.pageToken || generatePageToken(); const episodesList = Array.from(document.querySelectorAll("#seriesEpisodesList .series-episode-row")).map((row) => { const season = Number(row.querySelector(".ep-season").value) || 1; const episode = Number(row.querySelector(".ep-episode").value) || 1; const epTitle = row.querySelector(".ep-title").value.trim(); const iframeSrc = extractIframeSrc(row.querySelector(".ep-iframe").value); return { season: season, episode: episode, title: epTitle, iframeB64: encodeB64(iframeSrc) }; }).filter((ep) => ep.title || ep.iframeB64); const wpItem = Object.assign({}, old, { id: old.id || pageToken, pageToken: pageToken, type: wpType, title: { hy: title, ru: (old.title && old.title.ru) || "", en: (old.title && old.title.en) || "" }, year: year, genre: { hy: genreHy, ru: (old.genre && old.genre.ru) || "", en: (old.genre && old.genre.en) || "" }, description: { hy: descHy, ru: (old.description && old.description.ru) || "", en: (old.description && old.description.en) || "" }, poster: poster, remotePoster: poster, _iframeUrl: iframeUrl, _telegramUrl: tgUrl, episodesList: episodesList, showOnHome: false, secretOnly: true }); if (index == null) state.watchpages.unshift(wpItem); else state.watchpages[index] = wpItem; await saveText("data/watchpages.js", encodeWatchPages(), "Update Telegram secret watch pages"); closeModal(); renderWatchPages(); showToast("Գաղտնի էջը պահպանվեց։"); }

  function renderAll() {
    renderDashboard();
    renderChannels();
    renderSeries();
    renderMovies();
    fillSettings();
    renderDonation();
    fillWatchAds();
    renderWatchPages();
    $("scheduleJson").value = JSON.stringify(state.schedule, null, 2);
  }

  function openSidebarDrawer() {
    if ($("consoleSidebar")) $("consoleSidebar").classList.add("is-open");
    if ($("sidebarBackdrop")) $("sidebarBackdrop").classList.add("is-open"); if ($("consoleMenuBtn")) $("consoleMenuBtn").setAttribute("aria-expanded", "true");
  }

  function closeSidebarDrawer() {
    if ($("consoleSidebar")) $("consoleSidebar").classList.remove("is-open");
    if ($("sidebarBackdrop")) $("sidebarBackdrop").classList.remove("is-open"); if ($("consoleMenuBtn")) $("consoleMenuBtn").setAttribute("aria-expanded", "false");
  }

  function toggleSidebarDrawer() {
    const sidebar = $("consoleSidebar");
    if (!sidebar) return;
    if (sidebar.classList.contains("is-open")) closeSidebarDrawer();
    else openSidebarDrawer();
  }

  function switchTab(tab) {
    if (!tabTitles[tab]) return;
    document.querySelectorAll(".nav-item[data-tab]").forEach((button) => button.classList.toggle("active", button.dataset.tab === tab));
    document.querySelectorAll(".panel[data-panel]").forEach((panel) => panel.classList.toggle("active", panel.dataset.panel === tab));
    $("pageTitle").textContent = tabTitles[tab];
    closeSidebarDrawer();
  }

  function makeField(label, id, value, placeholder, help) {
    return '<div class="field-block"><label for="' + id + '">' + escapeHtml(label) + '</label>' +
      '<input class="text-input" id="' + id + '" value="' + escapeHtml(value || "") + '" placeholder="' + escapeHtml(placeholder || "") + '">' +
      (help ? '<small>' + escapeHtml(help) + '</small>' : "") + '</div>';
  }

  function makeTextArea(label, id, value, placeholder, help) {
    return '<div class="field-block full-field"><label for="' + id + '">' + escapeHtml(label) + '</label>' +
      '<textarea class="text-input" id="' + id + '" rows="3" placeholder="' + escapeHtml(placeholder || "") + '">' + escapeHtml(value || "") + '</textarea>' +
      (help ? '<small>' + escapeHtml(help) + '</small>' : "") + '</div>';
  }

  function makeSelect(label, id, value, options) {
    const html = options.map((option) =>
      '<option value="' + escapeHtml(option.value) + '"' + (String(value) === String(option.value) ? " selected" : "") + '>' +
      escapeHtml(option.label) + '</option>'
    ).join("");
    return '<div class="field-block"><label for="' + id + '">' + escapeHtml(label) + '</label><select class="text-input" id="' + id + '">' + html + '</select></div>';
  }

  function makeSearchableSelect(label, id, value, options, placeholder) {
    const html = options.map((option) =>
      '<option value="' + escapeHtml(option.value) + '" data-label="' + escapeHtml(option.label) + '"' + (String(value) === String(option.value) ? " selected" : "") + '>' +
      escapeHtml(option.label) + '</option>'
    ).join("");
    return '<div class="field-block"><label for="' + id + '">' + escapeHtml(label) + '</label>' +
      '<input type="search" class="text-input" id="' + id + '-search" data-select-filter="' + id + '" placeholder="' + escapeHtml(placeholder || "Որոնել...") + '" autocomplete="off">' +
      '<select class="text-input" id="' + id + '">' + html + '</select></div>';
  }

  document.addEventListener("input", (e) => {
    if (!e.target || !e.target.matches || !e.target.matches("[data-select-filter]")) return;
    const selectId = e.target.getAttribute("data-select-filter");
    const select = document.getElementById(selectId);
    if (!select) return;
    if (!select.__allOptions) {
      select.__allOptions = Array.from(select.options).map((opt) => ({
        value: opt.value,
        label: opt.getAttribute("data-label") || opt.textContent
      }));
    }
    const q = e.target.value.trim().toLowerCase();
    const prevValue = select.value;
    const filtered = q
      ? select.__allOptions.filter((opt) => opt.label.toLowerCase().includes(q) || opt.value.toLowerCase().includes(q))
      : select.__allOptions;
    select.innerHTML = "";
    filtered.forEach((opt, idx) => {
      const optionEl = document.createElement("option");
      optionEl.value = opt.value;
      optionEl.textContent = opt.label;
      optionEl.setAttribute("data-label", opt.label);
      if (q ? idx === 0 : opt.value === prevValue) optionEl.selected = true;
      select.appendChild(optionEl);
    });
  });

  function makeCheckbox(label, id, checked, help) {
    return '<div class="field-block full-field"><label class="checkbox-label" style="display:flex;align-items:center;gap:10px;cursor:pointer;">' +
      '<input type="checkbox" id="' + id + '"' + (checked ? " checked" : "") + ' style="width:18px;height:18px;accent-color:#ff4d1c;">' +
      '<span>' + escapeHtml(label) + '</span></label>' +
      (help ? '<small>' + escapeHtml(help) + '</small>' : "") + '</div>';
  }

  function makeAssetField(label, id, value, folder, role) {
    return '<div class="field-block"><label for="' + id + '">' + escapeHtml(label) + '</label><div class="input-with-upload">' +
      '<input class="text-input" id="' + id + '" value="' + escapeHtml(value || "") + '" placeholder="assets/images/...">' +
      '<button class="upload-btn" type="button" data-upload-target="' + id + '" data-upload-folder="' + folder + '" data-upload-role="' + role + '">↑ Ներբեռնել</button>' +
      '</div><small>Կարող եք նշել արդեն առկա ֆայլի ուղին կամ վերբեռնել նոր նկար։</small></div>';
  }

  function makeSeriesEpisodeRow(ep, index) {
    const item = ep || {};
    const iframeDecoded = item.iframeB64 ? decodeB64(item.iframeB64) : (item.iframeUrl || "");
    const seasonVal = item.season != null && item.season !== "" ? item.season : 1;
    const epVal = item.episode != null && item.episode !== "" ? item.episode : (index + 1);
    return '<div class="series-episode-row" style="display:grid;grid-template-columns:80px 80px 1fr 1.4fr auto;gap:8px;align-items:center;margin-bottom:8px;">' +
      '<input type="number" min="1" class="text-input ep-season" placeholder="Սեզոն" title="Սեզոն" value="' + escapeHtml(seasonVal) + '">' +
      '<input type="number" min="1" class="text-input ep-episode" placeholder="Սերիա" title="Սերիա" value="' + escapeHtml(epVal) + '">' +
      '<input type="text" class="text-input ep-title" placeholder="Անվանում" title="Անվանում" value="' + escapeHtml(item.title || "") + '">' +
      '<input type="text" class="text-input ep-iframe" placeholder="Iframe URL կամ <iframe src=&quot;...&quot;>" title="Iframe հղում" value="' + escapeHtml(iframeDecoded) + '">' +
      '<button type="button" class="btn btn-danger ep-delete-btn" title="Ջնջել" style="padding:8px 12px;">✕</button>' +
      '</div>';
  }

  function openModal(title, body, saveHandler, kind, index) {
    state.editor = { kind: kind, index: index, save: saveHandler };
    $("modalTitle").textContent = title;
    $("modalBody").innerHTML = body;
    $("modalOverlay").hidden = false;
    document.body.style.overflow = "hidden";
    document.getElementById("modalSave").hidden = !saveHandler;
    document.getElementById("modalSave").disabled = false;
    $("modalSave").textContent = "Պահպանել";
    const picker = $("modalBody").querySelector("[data-genre-picker]");
    if (picker) refreshGenreChipsInModal(picker.dataset.genrePicker);
  }

  function closeModal() {
    $("modalOverlay").hidden = true;
    $("modalBody").innerHTML = "";
    $("assetFileInput").value = "";
    state.editor = null;
    state.uploadTarget = null;
    document.body.style.overflow = "";
  }

  const CHANNEL_COUNTRIES = [
    { value: "AZ", label: "Ադրբեջան" },
    { value: "AL", label: "Ալբանիա" },
    { value: "DZ", label: "Ալժիր" },
    { value: "US", label: "ԱՄՆ" },
    { value: "AO", label: "Անգոլա" },
    { value: "AD", label: "Անդորրա" },
    { value: "AG", label: "Անտիգուա և Բարբուդա" },
    { value: "AU", label: "Ավստրալիա" },
    { value: "AT", label: "Ավստրիա" },
    { value: "AE", label: "Արաբական Միացյալ Էմիրություններ" },
    { value: "AR", label: "Արգենտինա" },
    { value: "TL", label: "Արևելյան Թիմոր" },
    { value: "AF", label: "Աֆղանստան" },
    { value: "BS", label: "Բահամյան Կղզիներ" },
    { value: "BH", label: "Բահրեյն" },
    { value: "BD", label: "Բանգլադեշ" },
    { value: "BB", label: "Բարբադոս" },
    { value: "BY", label: "Բելառուս" },
    { value: "BE", label: "Բելգիա" },
    { value: "BZ", label: "Բելիզ" },
    { value: "BJ", label: "Բենին" },
    { value: "BO", label: "Բոլիվիա" },
    { value: "BA", label: "Բոսնիա և Հերցեգովինա" },
    { value: "BW", label: "Բոտսվանա" },
    { value: "BT", label: "Բութան" },
    { value: "BG", label: "Բուլղարիա" },
    { value: "BF", label: "Բուրկինա Ֆասո" },
    { value: "BI", label: "Բուրունդի" },
    { value: "BR", label: "Բրազիլիա" },
    { value: "BN", label: "Բրունեյ" },
    { value: "GA", label: "Գաբոն" },
    { value: "GM", label: "Գամբիա" },
    { value: "GY", label: "Գայանա" },
    { value: "GH", label: "Գանա" },
    { value: "DE", label: "Գերմանիա" },
    { value: "GT", label: "Գվատեմալա" },
    { value: "GN", label: "Գվինեա" },
    { value: "GW", label: "Գվինեա-Բիսաու" },
    { value: "GD", label: "Գրենադա" },
    { value: "DK", label: "Դանիա" },
    { value: "DM", label: "Դոմինիկա" },
    { value: "DO", label: "Դոմինիկյան Հանրապետություն" },
    { value: "EG", label: "Եգիպտոս" },
    { value: "ET", label: "Եթովպիա" },
    { value: "YE", label: "Եմեն" },
    { value: "ZM", label: "Զամբիա" },
    { value: "ZW", label: "Զիմբաբվե" },
    { value: "EC", label: "Էկվադոր" },
    { value: "SZ", label: "Էսվատինի" },
    { value: "EE", label: "Էստոնիա" },
    { value: "ER", label: "Էրիթրեա" },
    { value: "TH", label: "Թաիլանդ" },
    { value: "TW", label: "Թայվան" },
    { value: "TN", label: "Թունիս" },
    { value: "TR", label: "Թուրքիա" },
    { value: "TM", label: "Թուրքմենստան" },
    { value: "ID", label: "Ինդոնեզիա" },
    { value: "IE", label: "Իռլանդիա" },
    { value: "IS", label: "Իսլանդիա" },
    { value: "ES", label: "Իսպանիա" },
    { value: "IL", label: "Իսրայել" },
    { value: "IT", label: "Իտալիա" },
    { value: "IR", label: "Իրան" },
    { value: "IQ", label: "Իրաք" },
    { value: "LA", label: "Լաոս" },
    { value: "LV", label: "Լատվիա" },
    { value: "PL", label: "Լեհաստան" },
    { value: "LS", label: "Լեսոթո" },
    { value: "LB", label: "Լիբանան" },
    { value: "LR", label: "Լիբերիա" },
    { value: "LY", label: "Լիբիա" },
    { value: "LI", label: "Լիխտենշտեյն" },
    { value: "LT", label: "Լիտվա" },
    { value: "LU", label: "Լյուքսեմբուրգ" },
    { value: "HR", label: "Խորվաթիա" },
    { value: "CV", label: "Կաբո Վերդե" },
    { value: "KH", label: "Կամբոջա" },
    { value: "CM", label: "Կամերուն" },
    { value: "CA", label: "Կանադա" },
    { value: "QA", label: "Կատար" },
    { value: "CF", label: "Կենտրոնաաֆրիկյան Հանրապետություն" },
    { value: "CY", label: "Կիպրոս" },
    { value: "KI", label: "Կիրիբատի" },
    { value: "CO", label: "Կոլումբիա" },
    { value: "KM", label: "Կոմորյան Կղզիներ" },
    { value: "CD", label: "Կոնգոյի Դեմոկրատական Հանրապետություն" },
    { value: "CG", label: "Կոնգոյի Հանրապետություն" },
    { value: "XK", label: "Կոսովո" },
    { value: "CR", label: "Կոստա Ռիկա" },
    { value: "CI", label: "Կոտ դ'Իվուար" },
    { value: "CU", label: "Կուբա" },
    { value: "HT", label: "Հաիթի" },
    { value: "AM", label: "Հայաստան" },
    { value: "GQ", label: "Հասարակածային Գվինեա" },
    { value: "ZA", label: "Հարավաֆրիկյան Հանրապետություն" },
    { value: "KR", label: "Հարավային Կորեա" },
    { value: "SS", label: "Հարավային Սուդան" },
    { value: "KP", label: "Հյուսիսային Կորեա" },
    { value: "MK", label: "Հյուսիսային Մակեդոնիա" },
    { value: "IN", label: "Հնդկաստան" },
    { value: "HN", label: "Հոնդուրաս" },
    { value: "JO", label: "Հորդանան" },
    { value: "GR", label: "Հունաստան" },
    { value: "HU", label: "Հունգարիա" },
    { value: "KZ", label: "Ղազախստան" },
    { value: "KG", label: "Ղրղզստան" },
    { value: "JP", label: "Ճապոնիա" },
    { value: "MG", label: "Մադագասկար" },
    { value: "MY", label: "Մալայզիա" },
    { value: "MW", label: "Մալավի" },
    { value: "MV", label: "Մալդիվներ" },
    { value: "MT", label: "Մալթա" },
    { value: "ML", label: "Մալի" },
    { value: "MU", label: "Մավրիկիոս" },
    { value: "MR", label: "Մավրիտանիա" },
    { value: "MH", label: "Մարշալյան Կղզիներ" },
    { value: "MA", label: "Մարոկկո" },
    { value: "MX", label: "Մեքսիկա" },
    { value: "GB", label: "Միացյալ Թագավորություն" },
    { value: "FM", label: "Միկրոնեզիա" },
    { value: "MM", label: "Մյանմա" },
    { value: "MZ", label: "Մոզամբիկ" },
    { value: "MD", label: "Մոլդովա" },
    { value: "MC", label: "Մոնակո" },
    { value: "MN", label: "Մոնղոլիա" },
    { value: "NA", label: "Նամիբիա" },
    { value: "NR", label: "Նաուրու" },
    { value: "NP", label: "Նեպալ" },
    { value: "NE", label: "Նիգեր" },
    { value: "NG", label: "Նիգերիա" },
    { value: "NL", label: "Նիդեռլանդներ" },
    { value: "NI", label: "Նիկարագուա" },
    { value: "NZ", label: "Նոր Զելանդիա" },
    { value: "NO", label: "Նորվեգիա" },
    { value: "SE", label: "Շվեդիա" },
    { value: "CH", label: "Շվեյցարիա" },
    { value: "LK", label: "Շրի Լանկա" },
    { value: "TD", label: "Չադ" },
    { value: "CZ", label: "Չեխիա" },
    { value: "ME", label: "Չեռնոգորիա" },
    { value: "CL", label: "Չիլի" },
    { value: "CN", label: "Չինաստան" },
    { value: "PK", label: "Պակիստան" },
    { value: "PW", label: "Պալաու" },
    { value: "PS", label: "Պաղեստին" },
    { value: "PA", label: "Պանամա" },
    { value: "PG", label: "Պապուա Նոր Գվինեա" },
    { value: "PY", label: "Պարագվայ" },
    { value: "PE", label: "Պերու" },
    { value: "PT", label: "Պորտուգալիա" },
    { value: "JM", label: "Ջամայկա" },
    { value: "DJ", label: "Ջիբութի" },
    { value: "RW", label: "Ռուանդա" },
    { value: "RO", label: "Ռումինիա" },
    { value: "RU", label: "Ռուսաստան" },
    { value: "SV", label: "Սալվադոր" },
    { value: "WS", label: "Սամոա" },
    { value: "SM", label: "Սան Մարինո" },
    { value: "ST", label: "Սան Տոմե և Պրինսիպի" },
    { value: "SA", label: "Սաուդյան Արաբիա" },
    { value: "SC", label: "Սեյշելներ" },
    { value: "SN", label: "Սենեգալ" },
    { value: "LC", label: "Սենտ Լյուսիա" },
    { value: "VC", label: "Սենտ Վինսենտ և Գրենադիններ" },
    { value: "KN", label: "Սենտ Քիթս և Նևիս" },
    { value: "RS", label: "Սերբիա" },
    { value: "SL", label: "Սիեռա Լեոնե" },
    { value: "SG", label: "Սինգապուր" },
    { value: "SY", label: "Սիրիա" },
    { value: "SK", label: "Սլովակիա" },
    { value: "SI", label: "Սլովենիա" },
    { value: "SB", label: "Սողոմոնյան Կղզիներ" },
    { value: "SO", label: "Սոմալի" },
    { value: "SD", label: "Սուդան" },
    { value: "SR", label: "Սուրինամ" },
    { value: "VU", label: "Վանուատու" },
    { value: "VA", label: "Վատիկան" },
    { value: "VE", label: "Վենեսուելա" },
    { value: "VN", label: "Վիետնամ" },
    { value: "GE", label: "Վրաստան" },
    { value: "TJ", label: "Տաջիկստան" },
    { value: "TZ", label: "Տանզանիա" },
    { value: "TG", label: "Տոգո" },
    { value: "TO", label: "Տոնգա" },
    { value: "TV", label: "Տուվալու" },
    { value: "UG", label: "Ուգանդա" },
    { value: "UZ", label: "Ուզբեկստան" },
    { value: "UA", label: "Ուկրաինա" },
    { value: "UY", label: "Ուրուգվայ" },
    { value: "KE", label: "Քենիա" },
    { value: "KW", label: "Քուվեյթ" },
    { value: "OM", label: "Օման" },
    { value: "PH", label: "Ֆիլիպիններ" },
    { value: "FI", label: "Ֆինլանդիա" },
    { value: "FJ", label: "Ֆիջի" },
    { value: "FR", label: "Ֆրանսիա" }
  ];

  function openChannelEditor(index) {
    const old = index == null ? null : state.channels[index];
    const body = '<div class="form-grid">' +
      makeField("Ալիքի անվանում", "f-title", old && old.title, "Օրինակ՝ Հ1 (Առաջին ալիք)") +
      makeField("Ֆայլի անուն / URL slug", "f-slug", old && old.slug, "օրինակ՝ news-tv", "Օգտագործվում է pages/channels/<slug>.html հասցեում։") +
      makeSearchableSelect("Կատեգորիա", "f-category", old && old.category || "general", [
        { value: "general", label: "Ընդհանուր" },
        { value: "entertainment", label: "Ժամանցային" },
        { value: "sports", label: "Սպորտային" },
        { value: "movies", label: "Ֆիլմեր" },
        { value: "series", label: "Սերիալներ" },
        { value: "news", label: "Լրատվական" },
        { value: "kids", label: "Մանկական" },
        { value: "music", label: "Երաժշտական" },
        { value: "documentary", label: "Վավերագրական" },
        { value: "educational", label: "Ուսուցողական" },
        { value: "science", label: "Գիտական / Բնություն" },
        { value: "culture", label: "Մշակութային" },
        { value: "business", label: "Բիզնես / Տնտեսական" },
        { value: "regional", label: "Մարզային / Տեղական" },
        { value: "religious", label: "Հոգևոր / Կրոնական" },
        { value: "lifestyle", label: "Կենսակերպ / Առողջություն" },
        { value: "humor", label: "Հումորային" },
        { value: "other", label: "Այլ" }
      ], "Որոնել կատեգորիա...") +
      makeSearchableSelect("Երկիր", "f-country", old && old.country || "AM", CHANNEL_COUNTRIES, "Որոնել երկիր...") +
      makeSelect("Որակ", "f-quality", old && old.quality || "HD", [
        { value: "HD", label: "HD" }, { value: "FHD", label: "FHD" }, { value: "4K", label: "4K" }
      ]) +
      makeSelect("Հոսքի ձևաչափ", "f-format", old && old.format || "hls", [
        { value: "hls", label: "HLS (.m3u8)" }, { value: "mp4", label: "MP4" }
      ]) +
      makeTextArea("Հեռարձակման հղում (Stream URL)", "f-stream", old && old._streamUrl, "https://example.com/live.m3u8", "Մուտքագրեք սովորական հղումը․ համակարգը այն կպահի բաժանված և խառնված մասերով։") +
      makeTextArea("Iframe հղում (ըստ ցանկության)", "f-iframeUrl", old && (old._iframeUrl || (old.iframeB64 ? decodeB64(old.iframeB64) : old.iframeUrl) || ""), "https://... կամ <iframe src=\"...\">", "Կարող եք տեղադրել Iframe URL կամ <iframe src=\"...\"> կոդ։") +
      makeField("Նվագարկչի էջի հղում (playerUrl)", "f-playerUrl", old && old.playerUrl, "/pages/channels/news-tv.html", "Ավտոմատ թարմացվում է, երբ slug-ը փոխվում է կամ նոր ալիք է ստեղծվում։") +
      makeAssetField("Լոգո (URL կամ ներբեռնում)", "f-logo", old && old.logo, "channels", "logo") +
      makeField("Արտաքին լոգոյի հղում (ըստ ցանկության)", "f-remote", old && old.remotePoster, "https://...") + makeCheckbox("Միացված է (ցուցադրել կայքում)", "f-channelEnabled", !old || old.enabled !== false) + makeCheckbox("Ցուցադրել գլխավոր էջում", "f-showOnHome", !old || old.showOnHome !== false) +
      '</div><div class="modal-note">Ալիքը կօգտագործի կայքում արդեն առկա ընդհանուր նվագարկչի էջը։</div>';
    openModal(old ? "Խմբագրել հեռուստաալիքը" : "Ավելացնել հեռուստաալիք", body, saveChannel, "channel", index);
  }

  function openSeriesEditor(index, options) {
    const old = index == null ? null : state.series[index];
    const descObj = (old && typeof old.description === "object" && old.description !== null)
      ? old.description
      : { hy: (old && old.description) || "", ru: "", en: "" };
    const genreObj = (old && typeof old.genre === "object" && old.genre !== null)
      ? old.genre
      : { hy: (old && typeof old.genre === "string" ? old.genre : ""), ru: "", en: "" };
    const actorsStr = old && Array.isArray(old.actors) ? old.actors.join(", ") : ((old && old.actors) || "");
    const telegramVal = old ? (old.telegramB64 ? decodeB64(old.telegramB64) : (old._telegramUrl || "")) : "";
    const showOnHome = old ? old.showOnHome !== false : !(options && options.showOnHome === false);
    const episodesList = old && Array.isArray(old.episodesList) ? old.episodesList : [];
    const episodesHtml = episodesList.map((ep, idx) => makeSeriesEpisodeRow(ep, idx)).join("");

    const body = '<div class="form-grid">' +
      makeField("Սերիալի անվանում", "f-title", old && old.title, "Օրինակ՝ Նոր սերիալ") +
      makeField("URL անուն (slug)", "f-slug", old && old.slug, "օրինակ՝ nor-serial", "Օգտագործվում է էջի հասցեում։ Խմբագրելիս չի փոխվում։") +
      makeField("Օրիգինալ անվանում", "f-original", old && old.originalTitle, "Original title") +
      makeField("Թողարկման տարի", "f-year", old && old.year || new Date().getFullYear(), "2026") +
      makeField("Սերիաների քանակ", "f-episodes", old && old.episodes, "Օրինակ՝ 12 սերիա") +
      makeField("Դերասաններ (ստորակետով բաժանված)", "f-actors", actorsStr, "Օրինակ՝ Դերասան 1, Դերասան 2") +
      makeGenrePicker("f-genre") +
      makeField("Ժանր (Հայերեն)", "f-genre-hy", genreObj.hy || "") +
      makeField("Ժանր (Ռուսերեն)", "f-genre-ru", genreObj.ru || "") +
      makeField("Ժանր (Անգլերեն)", "f-genre-en", genreObj.en || "") +
      makeTextArea("Նկարագրություն (Հայերեն)", "f-desc-hy", descObj.hy || "", "Կարճ նկարագրություն հայերենով") +
      makeTextArea("Նկարագրություն (Ռուսերեն)", "f-desc-ru", descObj.ru || "", "Краткое описание на русском") +
      makeTextArea("Նկարագրություն (Անգլերեն)", "f-desc-en", descObj.en || "", "Short description in English") +
      makeAssetField("Տեղային շապիկ (Poster)", "f-poster", old && old.poster, "series", "poster") +
      makeAssetField("Լայն շապիկ (Banner)", "f-wide", old && old.wideBanner, "series", "wide") +
      makeField("Արտաքին շապիկի հղում", "f-remote-poster", old && old.remotePoster, "https://...") +
      makeField("Արտաքին լայն նկարի հղում", "f-remote-wide", old && old.remoteWide, "https://...") +
      makeTextArea("Telegram հղում", "f-telegram", telegramVal, "https://t." + "me/...", "Հղումը կոդավորվում է Base64 ձևաչափով։") +
      makeField("SEO Keywords", "f-seo-keywords", old && old.seoKeywords) + makeTextArea("SEO Description", "f-seo-description", old && old.seoDescription) + makeCheckbox("Ցուցադրել գլխավոր էջում", "f-showOnHome", showOnHome) +
      '<div class="field-block full-field">' +
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:8px;">' +
          '<label style="margin:0;">Սերիաներ (episodesList)</label>' +
          '<button type="button" class="btn btn-secondary" id="addSeriesEpisodeBtn">+ Ավելացնել սերիա</button>' +
        '</div>' +
        '<div id="seriesEpisodesList">' + episodesHtml + '</div>' +
      '</div>' +
      '</div><div class="modal-note">Նոր սերիալի համար կստեղծվի առանձին landing էջ՝ կայքի արդեն առկա էջի ձևաչափով։</div>';
    openModal(old ? "Խմբագրել սերիալը" : "Ավելացնել սերիալ", body, saveSeriesFromModal, "series", index);
    // f-slug is editable
  }

  function sanitizeSlug(value) {
    return String(value || "").trim().toLowerCase()
      .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  }

  function validSlug(value) {
    return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
  }

  function replaceMeta(source, key, value) {
    const re = new RegExp("(<meta[^>]*(?:name|property)=['\"]" + key + "['\"][^>]*content=['\"])[^'\"]*(['\"][^>]*>)", "i");
    const safe = String(value || "").replace(/&/g, "&amp;").replace(/"/g, "&quot;");
    if (!re.test(source)) return source;
    return source.replace(re, "$1" + safe.replace(/\$/g, "$$$$") + "$2");
  }

  function buildChannelPage(source, item) {
    const slug = String(item.slug || "");
    const pagePath = "/pages/channels/" + slug + ".html";
    const title = String(item.title || slug);
    const seoTitle = title + " — Ուղիղ եթեր | KINO KA";
    const description = "Դիտեք " + title + " հայկական հեռուստաալիքը ուղիղ եթերով՝ KINO KA հարթակում։";
    const keywords = [slug, title, "հայկական հեռուստաալիքներ", "ուղիղ եթեր", "hayerov tv"].join(", ");
    const image = /^https?:\/\//i.test(String(item.remotePoster || ""))
      ? String(item.remotePoster)
      : "/" + String(item.logo || "assets/images/channels/h1.webp").replace(/^\/+/, "");
    let html = String(source || "");
    html = html.replace(/<meta name="robots"[^>]*>/i, '<meta name="robots" content="index, follow">');
    html = html.replace(/<title>[\s\S]*?<\/title>/i, "<title>" + escapeHtml(seoTitle) + "</title>");
    html = html.replace(/<link rel="canonical"[^>]*>/i, '<link rel="canonical" href="' + escapeHtml(pagePath) + '">');
    html = replaceMeta(html, "description", description);
    html = replaceMeta(html, "keywords", keywords);
    html = replaceMeta(html, "og:title", seoTitle);
    html = replaceMeta(html, "og:description", description);
    html = replaceMeta(html, "og:url", pagePath);
    html = replaceMeta(html, "og:image", image);
    html = replaceMeta(html, "twitter:image", image);
    html = html.replace(/<body([^>]*)data-channel-slug=["'][^"']*["']([^>]*)>/i,
      '<body$1data-channel-slug="' + escapeHtml(slug) + '"$2>');
    html = html.replace(/(<h1[^>]*id="channelTitle"[^>]*>)[\s\S]*?(<\/h1>)/i,
      "$1" + escapeHtml(title) + "$2");
    html = html.replace(/(<p[^>]*id="channelMeta"[^>]*>)[\s\S]*?(<\/p>)/i,
      "$1" + escapeHtml(description) + "$2");
    if (item._iframeUrl) {
      html = html.replace(/(<iframe[^>]*\bsrc=["'])[^"']*(["'][^>]*>)/i, function (_, a, b) { return a + escapeHtml(item._iframeUrl) + b; });
    }
    if (item._streamUrl) {
      html = html.replace(/(data-stream-url=["'])[^"']*(["'])/i, function (_, a, b) { return a + escapeHtml(item._streamUrl) + b; });
    }
    const adsTag = '<script defer src="/assets/js/ads.js?v=20261221"></script>'; const enhTag = '<script defer src="/assets/js/site-enhancements.js?v=20261221"></script>'; if (/\/assets\/js\/ads\.js/i.test(html)) { html = html.replace(/<script[^>]*\bsrc=["'][^"']*\/assets\/js\/ads\.js[^"']*["'][^>]*><\/script>/i, adsTag); } else if (/<\/body>/i.test(html)) { html = html.replace(/<\/body>/i, '  ' + adsTag + '\n</body>'); } else { html += '\n' + adsTag; } if (/\/assets\/js\/site-enhancements\.js/i.test(html)) { html = html.replace(/<script[^>]*\bsrc=["'][^"']*\/assets\/js\/site-enhancements\.js[^"']*["'][^>]*><\/script>/i, enhTag); } else if (/<\/body>/i.test(html)) { html = html.replace(/<\/body>/i, '  ' + enhTag + '\n</body>'); } else { html += '\n' + enhTag; } return html;
  }

  async function saveChannel() {
    const index = state.editor.index;
    const old = index == null ? {} : state.channels[index];
    const title = $("f-title").value.trim();
    const slug = sanitizeSlug(document.getElementById("f-slug").value);
    const stream = document.getElementById("f-stream").value.trim();
    const rawIframe = document.getElementById("f-iframeUrl") ? document.getElementById("f-iframeUrl").value.trim() : "";
    const iframeUrl = rawIframe ? extractIframeSrc(rawIframe) : "";

    if (!title) throw new Error("Մուտքագրեք ալիքի անվանումը։");
    if (!validSlug(slug)) throw new Error("Slug-ը պետք է լինի անգլերեն փոքրատառեր և գծիկներ։");
    if (!stream && !iframeUrl) throw new Error("Մուտքագրեք Stream URL կամ Iframe հղում։");
    if (stream && !/^https?:\/\//i.test(stream)) throw new Error("Մուտքագրեք ճիշտ Stream URL հղում։");
    if (iframeUrl && !/^https?:\/\//i.test(iframeUrl)) throw new Error("Մուտքագրեք ճիշտ Iframe հղում։");
    if (state.channels.some((item, i) => i !== index && item.slug === slug)) throw new Error("Այս slug-ով ալիք արդեն կա։");

    const item = Object.assign({}, old, {
      id: index == null ? Math.max(200, ...state.channels.map((x) => Number(x.id) || 0)) + 1 : old.id,
      slug: slug,
      title: title,
      category: $("f-category").value,
      categoryName: ($("f-category") && $("f-category").selectedOptions && $("f-category").selectedOptions[0]) ? $("f-category").selectedOptions[0].textContent : (old.categoryName || "Ընդհանուր"),
      country: $("f-country") ? $("f-country").value : (old.country || "AM"),
      countryName: ($("f-country") && $("f-country").selectedOptions && $("f-country").selectedOptions[0]) ? $("f-country").selectedOptions[0].textContent : (old.countryName || "Հայաստան"),
      quality: $("f-quality").value,
      format: $("f-format").value,
      logo: $("f-logo").value.trim(),
      remotePoster: $("f-remote").value.trim(),
      playerUrl: (() => {
        const slugChanged = index != null && old.slug !== slug;
        const manualPlayerUrl = document.getElementById("f-playerUrl") ? document.getElementById("f-playerUrl").value.trim() : "";
        const defaultPlayerUrl = "/pages/channels/" + slug + ".html";
        if (index == null || slugChanged || !manualPlayerUrl) return defaultPlayerUrl;
        return (manualPlayerUrl.startsWith("/") || /^https?:\/\//i.test(manualPlayerUrl)) ? manualPlayerUrl : ("/" + manualPlayerUrl);
      })(),
      _streamUrl: stream,
      _iframeUrl: iframeUrl,
      enabled: $("f-channelEnabled") ? $("f-channelEnabled").checked : true,
      showOnHome: $("f-showOnHome") ? $("f-showOnHome").checked : true
    });

    const previousChannels = state.channels.slice();
    if (index == null) state.channels.push(item);
    else state.channels[index] = item;

    try {
      const pagePath = "pages/channels/" + slug + ".html";
      let templateFile = await readFile("pages/channels/player.html", true);
      if (!templateFile && old && old.slug) templateFile = await readFile("pages/channels/" + old.slug + ".html", true);
      if (!templateFile) templateFile = await readFile("channels/hayerov-tv.html", true);
      if (!templateFile) templateFile = await readFile("pages/channels/h1.html", true);
      const fallbackTemplate = '<!DOCTYPE html><html lang="hy"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="index, follow"><title>Channel</title><link rel="canonical" href=""><meta name="description" content=""><meta name="keywords" content=""><meta property="og:title" content=""><meta property="og:description" content=""><meta property="og:url" content=""><meta property="og:image" content=""><meta name="twitter:image" content=""></head><body data-channel-slug=""><h1 id="channelTitle"></h1><p id="channelMeta"></p>' + (iframeUrl ? '<iframe src="' + escapeHtml(iframeUrl) + '" allowfullscreen style="width:100%;height:480px;border:0;"></iframe>' : '') + '</body></html>';
      const templateText = templateFile && templateFile.text ? templateFile.text : fallbackTemplate;
      await saveText(pagePath, buildChannelPage(templateText, item), "Create or update channel page via HDFilms admin");
      await saveText("data/channels.js", encodeChannels(), "Update TV channels via HDFilms admin");
    } catch (error) {
      state.channels = previousChannels;
      renderAll();
      throw error;
    }
    renderAll();
    closeModal();
    showToast(index == null ? "Ալիքը ավելացվեց և պահպանվեց։" : "Ալիքի փոփոխությունները պահպանվեցին։");
  }

  const saveChannelFromModal = saveChannel;

  function updateLandingHtml(source, item) {
    let html = source;
    const descText = (item.description && typeof item.description === "object")
      ? (item.description.hy || item.description.en || item.description.ru || "")
      : (item.description || "");
    html = html.replace(/data-series-slug=['"][^'"]*['"]/i, 'data-series-slug="' + item.slug + '"');
    html = html.replace(/<title>[\s\S]*?<\/title>/i, "<title>" + escapeHtml(item.title) + " — Դիտել անվճար Telegram-ում | KINO KA</title>");
    html = replaceMeta(html, "description", descText || (item.title + " հայկական սերիալը դիտեք Telegram-ում՝ KINO KA հարթակով։"));
    html = replaceMeta(html, "og:title", item.title + " — Դիտել անվճար Telegram-ում | KINO KA");
    html = replaceMeta(html, "og:description", descText || (item.title + " հայկական սերիալը դիտեք Telegram-ում՝ KINO KA հարթակով։"));
    return html;
  }

  function extractIframeSrc(raw) {
    const value = String(raw || "").trim();
    if (!value) return "";
    const match = value.match(/<iframe[^>]*\bsrc\s*=\s*["']([^"']+)["']/i);
    return match ? match[1].trim() : value;
  }

  function slugifyMovie(value) {
    return String(value || "")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
  }

  async function saveMovies(message) {
    const sanitized = state.movies.map((item) => {
      const copy = Object.assign({}, item);
      if (!copy.pageToken) copy.pageToken = generatePageToken();
      if (!copy.iframeB64 && copy.iframeUrl) {
        copy.iframeB64 = encodeB64(extractIframeSrc(copy.iframeUrl));
      }
      delete copy.iframeUrl;
      if (!copy.telegramB64 && copy.telegramUrl) {
        copy.telegramB64 = encodeB64(copy.telegramUrl);
      }
      delete copy.telegramUrl;
      return copy;
    });
    state.movies = sanitized;
    const content = "window.HAYEROV_MOVIES = " + JSON.stringify(sanitized, null, 2) + ";";
    await saveText("data/movies.js", content, message || "Update movies via HDFilms admin");
  }

  function renderMovies() {
    renderDashboard();
    const listEl = $("moviesList");
    if (!listEl) return;
    if (!state.movies.length) {
      listEl.innerHTML = '<div class="empty-row">Ֆիլմեր կամ մուլտֆիլմեր դեռ չկան</div>';
      return;
    }
    listEl.innerHTML = state.movies.map((item, index) => {
      const title = (item.title && (item.title.hy || item.title.en || item.title.ru)) || item.slug || "Անանուն";
      const typeLabel = item.type === "cartoon" ? "Մուլտֆիլմ" : "Ֆիլմ";
      const statusLabel = item.status === "hidden" ? "Թաքցված" : "Հրապարակված";
      const statusClass = item.status === "hidden" ? "tag" : "tag tag-green";
      const poster = item.poster ? `<img class="table-thumb" src="${escapeHtml(imageSrc(item.poster))}" alt="${escapeHtml(title)}" onerror="this.style.visibility='hidden'">` : '<div class="table-thumb"></div>';
      return `<div class="table-item" style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 0;border-bottom:1px solid rgba(255,255,255,.08);">
        <div class="table-main" style="display:flex;align-items:center;gap:12px;">
          ${poster}
          <div>
            <strong>${escapeHtml(title)}</strong>
            <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:4px;font-size:12px;opacity:.85;">
              <span class="tag">${escapeHtml(typeLabel)}</span>
              <span>${escapeHtml(String(item.year || "—"))}</span>
              <span class="${statusClass}">${escapeHtml(statusLabel)}</span></div><div style="margin-top:6px;display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:12px;"><code style="opacity:.85;word-break:break-all;">${escapeHtml(window.location.origin + "/movies/" + encodeURIComponent(item.slug || item.id) + ".html")}</code><button class="btn btn-secondary btn-sm" type="button" data-copy-link="${escapeHtml(window.location.origin + "/movies/" + encodeURIComponent(item.slug || item.id) + ".html")}">Պատճենել հղումը</button></div>
          </div>
        </div>
        <div class="table-actions" style="display:flex;gap:8px;">
          <button class="btn btn-secondary" type="button" data-edit-movie="${index}">Խմբագրել</button>
          <button class="btn btn-danger" type="button" data-delete-movie="${index}">Ջնջել</button>
        </div>
      </div>`;
    }).join("");
  }

  async function deleteMovie(index) {
    const item = state.movies[index];
    if (!item) return;
    const previousMovies = state.movies.slice();
    state.movies.splice(index, 1);
    try {
      await saveMovies("Delete movie via HDFilms admin");
    } catch (error) {
      state.movies = previousMovies;
      renderMovies();
      throw error;
    }
    renderMovies();
    showToast("Ֆիլմը ջնջվեց");
  }

  function openMovieEditor(index, options) {
    const isNew = index == null;
    const item = isNew ? {
      type: "movie",
      origin: "armenian",
      status: "published",
      showOnHome: !(options && options.showOnHome === false),
      pageToken: generatePageToken(),
      slug: "",
      title: { hy: "", ru: "", en: "" },
      description: { hy: "", ru: "", en: "" },
      year: "",
      duration: "",
      genre: { hy: "", ru: "", en: "" },
      country: { hy: "", ru: "", en: "" },
      director: "",
      actors: [],
      poster: "",
      iframeB64: ""
    } : state.movies[index];

    const titleObj = item.title || {};
    const descObj = item.description || {};
    const genreObj = item.genre || {};
    const countryObj = item.country || {};
    const actorsStr = Array.isArray(item.actors) ? item.actors.join(", ") : (item.actors || "");
    const iframeVal = item.iframeB64 ? decodeB64(item.iframeB64) : (item.iframeUrl || "");
    const showOnHome = item.showOnHome !== false;

    const body = '<div class="form-grid">' + [
      makeSelect("Տիպ (Type)", "m_type", item.type || "movie", [
        { value: "movie", label: "Ֆիլմ (movie)" },
        { value: "cartoon", label: "Մուլտֆիլմ (cartoon)" }
      ]),
      makeSelect("Ծագում / Թարգմանություն", "m_origin", item.origin || "armenian", [
        { value: "armenian", label: "Հայկական (armenian)" },
        { value: "dubbed", label: "Հայերեն թարգմանությամբ (dubbed)" },
        { value: "foreign", label: "Արտասահմանյան (foreign)" }
      ]),
      makeSelect("Կարգավիճակ", "m_status", item.status || "published", [
        { value: "published", label: "Հրապարակված (published)" },
        { value: "hidden", label: "Թաքցված (hidden)" }
      ]),
      makeField("Անուն (Հայերեն)", "m_title_hy", titleObj.hy || ""),
      makeField("Անուն (Ռուսերեն)", "m_title_ru", titleObj.ru || ""),
      makeField("Անուն (Անգլերեն)", "m_title_en", titleObj.en || ""),
      makeField("Slug", "m_slug", item.slug || "", "text", "օր.՝ mimino"),
      makeTextArea("Նկարագրություն (Հայերեն)", "m_desc_hy", descObj.hy || ""),
      makeTextArea("Նկարագրություն (Ռուսերեն)", "m_desc_ru", descObj.ru || ""),
      makeTextArea("Նկարագրություն (Անգլերեն)", "m_desc_en", descObj.en || ""),
      makeField("Տարեթիվ (Year)", "m_year", item.year || "", "text", "օր.՝ 2024"),
      makeField("Տևողություն (Duration)", "m_duration", item.duration || "", "text", "օր.՝ 1 ժ 45 ր"),
      makeGenrePicker("m_genre"),
      makeField("Ժանր (Հայերեն)", "m_genre_hy", genreObj.hy || ""),
      makeField("Ժանր (Ռուսերեն)", "m_genre_ru", genreObj.ru || ""),
      makeField("Ժանր (Անգլերեն)", "m_genre_en", genreObj.en || ""),
      makeField("Երկիր (Հայերեն)", "m_country_hy", countryObj.hy || ""),
      makeField("Երկիր (Ռուսերեն)", "m_country_ru", countryObj.ru || ""),
      makeField("Երկիր (Անգլերեն)", "m_country_en", countryObj.en || ""),
      makeField("Ռեժիսոր (Director)", "m_director", item.director || ""),
      makeField("Դերասաններ (ստորակետով բաժանված)", "m_actors", actorsStr),
      makeAssetField("Պաստառ (Poster URL կամ ներբեռնում)", "m_poster", item.poster || "", "assets/images/movies", "poster"),
      makeField("Iframe URL կամ <iframe src=\"...\">", "m_iframeUrl", iframeVal, "text", "https://..."),
      makeField("SEO Keywords", "m_seoKeywords", item.seoKeywords || ""), makeTextArea("SEO Description", "m_seoDescription", item.seoDescription || ""), makeCheckbox("Ցուցադրել գլխավոր էջում", "m_showOnHome", showOnHome)
    ].join("") + '</div>';

    openModal(isNew ? "Ավելացնել ֆիլմ / մուլտֆիլմ" : "Խմբագրել ֆիլմը / մուլտֆիլմը", body, saveMovieFromModal, "movie", index);
  }
async function buildMovieLandingFromTemplate(movieItem) {
  const tpl = await readFile("pages/movies/template.html", true);
  if (!tpl || !tpl.text) {
    throw new Error("pages/movies/template.html շաբլոնը չի գտնվել");
  }

  const slug = movieItem.slug;
  const title = (movieItem.title && (movieItem.title.hy || movieItem.title.ru || movieItem.title.en)) || slug;
  const desc = (movieItem.description && (movieItem.description.hy || movieItem.description.ru || movieItem.description.en)) || "";
  const seoTitle = `${title} — Դիտել առցանց | KINO KA`;
  const seoDesc = movieItem.seoDescription || desc;
  const seoKeywords = movieItem.seoKeywords || title;
  const canonical = `https://hayerovtv.online/pages/movies/${slug}.html`;
  const poster = movieItem.poster || "/assets/images/series/verjin-gambit-wide.webp";
  const ogImage = /^https?:\/\//i.test(poster) ? poster : `https://hayerovtv.online/${poster.replace(/^\/+/, "")}`;

  const jsonLd = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "Movie",
    "name": title,
    "description": seoDesc,
    "image": ogImage,
    "url": canonical,
    "datePublished": movieItem.year ? String(movieItem.year) : undefined,
    "director": movieItem.director ? { "@type": "Person", "name": movieItem.director } : undefined
  });

  const replacements = {
    "{{SEO_TITLE}}": escapeHtml(seoTitle),
    "{{SEO_DESCRIPTION}}": escapeHtml(seoDesc),
    "{{SEO_KEYWORDS}}": escapeHtml(seoKeywords),
    "{{CANONICAL_URL}}": canonical,
    "{{OG_IMAGE}}": escapeHtml(ogImage),
    "{{MOVIE_JSON_LD}}": jsonLd,
    "{{MOVIE_TITLE}}": escapeHtml(title),
    "{{MOVIE_TITLE_JS}}": title.replace(/\\/g, "\\\\").replace(/"/g, '\\"'),
    "{{MOVIE_DESCRIPTION}}": escapeHtml(desc),
    "{{MOVIE_YEAR}}": escapeHtml(String(movieItem.year || "")),
    "{{MOVIE_DURATION}}": escapeHtml(String(movieItem.duration || "")),
    "{{MOVIE_GENRE}}": escapeHtml((movieItem.genre && (movieItem.genre.hy || movieItem.genre.ru || movieItem.genre.en)) || ""),
    "{{MOVIE_COUNTRY}}": escapeHtml((movieItem.country && (movieItem.country.hy || movieItem.country.ru || movieItem.country.en)) || ""),
    "{{MOVIE_DIRECTOR}}": escapeHtml(String(movieItem.director || "")),
    "{{MOVIE_ACTORS}}": escapeHtml(Array.isArray(movieItem.actors) ? movieItem.actors.join(", ") : String(movieItem.actors || "")),
    "{{IFRAME_B64}}": String(movieItem.iframeB64 || ""),
    "{{MOVIE_SLUG}}": slug
  };

  let html = tpl.text;
  Object.keys(replacements).forEach((key) => {
    html = html.split(key).join(replacements[key]);
  });
  return html;
}

async function updateSitemapXmlWithUrl(pageUrl) {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      delete state.files["sitemap.xml"];
      const file = await readFile("sitemap.xml", true);
      if (!file || !file.text || file.text.includes(pageUrl)) return;
      const entry = `  <url>\n    <loc>${pageUrl}</loc>\n    <changefreq>weekly</changefreq>\n    <priority>0.8</priority>\n  </url>\n</urlset>`;
      const updated = file.text.replace("</urlset>", entry);
      await saveText("sitemap.xml", updated, "Update sitemap.xml");
      return;
    } catch (err) {
      if (attempt === 1) {
        console.warn("Sitemap update skipped:", err && err.message ? err.message : err);
        return;
      }
    }
  }
}
  async function saveMovieFromModal() {
    const index = state.editor.index;
    const old = index == null ? null : state.movies[index];
    const titleHy = $("m_title_hy").value.trim();
    const titleRu = $("m_title_ru").value.trim();
    const titleEn = $("m_title_en").value.trim();
    if (!titleHy && !titleRu && !titleEn) {
      throw new Error("Լրացրեք առնվազն մեկ անուն");
    }
    const iframeUrl = extractIframeSrc($("m_iframeUrl").value);
    if (!iframeUrl || !iframeUrl.startsWith("https://")) {
      throw new Error("iframe հղումը պետք է սկսվի https://-ով");
    }
    const rawSlug = $("m_slug").value.trim();
    const slug = rawSlug || slugifyMovie(titleEn || titleHy || titleRu) || ("movie-" + Date.now());
    const yearVal = $("m_year").value.trim();
    const genreObj = {
      hy: $("m_genre_hy").value.trim(),
      ru: $("m_genre_ru").value.trim(),
      en: $("m_genre_en").value.trim()
    };
    const movieItem = Object.assign({}, old || {}, {
      pageToken: (old && old.pageToken) || generatePageToken(),
      type: $("m_type").value,
      origin: $("m_origin").value,
      status: $("m_status").value,
      showOnHome: $("m_showOnHome") ? $("m_showOnHome").checked : true,
      slug: slug,
      title: {
        hy: titleHy,
        ru: titleRu,
        en: titleEn
      },
      description: {
        hy: $("m_desc_hy").value.trim(),
        ru: $("m_desc_ru").value.trim(),
        en: $("m_desc_en").value.trim()
      },
      year: /^\d{4}$/.test(yearVal) ? Number(yearVal) : yearVal,
      duration: $("m_duration").value.trim(),
      genre: genreObj,
      country: {
        hy: $("m_country_hy").value.trim(),
        ru: $("m_country_ru").value.trim(),
        en: $("m_country_en").value.trim()
      },
      director: $("m_director").value.trim(), seoKeywords: $("m_seoKeywords") ? $("m_seoKeywords").value.trim() : "", seoDescription: $("m_seoDescription") ? $("m_seoDescription").value.trim() : "",
      actors: $("m_actors").value.split(",").map((s) => s.trim()).filter(Boolean),
      poster: $("m_poster").value.trim(), remotePoster: (() => { const pv = $("m_poster").value.trim(); const ch = !old || pv !== (old.poster || ""); if (ch) return /^https?:\/\//i.test(pv) ? pv : ""; return (old && old.remotePoster) || (/^https?:\/\//i.test(pv) ? pv : ""); })(),
      iframeB64: encodeB64(iframeUrl)
    });
    delete movieItem.iframeUrl;
    if (movieItem.telegramUrl) {
      movieItem.telegramB64 = encodeB64(movieItem.telegramUrl);
      delete movieItem.telegramUrl;
    }

    const previousMovies = state.movies.slice();
    if (index == null) state.movies.push(movieItem);
    else state.movies[index] = movieItem;

    try {
      if (movieItem.status === "published" && movieItem.slug) {
      movieItem.landingUrl = `/pages/movies/${movieItem.slug}.html`;
      const pageHtml = await buildMovieLandingFromTemplate(movieItem);
      await saveText(`pages/movies/${movieItem.slug}.html`, pageHtml, `Publish movie page ${movieItem.slug}`);
      await updateSitemapXmlWithUrl(`https://hayerovtv.online/pages/movies/${movieItem.slug}.html`);
    }
      await saveMovies(index == null ? "Add movie via HDFilms admin" : "Update movie via HDFilms admin");
      if (syncCustomGenreToState(genreObj)) {
        try { await saveGenresFile(); } catch (_) {}
      }
    } catch (error) {
      state.movies = previousMovies;
      renderMovies();
      throw error;
    }
    renderMovies();
    closeModal();
    showToast(index == null ? "Ֆիլմը ավելացվեց" : "Ֆիլմը թարմացվեց");
  }

  async function saveSeriesFromModal() {
    const index = state.editor.index;
    const old = index == null ? {} : state.series[index];
    const title = $("f-title").value.trim();
    const slug = sanitizeSlug($("f-slug").value) || (old && old.slug) || "";
    if (!title) throw new Error("Մուտքագրեք սերիալի անվանումը։");
    if (!validSlug(slug)) throw new Error("Slug-ը պետք է լինի անգլերեն փոքրատառեր և գծիկներ։");
    if (state.series.some((item, idx) => idx !== index && item.slug === slug)) throw new Error("Այս slug-ով սերիալ արդեն կա։");

    const episodesList = Array.from(document.querySelectorAll("#seriesEpisodesList .series-episode-row")).map((row) => {
      const season = Number(row.querySelector(".ep-season").value) || 1;
      const episode = Number(row.querySelector(".ep-episode").value) || 1;
      const epTitle = row.querySelector(".ep-title").value.trim();
      const iframeSrc = extractIframeSrc(row.querySelector(".ep-iframe").value);
      return {
        season: season,
        episode: episode,
        title: epTitle,
        iframeB64: encodeB64(iframeSrc)
      };
    }).filter((ep) => ep.title || ep.iframeB64);

    const genreObj = {
      hy: $("f-genre-hy") ? $("f-genre-hy").value.trim() : "",
      ru: $("f-genre-ru") ? $("f-genre-ru").value.trim() : "",
      en: $("f-genre-en") ? $("f-genre-en").value.trim() : ""
    };

    const telegramUrl = $("f-telegram").value.trim();
    const item = Object.assign({}, old, {
      id: index == null ? Math.max(100, ...state.series.map((x) => Number(x.id) || 0)) + 1 : old.id,
      pageToken: old.pageToken || generatePageToken(),
      slug: slug,
      title: title,
      originalTitle: $("f-original").value.trim(),
      year: $("f-year").value.trim(),
      episodes: $("f-episodes").value.trim(),
      genre: genreObj,
      description: {
        hy: $("f-desc-hy").value.trim(),
        ru: $("f-desc-ru").value.trim(),
        en: $("f-desc-en").value.trim()
      },
      actors: $("f-actors").value.split(",").map((s) => s.trim()).filter(Boolean),
      poster: $("f-poster").value.trim(),
      wideBanner: $("f-wide").value.trim(),
      remotePoster: (() => { const pv = $("f-poster").value.trim(); const rp = $("f-remote-poster").value.trim(); const pCh = index == null || pv !== (old.poster || ""); const rpCh = index == null || rp !== (old.remotePoster || ""); if (pCh && !rpCh && /^https?:\/\//i.test(pv)) return pv; return rp; })(),
      remoteWide: $("f-remote-wide").value.trim(),
      showOnHome: $("f-showOnHome") ? $("f-showOnHome").checked : true, seoKeywords: $("f-seo-keywords") ? $("f-seo-keywords").value.trim() : "", seoDescription: $("f-seo-description") ? $("f-seo-description").value.trim() : "",
      episodesList: episodesList,
      landingUrl: old.landingUrl || ("pages/landing/" + slug + ".html"),
      _telegramUrl: telegramUrl,
      telegramB64: encodeB64(telegramUrl)
    });
    delete item.iframeUrl;
    delete item.telegramUrl;

    if (item._telegramUrl && !/^https?:\/\//i.test(item._telegramUrl)) {
      throw new Error("Telegram հղումը պետք է սկսվի https:// կամ http://-ով։");
    }

    const previousSeries = state.series.slice();
    let createdLandingPath = "";
    let existingLanding = null;

    if (index == null) {
      const template = state.files["pages/landing/luse.html"];
      if (!template || !template.text) throw new Error("Landing էջի շաբլոնը չի բեռնվել։ Թարմացրեք պանելը և կրկին փորձեք։");
      const pagePath = "pages/landing/" + slug + ".html";
      const exists = await readFile(pagePath, true);
      if (exists) throw new Error("Այս slug-ով landing էջ արդեն գոյություն ունի։");
      await saveText(pagePath, updateLandingHtml(template.text, item), "Add landing page for " + slug);
      createdLandingPath = pagePath;
      state.series.push(item);
    } else {
      state.series[index] = item;
    }

    try {
      await saveText("data/series.js", encodeSeries(), "Update series via HDFilms admin");
      if (syncCustomGenreToState(genreObj)) {
        try { await saveGenresFile(); } catch (_) {}
      }
      if (index != null) {
        const pagePath = String(item.landingUrl || "").split("?")[0];
        if (pagePath.startsWith("pages/landing/")) {
          const pageFile = await readFile(pagePath, true);
          if (pageFile) {
            existingLanding = { path: pagePath, text: pageFile.text };
            await saveText(pagePath, updateLandingHtml(pageFile.text, item), "Update landing page for " + slug);
          }
        }
      }
    } catch (error) {
      state.series = previousSeries;
      try {
        await saveText("data/series.js", encodeSeries(), "Rollback failed series update");
      } catch (_) {}
      if (createdLandingPath) {
        try { await removeRepoFile(createdLandingPath); } catch (_) {}
      }
      if (existingLanding) {
        try { await saveText(existingLanding.path, existingLanding.text, "Rollback failed landing page update"); } catch (_) {}
      }
      renderAll();
      throw error;
    }

    renderAll();
    closeModal();
    showToast(index == null ? "Սերիալն ու landing էջը պահպանվեցին։" : "Սերիալի փոփոխությունները պահպանվեցին։");
  }

  async function deleteChannel(index) {
    const item = state.channels[index];
    if (!item || !confirm("Ջնջե՞լ «" + item.title + "» հեռուստաալիքը։")) return;
    const previousChannels = state.channels.slice();
    state.channels.splice(index, 1);
    try {
      await saveText("data/channels.js", encodeChannels(), "Delete TV channel via HDFilms admin");
    } catch (error) {
      state.channels = previousChannels;
      renderAll();
      throw error;
    }

    const pagePath = String(item.playerUrl || "").split("?")[0].replace(/^\/+/, "");
    if (pagePath.startsWith("pages/channels/") && pagePath !== "pages/channels/player.html") {
      try { await removeRepoFile(pagePath); } catch (_) {}
    }
    renderAll();
    showToast("Հեռուստաալիքը հեռացվեց։");
  }

  async function deleteSeries(index) {
    const item = state.series[index];
    if (!item || !confirm("Ջնջե՞լ «" + item.title + "» սերիալը։")) return;
    const previousSeries = state.series.slice();
    state.series.splice(index, 1);
    try {
      await saveText("data/series.js", encodeSeries(), "Delete series via HDFilms admin");
    } catch (error) {
      state.series = previousSeries;
      renderAll();
      throw error;
    }

    const pagePath = String(item.landingUrl || "").split("?")[0];
    if (pagePath.startsWith("pages/landing/") && pagePath !== "pages/landing/watch.html") {
      try { await removeRepoFile(pagePath); } catch (_) {}
    }
    renderAll();
    showToast("Սերիալը հեռացվեց։");
  }

  function replaceStringProperty(source, key, value) {
    const re = new RegExp("(\\b" + key + "\\s*:\\s*)(['\"])([\\s\\S]*?)\\2");
    if (!re.test(source)) throw new Error("Կարգավորումը չի գտնվել՝ " + key);
    return source.replace(re, (_, prefix) => prefix + JSON.stringify(String(value)));
  }

  function replaceNumberProperty(source, key, value) {
    const re = new RegExp("(\\b" + key + "\\s*:\\s*)-?\\d+(?:\\.\\d+)?");
    if (!re.test(source)) throw new Error("Թվային կարգավորումը չի գտնվել՝ " + key);
    const number = Number(value);
    if (!Number.isFinite(number)) throw new Error("Մուտքագրեք ճիշտ թիվ՝ " + key);
    return source.replace(re, (_, prefix) => prefix + String(number));
  }

  function replaceLinkB64(source, key, value) {
    const encoded = textToB64(String(value || ""));
    const blockRe = /(linksB64\s*:\s*\{)([\s\S]*?)(\})/;
    return source.replace(blockRe, (whole, before, block, after) => {
      const keyRe = new RegExp("(\\b" + key + "\\s*:\\s*)(['\"])([\\s\\S]*?)\\2");
      if (!keyRe.test(block)) throw new Error("Հղման կարգավորումը չի գտնվել՝ " + key);
      return before + block.replace(keyRe, (_, prefix) => prefix + JSON.stringify(encoded)) + after;
    });
  }

  async function saveSettings() {
    let source = state.files["config/settings.js"].text;
    const delay = Number($("redirectDelay").value);
    const dayStart = Number($("dayStart").value);
    const nightStart = Number($("nightStart").value);
    if (!Number.isInteger(delay) || delay < 0) throw new Error("Վերահղման ուշացումը պետք է լինի 0 կամ դրական ամբողջ թիվ։");
    if (![dayStart, nightStart].every((n) => Number.isInteger(n) && n >= 0 && n <= 23)) {
      throw new Error("Ժամերը պետք է լինեն 0-ից 23 միջակայքում։");
    }
    source = replaceStringProperty(source, "siteName", $("siteName").value.trim());
    source = replaceStringProperty(source, "defaultLang", $("defaultLang").value);
    source = replaceNumberProperty(source, "redirectDelayMs", delay);
    source = replaceNumberProperty(source, "dayStartHour", dayStart);
    source = replaceNumberProperty(source, "nightStartHour", nightStart);
    source = replaceLinkB64(source, "telegramChannel", $("linkTelegram").value.trim());
    source = replaceLinkB64(source, "supportBot", $("linkSupport").value.trim());
    source = replaceLinkB64(source, "adsBot", $("linkAds").value.trim());
    source = replaceLinkB64(source, "email", $("linkEmail").value.trim());
    await saveText("config/settings.js", source, "Update site settings via HDFilms admin");
    state.settings = parseSettings(source);
    showToast("Հիմնական կարգավորումները պահպանվեցին։");
  }

  function validateAdScript(source) {
    if (!source) return;
    const parsed = new DOMParser().parseFromString(source, "text/html");
    const scripts = parsed.querySelectorAll("script");
    if (scripts.length !== 1 || !scripts[0].hasAttribute("src")) {
      throw new Error("Տեղադրեք մեկ ամբողջական script թեգ՝ արտաքին src հղումով։");
    }
    if ((scripts[0].textContent || "").trim()) {
      throw new Error("Գովազդային կոդը պետք է լինի արտաքին script հղում, ոչ թե inline JavaScript։");
    }
    let url;
    try { url = new URL(scripts[0].getAttribute("src"), window.location.href); }
    catch (_) { throw new Error("Գովազդի src հղումը սխալ է։"); }
    if (url.protocol !== "https:") {
      throw new Error("Գովազդի հղումը պետք է սկսվի https:// հասցեով։");
    }
  }

  async function saveAdScript() {
    const script = $("adScriptCode").value.trim();
    validateAdScript(script);
    const config = { enabled: !!script, script: script };
    await saveText("config/ads.json", JSON.stringify(config, null, 2) + "\n", "Update global advertising script via admin");
    state.ads = config;
    showToast(script ? "Գովազդային կոդը պահպանվեց բոլոր էջերի համար։" : "Գովազդը անջատվեց բոլոր էջերում։");
  }

  async function saveDonation() {
    const methods = collectWallets();
    if (methods.some((item) => !item.name || !item.address)) {
      throw new Error("Լրացրեք դրամապանակի բոլոր անվանումներն ու հասցեները։");
    }
    const donation = {
      enabled: $("donationEnabled").checked,
      buttonLabel: $("donationButton").value.trim(),
      modalTitle: $("donationTitle").value.trim(),
      description: $("donationDescription").value.trim(),
      footerNote: $("donationFooter").value.trim(),
      methods: methods
    };
    if (!donation.buttonLabel || !donation.modalTitle) {
      throw new Error("Լրացրեք նվիրատվության կոճակի և պատուհանի վերնագրերը։");
    }
    await saveText("data/donation/donation-config.js", encodeJsObject("HAYEROV_DONATION", donation), "Update donation settings via HDFilms admin");
    state.donation = donation;
    renderDashboard();
    showToast("Նվիրատվության կարգավորումները պահպանվեցին։");
  }

  async function saveSchedule() {
    let parsed;
    try { parsed = JSON.parse($("scheduleJson").value); }
    catch (_) { throw new Error("Ժամանակացույցի JSON-ը սխալ է։ Ստուգեք փակագծերն ու ստորակետերը։"); }
    if (!Array.isArray(parsed)) throw new Error("Ժամանակացույցը պետք է լինի JSON զանգված։");
    const content = "/**\n * Օրացույցի և հեռարձակման ժամանակացույցի տվյալներ։\n * Փոփոխությունները կառավարվում են HDFilms ադմին պանելից։\n */\nwindow.HAYEROV_SCHEDULE = " +
      JSON.stringify(parsed, null, 2) + ";\n";
    await saveText("data/schedule.js", content, "Update schedule via HDFilms admin");
    state.schedule = parsed;
    renderDashboard();
    showToast("Ժամանակացույցը պահպանվեց։");
  }

  function setMeta(source, key, value) {
    const re = new RegExp("(<meta[^>]*(?:name|property)=['\"]" + key + "['\"][^>]*content=['\"])[^'\"]*(['\"][^>]*>)", "i");
    if (!re.test(source)) return source;
    const safe = String(value || "").replace(/&/g, "&amp;").replace(/"/g, "&quot;");
    return source.replace(re, "$1" + safe.replace(/\$/g, "$$$$") + "$2");
  }

  async function saveSeo() {
    let html = state.files["index.html"].text;
    html = html.replace(/<title>[\s\S]*?<\/title>/i, "<title>" + escapeHtml($("seoTitle").value.trim()) + "</title>");
    html = setMeta(html, "description", $("seoDescription").value.trim());
    html = setMeta(html, "keywords", $("seoKeywords").value.trim());
    html = setMeta(html, "og:title", $("seoOgTitle").value.trim());
    html = setMeta(html, "og:description", $("seoOgDescription").value.trim());
    await saveText("index.html", html, "Update homepage SEO via HDFilms admin");
    showToast("Գլխավոր էջի SEO դաշտերը պահպանվեցին։");
  }

  function fillSeo() {
    const html = state.files["index.html"].text;
    const titleMatch = html.match(/<title>([\s\S]*?)<\/title>/i);
    function metaValue(key) {
      const re = new RegExp("<meta[^>]*(?:name|property)=['\"]" + key + "['\"][^>]*content=['\"]([^'\"]*)['\"]", "i");
      const match = html.match(re);
      return match ? match[1].replace(/&amp;/g, "&").replace(/&quot;/g, '"') : "";
    }
    $("seoTitle").value = titleMatch ? titleMatch[1] : "";
    $("seoDescription").value = metaValue("description");
    $("seoKeywords").value = metaValue("keywords");
    $("seoOgTitle").value = metaValue("og:title");
    $("seoOgDescription").value = metaValue("og:description");
  }

  function openUpload(target, folder, role) {
    state.uploadTarget = { target: target, folder: folder, role: role };
    $("assetFileInput").value = "";
    $("assetFileInput").click();
  }

  function readFileAsBase64(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(",")[1] || "");
      reader.onerror = () => reject(new Error("Նկարը կարդալ չհաջողվեց։"));
      reader.readAsDataURL(file);
    });
  }

  async function uploadAsset(file) {
    const target = state.uploadTarget;
    if (!target) return;
    if (!file || !/^image\/(png|jpeg|webp)$/i.test(file.type)) {
      throw new Error("Ընտրեք PNG, JPG կամ WEBP նկար։");
    }
    if (file.size > 8 * 1024 * 1024) throw new Error("Նկարի չափը չպետք է գերազանցի 8 ՄԲ-ը։");

    const slugInput = $("f-slug");
    const slug = sanitizeSlug((slugInput && slugInput.value) || "hdfilms-image") || "hdfilms-image";
    const extension = file.type === "image/jpeg" ? "jpg" : file.type.split("/")[1];
    const path = "assets/images/" + target.folder + "/" + slug + "-" + target.role + "." + extension;
    const old = await readFile(path, true);
    const content = await readFileAsBase64(file);
    await writeContents(path, content, "Upload " + target.role + " image for " + slug, old && old.sha);
    const field = $(target.target);
    if (field) field.value = path;
    showToast("Նկարը վերբեռնվեց՝ " + path);
    state.uploadTarget = null;
  }

  async function runSave(button, action) {
    setBusy(button, true, "Պահպանվում է…");
    try { await action(); }
    catch (error) { showToast(error.message || "Պահպանել չհաջողվեց։", "error"); }
    finally { setBusy(button, false); }
  }

  async function connect() {
    if ($("loginUsername")) {
      $("loginUsername").value = $("loginUsername").value.trim();
    }
    const token = $("tokenInput").value.trim();
    if (!token) {
      $("loginError").textContent = "Մուտքագրեք գաղտնաբառը։";
      return;
    }
    state.token = token;
    $("loginError").textContent = "";
    setBusy($("connectBtn"), true, "Միանում է…");
    try {
      const repo = await ghRequest("GET", "");
      if (repo.full_name && repo.full_name.toLowerCase() !== REPO.toLowerCase()) {
        throw new Error("Միացված ռեպոզիտորին սխալ է։");
      }
      await loadAllData();
      $("tokenInput").value = "";
      $("loginView").hidden = true;
      $("appView").hidden = false;
      showToast("Միացումը հաջողվեց։ Տվյալները բեռնված են main ճյուղից։");
    } catch (error) {
      state.token = "";
      $("loginError").textContent = error.message || "Մուտք գործել չհաջողվեց։";
    } finally {
      setBusy($("connectBtn"), false);
    }
  }

  async function refresh() {
    const button = $("refreshBtn");
    setBusy(button, true, "Բեռնվում է…");
    try {
      await loadAllData();
      showToast("Տվյալները թարմացվեցին։");
    } catch (error) {
      showToast(error.message, "error");
    } finally {
      setBusy(button, false);
    }
  }

  function disconnect() {
    state.token = "";
    state.files = {};
    closeSidebarDrawer();
    $("appView").hidden = true;
    $("loginView").hidden = false;
    $("tokenInput").value = "";
  }

  function bindEvents() {
    $("connectBtn").addEventListener("click", connect);
    $("tokenInput").addEventListener("keydown", (event) => { if (event.key === "Enter") connect(); });
    if ($("loginUsername")) {
      $("loginUsername").addEventListener("keydown", (event) => { if (event.key === "Enter") { event.preventDefault(); if ($("tokenInput") && !$("tokenInput").value.trim()) $("tokenInput").focus(); else connect(); } });
    }
    $("disconnectBtn").addEventListener("click", disconnect);
    $("refreshBtn").addEventListener("click", refresh);

    if ($("consoleMenuBtn")) $("consoleMenuBtn").addEventListener("click", toggleSidebarDrawer);
    if ($("sidebarBackdrop")) $("sidebarBackdrop").addEventListener("click", closeSidebarDrawer);

    document.querySelectorAll("[data-tab]").forEach((button) =>
      button.addEventListener("click", () => switchTab(button.dataset.tab))
    );
    document.querySelectorAll("[data-go]").forEach((button) =>
      button.addEventListener("click", () => switchTab(button.dataset.go))
    );

    $("channelSearch").addEventListener("input", renderChannels);
    $("seriesSearch").addEventListener("input", renderSeries);
    $("addChannelBtn").addEventListener("click", () => openChannelEditor(null));
    document.getElementById("addSeriesBtn").addEventListener("click", () => openSeriesEditor(null));
    if (document.getElementById("addWatchPageBtn")) {
      document.getElementById("addWatchPageBtn").addEventListener("click", openWatchPageCreator);
    }
    if (document.getElementById("watchPagesList")) { document.getElementById("watchPagesList").addEventListener("click", (event) => { const copyBtn = event.target.closest("[data-copy-link]"); if (copyBtn) { const url = copyBtn.dataset.copyLink || ""; if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(url).then(() => showToast("Հղումը պատճենվեց")).catch(() => {}); } else { showToast(url); } return; } const editBtn = event.target.closest("[data-edit-wp-index]"); if (editBtn) { const idx = Number(editBtn.dataset.editWpIndex); if (!Number.isNaN(idx)) openWatchPageEditor(idx); return; } const delBtn = event.target.closest("[data-delete-wp-index]"); if (delBtn) { const idx = Number(delBtn.dataset.deleteWpIndex); if (!Number.isNaN(idx) && state.watchpages[idx]) { runSave(delBtn, async () => { state.watchpages.splice(idx, 1); await saveText("data/watchpages.js", encodeWatchPages(), "Update Telegram secret watch pages"); renderWatchPages(); showToast("Գաղտնի էջը ջնջվեց։"); }); } } }); }
    if ($("addMovieBtn")) $("addMovieBtn").addEventListener("click", () => openMovieEditor(null));
    if ($("moviesList")) {
      $("moviesList").addEventListener("click", (event) => {
        const copyBtn = event.target.closest("[data-copy-link]"); if (copyBtn) { const url = copyBtn.dataset.copyLink || ""; if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(url).then(() => showToast("Հղումը պատճենվեց")).catch(() => {}); } else { showToast(url); } return; } const edit = event.target.closest("[data-edit-movie]");
        const del = event.target.closest("[data-delete-movie]");
        if (edit) openMovieEditor(Number(edit.dataset.editMovie));
        if (del) runSave(null, () => deleteMovie(Number(del.dataset.deleteMovie)));
      });
    }

    $("channelsTable").addEventListener("click", (event) => {
      const copyBtn = event.target.closest("[data-copy-link]");
      if (copyBtn) {
        const url = copyBtn.dataset.copyLink || "";
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(url).then(() => showToast("Հղումը պատճենվեց")).catch(() => {});
        } else {
          showToast(url);
        }
        return;
      }
      const toggle = event.target.closest("[data-toggle-channel]");
      if (toggle) {
        const idx = Number(toggle.dataset.toggleChannel);
        const ch = state.channels[idx];
        if (!Number.isNaN(idx) && ch) {
          runSave(toggle, async () => {
            const nextState = !(ch.enabled !== false);
            ch.enabled = nextState;
            await saveText("data/channels.js", encodeChannels(), (nextState ? "Enable" : "Disable") + " TV channel " + (ch.slug || ch.id));
            renderChannels();
            showToast(nextState ? "Հեռուստաալիքը միացվեց։" : "Հեռուստաալիքը անջատվեց։");
          });
        }
        return;
      }
      const edit = event.target.closest("[data-edit-channel]");
      const del = event.target.closest("[data-delete-channel]");
      if (edit) openChannelEditor(Number(edit.dataset.editChannel));
      if (del) runSave(null, () => deleteChannel(Number(del.dataset.deleteChannel)));
    });
    $("seriesTable").addEventListener("click", (event) => {
      const copyBtn = event.target.closest("[data-copy-link]"); if (copyBtn) { const url = copyBtn.dataset.copyLink || ""; if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(url).then(() => showToast("Հղումը պատճենվեց")).catch(() => {}); } else { showToast(url); } return; } const edit = event.target.closest("[data-edit-series]");
      const del = event.target.closest("[data-delete-series]");
      if (edit) openSeriesEditor(Number(edit.dataset.editSeries));
      if (del) runSave(null, () => deleteSeries(Number(del.dataset.deleteSeries)));
    });

    $("modalClose").addEventListener("click", closeModal);
    $("modalCancel").addEventListener("click", closeModal);
    $("modalOverlay").addEventListener("click", (event) => {
      if (event.target === $("modalOverlay")) closeModal();
    });
    $("modalSave").addEventListener("click", () => {
      if (state.editor && state.editor.save) runSave($("modalSave"), state.editor.save);
    });
    $("modalBody").addEventListener("input", (event) => {
      if (event.target && (event.target.id === "m_genre_hy" || event.target.id === "f-genre-hy")) {
        refreshGenreChipsInModal(event.target.id === "m_genre_hy" ? "m_genre" : "f-genre");
      }
    });
    $("modalBody").addEventListener("click", (event) => {
      const genreChip = event.target.closest(".genre-chip-btn");
      if (genreChip) {
        const prefix = genreChip.dataset.genrePrefix || "m_genre";
        const ids = getGenreFieldIds(prefix);
        const hyEl = $(ids.hy);
        const ruEl = $(ids.ru);
        const enEl = $(ids.en);
        const gHy = genreChip.dataset.genreHy || "";
        const gRu = genreChip.dataset.genreRu || "";
        const gEn = genreChip.dataset.genreEn || "";
        const hyTokens = parseGenreTokens(hyEl ? hyEl.value : "");
        const ruTokens = parseGenreTokens(ruEl ? ruEl.value : "");
        const enTokens = parseGenreTokens(enEl ? enEl.value : "");
        const idx = hyTokens.findIndex((t) => t.toLowerCase() === gHy.toLowerCase());
        if (idx >= 0) {
          hyTokens.splice(idx, 1);
          if (ruTokens[idx] !== undefined && gRu && ruTokens[idx].toLowerCase() === gRu.toLowerCase()) ruTokens.splice(idx, 1);
          if (enTokens[idx] !== undefined && gEn && enTokens[idx].toLowerCase() === gEn.toLowerCase()) enTokens.splice(idx, 1);
        } else {
          if (gHy) hyTokens.push(gHy);
          if (gRu) ruTokens.push(gRu);
          if (gEn) enTokens.push(gEn);
        }
        if (hyEl) hyEl.value = hyTokens.join(", ");
        if (ruEl) ruEl.value = ruTokens.join(", ");
        if (enEl) enEl.value = enTokens.join(", ");
        refreshGenreChipsInModal(prefix);
        return;
      }
      const addGenreBtn = event.target.closest("#addNewGenreBtn");
      if (addGenreBtn) {
        const prefix = addGenreBtn.dataset.genrePrefix || "m_genre";
        const gHy = ($("newGenreHy") && $("newGenreHy").value || "").trim();
        const gRu = ($("newGenreRu") && $("newGenreRu").value || "").trim();
        const gEn = ($("newGenreEn") && $("newGenreEn").value || "").trim();
        if (!gHy) {
          showToast("Մուտքագրեք նոր ժանրի հայերեն անվանումը։", "error");
          return;
        }
        const exists = (state.genres || []).some((g) => (g.hy || "").toLowerCase() === gHy.toLowerCase());
        if (!exists) {
          state.genres.push({ hy: gHy, ru: gRu, en: gEn });
          runSave(addGenreBtn, async () => {
            await saveGenresFile();
            showToast("Նոր ժանրը ավելացվեց և պահպանվեց։");
          });
        }
        const ids = getGenreFieldIds(prefix);
        const hyEl = $(ids.hy);
        const ruEl = $(ids.ru);
        const enEl = $(ids.en);
        const hyTokens = parseGenreTokens(hyEl ? hyEl.value : "");
        const ruTokens = parseGenreTokens(ruEl ? ruEl.value : "");
        const enTokens = parseGenreTokens(enEl ? enEl.value : "");
        if (!hyTokens.some((t) => t.toLowerCase() === gHy.toLowerCase())) {
          hyTokens.push(gHy);
          if (gRu) ruTokens.push(gRu);
          if (gEn) enTokens.push(gEn);
        }
        if (hyEl) hyEl.value = hyTokens.join(", ");
        if (ruEl) ruEl.value = ruTokens.join(", ");
        if (enEl) enEl.value = enTokens.join(", ");
        if ($("newGenreHy")) $("newGenreHy").value = "";
        if ($("newGenreRu")) $("newGenreRu").value = "";
        if ($("newGenreEn")) $("newGenreEn").value = "";
        refreshGenreChipsInModal(prefix);
        return;
      }
      const createWatchMovie = event.target.closest("#createWatchMovieBtn");
      if (createWatchMovie) {
        openMovieEditor(null, { showOnHome: false });
        return;
      }
      const createWatchSeries = event.target.closest("#createWatchSeriesBtn");
      if (createWatchSeries) {
        openSeriesEditor(null, { showOnHome: false });
        return;
      }
      const upload = event.target.closest("[data-upload-target]");
      if (upload) openUpload(upload.dataset.uploadTarget, upload.dataset.uploadFolder, upload.dataset.uploadRole);
      const addEp = event.target.closest("#addSeriesEpisodeBtn");
      if (addEp && $("seriesEpisodesList")) {
        const count = $("seriesEpisodesList").querySelectorAll(".series-episode-row").length;
        $("seriesEpisodesList").insertAdjacentHTML("beforeend", makeSeriesEpisodeRow({ season: 1, episode: count + 1, title: "", iframeUrl: "" }, count));
      }
      const delEp = event.target.closest(".ep-delete-btn");
      if (delEp) {
        const row = delEp.closest(".series-episode-row");
        if (row) row.remove();
      }
    });
    $("assetFileInput").addEventListener("change", (event) => {
      const file = event.target.files && event.target.files[0];
      if (file) runSave(null, () => uploadAsset(file));
    });

    $("saveScheduleBtn").addEventListener("click", () => runSave($("saveScheduleBtn"), saveSchedule));
    $("saveDonationBtn").addEventListener("click", () => runSave($("saveDonationBtn"), saveDonation));
    $("saveSettingsBtn").addEventListener("click", () => runSave($("saveSettingsBtn"), saveSettings));
    document.getElementById("saveAdScriptBtn").addEventListener("click", () => runSave(document.getElementById("saveAdScriptBtn"), saveAdScript));
    if (document.getElementById("saveWatchAdsBtn")) {
      document.getElementById("saveWatchAdsBtn").addEventListener("click", () => runSave(document.getElementById("saveWatchAdsBtn"), saveWatchAds));
    }
    $("saveSeoBtn").addEventListener("click", () => runSave($("saveSeoBtn"), saveSeo));

    $("addWalletBtn").addEventListener("click", () => {
      if (!state.donation.methods) state.donation.methods = [];
      state.donation.methods.push({ icon: "usdt", badge: "USDT", color: "#26a17b", name: "", address: "" });
      renderWallets();
    });
    $("walletList").addEventListener("click", (event) => {
      const del = event.target.closest("[data-wallet-delete]");
      if (!del) return;
      const row = del.closest(".wallet-row");
      if (row) row.remove();
      if (!$("walletList").querySelector(".wallet-row")) {
        $("walletList").innerHTML = '<div class="empty-row">Դրամապանակներ դեռ ավելացված չեն։</div>';
      }
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") { if (!$("modalOverlay").hidden) closeModal(); closeSidebarDrawer(); }
    });
  }

  async function boot() {
    bindEvents();
    // Credentials are memory-only: a refresh always requires a fresh GitHub token.
    window.addEventListener("pagehide", () => { state.token = ""; });
  }

  boot();
})();
