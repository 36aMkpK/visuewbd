/**
 * Hayerov TV — Հիմնական կարգավորումներ և Base64 մշակում
 */
window.HAYEROV_CONFIG = Object.freeze({
  siteName: "KINOKA",
  domain: (typeof window !== "undefined" && window.location && window.location.origin && window.location.origin !== "null") ? window.location.origin : "",
  defaultLang: "hy",
  redirectDelayMs: 2100,
  dayStartHour: 6,
  nightStartHour: 18,
  linksB64: {
    telegramChannel: "aHR0cHM6Ly90Lm1lL2hkYWxpcW5lcg==",
    supportBot: "aHR0cHM6Ly90Lm1lL21uZ3JodGJvdA==",
    adsBot: "aHR0cHM6Ly90Lm1lL2FkbW5ncmJvdA==",
    email: "aGF5ZXJvdnR2QGluYm94LnJ1"
  }
});

window.HayerovCodec = {
  decode(b64) {
    if (!b64 || typeof b64 !== "string") return "";
    try {
      const bin = atob(b64.trim());
      const bytes = Uint8Array.from(bin, c => c.charCodeAt(0));
      return new TextDecoder("utf-8").decode(bytes);
    } catch {
      return "";
    }
  },
  decodeJSON(b64) {
    const txt = this.decode(b64);
    if (!txt) return null;
    try {
      return JSON.parse(txt);
    } catch {
      return null;
    }
  },
  encode(str) {
    if (!str || typeof str !== "string") return "";
    try {
      const bytes = new TextEncoder().encode(str);
      let bin = "";
      bytes.forEach(b => { bin += String.fromCharCode(b); });
      return btoa(bin);
    } catch {
      return "";
    }
  }
};
