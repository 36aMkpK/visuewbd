#!/usr/bin/env node
/**
 * KINO KA — Automatic Static SEO Pages & Sitemap Generator
 * Generates individual HTML pages with unique meta tags, Open Graph, Twitter Cards,
 * and Schema.org JSON-LD for every movie, series, and TV channel.
 *
 * Output structure:
 *   /movies/<slug>.html
 *   /series/<slug>.html
 *   /tv/<slug>.html
 *   /sitemap.xml
 *
 * Secret watch pages (data/watchpages.js) are intentionally excluded.
 */

const fs = require("fs");
const path = require("path");
const vm = require("vm");

const SITE_URL = "https://kinoka.space";
const ROOT = process.cwd();
const TEMPLATE_PATH = path.join(ROOT, "movie.html");
const DEFAULT_IMG = SITE_URL + "/assets/kinoka/images/bg.jpg";

function b64DecodeUtf8(str) {
  if (!str || typeof str !== "string") return "";
  try {
    return Buffer.from(str.trim(), "base64").toString("utf8");
  } catch (e) {
    return "";
  }
}

function loadDataFiles() {
  const ctx = {
    window: {},
    atob: (s) => Buffer.from(String(s || ""), "base64").toString("binary"),
    console,
  };
  ctx.self = ctx.window;
  vm.createContext(ctx);

  for (const rel of ["data/movies.js", "data/series.js", "data/channels.js"]) {
    const full = path.join(ROOT, rel);
    if (!fs.existsSync(full)) continue;
    const code = fs.readFileSync(full, "utf8");
    try {
      vm.runInContext(code, ctx, { filename: rel });
    } catch (err) {
      console.error("Failed to evaluate", rel, err.message);
    }
  }

  function decodeList(arr, b64) {
    if (Array.isArray(arr) && arr.length) return arr;
    if (typeof b64 === "string" && b64.trim()) {
      try {
        const parsed = JSON.parse(b64DecodeUtf8(b64));
        if (Array.isArray(parsed)) return parsed;
      } catch (e) {}
    }
    return [];
  }

  return {
    movies: decodeList(ctx.window.HAYEROV_MOVIES, ctx.window.HAYEROV_MOVIES_B64),
    series: decodeList(ctx.window.HAYEROV_SERIES, ctx.window.HAYEROV_SERIES_B64),
    channels: decodeList(ctx.window.HAYEROV_CHANNELS, ctx.window.HAYEROV_CHANNELS_B64),
  };
}

function pickText(val) {
  if (!val) return "";
  if (typeof val === "string") return val.trim();
  if (typeof val === "object") {
    return String(val.hy || val.en || val.ru || "").trim();
  }
  return String(val).trim();
}

function escAttr(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\r?\n/g, " ")
    .trim();
}

