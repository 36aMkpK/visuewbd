/* KINO KA — Dynamic Data Bridge for HDRezka4K Static Theme (visuewbd) */
(function () {
  "use strict";
  window.dle_skin = "hdrezka";

  var FALLBACK_POSTER = "assets/hdrezka/dleimages/no_image.jpg";
  var FALLBACK_BG = "assets/hdrezka/images/bg.jpg";
  var PAGE_SIZE = 20;

  /* Safe UTF-8 Base64 decoder (works with or without HayerovCodec) */
  function b64DecodeUtf8(str) {
    if (!str || typeof str !== "string") return "";
    try {
      var clean = str.replace(/\s+/g, "");
      var bin = atob(clean);
      var bytes = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      if (window.TextDecoder) {
        return new TextDecoder("utf-8").decode(bytes);
      }
      var esc = "";
      for (var j = 0; j < bytes.length; j++) {
        esc += "%" + ("00" + bytes[j].toString(16)).slice(-2);
      }
      return decodeURIComponent(esc);
    } catch (e) {
      return "";
    }
  }

  function decodeJSON(b64) {
    if (!b64) return [];
    if (window.HayerovCodec && typeof window.HayerovCodec.decodeJSON === "function") {
      try {
        var r = window.HayerovCodec.decodeJSON(b64);
        if (Array.isArray(r)) return r;
      } catch (e) {}
    }
    try {
      var raw = b64DecodeUtf8(b64);
      var parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  /* Ensure HayerovCodec exists before data/*.js scripts execute */
  if (!window.HayerovCodec) {
    window.HayerovCodec = {
      decodeJSON: decodeJSON,
      decodeText: b64DecodeUtf8
    };
  }

  function pickText(val) {
    if (!val) return "";
    if (typeof val === "string") return val.trim();
    if (typeof val === "object") {
      return String(val.hy || val.ru || val.en || "").trim();
    }
    return String(val).trim();
  }

  function pickImage(primary, remote, fallback) {
    var p = String(primary || "").trim();
    var r = String(remote || "").trim();
    if (p) {
      // Fix accidental leading slash for relative repo paths when running under subpath
      if (p.indexOf("http://") === 0 || p.indexOf("https://") === 0 || p.indexOf("data:") === 0) return p;
      return p.replace(/^\/+/, "");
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
      for (var i = 0; i < parts.order.length; i++) {
        out[i] = parts.chunks[parts.order[i]] || "";
      }
      return b64DecodeUtf8(out.join(""));
    } catch (e) {
      return "";
    }
  }

  function extractIframeUrl(raw) {
    var s = b64DecodeUtf8(raw);
    if (!s) return "";
    var trimmed = s.trim();
    if (trimmed.indexOf("http://") === 0 || trimmed.indexOf("https://") === 0 || trimmed.indexOf("//") === 0) {
      return trimmed;
    }
    var m = trimmed.match(/src=["']([^"']+)["']/i);
    return m ? m[1] : "";
  }

  function normalizeData() {
    var items = [];

    // Movies
    var movies = Array.isArray(window.HAYEROV_MOVIES) ? window.HAYEROV_MOVIES : [];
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
        iframeUrl: extractIframeUrl(m.iframeB64),
        episodesList: [],
        episodesLabel: "",
        landingUrl: m.landingUrl || "",
        showOnHome: m.showOnHome !== false,
        href: "movie.html?type=movie&slug=" + encodeURIComponent(slug)
      });
    });

    // Series
    var series = Array.isArray(window.HAYEROV_SERIES) && window.HAYEROV_SERIES.length
      ? window.HAYEROV_SERIES
      : decodeJSON(window.HAYEROV_SERIES_B64);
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
        iframeUrl: epList.length > 0 ? extractIframeUrl(epList[0].iframeB64) : "",
        telegramUrl: b64DecodeUtf8(s.telegramB64),
        episodesList: epList,
        episodesLabel: epLabel,
        landingUrl: s.landingUrl || "",
        showOnHome: s.showOnHome !== false,
        href: "movie.html?type=series&slug=" + encodeURIComponent(slug)
      });
    });

    // Channels
    var channels = Array.isArray(window.HAYEROV_CHANNELS) && window.HAYEROV_CHANNELS.length
      ? window.HAYEROV_CHANNELS
      : decodeJSON(window.HAYEROV_CHANNELS_B64);
    channels.forEach(function (c, idx) {
      if (!c) return;
      var title = pickText(c.title) || c.slug || ("Ալիք " + (idx + 1));
      var slug = c.slug || String(c.id || idx);
      var playerHref = c.playerUrl ? c.playerUrl.replace(/^\/+/, "") : ("movie.html?type=channel&slug=" + encodeURIComponent(slug));
      items.push({
        type: "channel",
        typeLabel: "TV",
        badgeClass: "green",
        badgeIcon: "fa-tv",
        slug: slug,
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
        iframeUrl: playerHref,
        streamUrl: decodeStreamParts(c.streamParts),
        episodesList: [],
        episodesLabel: "Ուղիղ եթեր",
        landingUrl: playerHref,
        logoFit: c.logoFit || "contain",
        showOnHome: c.showOnHome !== false,
        href: playerHref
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

  /* Trailer modal (works without jQuery UI dialog) */
  function initTrailerModal() {
    document.addEventListener("click", function (e) {
      var trigger = e.target.closest(".js-show-trailer");
      if (!trigger) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      var rawUrl = trigger.getAttribute("data-trl") || "";
      var match = rawUrl.match(/(?:v=|youtu\.be\/|embed\/)([A-Za-z0-9_-]{6,})/);
      var videoId = match ? match[1] : "";
      if (!videoId) return;

      var existing = document.getElementById("hdr-trailer-modal");
      if (existing) existing.remove();

      var modal = document.createElement("div");
      modal.id = "hdr-trailer-modal";
      modal.style.cssText =
        "position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.86);display:flex;align-items:center;justify-content:center;padding:20px;";
      modal.innerHTML =
        '<div style="position:relative;width:100%;max-width:860px;background:#0c1016;border-radius:10px;overflow:hidden;box-shadow:0 20px 60px rgba(0,0,0,.6);">' +
        '<button type="button" aria-label="Close" style="position:absolute;top:10px;right:12px;z-index:2;background:#222;color:#fff;border:0;border-radius:50%;width:34px;height:34px;cursor:pointer;font-size:18px;">&times;</button>' +
        '<div style="position:relative;padding-top:56.25%;">' +
        '<iframe src="https://www.youtube.com/embed/' + escHtml(videoId) + '?autoplay=1" style="position:absolute;inset:0;width:100%;height:100%;border:0;" allowfullscreen allow="autoplay; encrypted-media"></iframe>' +
        '</div></div>';
      modal.addEventListener("click", function (ev) {
        if (ev.target === modal || ev.target.closest("button")) modal.remove();
      });
      document.body.appendChild(modal);
    }, true);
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

    // Populate Genres
    var genreSet = {};
    allItems.forEach(function (it) {
      if (it.type === "channel") return;
      it.genresList.forEach(function (g) {
        if (g && g.length < 28) genreSet[g] = true;
      });
    });
    var genres = Object.keys(genreSet).sort();

    if (genreSelect) {
      genreSelect.innerHTML = '<option value="">Ժանր (բոլորը)</option>' +
        genres.map(function (g) { return '<option value="' + escHtml(g) + '">' + escHtml(g) + '</option>'; }).join("");
    }
    if (genreMenuEl) {
      genreMenuEl.innerHTML = genres.slice(0, 20).map(function (g) {
        return '<li><a href="#movie-grid" data-pick-genre="' + escHtml(g) + '">' + escHtml(g) + '</a></li>';
      }).join("");
    }

    // Populate Slider (top 5 movies/series)
    var featured = allItems.filter(function (i) { return (i.type === "movie" || i.type === "series") && i.showOnHome; }).slice(0, 5);
    if (!featured.length) featured = allItems.filter(function (i) { return i.type !== "channel"; }).slice(0, 5);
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

    // Populate Left Sidebar: Movies highlight
    if (upcomingEl) {
      var sideMovies = allItems.filter(function (i) { return i.type === "movie"; }).slice(0, 6);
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

    // Populate Right Sidebar: Series Updates
    if (updatesEl) {
      var sideSeries = allItems.filter(function (i) { return i.type === "series"; }).slice(0, 10);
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

    // Populate Right Sidebar: TV Channels
    if (channelsEl) {
      var sideChannels = allItems.filter(function (i) { return i.type === "channel"; }).slice(0, 8);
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

    // State & filtering
    var state = { type: "", genre: "", yearFrom: 0, q: "", page: 1 };

    function renderGrid() {
      var filtered = allItems.filter(function (it) {
        if (state.type && it.type !== state.type) return false;
        if (state.genre && it.genre.toLowerCase().indexOf(state.genre.toLowerCase()) === -1) return false;
        if (state.yearFrom > 0) {
          var y = parseInt(it.year, 10);
          if (!y || y < state.yearFrom) return false;
        }
        if (state.q) {
          var hay = (it.title + " " + it.originalTitle + " " + it.genre + " " + it.director).toLowerCase();
          if (hay.indexOf(state.q) === -1) return false;
        }
        return true;
      });

      var totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
      if (state.page > totalPages) state.page = totalPages;
      var start = (state.page - 1) * PAGE_SIZE;
      var pageItems = filtered.slice(start, start + PAGE_SIZE);

      if (sectTitleEl) {
        var label = "Բոլորը";
        if (state.type === "movie") label = "Ֆիլմեր";
        else if (state.type === "series") label = "Սերիալներ";
        else if (state.type === "channel") label = "TV Ալիքներ";
        if (state.genre) label += " · " + state.genre;
        sectTitleEl.textContent = label + " (" + filtered.length + ")";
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

    // Bind Controls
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
        state = { type: "", genre: "", yearFrom: 0, q: "", page: 1 };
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
        state.genre = gp.getAttribute("data-pick-genre") || "";
        state.page = 1;
        if (genreSelect) genreSelect.value = state.genre;
        renderGrid();
        grid.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });

    // Support URL params on index.html?type=series&q=...
    var params = new URLSearchParams(window.location.search);
    if (params.get("type")) {
      state.type = params.get("type");
      if (typeSelect) typeSelect.value = state.type;
    }
    if (params.get("story")) {
      state.q = params.get("story").trim().toLowerCase();
      if (searchInput) searchInput.value = params.get("story");
    }

    renderGrid();
  }

  /* ================== MOVIE / SERIES / CHANNEL PAGE ================== */
  function initMoviePage(allItems) {
    var root = document.getElementById("movie-detail-root");
    if (!root) return;

    var params = new URLSearchParams(window.location.search);
    var reqType = params.get("type") || "";
    var reqSlug = params.get("slug") || "";

    var item = allItems.find(function (it) {
      return (!reqType || it.type === reqType) && it.slug === reqSlug;
    });
    if (!item && reqSlug) {
      item = allItems.find(function (it) { return it.slug === reqSlug; });
    }
    if (!item) item = allItems[0];
    if (!item) {
      root.innerHTML = '<div style="padding:40px;text-align:center;">Տվյալներ չեն գտնվել։ <a href="index.html">Վերադառնալ գլխավոր</a></div>';
      return;
    }

    document.title = item.title + " — KINO KA";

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
      if (item.director) rows.push('<li><span>Ռեժիսոր.</span> ' + escHtml(item.director) + '</li>');
      if (item.genre) rows.push('<li><span>Ժանր.</span> ' + escHtml(item.genre) + '</li>');
      if (item.country) rows.push('<li><span>Երկիր.</span> ' + escHtml(item.country) + '</li>');
      if (item.year) rows.push('<li><span>Տարի.</span> ' + escHtml(item.year) + '</li>');
      if (item.duration) rows.push('<li><span>Տևողություն.</span> ' + escHtml(item.duration) + '</li>');
      if (item.actors && item.actors.length) rows.push('<li><span>Դերերում.</span> ' + escHtml(item.actors.join(", ")) + '</li>');
      if (item.episodesLabel) rows.push('<li><span>Թողարկում.</span> ' + escHtml(item.episodesLabel) + '</li>');
      infoListEl.innerHTML = rows.join("");
    }

    function setPlayerUrl(url) {
      if (!playerWrap || !playerFrame) return;
      if (url) {
        playerFrame.setAttribute("src", url);
        playerWrap.style.display = "";
      } else {
        playerFrame.removeAttribute("src");
        var extraMsg = item.telegramUrl
          ? '<a class="btn" href="' + escHtml(item.telegramUrl) + '" target="_blank" rel="noopener">Դիտել Telegram-ում</a>'
          : (item.landingUrl ? '<a class="btn" href="' + escHtml(item.landingUrl.replace(/^\/+/, "")) + '">Բացել նվագարկչի էջը</a>' : 'Այս տեսանյութի նվագարկիչը դեռ կցված չէ։');
        playerWrap.innerHTML = '<div style="padding:36px 20px;text-align:center;">' + extraMsg + '</div>';
      }
    }

    if (item.type === "series" && item.episodesList && item.episodesList.length > 0) {
      if (epWrap) {
        epWrap.style.display = "";
        epWrap.innerHTML = '<div style="display:flex;flex-wrap:wrap;gap:8px;padding:12px;">' +
          item.episodesList.map(function (ep, idx) {
            var lbl = (ep.season ? "Ս" + ep.season + " · " : "") + (ep.episode ? "Սերիա " + ep.episode : (ep.title || ("Սերիա " + (idx + 1))));
            return '<button type="button" class="btn ep-btn" data-ep-idx="' + idx + '" style="padding:8px 14px;font-size:13px;">' + escHtml(lbl) + '</button>';
          }).join("") +
          '</div>';
        epWrap.addEventListener("click", function (e) {
          var btn = e.target.closest("[data-ep-idx]");
          if (!btn) return;
          var idx = parseInt(btn.getAttribute("data-ep-idx"), 10);
          var ep = item.episodesList[idx];
          if (ep) setPlayerUrl(extractIframeUrl(ep.iframeB64));
          epWrap.querySelectorAll(".ep-btn").forEach(function (b) { b.style.opacity = "0.75"; });
          btn.style.opacity = "1";
        });
      }
      setPlayerUrl(extractIframeUrl(item.episodesList[0].iframeB64));
    } else {
      setPlayerUrl(item.iframeUrl);
    }

    if (relatedEl) {
      var rel = allItems.filter(function (it) {
        return it.slug !== item.slug && it.type === item.type;
      }).slice(0, 6);
      relatedEl.innerHTML = rel.map(renderCard).join("");
      bindImgFallbacks(relatedEl);
    }

    bindImgFallbacks(root);
  }

  document.addEventListener("DOMContentLoaded", function () {
    initTrailerModal();
    var allItems = normalizeData();
    initIndexPage(allItems);
    initMoviePage(allItems);
  });
})();
