/* KINO KA — Full HDRezka4K Static Bridge (No Admin Link, No Login, Clean / URLs) */
(function () {
  "use strict";
  window.dle_skin = "kinoka";

  var FALLBACK_POSTER = "/assets/kinoka/dleimages/no_image.jpg";
  var FALLBACK_BG = "/assets/kinoka/images/bg.jpg";
  var PAGE_SIZE = 24;

  /* Safe UTF-8 Base64 decoder */
  function b64DecodeUtf8(str) {
    if (!str || typeof str !== "string") return "";
    try {
      var clean = str.replace(/\s+/g, "");
      var bin = atob(clean);
      var bytes = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      if (window.TextDecoder) return new TextDecoder("utf-8").decode(bytes);
      var esc = "";
      for (var j = 0; j < bytes.length; j++) {
        esc += "%" + ("00" + bytes[j].toString(16)).slice(-2);
      }
      return decodeURIComponent(esc);
    } catch (e) {
      return "";
    }
  }

  var _externalCodec = (window.HayerovCodec && typeof window.HayerovCodec.decodeJSON === "function")
    ? window.HayerovCodec
    : null;

  function decodeJSON(b64) {
    if (!b64) return [];
    if (_externalCodec) {
      try {
        var r = _externalCodec.decodeJSON(b64);
        if (Array.isArray(r)) return r;
      } catch (e) {}
    }
    try {
      var raw = b64DecodeUtf8(b64);
      if (!raw) return [];
      var parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  if (!_externalCodec) {
    window.HayerovCodec = {
      decodeJSON: decodeJSON,
      decodeText: b64DecodeUtf8
    };
  }

  function pickText(val) {
    if (!val) return "";
    if (typeof val === "string") return val.trim();
    if (typeof val === "object") return String(val.hy || val.ru || val.en || "").trim();
    return String(val).trim();
  }

  function pickImage(primary, remote, fallback) {
    var p = String(primary || "").trim();
    var r = String(remote || "").trim();
    if (p) {
      if (p.indexOf("http://") === 0 || p.indexOf("https://") === 0 || p.indexOf("data:") === 0 || p.indexOf("/") === 0) return p;
      return "/" + p.replace(/^\/+/, "");
    }
    if (r) return r;
    return fallback || FALLBACK_POSTER;
  }

  function escHtml(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function decodeStreamParts(parts) {
    if (!parts || !Array.isArray(parts.chunks) || !Array.isArray(parts.order)) return "";
    try {
      var out = new Array(parts.chunks.length);
      for (var i = 0; i < parts.order.length; i++) out[parts.order[i]] = parts.chunks[i] || "";
      return b64DecodeUtf8(out.join(""));
    } catch (e) {
      return "";
    }
  }

  /* XOR + Base64 decoder for obfuscated TV stream URLs (UTF-8 safe) */
  function b64ToBytes(str) {
    var clean = String(str || "").replace(/\s+/g, "");
    var bin = atob(clean);
    var out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function decodeXorB64(payload, keyOverride) {
    if (!payload) return "";
    try {
      var dataB64 = "";
      var keyStr = "";
      if (typeof payload === "object") {
        dataB64 = String(payload.d || payload.data || "");
        keyStr = String(keyOverride || payload.k || payload.key || "");
      } else if (typeof payload === "string") {
        var s = payload.trim();
        var sep = s.indexOf(":");
        if (sep > 0 && !keyOverride) {
          keyStr = s.slice(0, sep);
          dataB64 = s.slice(sep + 1);
        } else {
          keyStr = String(keyOverride || "");
          dataB64 = s;
        }
      }
      if (!dataB64 || !keyStr) return "";
      var dataBytes = b64ToBytes(dataB64);
      var keyBytes = b64ToBytes(keyStr);
      if (!keyBytes.length) return "";
      var out = new Uint8Array(dataBytes.length);
      for (var i = 0; i < dataBytes.length; i++) {
        out[i] = dataBytes[i] ^ keyBytes[i % keyBytes.length];
      }
      if (window.TextDecoder) return new TextDecoder("utf-8").decode(out);
      var esc = "";
      for (var j = 0; j < out.length; j++) {
        esc += "%" + ("00" + out[j].toString(16)).slice(-2);
      }
      return decodeURIComponent(esc);
    } catch (e) {
      return "";
    }
  }

  function resolveChannelStream(ch, slug) {
    if (!ch && !slug) return "";
    var key = slug || (ch && (ch.slug || (ch.id != null ? String(ch.id) : ""))) || "";
    try {
      if (key && window.KINOKA_TV_VAULT && window.KINOKA_TV_VAULT[key]) {
        var fromVault = decodeXorB64(window.KINOKA_TV_VAULT[key]);
        if (fromVault) return fromVault;
      }
    } catch (e) {}
    if (ch) {
      if (ch.streamXor) {
        var fromXor = decodeXorB64(ch.streamXor);
        if (fromXor) return fromXor;
      }
      if (ch.streamParts) {
        var fromParts = decodeStreamParts(ch.streamParts);
        if (fromParts) return fromParts;
      }
      if (ch.streamB64) {
        var fromB64 = b64DecodeUtf8(ch.streamB64);
        if (fromB64) return fromB64;
      }
      var plain = ch.streamUrl || ch.hlsUrl || ch.url || "";
      if (plain) return String(plain).trim();
    }
    return "";
  }

  window.KinokaStreamCodec = {
    decodeXorB64: decodeXorB64,
    resolveChannelStream: resolveChannelStream
  };

  function extractIframeUrl(raw) {
    if (!raw) return "";
    var s = raw;
    if (typeof raw === "string" && raw.indexOf("http") !== 0 && raw.indexOf("//") !== 0 && raw.indexOf("<") === -1) {
      s = b64DecodeUtf8(raw) || raw;
    }
    var trimmed = String(s).trim();
    if (trimmed.indexOf("http://") === 0 || trimmed.indexOf("https://") === 0 || trimmed.indexOf("//") === 0) return trimmed;
    var m = trimmed.match(/src=["']([^"']+)["']/i);
    return m ? m[1] : "";
  }

  /* Strip index.html from browser URL cleanly */
  function cleanHomeUrl() {
    try {
      if (window.location.pathname.endsWith("/index.html")) {
        var newPath = window.location.pathname.replace(/\/index\.html$/, "/") || "/";
        window.history.replaceState(null, "", newPath + window.location.search + window.location.hash);
      }
    } catch (e) {}
  }

  /* Reliable Dark/Light toggle */
  window.switchLight = function () {
    var mode = localStorage.getItem("theme");
    if (mode === "light") {
      document.body.classList.remove("dt-is-active");
    } else {
      document.body.classList.add("dt-is-active");
    }
  };

  function bindThemeToggle() {
    document.querySelectorAll(".theme-toggle").forEach(function (el) {
      if (el.getAttribute("data-bound")) return;
      el.setAttribute("data-bound", "1");
      el.addEventListener("click", function (e) {
        e.preventDefault();
        e.stopImmediatePropagation();
        var cur = localStorage.getItem("theme");
        if (cur === "light") {
          localStorage.setItem("theme", "dark");
        } else {
          localStorage.setItem("theme", "light");
        }
        window.switchLight();
      }, true);
    });
  }

  function collectPlayers(obj) {
    var list = [];
    var seen = {};
    function pushUrl(raw, label) {
      var u = extractIframeUrl(raw);
      if (!u || seen[u]) return;
      seen[u] = true;
      list.push({ label: (label && String(label).trim()) || ("Player " + (list.length + 1)), url: u });
    }
    if (!obj) return list;
    if (Array.isArray(obj.players)) {
      obj.players.forEach(function (p, i) {
        if (!p) return;
        if (typeof p === "string") {
          pushUrl(p, "Player " + (i + 1));
        } else if (typeof p === "object") {
          pushUrl(p.url || p.src || p.iframeUrl || p.embedUrl || p.streamUrl || p.iframeB64, p.label || p.name || p.title || ("Player " + (i + 1)));
        }
      });
    }
    pushUrl(obj.iframeUrl || obj.embedUrl || obj.url || obj.iframe || obj.iframeB64);
    pushUrl(obj.iframeUrl2 || obj.embedUrl2 || obj.iframeB64_2);
    pushUrl(obj.iframeUrl3 || obj.embedUrl3 || obj.iframeB64_3);
    pushUrl(obj.iframeUrl4 || obj.embedUrl4 || obj.iframeB64_4);
    return list;
  }

  function normalizeData() {
    var items = [];

    // 1. Movies (newest added first)
    var movies = Array.isArray(window.HAYEROV_MOVIES) ? window.HAYEROV_MOVIES : [];
    movies = movies.slice().reverse();
    movies.forEach(function (m, idx) {
      if (!m || m.status === "draft") return;
      var title = pickText(m.title) || m.slug || ("Ֆիլմ " + (idx + 1));
      var genre = pickText(m.genre);
      var country = pickText(m.country);
      var desc = pickText(m.description) || pickText(m.seoDescription);
      var slug = m.slug || String(m.pageToken || idx);
      items.push({
        type: "movie",
        typeLabel: "Ֆիլմ",
        badgeClass: "blue",
        badgeIcon: "fa-camera-movie",
        slug: slug,
        token: m.pageToken ? String(m.pageToken) : "",
        title: title,
        originalTitle: m.originalTitle || (m.title && m.title.en) || "",
        year: m.year ? String(m.year) : "",
        duration: m.duration || "",
        genre: genre,
        genresList: genre ? genre.split(/[,/]+/).map(function (g) { return g.trim(); }).filter(Boolean) : [],
        country: country,
        director: m.director || "",
        actors: Array.isArray(m.actors) ? m.actors : [],
        description: desc,
        poster: pickImage(m.poster, m.remotePoster, FALLBACK_POSTER),
        remotePoster: m.remotePoster || "",
        wide: pickImage(m.wideBanner || m.poster, m.remoteWide || m.remotePoster, FALLBACK_BG),
        quality: m.origin === "armenian" ? "HD" : (m.quality || "Full HD"),
        iframeUrl: extractIframeUrl(m.iframeUrl || m.embedUrl || m.url || m.iframeB64),
        players: collectPlayers(m),
        episodesList: [],
        episodesLabel: "",
        landingUrl: m.landingUrl || "",
        showOnHome: m.showOnHome !== false,
        showInSlider: m.showInSlider === true,
        inSlider: m.inSlider === true,
        featured: m.featured === true,
        href: "/movies/" + encodeURIComponent(slug) + ".html"
      });
    });

    // 2. Series
    var series = Array.isArray(window.HAYEROV_SERIES) && window.HAYEROV_SERIES.length
      ? window.HAYEROV_SERIES
      : decodeJSON(window.HAYEROV_SERIES_B64);
    series = series.slice().reverse();
    series.forEach(function (s, idx) {
      if (!s) return;
      var title = pickText(s.title) || s.slug || ("Սերիալ " + (idx + 1));
      var genre = pickText(s.genre);
      var desc = pickText(s.description) || pickText(s.seoDescription);
      var slug = s.slug || String(s.id || idx);
      var epList = Array.isArray(s.episodesList) ? s.episodesList : [];
      var epLabel = s.episodes || "Սերիալ";
      if (epList.length > 0) {
        var last = epList[epList.length - 1];
        epLabel = (last.season ? last.season + " սեզոն, " : "") + (last.episode ? last.episode + " սերիա" : epList.length + " սերիա");
      }
      items.push({
        type: "series",
        typeLabel: "Սերիալ",
        badgeClass: "red",
        badgeIcon: "fa-popcorn",
        slug: slug,
        token: s.pageToken ? String(s.pageToken) : "",
        title: title,
        originalTitle: s.originalTitle || "",
        year: s.year ? String(s.year) : "",
        duration: "",
        genre: genre,
        genresList: genre ? genre.split(/[,/]+/).map(function (g) { return g.trim(); }).filter(Boolean) : [],
        country: "",
        director: "",
        actors: Array.isArray(s.actors) ? s.actors : [],
        description: desc,
        poster: pickImage(s.poster, s.remotePoster, FALLBACK_POSTER),
        remotePoster: s.remotePoster || "",
        wide: pickImage(s.wideBanner || s.poster, s.remoteWide || s.remotePoster, FALLBACK_BG),
        quality: "HD",
        iframeUrl: epList.length > 0 ? extractIframeUrl(epList[0].iframeUrl || epList[0].embedUrl || epList[0].url || epList[0].iframeB64) : "",
        players: collectPlayers(s),
        telegramUrl: b64DecodeUtf8(s.telegramB64),
        episodesList: epList,
        episodesLabel: epLabel,
        landingUrl: s.landingUrl || "",
        showOnHome: s.showOnHome !== false,
        showInSlider: s.showInSlider === true,
        inSlider: s.inSlider === true,
        featured: s.featured === true,
        href: "/series/" + encodeURIComponent(slug) + ".html"
      });
    });

    // 3. TV Channels
    var channels = Array.isArray(window.HAYEROV_CHANNELS) && window.HAYEROV_CHANNELS.length
      ? window.HAYEROV_CHANNELS
      : decodeJSON(window.HAYEROV_CHANNELS_B64);
    channels.forEach(function (c, idx) {
      if (!c) return;
      var title = pickText(c.title) || c.slug || ("Ալիք " + (idx + 1));
      var slug = c.slug || String(c.id || idx);
      var playerHref = c.playerUrl ? ("/" + c.playerUrl.replace(/^\/+/, "")) : ("/movie.html?type=channel&slug=" + encodeURIComponent(slug));
      items.push({
        type: "channel",
        typeLabel: "TV",
        badgeClass: "green",
        badgeIcon: "fa-tv",
        slug: slug,
        token: "",
        title: title,
        originalTitle: "",
        year: "LIVE",
        duration: "",
        genre: c.categoryName || "Հեռուստաալիք",
        genresList: [c.categoryName || "Հեռուստաալիք"],
        country: "",
        director: "",
        actors: [],
        description: title + " — ուղիղ եթեր (" + (c.quality || "HD") + ")",
        poster: pickImage(c.logo, c.remotePoster, FALLBACK_POSTER),
        remotePoster: c.remotePoster || "",
        wide: pickImage(c.logo, c.remotePoster, FALLBACK_BG),
        quality: c.quality || "HD",
        iframeUrl: "",
        streamUrl: "",
        _channelRaw: c,
        episodesList: [],
        episodesLabel: "Ուղիղ եթեր",
        landingUrl: playerHref,
        logoFit: c.logoFit || "contain",
        enabled: c.enabled !== false,
        showOnHome: c.showOnHome !== false,
        href: "/tv/" + encodeURIComponent(slug) + ".html"
      });
    });

    // 4. Secret Telegram Watch Pages (loaded only on movie.html if requested via ?type=watch&slug=...)
    var rawWatch = window.HAYEROV_WATCHPAGES;
    if (!rawWatch && window.HAYEROV_WATCHPAGES_B64) {
      rawWatch = decodeJSON(window.HAYEROV_WATCHPAGES_B64);
    }
    var watchArr = Array.isArray(rawWatch) ? rawWatch : [];
    watchArr.forEach(function (w, idx) {
      if (!w) return;
      var wSlug = w.slug || w.pageToken || w.token || w.id || String(idx);
      var wTitle = pickText(w.title) || wSlug;
      items.push({
        type: "watch",
        typeLabel: "Դիտել",
        badgeClass: "blue",
        badgeIcon: "fa-play",
        slug: String(wSlug),
        token: (w.pageToken || w.token || w.id) ? String(w.pageToken || w.token || w.id) : "",
        title: wTitle,
        originalTitle: w.originalTitle || "",
        year: w.year ? String(w.year) : "",
        duration: w.duration || "",
        genre: pickText(w.genre),
        genresList: [],
        country: pickText(w.country),
        director: w.director || "",
        actors: Array.isArray(w.actors) ? w.actors : [],
        description: pickText(w.description),
        poster: pickImage(w.poster, w.remotePoster, FALLBACK_POSTER),
        remotePoster: w.remotePoster || "",
        wide: pickImage(w.wideBanner || w.poster, w.remoteWide || w.remotePoster, FALLBACK_BG),
        quality: w.quality || "HD",
        iframeUrl: extractIframeUrl(w.iframeUrl || w.embedUrl || w.url || w.iframe || w.iframeB64),
        players: collectPlayers(w),
        episodesList: Array.isArray(w.episodesList) ? w.episodesList : [],
        episodesLabel: "",
        telegramUrl: (function () {
          var rawTg = w.telegramUrl || (w.telegramB64 ? b64DecodeUtf8(w.telegramB64) : "");
          return String(rawTg || "").trim();
        })(),
        landingUrl: "",
        showOnHome: false,
        href: "/movie.html?type=watch&slug=" + encodeURIComponent(String(wSlug))
      });
    });

    return items;
  }

  function bindImgFallbacks(root) {
    (root || document).querySelectorAll("img").forEach(function (img) {
      img.addEventListener("error", function onErr() {
        var altSrc = img.getAttribute("data-fallback");
        if (altSrc && img.getAttribute("src") !== altSrc) {
          img.setAttribute("src", altSrc);
          img.removeAttribute("data-fallback");
        } else if (img.getAttribute("src") !== FALLBACK_POSTER) {
          img.removeEventListener("error", onErr);
          img.setAttribute("src", FALLBACK_POSTER);
        }
      });
    });
  }

  function renderCard(item) {
    var imgStyle = item.type === "channel" ? ' style="object-fit:contain;padding:12px;background:#10151e;"' : "";
    var metaText = [item.year, item.quality].filter(Boolean).join(", ");
    var seriesBadge = item.episodesLabel ? '<div class="poster__series">' + escHtml(item.episodesLabel) + '</div>' : "";
    var fallbackAttr = item.remotePoster && item.remotePoster !== item.poster ? ' data-fallback="' + escHtml(item.remotePoster) + '"' : "";

    return (
      '<a class="poster grid-item d-flex fd-column has-overlay" href="' + escHtml(item.href) + '">' +
        '<div class="poster__img img-responsive img-responsive--portrait img-fit-cover anim">' +
          '<img src="' + escHtml(item.poster) + '"' + fallbackAttr + imgStyle + ' loading="lazy" alt="' + escHtml(item.title) + '" />' +
          '<div class="poster__label ' + escHtml(item.badgeClass) + ' anim"><span>' + escHtml(item.typeLabel) + '</span><div class="fal ' + escHtml(item.badgeIcon) + '"></div></div>' +
          seriesBadge +
          '<div class="has-overlay__icon anim pi-center"><div class="fal fa-play pi-center"></div></div>' +
        '</div>' +
        '<div class="poster__desc">' +
          '<h3 class="poster__title ws-nowrap" title="' + escHtml(item.title) + '">' + escHtml(item.title) + '</h3>' +
          '<div class="poster__subtitle d-flex ai-center">' +
            '<div class="poster__meta flex-grow-1"><span class="main_title_new">' + escHtml(metaText || item.genre) + '</span></div>' +
          '</div>' +
        '</div>' +
      '</a>'
    );
  }

  /* ================== INDEX PAGE ================== */
  function initIndexPage(allItems) {
    var grid = document.getElementById("movie-grid");
    if (!grid) return;

    // Exclude secret watch pages from public home grid
    var publicItems = allItems.filter(function (i) { return i.type !== "watch" && !(i.type === "channel" && i.enabled === false); });

    var sliderEl = document.getElementById("owl-big");
    var upcomingEl = document.getElementById("sidebar-upcoming");
    var updatesEl = document.getElementById("sidebar-updates");
    var channelsEl = document.getElementById("sidebar-channels");
    var genreMenuEl = document.getElementById("sidebar-genres");
    var genreSelect = document.getElementById("filter-genre");
    var yearInput = document.getElementById("filter-year");
    var typeSelect = document.getElementById("filter-type");
    var searchInput = document.getElementById("ajax_search");
    var searchForm = document.getElementById("quicksearch");
    var paginationEl = document.getElementById("pagination");
    var sectTitleEl = document.getElementById("section-title");

    // Genres (deduplicated by trimmed lowercase NFC key)
    var genreMap = {};
    publicItems.forEach(function (it) {
      if (it.type === "channel") return;
      it.genresList.forEach(function (g) {
        var clean = String(g || "").trim();
        if (!clean || clean.length >= 28) return;
        var norm = clean.normalize ? clean.normalize("NFC").toLowerCase() : clean.toLowerCase();
        if (!genreMap[norm]) genreMap[norm] = clean;
      });
    });
    var genres = Object.keys(genreMap).map(function (k) { return genreMap[k]; }).sort();

    if (genreSelect) {
      genreSelect.innerHTML = '<option value="">Ժանր (բոլորը)</option>' +
        genres.map(function (g) { return '<option value="' + escHtml(g) + '">' + escHtml(g) + '</option>'; }).join("");
    }
    if (genreMenuEl) {
      genreMenuEl.innerHTML = genres.slice(0, 20).map(function (g) {
        return '<li><a href="/?genre=' + encodeURIComponent(g) + '" data-pick-genre="' + escHtml(g) + '">' + escHtml(g) + '</a></li>';
      }).join("");
    }

    // Slider (supports explicit admin flag showInSlider / inSlider / featured; falls back to showOnHome)
    var sliderPageType = document.body.getAttribute("data-page-type") || "";
    var sliderPool = publicItems.filter(function (i) {
      if (sliderPageType === "movie") return i.type === "movie";
      if (sliderPageType === "series") return i.type === "series";
      return i.type === "movie" || i.type === "series";
    });
    var sliderFlagged = sliderPool.filter(function (i) {
      return i.showInSlider === true || i.inSlider === true || i.featured === true;
    });
    var featured = (sliderFlagged.length ? sliderFlagged : sliderPool.filter(function (i) {
      return i.showOnHome;
    })).slice(0, 5);
    if (!featured.length) featured = sliderPool.slice(0, 5);
    if (sliderEl && featured.length) {
      sliderEl.innerHTML = featured.map(function (it) {
        var bgFallback = it.remotePoster ? ' data-fallback="' + escHtml(it.remotePoster) + '"' : "";
        return (
          '<div class="bslide img-responsive img-fit-cover img-mask">' +
            '<div class="bslide__desc">' +
              '<h2 class="bslide__title ws-nowrap">' + escHtml(it.title) + '</h2>' +
              '<p class="bslide__text line-clamp">' + escHtml(it.description || (it.year + " · " + it.genre)) + '</p>' +
              '<div class="bslide__btns d-flex icon-at-right">' +
                '<a href="' + escHtml(it.href) + '" class="bslide__btn-watch btn">Դիտել օնլայն <span class="fal fa-long-arrow-right"></span></a>' +
              '</div>' +
            '</div>' +
            '<img src="' + escHtml(it.wide || it.poster) + '"' + bgFallback + ' loading="lazy" alt="' + escHtml(it.title) + '" />' +
          '</div>'
        );
      }).join("");
      bindImgFallbacks(sliderEl);
    }

    // Left sidebar: Movies
    if (upcomingEl) {
      var sideMovies = publicItems.filter(function (i) { return i.type === "movie"; }).slice(0, 6);
      upcomingEl.innerHTML = sideMovies.map(function (it) {
        return (
          '<a class="popular d-flex ai-center" href="' + escHtml(it.href) + '">' +
            '<div class="popular__img img-fit-cover"><img src="' + escHtml(it.poster) + '" loading="lazy" alt="' + escHtml(it.title) + '" /></div>' +
            '<div class="popular__desc flex-grow-1">' +
              '<div class="popular__title line-clamp">' + escHtml(it.title) + '</div>' +
              '<ul class="poster__subtitle"><li class="ws-nowrap">' + escHtml(it.year || "Ֆիլմ") + '</li></ul>' +
            '</div>' +
          '</a>'
        );
      }).join("");
      bindImgFallbacks(upcomingEl);
    }

    // Right sidebar: Series
    if (updatesEl) {
      var sideSeries = publicItems.filter(function (i) { return i.type === "series"; }).slice(0, 12);
      updatesEl.innerHTML = sideSeries.length
        ? sideSeries.map(function (it) {
            return (
              '<a href="' + escHtml(it.href) + '" class="updli d-flex ai-center">' +
                '<div class="updli-2 flex-grow-1"><div class="line-clamp">' + escHtml(it.title) + '</div></div>' +
                '<div class="updli-3"><div>' + escHtml(it.episodesLabel || "Սերիալ") + '</div></div>' +
              '</a>'
            );
          }).join("")
        : '<div style="padding:10px;opacity:.7;font-size:13px;">Սերիալներ դեռ չկան</div>';
    }

    // Right sidebar: TV Channels
    if (channelsEl) {
      var sideChannels = publicItems.filter(function (i) { return i.type === "channel"; }).slice(0, 12);
      channelsEl.innerHTML = sideChannels.map(function (it) {
        return (
          '<a class="popular d-flex ai-center" href="' + escHtml(it.href) + '">' +
            '<div class="popular__img img-fit-cover" style="background:#10151e;padding:4px;"><img src="' + escHtml(it.poster) + '" style="object-fit:contain;" loading="lazy" alt="' + escHtml(it.title) + '" /></div>' +
            '<div class="popular__desc flex-grow-1">' +
              '<div class="popular__title line-clamp">' + escHtml(it.title) + '</div>' +
              '<ul class="poster__subtitle"><li class="ws-nowrap">Ուղիղ եթեր · ' + escHtml(it.quality) + '</li></ul>' +
            '</div>' +
          '</a>'
        );
      }).join("");
      bindImgFallbacks(channelsEl);
    }

    var lockedType = document.body.getAttribute("data-page-type") || "";
    var state = { type: lockedType, genre: "", country: "", yearFrom: 0, yearExact: 0, q: "", page: 1 };

    function renderHomeCarouselSection(title, typeKey, items, carouselClass) {
      if (!items.length) return "";
      var sliced = items.slice(0, 10);
      return (
        '<div class="kinoka-home-sec">' +
        '<div class="kinoka-sec-head">' +
        '<h2 class="kinoka-sec-title">' + escHtml(title) + '</h2>' +
        '<a class="kinoka-view-all" href="' + (typeKey === "movie" ? "/movies/" : (typeKey === "series" ? "/series/" : "/tv/")) + '">Դիտել բոլորը →</a>' +
        '</div>' +
        '<div class="' + carouselClass + '">' +
        sliced.map(renderCard).join("") +
        '</div>' +
        '</div>'
      );
    }

    function renderGrid() {
      var isDefaultHome = !state.type && !state.genre && !state.country && !state.yearFrom && !state.yearExact && !state.q;

      if (isDefaultHome) {
        if (sectTitleEl) sectTitleEl.style.display = "none";
        grid.classList.add("kinoka-home-sections");
        var moviesList = publicItems.filter(function (it) { return it.type === "movie"; });
        var seriesList = publicItems.filter(function (it) { return it.type === "series"; });
        var channelsList = publicItems.filter(function (it) { return it.type === "channel"; });
        grid.innerHTML =
          renderHomeCarouselSection("Ֆիլմեր", "movie", moviesList, "kinoka-carousel-2row") +
          renderHomeCarouselSection("Սերիալներ", "series", seriesList, "kinoka-carousel-2row") +
          renderHomeCarouselSection("TV Ալիքներ", "channel", channelsList, "kinoka-carousel-1row");
        bindImgFallbacks(grid);
        if (paginationEl) paginationEl.innerHTML = "";
        return;
      }

      if (sectTitleEl) sectTitleEl.style.display = "";
      grid.classList.remove("kinoka-home-sections");

      var filtered = publicItems.filter(function (it) {
        if (state.type && it.type !== state.type) return false;
        if (state.genre) {
          var targetG = state.genre.trim().toLowerCase();
          var matchedG = it.genresList.some(function (g) { return String(g || "").trim().toLowerCase() === targetG; }) ||
            it.genre.toLowerCase().indexOf(targetG) !== -1;
          if (!matchedG) return false;
        }
        if (state.yearExact > 0) {
          var yEx = parseInt(it.year, 10);
          if (!yEx || yEx !== state.yearExact) return false;
        }
        if (state.yearFrom > 0) {
          var y = parseInt(it.year, 10);
          if (!y || y < state.yearFrom) return false;
        }
        if (state.country) {
          var targetC = state.country.trim().toLowerCase();
          if (!String(it.country || "").toLowerCase().includes(targetC)) return false;
        }
        if (state.q) {
          var actorsStr = Array.isArray(it.actors) ? it.actors.join(" ") : "";
          var hay = (it.title + " " + it.originalTitle + " " + it.genre + " " + it.director + " " + it.country + " " + actorsStr).toLowerCase();
          if (hay.indexOf(state.q) === -1) return false;
        }
        return true;
      });

      var totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
      if (state.page > totalPages) state.page = totalPages;
      var start = (state.page - 1) * PAGE_SIZE;
      var pageItems = filtered.slice(start, start + PAGE_SIZE);

      if (sectTitleEl) {
        if (lockedType && !state.genre && !state.q && !state.yearFrom && !state.yearExact) {
          sectTitleEl.style.display = "none";
        } else if (state.genre) {
          sectTitleEl.style.display = "";
          sectTitleEl.textContent = state.genre;
        } else if (state.country) {
          sectTitleEl.style.display = "";
          sectTitleEl.textContent = "Երկիր՝ " + state.country;
        } else if (state.yearExact > 0) {
          sectTitleEl.style.display = "";
          sectTitleEl.textContent = "Տարի՝ " + state.yearExact;
        } else if (state.q) {
          sectTitleEl.style.display = "";
          sectTitleEl.textContent = "Որոնում՝ " + state.q;
        } else {
          sectTitleEl.style.display = "none";
        }
      }

      grid.innerHTML = pageItems.length
        ? pageItems.map(renderCard).join("")
        : '<div style="grid-column:1/-1;padding:30px;text-align:center;opacity:.8;">Ոչինչ չի գտնվել։ Փորձի՛ր մաքրել ֆիլտրերը։</div>';
      bindImgFallbacks(grid);

      if (paginationEl) {
        if (totalPages <= 1) {
          paginationEl.innerHTML = "";
        } else {
          var btns = "";
          for (var p = 1; p <= totalPages; p++) {
            btns += p === state.page
              ? '<span>' + p + '</span>'
              : '<a href="#movie-grid" data-page="' + p + '">' + p + '</a>';
          }
          paginationEl.innerHTML = '<div class="pagination__pages d-flex jc-left">' + btns + '</div>';
        }
      }
    }

    grid.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-view-all]");
      if (!btn) return;
      state.type = btn.getAttribute("data-view-all") || "";
      state.genre = "";
      state.yearFrom = 0;
      state.yearExact = 0;
      state.country = "";
      state.q = "";
      state.page = 1;
      if (typeSelect) typeSelect.value = state.type;
      if (genreSelect) genreSelect.value = "";
      if (yearInput) yearInput.value = "";
      if (searchInput) searchInput.value = "";
      renderGrid();
      grid.scrollIntoView({ behavior: "smooth", block: "start" });
    });

    if (searchForm) {
      searchForm.addEventListener("submit", function (e) {
        e.preventDefault();
        state.q = (searchInput ? searchInput.value : "").trim().toLowerCase();
        state.page = 1;
        renderGrid();
      });
    }
    if (searchInput) {
      searchInput.addEventListener("input", function () {
        state.q = searchInput.value.trim().toLowerCase();
        state.page = 1;
        renderGrid();
      });
    }
    if (typeSelect) {
      typeSelect.addEventListener("change", function () {
        state.type = typeSelect.value;
        state.page = 1;
        renderGrid();
      });
    }
    if (genreSelect) {
      genreSelect.addEventListener("change", function () {
        state.genre = genreSelect.value;
        state.page = 1;
        renderGrid();
      });
    }
    if (yearInput) {
      yearInput.addEventListener("input", function () {
        state.yearFrom = parseInt(yearInput.value, 10) || 0;
        state.page = 1;
        renderGrid();
      });
    }
    var resetBtn = document.querySelector('[data-dlefilter="reset"]');
    if (resetBtn) {
      resetBtn.addEventListener("click", function () {
        state = { type: "", genre: "", country: "", yearFrom: 0, yearExact: 0, q: "", page: 1 };
        if (searchInput) searchInput.value = "";
        if (typeSelect) typeSelect.value = "";
        if (genreSelect) genreSelect.value = "";
        if (yearInput) yearInput.value = "";
        renderGrid();
      });
    }
    document.addEventListener("click", function (e) {
      var pg = e.target.closest("[data-page]");
      if (pg) {
        e.preventDefault();
        state.page = parseInt(pg.getAttribute("data-page"), 10) || 1;
        renderGrid();
        grid.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }
      var tp = e.target.closest("[data-pick-type]");
      if (tp) {
        e.preventDefault();
        state.type = tp.getAttribute("data-pick-type") || "";
        state.genre = "";
        state.page = 1;
        if (typeSelect) typeSelect.value = state.type;
        if (genreSelect) genreSelect.value = "";
        renderGrid();
        grid.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }
      var gp = e.target.closest("[data-pick-genre]");
      if (gp) {
        e.preventDefault();
        var pickedGenre = gp.getAttribute("data-pick-genre") || "";
        if (lockedType) {
          window.location.href = "/?genre=" + encodeURIComponent(pickedGenre);
          return;
        }
        state.type = "";
        state.genre = pickedGenre;
        state.page = 1;
        if (typeSelect) typeSelect.value = "";
        if (genreSelect) genreSelect.value = state.genre;
        renderGrid();
        grid.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });

    var params = new URLSearchParams(window.location.search);
    if (!lockedType && params.get("type")) {
      state.type = params.get("type");
      if (typeSelect) typeSelect.value = state.type;
    }
    if (params.get("genre")) {
      state.genre = params.get("genre");
      if (genreSelect) genreSelect.value = state.genre;
    }
    if (params.get("year")) {
      var yrParam = parseInt(params.get("year"), 10);
      if (yrParam > 0) {
        state.yearExact = yrParam;
        if (yearInput) yearInput.value = String(yrParam);
      }
    }
    if (params.get("country")) {
      state.country = params.get("country").trim();
    }
    if (params.get("story")) {
      state.q = params.get("story").trim().toLowerCase();
      if (searchInput) searchInput.value = params.get("story");
    }

    renderGrid();
  }

  /* ================== MOVIE / SERIES / CHANNEL / SECRET WATCH PAGE ================== */
  function initMoviePage(allItems) {
    var root = document.getElementById("movie-detail-root");
    if (!root) return;

    var params = new URLSearchParams(window.location.search);
    var preload = window.KINOKA_PRELOAD || {};
    var reqType = params.get("type") || preload.type || "";
    var reqSlug = params.get("slug") || params.get("id") || params.get("token") || preload.slug || "";

    var item = allItems.find(function (it) {
      return (!reqType || it.type === reqType) && (it.slug === reqSlug || (it.token && it.token === reqSlug));
    });
    if (!item && reqSlug) {
      item = allItems.find(function (it) {
        return it.slug === reqSlug || (it.token && it.token === reqSlug);
      });
    }
    if (!item && reqType === "watch" && reqSlug) {
      root.innerHTML = '<div style="padding:48px 20px;text-align:center;">Այս գաղտնի էջը չի գտնվել կամ հեռացվել է։ <a href="/">Վերադառնալ գլխավոր</a></div>';
      return;
    }
    if (!item) item = allItems.find(function (it) { return it.type !== "watch"; }) || allItems[0];
    if (!item) {
      root.innerHTML = '<div style="padding:40px;text-align:center;">Տվյալներ չեն գտնվել։ <a href="/">Վերադառնալ գլխավոր</a></div>';
      return;
    }

    document.title = item.title + " — KINO KA";
    (function updateDynamicSeo() {
      var siteOrigin = "https://kinoka.space";
      var fullTitle = item.title + " — Դիտել օնլայն | KINO KA";
      var descText = (item.description || (item.title + " — դիտեք օնլայն HD որակով KINO KA-ում։")).slice(0, 160);
      var kwText = [item.title, item.originalTitle, item.genre, item.year, "օնլայն", "HD", "KINO KA"].filter(Boolean).join(", ");
      var pageUrl = siteOrigin + "/movie.html?type=" + encodeURIComponent(item.type) + "&slug=" + encodeURIComponent(item.slug);
      var imgUrl = item.poster && item.poster.indexOf("http") === 0 ? item.poster : (siteOrigin + (item.poster || "/assets/kinoka/images/bg.jpg"));

      function setMeta(attr, key, val) {
        var el = document.querySelector('meta[' + attr + '="' + key + '"]');
        if (!el) {
          el = document.createElement("meta");
          el.setAttribute(attr, key);
          document.head.appendChild(el);
        }
        el.setAttribute("content", val);
      }
      if (item.type === "watch") {
        setMeta("name", "robots", "noindex, nofollow");
      }
      setMeta("name", "description", descText);
      setMeta("name", "keywords", kwText);
      setMeta("property", "og:title", fullTitle);
      setMeta("property", "og:description", descText);
      setMeta("property", "og:url", pageUrl);
      setMeta("property", "og:image", imgUrl);
      setMeta("property", "og:type", item.type === "series" ? "video.tv_show" : "video.movie");
      setMeta("name", "twitter:title", fullTitle);
      setMeta("name", "twitter:description", descText);
      setMeta("name", "twitter:image", imgUrl);

      var canon = document.querySelector('link[rel="canonical"]');
      if (canon) canon.setAttribute("href", pageUrl);

      var schemaEl = document.getElementById("kinoka-schema");
      if (schemaEl) {
        var schemaObj = {
          "@context": "https://schema.org",
          "@type": item.type === "series" ? "TVSeries" : (item.type === "channel" ? "TelevisionChannel" : "Movie"),
          "name": item.title,
          "description": descText,
          "url": pageUrl,
          "image": imgUrl,
          "inLanguage": "hy"
        };
        if (item.year) schemaObj.datePublished = String(item.year);
        if (item.genre) schemaObj.genre = item.genre;
        if (item.director) schemaObj.director = { "@type": "Person", "name": item.director };
        schemaEl.textContent = JSON.stringify(schemaObj);
      }
    })();

    var posterImg = document.getElementById("detail-poster");
    var bgContainer = document.getElementById("detail-bg");
    var titleEl = document.getElementById("detail-title");
    var origEl = document.getElementById("detail-original");
    var metaYearEl = document.getElementById("detail-year");
    var metaQualEl = document.getElementById("detail-quality");
    var badgeEl = document.getElementById("detail-badge");
    var infoListEl = document.getElementById("detail-info-list");
    var descEl = document.getElementById("detail-desc");
    var playerFrame = document.getElementById("detail-iframe");
    var playerWrap = document.getElementById("detail-player-wrap");
    var epWrap = document.getElementById("detail-episodes");
    var relatedEl = document.getElementById("detail-related");
    var headingWatchEl = document.getElementById("detail-watch-heading");

    if (posterImg) {
      posterImg.src = item.poster;
      posterImg.alt = item.title;
      if (item.remotePoster) posterImg.setAttribute("data-fallback", item.remotePoster);
      posterImg.onerror = function () {
        if (item.remotePoster && posterImg.getAttribute("src") !== item.remotePoster) {
          posterImg.src = item.remotePoster;
        } else {
          posterImg.src = FALLBACK_POSTER;
        }
      };
      if (item.type === "channel" && posterImg.parentElement) {
        posterImg.parentElement.classList.add("kinoka-channel-poster");
        posterImg.parentElement.style.background = "#10151e";
        posterImg.parentElement.style.display = "flex";
        posterImg.parentElement.style.alignItems = "center";
        posterImg.parentElement.style.justifyContent = "center";
        posterImg.parentElement.style.padding = "12px";
        posterImg.style.width = "100%";
        posterImg.style.height = "100%";
        posterImg.style.objectFit = "contain";
        posterImg.style.padding = "0";
        posterImg.style.background = "transparent";
      }
    }
    if (bgContainer) bgContainer.setAttribute("data-imgbg", item.wide || item.poster);
    if (titleEl) titleEl.textContent = item.title;
    if (origEl) origEl.textContent = item.originalTitle || "";
    if (metaYearEl) metaYearEl.textContent = [item.country, item.year, item.duration].filter(Boolean).join(", ");
    if (metaQualEl) metaQualEl.textContent = item.quality || "HD";
    if (badgeEl) {
      badgeEl.className = "poster__label " + item.badgeClass + " anim";
      badgeEl.innerHTML = '<span>' + escHtml(item.typeLabel) + '</span><div class="fal ' + escHtml(item.badgeIcon) + '"></div>';
    }
    if (headingWatchEl) headingWatchEl.textContent = "Դիտել օնլայն — " + item.title;
    if (descEl) descEl.innerHTML = '<p>' + escHtml(item.description || "Նկարագրությունը շուտով կավելացվի։") + '</p>';

    if (infoListEl) {
      var rows = [];
      if (item.director) {
        var dLinks = String(item.director).split(/[,/]+/).map(function (d) {
          var cleanD = d.trim();
          if (!cleanD) return "";
          return '<a class="kinoka-meta-link" href="/?story=' + encodeURIComponent(cleanD) + '">' + escHtml(cleanD) + '</a>';
        }).filter(Boolean).join(", ");
        rows.push('<li><span>Ռեժիսոր.</span> ' + (dLinks || escHtml(item.director)) + '</li>');
      }
      if (item.genre) {
        var gLinks = (item.genresList && item.genresList.length ? item.genresList : [item.genre]).map(function (g) {
          var cleanG = String(g || "").trim();
          if (!cleanG) return "";
          return '<a class="kinoka-meta-link" href="' + (item.type === "channel" ? "/tv/" : ("/?genre=" + encodeURIComponent(cleanG))) + '">' + escHtml(cleanG) + '</a>';
        }).filter(Boolean).join(", ");
        rows.push('<li><span>Ժանր.</span> ' + (gLinks || escHtml(item.genre)) + '</li>');
      }
      if (item.country) {
        var cLinks = String(item.country).split(/[,/]+/).map(function (c) {
          var cleanC = c.trim();
          if (!cleanC) return "";
          return '<a class="kinoka-meta-link" href="/?country=' + encodeURIComponent(cleanC) + '">' + escHtml(cleanC) + '</a>';
        }).filter(Boolean).join(", ");
        rows.push('<li><span>Երկիր.</span> ' + (cLinks || escHtml(item.country)) + '</li>');
      }
      if (item.year) rows.push('<li><span>Տարի.</span> <a class="kinoka-meta-link" href="' + (item.type === "channel" ? "/tv/" : ("/?year=" + encodeURIComponent(String(item.year).trim()))) + '">' + escHtml(item.year) + '</a></li>');
      if (item.duration) rows.push('<li><span>Տևողություն.</span> ' + escHtml(item.duration) + '</li>');
      if (item.actors && item.actors.length) {
        var aLinks = item.actors.map(function (a) {
          var cleanA = String(a || "").trim();
          if (!cleanA) return "";
          return '<a class="kinoka-meta-link" href="/?story=' + encodeURIComponent(cleanA) + '">' + escHtml(cleanA) + '</a>';
        }).filter(Boolean).join(", ");
        rows.push('<li><span>Դերերում.</span> ' + (aLinks || escHtml(item.actors.join(", "))) + '</li>');
      }
      if (item.episodesLabel) rows.push('<li><span>Թողարկում.</span> ' + escHtml(item.episodesLabel) + '</li>');
      infoListEl.innerHTML = rows.join("");
    }

    var _activeHls = null;
    var _activeArt = null;

    function destroyActivePlayer() {
      if (_activeHls) {
        try { _activeHls.destroy(); } catch (err) {}
        _activeHls = null;
      }
      if (_activeArt) {
        try { _activeArt.destroy(false); } catch (err) {}
        _activeArt = null;
      }
    }

    function ensureScript(src, isReady, cb) {
      if (isReady()) {
        cb(true);
        return;
      }
      var existing = document.querySelector('script[src="' + src + '"]');
      if (existing) {
        existing.addEventListener("load", function () { cb(isReady()); });
        existing.addEventListener("error", function () { cb(false); });
        return;
      }
      var s = document.createElement("script");
      s.src = src;
      s.async = true;
      s.onload = function () { cb(isReady()); };
      s.onerror = function () { cb(false); };
      document.head.appendChild(s);
    }

    function showPlayerMessage(msg) {
      if (!playerWrap) return;
      destroyActivePlayer();
      playerWrap.innerHTML =
        '<div style="padding:48px 20px;text-align:center;background:linear-gradient(145deg,#0c1016,#161d2b);color:#e2e8f0;border-radius:0;min-height:280px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;box-shadow:0 16px 40px rgba(0,0,0,0.45);">' +
        '<div class="fal fa-tv" style="font-size:38px;color:#ff5722;"></div>' +
        '<div style="font-size:15px;max-width:460px;line-height:1.55;">' + escHtml(msg) + '</div>' +
        '</div>';
    }

    function playHlsStream(streamUrl) {
      if (!playerWrap) return;
      destroyActivePlayer();
      if (!streamUrl) {
        showPlayerMessage("Այս ալիքի հեռարձակման հղումը ժամանակավորապես հասանելի չէ։");
        return;
      }

      var isLive = item.type === "channel";
      var badgeHtml = isLive ? '<span class="kinoka-live-badge">LIVE</span>' : '';
      playerWrap.innerHTML =
        '<div class="kinoka-art-wrap">' +
        badgeHtml +
        '<div id="kinoka-art-container" class="kinoka-art-container"></div>' +
        '</div>';

      var container = document.getElementById("kinoka-art-container");
      if (!container) return;

      ensureScript("https://cdn.jsdelivr.net/npm/artplayer@5.4.0/dist/artplayer.min.js", function () { return !!window.Artplayer; }, function (hasArt) {
        ensureScript("https://cdn.jsdelivr.net/npm/hls.js@1.7.4/dist/hls.min.js", function () { return !!window.Hls; }, function (hasHls) {
          if (!document.getElementById("kinoka-art-container")) return;

          if (!hasArt) {
            // Safe native fallback if ArtPlayer CDN fails to load
            container.innerHTML = '<video id="kinoka-hls-video" controls autoplay playsinline></video>';
            var fbVideo = document.getElementById("kinoka-hls-video");
            if (!fbVideo) return;
            if (hasHls && window.Hls.isSupported()) {
              var fbHls = new window.Hls();
              _activeHls = fbHls;
              fbHls.loadSource(streamUrl);
              fbHls.attachMedia(fbVideo);
              fbHls.on(window.Hls.Events.ERROR, function (ev, data) {
                if (data && data.fatal) {
                  showPlayerMessage("Հեռարձակումը չի բեռնվում (սերվերը մերժել է մուտքը կամ հղումը փակ է)։");
                }
              });
            } else {
              fbVideo.src = streamUrl;
            }
            return;
          }

          var art = new window.Artplayer({
            container: container,
            url: streamUrl,
            type: "m3u8",
            poster: isLive ? "" : (item.poster || ""),
            theme: "#ff5722",
            isLive: isLive,
            autoplay: true,
            autoSize: false,
            autoMini: false,
            pip: true,
            setting: true,
            loop: false,
            flip: false,
            playbackRate: !isLive,
            aspectRatio: true,
            fullscreen: true,
            fullscreenWeb: true,
            subtitleOffset: false,
            miniProgressBar: !isLive,
            mutex: true,
            backdrop: true,
            playsInline: true,
            hotkey: true,
            fastForward: !isLive,
            lock: true,
            airplay: true,
            customType: {
              m3u8: function (video, url, instance) {
                if (hasHls && window.Hls.isSupported()) {
                  if (_activeHls) {
                    try { _activeHls.destroy(); } catch (err) {}
                  }
                  var hls = new window.Hls({ enableWorker: true, lowLatencyMode: isLive });
                  _activeHls = hls;
                  hls.loadSource(url);
                  hls.attachMedia(video);
                  hls.on(window.Hls.Events.MANIFEST_PARSED, function () {
                    if (hls.levels && hls.levels.length > 1) {
                      var selector = [{ default: true, html: "Auto", level: -1 }];
                      var seen = {};
                      hls.levels.forEach(function (lvl, idx) {
                        var h = lvl.height || 0;
                        if (h && !seen[h]) {
                          seen[h] = true;
                          selector.push({ html: h + "p", level: idx });
                        }
                      });
                      selector.sort(function (a, b) {
                        if (a.level === -1) return -1;
                        if (b.level === -1) return 1;
                        return parseInt(b.html, 10) - parseInt(a.html, 10);
                      });
                      try {
                        instance.setting.add({
                          name: "quality",
                          html: "Որակ",
                          tooltip: "Auto",
                          selector: selector,
                          onSelect: function (opt) {
                            hls.currentLevel = opt.level;
                            return opt.html;
                          }
                        });
                      } catch (err) {}
                    }
                    video.play().catch(function () {});
                  });
                  hls.on(window.Hls.Events.ERROR, function (ev, data) {
                    if (data && data.fatal) {
                      showPlayerMessage("Հեռարձակումը չի բեռնվում (սերվերը մերժել է մուտքը կամ հղումը փակ է)։");
                    }
                  });
                } else if (video.canPlayType("application/vnd.apple.mpegurl")) {
                  video.src = url;
                  video.play().catch(function () {});
                } else {
                  showPlayerMessage("Ձեր բրաուզերը չի աջակցում այս ուղիղ եթերի նվագարկմանը։");
                }
              }
            }
          });
          _activeArt = art;
        });
      });
    }

    function setPlayerUrl(url) {
      if (!playerWrap) return;
      if (item.type === "channel") {
        // NEVER embed old /pages/channels/*.html Hayerov TV page inside an iframe
        if (item.enabled === false) {
          showPlayerMessage("Այս հեռուստաալիքը ժամանակավորապես անջատված է։");
          return;
        }
        var direct = resolveChannelStream(item._channelRaw, item.slug);
        if (direct) {
          playHlsStream(direct);
          return;
        }
        if (window.KINOKA_TV_VAULT) {
          playHlsStream("");
          return;
        }
        ensureScript("/data/tv-vault.js", function () { return !!window.KINOKA_TV_VAULT; }, function () {
          playHlsStream(resolveChannelStream(item._channelRaw, item.slug));
        });
        return;
      }
      if (url && url.indexOf(".m3u8") !== -1) {
        playHlsStream(url);
        return;
      }
      if (url) {
        destroyActivePlayer();
        playerWrap.innerHTML = '<div class="video-inside video-responsive"><iframe id="detail-iframe" frameborder="0" allowfullscreen allow="autoplay; encrypted-media; picture-in-picture"></iframe></div>';
        var freshFrame = document.getElementById("detail-iframe");
        if (freshFrame) freshFrame.setAttribute("src", url);
        playerWrap.style.display = "";
      } else if (item.streamUrl) {
        playHlsStream(item.streamUrl);
      } else if (item.telegramUrl) {
        playerWrap.innerHTML = '<div style="padding:36px 20px;text-align:center;"><a class="btn" href="' + escHtml(item.telegramUrl) + '" target="_blank" rel="noopener">Դիտել Telegram-ում</a></div>';
      } else {
        showPlayerMessage("Այս տեսանյութի նվագարկիչը դեռ կցված չէ։");
      }
    }

    function getEpisodeLabel(ep, idx) {
      if (!ep) return "Սերիա " + (idx + 1);
      var seasonPart = ep.season ? ("Սեզոն " + ep.season + " · ") : "";
      if (ep.episode) return seasonPart + "Սերիա " + ep.episode;
      return ep.title || ("Սերիա " + (idx + 1));
    }

    function getEpisodePlayers(ep) {
      if (!ep) return [];
      return collectPlayers(ep);
    }

    function getEpisodeUrl(ep) {
      var list = getEpisodePlayers(ep);
      return list.length ? list[0].url : "";
    }

    function ensurePlayerTabsEl() {
      var existing = document.getElementById("kinoka-player-tabs");
      if (existing) return existing;
      if (!playerWrap || !playerWrap.parentNode) return null;
      var el = document.createElement("div");
      el.id = "kinoka-player-tabs";
      el.className = "kinoka-player-tabs";
      el.style.display = "none";
      playerWrap.parentNode.insertBefore(el, playerWrap);
      return el;
    }

    function renderPlayerTabs(players) {
      var tabsEl = ensurePlayerTabsEl();
      var valid = Array.isArray(players) ? players.filter(function (p) { return p && p.url; }) : [];
      if (!tabsEl) {
        if (valid.length) setPlayerUrl(valid[0].url);
        else setPlayerUrl("");
        return;
      }
      if (valid.length <= 1) {
        tabsEl.style.display = "none";
        tabsEl.innerHTML = "";
        setPlayerUrl(valid.length ? valid[0].url : "");
        return;
      }
      tabsEl.style.display = "flex";
      tabsEl.innerHTML = valid.map(function (p, i) {
        return '<button type="button" class="kinoka-player-tab' + (i === 0 ? " is-active" : "") + '" data-player-idx="' + i + '">' + escHtml(p.label || ("Player " + (i + 1))) + '</button>';
      }).join("");
      tabsEl.querySelectorAll(".kinoka-player-tab").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var idx = parseInt(btn.getAttribute("data-player-idx"), 10) || 0;
          tabsEl.querySelectorAll(".kinoka-player-tab").forEach(function (b) { b.classList.remove("is-active"); });
          btn.classList.add("is-active");
          setPlayerUrl(valid[idx].url);
        });
      });
      setPlayerUrl(valid[0].url);
    }

    var tgBtnHtml = item.telegramUrl
      ? '<a class="kinoka-tg-btn" href="' + escHtml(item.telegramUrl) + '" target="_blank" rel="noopener"><span class="fab fa-telegram-plane"></span><span>Դիտել Telegram-ում</span></a>'
      : '';

    if (item.episodesList && item.episodesList.length > 0) {
      var latestIdx = item.episodesList.length - 1;
      if (epWrap) {
        epWrap.style.display = "";
        var optionsHtml = item.episodesList.map(function (ep, idx) {
          var lbl = getEpisodeLabel(ep, idx);
          var sel = idx === latestIdx ? ' selected="selected"' : '';
          return '<option value="' + idx + '"' + sel + '>' + escHtml(lbl) + '</option>';
        }).join("");

        epWrap.innerHTML =
          '<div class="kinoka-ep-bar">' +
          '<select id="kinoka-ep-select" class="kinoka-ep-select" aria-label="Ընտրել սերիան">' + optionsHtml + '</select>' +
          '<div class="kinoka-ep-nav">' +
          '<button type="button" id="kinoka-ep-prev" class="kinoka-ep-btn">← Նախորդ</button>' +
          '<button type="button" id="kinoka-ep-next" class="kinoka-ep-btn">Հաջորդ →</button>' +
          '</div>' +
          tgBtnHtml +
          '</div>';

        var epSelect = document.getElementById("kinoka-ep-select");
        var epPrev = document.getElementById("kinoka-ep-prev");
        var epNext = document.getElementById("kinoka-ep-next");

        function loadEpisode(idx) {
          var safeIdx = Math.max(0, Math.min(item.episodesList.length - 1, idx));
          if (epSelect) epSelect.value = String(safeIdx);
          if (epPrev) epPrev.disabled = (safeIdx === 0);
          if (epNext) epNext.disabled = (safeIdx === item.episodesList.length - 1);
          var ep = item.episodesList[safeIdx];
          renderPlayerTabs(getEpisodePlayers(ep));
        }

        if (epSelect) {
          epSelect.addEventListener("change", function () {
            loadEpisode(parseInt(epSelect.value, 10) || 0);
          });
        }
        if (epPrev) {
          epPrev.addEventListener("click", function () {
            var cur = epSelect ? (parseInt(epSelect.value, 10) || 0) : 0;
            loadEpisode(cur - 1);
          });
        }
        if (epNext) {
          epNext.addEventListener("click", function () {
            var cur = epSelect ? (parseInt(epSelect.value, 10) || 0) : 0;
            loadEpisode(cur + 1);
          });
        }
        // Always open the latest added episode by default
        loadEpisode(latestIdx);
      } else {
        renderPlayerTabs(getEpisodePlayers(item.episodesList[latestIdx]));
      }
    } else {
      if (epWrap && tgBtnHtml) {
        epWrap.style.display = "";
        epWrap.innerHTML = '<div class="kinoka-tg-standalone">' + tgBtnHtml + '</div>';
      }
      var itemPlayers = (item.players && item.players.length) ? item.players : (item.iframeUrl ? [{ label: "Player 1", url: item.iframeUrl }] : []);
      renderPlayerTabs(itemPlayers);
    }

    if (relatedEl) {
      var sameType = allItems.filter(function (it) {
        return it.type !== "watch" && !(it.type === "channel" && it.enabled === false) && it.slug !== item.slug && it.type === item.type;
      });
      var rel = sameType.slice(0, 6);
      if (rel.length < 6 && item.type !== "channel") {
        var extra = allItems.filter(function (it) {
          return it.type !== "watch" && it.type !== "channel" && it.slug !== item.slug && it.type !== item.type;
        });
        rel = rel.concat(extra).slice(0, 6);
      }
      relatedEl.innerHTML = rel.map(renderCard).join("");
      bindImgFallbacks(relatedEl);
    }

    // Share bar + Bookmark + Like/Dislike under player (crisp inline SVGs matching image_4eb7db.png, no megaphone)
    if (playerWrap && playerWrap.parentNode && !document.getElementById("kinoka-share-widget")) {
      var shareUrl = window.location.href;
      var shareTitle = item.title || document.title || "KINO KA";
      var encUrl = encodeURIComponent(shareUrl);
      var encTitle = encodeURIComponent(shareTitle);
      var itemKey = "kinoka_" + (item.type || "item") + "_" + (item.slug || item.id || shareTitle);

      var bmList = [];
      try { bmList = JSON.parse(localStorage.getItem("kinoka_bookmarks") || "[]"); } catch (e) { bmList = []; }
      var isBookmarked = bmList.indexOf(itemKey) !== -1;

      var voteState = "";
      try { voteState = localStorage.getItem("kinoka_vote_" + itemKey) || ""; } catch (e) { voteState = ""; }
      var likeCount = voteState === "like" ? 1 : 0;
      var dislikeCount = voteState === "dislike" ? 1 : 0;

      var svgVK = '<svg viewBox="0 0 24 24" width="18" height="18" fill="#fff" aria-hidden="true"><path d="M12.785 16.241s.288-.032.436-.194c.136-.148.132-.427.132-.427s-.02-1.304.587-1.496c.596-.19 1.363 1.259 2.175 1.815.616.422 1.084.33 1.084.33l2.178-.03s1.14-.071.599-.967c-.044-.073-.314-.661-1.618-1.869-1.366-1.265-1.183-1.06.462-3.248.999-1.329 1.398-2.14 1.273-2.487-.119-.331-.854-.244-.854-.244l-2.451.015s-.182-.025-.316.056c-.131.079-.216.262-.216.262s-.387 1.03-.903 1.906c-1.088 1.85-1.524 1.948-1.703 1.834-.415-.267-.311-1.075-.311-1.648 0-1.793.272-2.54-.529-2.733-.266-.064-.461-.107-1.141-.114-.872-.009-1.609.003-2.027.207-.278.136-.492.439-.361.456.161.022.526.099.719.362.25.341.241 1.107.241 1.107s.144 2.11-.335 2.371c-.329.179-.779-.187-1.747-1.865-.496-.859-.87-1.809-.87-1.809s-.072-.177-.201-.272c-.156-.115-.375-.151-.375-.151l-2.328.015s-.35.01-.478.162c-.114.135-.009.414-.009.414s1.823 4.264 3.887 6.413c1.893 1.971 4.041 1.841 4.041 1.841h.974z"/></svg>';
      var svgOK = '<svg viewBox="0 0 24 24" width="17" height="17" fill="#fff" aria-hidden="true"><path d="M12 11.7a3.35 3.35 0 1 0 0-6.7 3.35 3.35 0 0 0 0 6.7zm0-4.78a1.43 1.43 0 1 1 0 2.86 1.43 1.43 0 0 1 0-2.86zm3.95 5.47a1 1 0 0 0-1.36-.34 4.86 4.86 0 0 1-5.18 0 1 1 0 0 0-1.02 1.72 6.84 6.84 0 0 0 2.12.83l-1.94 1.94a1 1 0 0 0 1.42 1.42L12 15.95l2.01 2.01a1 1 0 0 0 1.42-1.42l-1.94-1.94a6.84 6.84 0 0 0 2.12-.83 1 1 0 0 0 .34-1.38z"/></svg>';
      var svgTG = '<svg viewBox="0 0 24 24" width="16" height="16" fill="#fff" aria-hidden="true"><path d="M21.9 4.6a1.1 1.1 0 0 0-1.2-.2L2.8 11.2a1 1 0 0 0 .1 1.9l4.5 1.4 1.7 5.3a1 1 0 0 0 1.7.4l2.5-2.6 4.9 3.6a1.1 1.1 0 0 0 1.7-.7L22.4 5.8a1.1 1.1 0 0 0-.5-1.2zM8.5 13.7l8.9-5.5-7 6.8-.3 3.1-1.6-4.4z"/></svg>';
      var svgWA = '<svg viewBox="0 0 24 24" width="16" height="16" fill="#fff" aria-hidden="true"><path d="M12 2a9.9 9.9 0 0 0-8.5 15L2 22l5.2-1.4A9.9 9.9 0 1 0 12 2zm0 18a8 8 0 0 1-4.1-1.1l-.3-.2-3.1.8.8-3-.2-.3A8 8 0 1 1 12 20zm4.4-6c-.2-.1-1.4-.7-1.6-.8-.2-.1-.4-.1-.5.1l-.7.9c-.1.2-.3.2-.5.1-.2-.1-1-.4-1.9-1.2-.7-.6-1.2-1.4-1.3-1.6-.1-.2 0-.4.1-.5l.4-.5.2-.4c.1-.1 0-.3 0-.4l-.7-1.7c-.2-.4-.4-.4-.5-.4h-.5c-.2 0-.4.1-.6.3-.2.2-.8.8-.8 1.9s.8 2.2.9 2.4c.1.2 1.6 2.5 3.9 3.5.5.2 1 .4 1.3.5.6.2 1.1.2 1.5.1.5-.1 1.4-.6 1.6-1.1.2-.6.2-1 .1-1.1-.1-.1-.2-.2-.4-.3z"/></svg>';
      var svgBm = '<svg viewBox="0 0 24 24" width="16" height="16" fill="' + (isBookmarked ? '#fff' : 'none') + '" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1z"/></svg>';
      var svgUp = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3H14z"/><path d="M7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"/></svg>';
      var svgDown = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 15v4a3 3 0 0 0 3 3l4-9V2H5.72a2 2 0 0 0-2 1.7l-1.38 9a2 2 0 0 0 2 2.3H10z"/><path d="M17 2h2.67A2.31 2.31 0 0 1 22 4v7a2.31 2.31 0 0 1-2.33 2H17"/></svg>';

      var widget = document.createElement("div");
      widget.id = "kinoka-share-widget";
      widget.className = "kn-share-widget";
      widget.innerHTML =
        '<div class="kn-share-bar">' +
          '<span class="kn-share-label">Կիսվել․</span>' +
          '<div class="kn-share-icons">' +
            '<a class="kn-soc kn-soc-vk" href="https://vk.com/share.php?url=' + encUrl + '&title=' + encTitle + '" target="_blank" rel="noopener noreferrer" aria-label="VK">' + svgVK + '</a>' +
            '<a class="kn-soc kn-soc-ok" href="https://connect.ok.ru/offer?url=' + encUrl + '&title=' + encTitle + '" target="_blank" rel="noopener noreferrer" aria-label="OK">' + svgOK + '</a>' +
            '<a class="kn-soc kn-soc-tg" href="https://t.me/share/url?url=' + encUrl + '&text=' + encTitle + '" target="_blank" rel="noopener noreferrer" aria-label="Telegram">' + svgTG + '</a>' +
            '<a class="kn-soc kn-soc-wa" href="https://api.whatsapp.com/send?text=' + encTitle + '%20' + encUrl + '" target="_blank" rel="noopener noreferrer" aria-label="WhatsApp">' + svgWA + '</a>' +
          '</div>' +
        '</div>' +
        '<div class="kn-actions-bar">' +
          '<button type="button" class="kn-bm-btn' + (isBookmarked ? " is-saved" : "") + '" id="kn-bm-btn">' +
            svgBm +
            '<span class="kn-bm-text">' + (isBookmarked ? "Պահպանված է" : "Պահպանել") + '</span>' +
          '</button>' +
          '<div class="kn-vote-group">' +
            '<button type="button" class="kn-vote-btn kn-vote-like' + (voteState === "like" ? " is-active" : "") + '" id="kn-like-btn" aria-label="Հավանել">' +
              svgUp + '<span id="kn-like-cnt">' + likeCount + '</span>' +
            '</button>' +
            '<button type="button" class="kn-vote-btn kn-vote-dislike' + (voteState === "dislike" ? " is-active" : "") + '" id="kn-dislike-btn" aria-label="Չհավանել">' +
              svgDown + '<span id="kn-dislike-cnt">' + dislikeCount + '</span>' +
            '</button>' +
          '</div>' +
        '</div>';

      var insertAfterEl = epWrap && epWrap.parentNode === playerWrap.parentNode ? epWrap : playerWrap;
      if (insertAfterEl.nextSibling) {
        insertAfterEl.parentNode.insertBefore(widget, insertAfterEl.nextSibling);
      } else {
        insertAfterEl.parentNode.appendChild(widget);
      }

      var bmBtn = widget.querySelector("#kn-bm-btn");
      if (bmBtn) {
        bmBtn.addEventListener("click", function () {
          var arr = [];
          try { arr = JSON.parse(localStorage.getItem("kinoka_bookmarks") || "[]"); } catch (e) { arr = []; }
          var pos = arr.indexOf(itemKey);
          var nowSaved = false;
          if (pos === -1) {
            arr.push(itemKey);
            nowSaved = true;
          } else {
            arr.splice(pos, 1);
            nowSaved = false;
          }
          try { localStorage.setItem("kinoka_bookmarks", JSON.stringify(arr)); } catch (e) {}
          bmBtn.classList.toggle("is-saved", nowSaved);
          var svgEl = bmBtn.querySelector("svg");
          var tx = bmBtn.querySelector(".kn-bm-text");
          if (svgEl) svgEl.setAttribute("fill", nowSaved ? "#fff" : "none");
          if (tx) tx.textContent = nowSaved ? "Պահպանված է" : "Պահպանել";
        });
      }

      var likeBtn = widget.querySelector("#kn-like-btn");
      var dislikeBtn = widget.querySelector("#kn-dislike-btn");
      var likeCnt = widget.querySelector("#kn-like-cnt");
      var dislikeCnt = widget.querySelector("#kn-dislike-cnt");
      function applyVote(nextVote) {
        var cur = "";
        try { cur = localStorage.getItem("kinoka_vote_" + itemKey) || ""; } catch (e) { cur = ""; }
        var val = cur === nextVote ? "" : nextVote;
        try {
          if (val) localStorage.setItem("kinoka_vote_" + itemKey, val);
          else localStorage.removeItem("kinoka_vote_" + itemKey);
        } catch (e) {}
        if (likeBtn) likeBtn.classList.toggle("is-active", val === "like");
        if (dislikeBtn) dislikeBtn.classList.toggle("is-active", val === "dislike");
        if (likeCnt) likeCnt.textContent = val === "like" ? "1" : "0";
        if (dislikeCnt) dislikeCnt.textContent = val === "dislike" ? "1" : "0";
      }
      if (likeBtn) likeBtn.addEventListener("click", function () { applyVote("like"); });
      if (dislikeBtn) dislikeBtn.addEventListener("click", function () { applyVote("dislike"); });
    }

        var detailSideUp = document.getElementById("sidebar-upcoming");
    if (detailSideUp && !detailSideUp.innerHTML.trim()) {
      var sideItems = allItems.filter(function (i) { return i.type === "movie" || i.type === "series"; }).slice(0, 6);
      detailSideUp.innerHTML = sideItems.map(function (it) {
        return (
          '<a class="popular d-flex ai-center" href="' + escHtml(it.href) + '">' +
            '<div class="popular__img img-fit-cover"><img src="' + escHtml(it.poster) + '" loading="lazy" alt="' + escHtml(it.title) + '" /></div>' +
            '<div class="popular__desc flex-grow-1">' +
              '<div class="popular__title line-clamp">' + escHtml(it.title) + '</div>' +
              '<ul class="poster__subtitle"><li class="ws-nowrap">' + escHtml(it.year || it.typeLabel) + '</li></ul>' +
            '</div>' +
          '</a>'
        );
      }).join("");
      bindImgFallbacks(detailSideUp);
    }

    bindImgFallbacks(root);
  }

  function translateGenreArmenian(raw) {
    var clean = String(raw || "").trim();
    if (!clean) return "";
    var low = clean.toLowerCase();
    var map = {
      "action": "Մարտաֆիլմ",
      "боевик": "Մարտաֆիլմ",
      "drama": "Դրամա",
      "драма": "Դրամա",
      "comedy": "Կատակերգություն",
      "комедия": "Կատակերգություն",
      "thriller": "Թրիլեր",
      "триллер": "Թրիլեր",
      "adventure": "Արկածային",
      "приключения": "Արկածային",
      "crime": "Քրեական",
      "криминал": "Քրեական",
      "family": "Ընտանեկան",
      "семейный": "Ընտանեկան",
      "fantasy": "Ֆանտաստիկա",
      "фантастика": "Ֆանտաստիկա",
      "фэнтези": "Ֆանտաստիկա",
      "sci-fi": "Գիտաֆանտաստիկա",
      "science fiction": "Գիտաֆանտաստիկա",
      "horror": "Սարսափ",
      "ужасы": "Սարսափ",
      "romance": "Մելոդրամա",
      "мелодрама": "Մելոդրամա",
      "animation": "Մուլտֆիլմ",
      "cartoon": "Մուլտֆիլմ",
      "мультфильм": "Մուլտֆիլմ",
      "мультфильмы": "Մուլտֆիլմ",
      "documentary": "Վավերագրական",
      "документальный": "Վավերագրական",
      "history": "Պատմական",
      "история": "Պատմական",
      "war": "Ռազմական",
      "военный": "Ռազմական",
      "mystery": "Դետեկտիվ",
      "детектив": "Դետեկտիվ",
      "sport": "Սպորտային",
      "sports": "Սպորտային",
      "спорт": "Սպորտային",
      "biography": "Կենսագրական",
      "биография": "Կենսագրական",
      "music": "Երաժշտական",
      "музыка": "Երաժշտական",
      "western": "Վեստերն",
      "вестерн": "Վեստերն",
      "kids": "Մանկական",
      "детский": "Մանկական",
      "general": "Ընդհանուր",
      "общий": "Ընդհանուր",
      "live": "Ուղիղ եթեր"
    };
    return map[low] || clean;
  }

  function populateMobileMenuGenres() {
    var menuBlocks = document.querySelectorAll(".js-this-in-mobile-menu .side-block__menu");
    if (!menuBlocks.length) return;

    function enc(s) { return encodeURIComponent(s); }

    var html =
      '<li class="kn-nav-group">' +
        '<a class="kn-nav-head" href="/movies/">' +
          '<span class="fal fa-camera-movie kn-nav-ico"></span>' +
          '<span>Ֆիլմեր</span>' +
        '</a>' +
        '<div class="kn-nav-subbox">' +
          '<a class="kn-nav-sublink" href="/movies/?country=' + enc("Հայաստան") + '">Հայկական ֆիլմեր</a>' +
          '<a class="kn-nav-sublink" href="/movies/?genre=' + enc("Դրամա") + '">Հին հայկական ֆիլմեր</a>' +
          '<a class="kn-nav-sublink" href="/movies/">Ֆիլմեր հայերեն</a>' +
        '</div>' +
      '</li>' +

      '<li class="kn-nav-group">' +
        '<a class="kn-nav-head" href="/series/">' +
          '<span class="fal fa-popcorn kn-nav-ico"></span>' +
          '<span>Սերիալներ</span>' +
        '</a>' +
        '<div class="kn-nav-subbox">' +
          '<a class="kn-nav-sublink" href="/series/?country=' + enc("Հայաստան") + '">Հայկական սերիալներ</a>' +
          '<a class="kn-nav-sublink" href="/series/">Սերիալներ հայերեն</a>' +
          '<a class="kn-nav-sublink" href="/?genre=' + enc("Դորամա") + '">Դորամա հայերեն</a>' +
          '<a class="kn-nav-sublink" href="/?genre=' + enc("Դորամա") + '">Դորամաներ ռուսերեն</a>' +
        '</div>' +
      '</li>' +

      '<li class="kn-nav-group">' +
        '<a class="kn-nav-head" href="/?genre=' + enc("Մուլտֆիլմ") + '">' +
          '<span class="fal fa-paw kn-nav-ico"></span>' +
          '<span>Մուլտֆիլմեր</span>' +
        '</a>' +
        '<div class="kn-nav-subbox">' +
          '<a class="kn-nav-sublink" href="/?genre=' + enc("Մուլտֆիլմ") + '">Հայկական մուլտֆիլմեր</a>' +
          '<a class="kn-nav-sublink" href="/?genre=' + enc("Մուլտֆիլմ") + '">Մուլտֆիլմեր հայերեն</a>' +
        '</div>' +
      '</li>' +

      '<li class="kn-nav-group">' +
        '<a class="kn-nav-head" href="/?genre=' + enc("Վավերագրական") + '">' +
          '<span class="fal fa-film kn-nav-ico"></span>' +
          '<span>Վավերագրական</span>' +
        '</a>' +
      '</li>' +

      '<li class="kn-nav-group">' +
        '<a class="kn-nav-head" href="/?genre=' + enc("Կատակերգություն") + '">' +
          '<span class="fal fa-smile kn-nav-ico"></span>' +
          '<span>Հումոր</span>' +
        '</a>' +
      '</li>' +

      '<li class="kn-nav-group">' +
        '<a class="kn-nav-head" href="/tv/">' +
          '<span class="fal fa-tv kn-nav-ico"></span>' +
          '<span>TV օնլայն</span>' +
        '</a>' +
      '</li>';

    menuBlocks.forEach(function (ul) {
      if (ul.getAttribute("data-genres-added") === "1") return;
      ul.setAttribute("data-genres-added", "1");
      ul.classList.add("kn-nav-menu");
      ul.innerHTML = html;
    });
  }

    function loadGlobalAds() {
    if (window.__kinokaAdsLoaded) return;
    window.__kinokaAdsLoaded = true;
    try {
      fetch("/config/ads.json?v=" + Math.floor(Date.now() / 60000))
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (cfg) {
          if (!cfg || cfg.enabled === false) return;
          var raw = String(cfg.script || "").trim();
          if (!raw) return;
          var holder = document.createElement("div");
          holder.innerHTML = raw;
          var scripts = holder.querySelectorAll("script");
          if (scripts.length) {
            scripts.forEach(function (oldS) {
              var s = document.createElement("script");
              Array.from(oldS.attributes).forEach(function (attr) {
                s.setAttribute(attr.name, attr.value);
              });
              if (oldS.src) {
                s.async = true;
              } else if (oldS.textContent) {
                s.textContent = oldS.textContent;
              }
              document.head.appendChild(s);
            });
          }
        })
        .catch(function () {});
    } catch (e) {}
  }

  document.addEventListener("DOMContentLoaded", function () {
    cleanHomeUrl();
    window.switchLight();
    bindThemeToggle();
    loadGlobalAds();
    var allItems = normalizeData();
    populateMobileMenuGenres(allItems);
    initIndexPage(allItems);
    initMoviePage(allItems);
  });
})();