function escXml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function toAbsoluteUrl(raw) {
  const s = String(raw || "").trim();
  if (!s) return DEFAULT_IMG;
  if (/^https?:\/\//i.test(s)) return s;
  if (s.startsWith("//")) return "https:" + s;
  if (s.startsWith("/")) return SITE_URL + s;
  return SITE_URL + "/" + s;
}

function safeSlug(raw, fallback) {
  const s = String(raw || fallback || "")
    .trim()
    .replace(/[\/\\?%*:|"<>#&]+/g, "-")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  return s || String(fallback || "item");
}

function replaceMetaByName(html, name, content) {
  const re = new RegExp(`<meta\\s+name="${name}"\\s+content="[^"]*"\\s*/?>`, "i");
  const tag = `<meta name="${name}" content="${escAttr(content)}" />`;
  return re.test(html) ? html.replace(re, tag) : html.replace("</head>", `  ${tag}\n</head>`);
}

function replaceMetaByProp(html, prop, content) {
  const re = new RegExp(`<meta\\s+property="${prop}"\\s+content="[^"]*"\\s*/?>`, "i");
  const tag = `<meta property="${prop}" content="${escAttr(content)}" />`;
  return re.test(html) ? html.replace(re, tag) : html.replace("</head>", `  ${tag}\n</head>`);
}

function buildPageHtml(template, info) {
  let html = template;
  const pageTitle = info.pageTitle;
  const desc = info.description.slice(0, 160);
  const kw = info.keywords;
  const canon = info.canonicalUrl;
  const img = info.imageUrl;

  html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escAttr(pageTitle)}</title>`);
  html = html.replace(
    /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i,
    `<link rel="canonical" href="${escAttr(canon)}" />`
  );

  html = replaceMetaByName(html, "description", desc);
  html = replaceMetaByName(html, "keywords", kw);
  html = replaceMetaByName(html, "twitter:title", pageTitle);
  html = replaceMetaByName(html, "twitter:description", desc);
  html = replaceMetaByName(html, "twitter:image", img);

  html = replaceMetaByProp(html, "og:type", info.ogType);
  html = replaceMetaByProp(html, "og:title", pageTitle);
  html = replaceMetaByProp(html, "og:description", desc);
  html = replaceMetaByProp(html, "og:url", canon);
  html = replaceMetaByProp(html, "og:image", img);

  const schemaJson = JSON.stringify(info.schema, null, 2).replace(/<\//g, "<\\/");
  html = html.replace(
    /<script\s+type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>/i,
    `<script type="application/ld+json" id="kinoka-schema">\n${schemaJson}\n  </script>`
  );

  const preloadTag = `<script>window.KINOKA_PRELOAD = ${JSON.stringify({
    type: info.type,
    slug: info.rawSlug,
  })};</script>\n  `;
  html = html.replace(
    '<script src="/assets/kinoka/js/kinoka-app.js"></script>',
    preloadTag + '<script src="/assets/kinoka/js/kinoka-app.js"></script>'
  );

  return html;
}

function writeItemPage(relFile, html) {
  const outFile = path.join(ROOT, relFile);
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, html, "utf8");
}

function main() {
  if (!fs.existsSync(TEMPLATE_PATH)) {
    throw new Error("movie.html not found at " + TEMPLATE_PATH);
  }
  const template = fs.readFileSync(TEMPLATE_PATH, "utf8");
  const { movies, series, channels } = loadDataFiles();
  const today = new Date().toISOString().slice(0, 10);

  const sitemapEntries = [
    { loc: SITE_URL + "/", priority: "1.0", changefreq: "daily" },
    { loc: SITE_URL + "/movies/", priority: "0.9", changefreq: "daily" },
    { loc: SITE_URL + "/series/", priority: "0.9", changefreq: "daily" },
    { loc: SITE_URL + "/tv/", priority: "0.9", changefreq: "daily" },
  ];

  let count = 0;

  // 1. Movies -> /movies/<slug>/index.html
  movies.forEach((m, idx) => {
    if (!m || m.status === "draft") return;
    const rawSlug = String(m.slug || m.pageToken || idx);
    const slug = safeSlug(rawSlug, "movie-" + idx);
    const title = pickText(m.title) || slug;
    const year = m.year ? String(m.year) : "";
    const genre = pickText(m.genre);
    const desc =
      pickText(m.seoDescription) ||
      pickText(m.description) ||
      `Դիտել ${title}${year ? " (" + year + ")" : ""} ֆիլմը օնլայն HD որակով անվճար KINO KA-ում։`;
    const imageUrl = toAbsoluteUrl(m.remotePoster || m.poster || m.remoteWide || m.wideBanner);
    const canonicalUrl = `${SITE_URL}/movies/${encodeURIComponent(slug)}.html`;
    const pageTitle = `${title}${year ? " (" + year + ")" : ""} — դիտել օնլայն HD | KINO KA`;
    const keywords = [title, m.originalTitle, genre, year, "ֆիլմ", "օնլայն", "HD", "KINO KA"]
      .filter(Boolean)
      .join(", ");

    const schema = {
      "@context": "https://schema.org",
      "@type": "Movie",
      name: title,
      description: desc,
      url: canonicalUrl,
      image: imageUrl,
    };
    if (year) schema.dateCreated = year;
    if (genre) schema.genre = genre;
    if (m.director) schema.director = { "@type": "Person", name: String(m.director) };

    const html = buildPageHtml(template, {
      type: "movie",
      rawSlug,
      ogType: "video.movie",
      pageTitle,
      description: desc,
      keywords,
      canonicalUrl,
      imageUrl,
      schema,
    });

    writeItemPage(path.join("movies", slug + ".html"), html);
    sitemapEntries.push({ loc: canonicalUrl, priority: "0.8", changefreq: "weekly" });
    count++;
  });

  // 2. Series -> /series/<slug>/index.html
  series.forEach((s, idx) => {
    if (!s) return;
    const rawSlug = String(s.slug || s.id || idx);
    const slug = safeSlug(rawSlug, "series-" + idx);
    const title = pickText(s.title) || slug;
    const year = s.year ? String(s.year) : "";
    const genre = pickText(s.genre);
    const desc =
      pickText(s.seoDescription) ||
      pickText(s.description) ||
      `Դիտել ${title}${year ? " (" + year + ")" : ""} սերիալի բոլոր սերիաները օնլայն HD որակով KINO KA-ում։`;
    const imageUrl = toAbsoluteUrl(s.remotePoster || s.poster || s.remoteWide || s.wideBanner);
    const canonicalUrl = `${SITE_URL}/series/${encodeURIComponent(slug)}.html`;
    const pageTitle = `${title}${year ? " (" + year + ")" : ""} — բոլոր սերիաները օնլայն | KINO KA`;
    const keywords = [title, s.originalTitle, genre, year, "սերիալ", "բոլոր սերիաները", "օնլայն", "KINO KA"]
      .filter(Boolean)
      .join(", ");

    const schema = {
      "@context": "https://schema.org",
      "@type": "TVSeries",
      name: title,
      description: desc,
      url: canonicalUrl,
      image: imageUrl,
    };
    if (year) schema.startDate = year;
    if (genre) schema.genre = genre;

    const html = buildPageHtml(template, {
      type: "series",
      rawSlug,
      ogType: "video.tv_show",
      pageTitle,
      description: desc,
      keywords,
      canonicalUrl,
      imageUrl,
      schema,
    });

    writeItemPage(path.join("series", slug + ".html"), html);
    sitemapEntries.push({ loc: canonicalUrl, priority: "0.8", changefreq: "daily" });
    count++;
  });

  // 3. TV Channels -> /tv/<slug>/index.html
  channels.forEach((c, idx) => {
    if (!c) return;
    const rawSlug = String(c.slug || c.id || idx);
    const slug = safeSlug(rawSlug, "channel-" + idx);
    const title = pickText(c.title) || slug;
    const cat = pickText(c.categoryName || c.category) || "Հեռուստաալիք";
    const desc =
      pickText(c.description) ||
      `Դիտել ${title} հեռուստաալիքը ուղիղ եթերում օնլայն HD որակով անվճար KINO KA-ում։`;
    const imageUrl = toAbsoluteUrl(c.remotePoster || c.logo || c.poster);
    const canonicalUrl = `${SITE_URL}/tv/${encodeURIComponent(slug)}.html`;
    const pageTitle = `${title} — ուղիղ եթեր օնլայն | KINO KA`;
    const keywords = [title, cat, "ուղիղ եթեր", "TV օնլայն", "հեռուստաալիք", "KINO KA"]
      .filter(Boolean)
      .join(", ");

    const schema = {
      "@context": "https://schema.org",
      "@type": "BroadcastChannel",
      name: title,
      description: desc,
      url: canonicalUrl,
      inBroadcastLineup: {
        "@type": "CableOrSatelliteService",
        name: "KINO KA TV",
      },
    };

    const html = buildPageHtml(template, {
      type: "channel",
      rawSlug,
      ogType: "website",
      pageTitle,
      description: desc,
      keywords,
      canonicalUrl,
      imageUrl,
      schema,
    });

    writeItemPage(path.join("tv", slug + ".html"), html);
    if (c.enabled !== false) {
      sitemapEntries.push({ loc: canonicalUrl, priority: "0.7", changefreq: "daily" });
    }
    count++;
  });

  // 4. Write sitemap.xml
  const sitemapXml =
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    sitemapEntries
      .map(
        (e) =>
          `  <url>\n    <loc>${escXml(e.loc)}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>${e.changefreq}</changefreq>\n    <priority>${e.priority}</priority>\n  </url>`
      )
      .join("\n") +
    "\n</urlset>\n";

  fs.writeFileSync(path.join(ROOT, "sitemap.xml"), sitemapXml, "utf8");
  console.log(`Generated ${count} SEO pages and sitemap.xml (${sitemapEntries.length} URLs).`);
}

main();
