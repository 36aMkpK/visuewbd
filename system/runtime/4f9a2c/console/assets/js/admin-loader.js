(function () {
  var BASE = "assets/js/partials/";
  var VER = "20261218a";

  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement("script");
      s.src = src + (src.indexOf("?") === -1 ? "?v=" + VER : "");
      s.async = false;
      s.onload = resolve;
      s.onerror = function () { reject(new Error("Failed to load " + src)); };
      document.head.appendChild(s);
    });
  }

  function assemble() {
    var mount = document.getElementById("appMount");
    var shell = window.HAYEROV_ADMIN_SHELL;
    var panels = window.HAYEROV_ADMIN_PANELS;
    if (!mount || !shell || !panels) return;
    if (document.getElementById("appView")) return;
    mount.innerHTML = shell.beforePanels + panels + shell.afterPanels + shell.modal;
    delete window.HAYEROV_ADMIN_SHELL;
    delete window.HAYEROV_ADMIN_PANELS;
  }

  Promise.all([
    loadScript(BASE + "shell.js"),
    loadScript(BASE + "panels.js")
  ])
    .then(function () {
      assemble();
      return loadScript("assets/js/workspace.js?v=20261224b");
    })
    .catch(function (err) {
      var errEl = document.getElementById("loginError");
      if (errEl) errEl.textContent = "Մուտքի մոդուլները չբեռնվեցին։ Թարմացրեք էջը։";
      console.error(err);
    });
})();
