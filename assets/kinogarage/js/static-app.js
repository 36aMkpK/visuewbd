/* KinoGarage static adapter for GitHub Pages (visuewbd) */
window.dle_skin = "kinogarage";
if (window.jQuery && !window.jQuery.fn.lazyLoadXT) {
  window.jQuery.fn.lazyLoadXT = function () { return this; };
}

document.addEventListener("DOMContentLoaded", function () {
  // Lazy-load iframe data-src for active player tabs
  function activateTabIframes(container) {
    container.querySelectorAll("iframe[data-src]").forEach(function (iframe) {
      if (!iframe.getAttribute("src")) {
        iframe.setAttribute("src", iframe.getAttribute("data-src"));
      }
    });
  }

  document.querySelectorAll(".tabs-block").forEach(function (block) {
    var tabs = block.querySelectorAll(".tabs-block__select span");
    var panes = block.querySelectorAll(".tabs-block__content");
    if (panes.length > 0) activateTabIframes(panes[0]);
    tabs.forEach(function (tab, idx) {
      tab.addEventListener("click", function () {
        if (panes[idx]) activateTabIframes(panes[idx]);
      });
    });
  });

  // Simple trailer modal (replaces jQuery UI dialog from DLE)
  document.addEventListener("click", function (e) {
    var trigger = e.target.closest(".js-show-trailer");
    if (!trigger) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    var rawUrl = trigger.getAttribute("data-trl") || "";
    var match = rawUrl.match(/(?:v=|youtu\.be\/|embed\/)([A-Za-z0-9_-]{6,})/);
    var videoId = match ? match[1] : "";
    if (!videoId) return;

    var existing = document.getElementById("kg-trailer-modal");
    if (existing) existing.remove();

    var modal = document.createElement("div");
    modal.id = "kg-trailer-modal";
    modal.style.cssText =
      "position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.85);display:flex;align-items:center;justify-content:center;padding:20px;";
    modal.innerHTML =
      '<div style="position:relative;width:100%;max-width:860px;background:#111;border-radius:10px;overflow:hidden;box-shadow:0 20px 60px rgba(0,0,0,.6);">' +
      '<button type="button" aria-label="Close" style="position:absolute;top:10px;right:12px;z-index:2;background:#222;color:#fff;border:0;border-radius:50%;width:34px;height:34px;cursor:pointer;font-size:18px;">&times;</button>' +
      '<div style="position:relative;padding-top:56.25%;">' +
      '<iframe src="https://www.youtube.com/embed/' + videoId + '?autoplay=1" style="position:absolute;inset:0;width:100%;height:100%;border:0;" allowfullscreen allow="autoplay; encrypted-media"></iframe>' +
      '</div></div>';

    modal.addEventListener("click", function (ev) {
      if (ev.target === modal || ev.target.closest("button")) modal.remove();
    });
    document.body.appendChild(modal);
  }, true);

  // Client-side filtering on the main grid
  var grid = document.getElementById("movie-grid");
  var searchInput = document.getElementById("story");
  var searchForm = document.getElementById("quicksearch");
  var filterForm = document.querySelector(".filter-block__form");

  function applyFilters() {
    if (!grid) return;
    var q = (searchInput ? searchInput.value : "").trim().toLowerCase();
    var genre = "", yearFrom = 0, yearTo = 9999, ratingFrom = 0, ratingTo = 10;
    if (filterForm) {
      var gEl = filterForm.querySelector('[name="genre"]');
      var rfEl = filterForm.querySelector('[name="rating_from"]');
      var rtEl = filterForm.querySelector('[name="rating_to"]');
      var yfEl = filterForm.querySelector('[name="year_from"]');
      var ytEl = filterForm.querySelector('[name="year_to"]');
      if (gEl) genre = gEl.value.toLowerCase();
      if (rfEl && rfEl.value) ratingFrom = parseFloat(rfEl.value) || 0;
      if (rtEl && rtEl.value) ratingTo = parseFloat(rtEl.value) || 10;
      if (yfEl && yfEl.value) yearFrom = parseInt(yfEl.value, 10) || 0;
      if (ytEl && ytEl.value) yearTo = parseInt(ytEl.value, 10) || 9999;
    }

    grid.querySelectorAll(".poster").forEach(function (card) {
      var title = (card.getAttribute("data-title") || card.textContent || "").toLowerCase();
      var cardGenre = (card.getAttribute("data-genre") || "").toLowerCase();
      var cardYear = parseInt(card.getAttribute("data-year") || "0", 10);
      var cardRating = parseFloat(card.getAttribute("data-rating") || "0");
      var show = true;
      if (q && title.indexOf(q) === -1) show = false;
      if (genre && cardGenre.indexOf(genre) === -1) show = false;
      if (cardYear && (cardYear < yearFrom || cardYear > yearTo)) show = false;
      if (cardRating && (cardRating < ratingFrom || cardRating > ratingTo)) show = false;
      card.style.display = show ? "" : "none";
    });
  }

  if (searchForm) {
    searchForm.addEventListener("submit", function (e) {
      e.preventDefault();
      applyFilters();
    });
  }
  if (searchInput) searchInput.addEventListener("input", applyFilters);
  if (filterForm) {
    filterForm.addEventListener("change", applyFilters);
    filterForm.addEventListener("input", applyFilters);
    var resetBtn = filterForm.querySelector('[data-dlefilter="reset"]');
    if (resetBtn) {
      resetBtn.addEventListener("click", function () {
        filterForm.reset();
        if (searchInput) searchInput.value = "";
        applyFilters();
      });
    }
  }
});
