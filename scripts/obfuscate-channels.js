#!/usr/bin/env node
/**
 * KINO KA — TV Channel Stream XOR + Base64 Vault Encoder
 *
 * Reads data/channels.js (supports window.HAYEROV_CHANNELS and window.HAYEROV_CHANNELS_B64),
 * encodes each channel's live stream URL with a random per-channel XOR key + Base64,
 * writes encoded entries to data/tv-vault.js (window.KINOKA_TV_VAULT),
 * and strips plaintext stream URLs from data/channels.js.
 *
 * Usage:
 *   node scripts/obfuscate-channels.js
 *   node scripts/obfuscate-channels.js --keep-plain   (creates tv-vault.js without clearing channels.js)
 */
"use strict";

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const vm = require("vm");

const ROOT = process.cwd();
const CHANNELS_PATH = path.join(ROOT, "data", "channels.js");
const VAULT_PATH = path.join(ROOT, "data", "tv-vault.js");
const KEEP_PLAIN = process.argv.includes("--keep-plain");

function b64DecodeUtf8(str) {
  if (!str || typeof str !== "string") return "";
  try {
    return Buffer.from(str.replace(/\s+/g, ""), "base64").toString("utf8");
  } catch {
    return "";
  }
}

function b64EncodeUtf8(str) {
  return Buffer.from(String(str), "utf8").toString("base64");
}

function encodeXorB64(plainUrl) {
  const data = Buffer.from(String(plainUrl), "utf8");
  const keyLen = 16 + (crypto.randomBytes(1)[0] % 17); // 16..32 random bytes per channel
  const key = crypto.randomBytes(keyLen);
  const out = Buffer.alloc(data.length);
  for (let i = 0; i < data.length; i++) {
    out[i] = data[i] ^ key[i % key.length];
  }
  return {
    k: key.toString("base64"),
    d: out.toString("base64"),
  };
}

function loadJsWindowVar(filePath) {
  if (!fs.existsSync(filePath)) return null;
  const code = fs.readFileSync(filePath, "utf8");
  const sandbox = { window: {} };
  vm.runInNewContext(code, sandbox, { filename: filePath });
  return sandbox.window;
}

function decodeStreamParts(parts) {
  if (!parts || !Array.isArray(parts.chunks) || !Array.isArray(parts.order)) return "";
  try {
    const out = new Array(parts.chunks.length);
    for (let i = 0; i < parts.order.length; i++) out[i] = parts.chunks[parts.order[i]] || "";
    return b64DecodeUtf8(out.join(""));
  } catch {
    return "";
  }
}

function main() {
  if (!fs.existsSync(CHANNELS_PATH)) {
    console.error("ERROR: data/channels.js not found at " + CHANNELS_PATH);
    process.exit(1);
  }

  const win = loadJsWindowVar(CHANNELS_PATH);
  let channels = [];
  let isB64Format = false;

  if (win && Array.isArray(win.HAYEROV_CHANNELS) && win.HAYEROV_CHANNELS.length) {
    channels = win.HAYEROV_CHANNELS;
    isB64Format = false;
  } else if (win && typeof win.HAYEROV_CHANNELS_B64 === "string" && win.HAYEROV_CHANNELS_B64.trim()) {
    try {
      const parsed = JSON.parse(b64DecodeUtf8(win.HAYEROV_CHANNELS_B64));
      if (Array.isArray(parsed)) channels = parsed;
      isB64Format = true;
    } catch (err) {
      console.error("ERROR: Could not parse HAYEROV_CHANNELS_B64:", err.message);
      process.exit(1);
    }
  } else {
    console.error("ERROR: No channels array found in data/channels.js");
    process.exit(1);
  }

  // Load existing vault so repeated runs are idempotent
  const existingWin = loadJsWindowVar(VAULT_PATH);
  const existingVault =
    existingWin && existingWin.KINOKA_TV_VAULT && typeof existingWin.KINOKA_TV_VAULT === "object"
      ? existingWin.KINOKA_TV_VAULT
      : {};

  const nextVault = {};
  let encodedCount = 0;
  let keptVaultCount = 0;
  let missingCount = 0;

  const updatedChannels = channels.map((ch, idx) => {
    if (!ch || typeof ch !== "object") return ch;
    const copy = Object.assign({}, ch);
    const slug = String(copy.slug || (copy.id != null ? copy.id : idx));

    const plain =
      (typeof copy.streamUrl === "string" && copy.streamUrl.trim()) ||
      (typeof copy.hlsUrl === "string" && copy.hlsUrl.trim()) ||
      (typeof copy.url === "string" && copy.url.trim()) ||
      (typeof copy.streamB64 === "string" && b64DecodeUtf8(copy.streamB64).trim()) ||
      decodeStreamParts(copy.streamParts).trim() ||
      "";

    if (plain) {
      nextVault[slug] = encodeXorB64(plain);
      encodedCount++;
      if (!KEEP_PLAIN) {
        copy.streamUrl = "";
        delete copy.hlsUrl;
        delete copy.url;
        delete copy.streamB64;
        delete copy.streamParts;
        copy.streamVault = true;
      }
    } else if (existingVault[slug]) {
      nextVault[slug] = existingVault[slug];
      keptVaultCount++;
      if (!KEEP_PLAIN) copy.streamVault = true;
    } else {
      missingCount++;
    }
    return copy;
  });

  // Write data/tv-vault.js
  const vaultJs =
    "/* KINO KA — Encoded TV Stream Vault (XOR + Base64) */\n" +
    "window.KINOKA_TV_VAULT = " +
    JSON.stringify(nextVault, null, 2) +
    ";\n";
  fs.writeFileSync(VAULT_PATH, vaultJs, "utf8");

  // Rewrite data/channels.js without plaintext URLs (unless --keep-plain)
  if (!KEEP_PLAIN) {
    let outChannelsJs;
    if (isB64Format) {
      const encoded = b64EncodeUtf8(JSON.stringify(updatedChannels));
      outChannelsJs =
        "/* KINO KA — TV Channels (stream URLs moved to data/tv-vault.js) */\n" +
        'window.HAYEROV_CHANNELS_B64 = "' +
        encoded +
        '";\n';
    } else {
      outChannelsJs =
        "/* KINO KA — TV Channels (stream URLs moved to data/tv-vault.js) */\n" +
        "window.HAYEROV_CHANNELS = " +
        JSON.stringify(updatedChannels, null, 2) +
        ";\n";
    }
    fs.writeFileSync(CHANNELS_PATH, outChannelsJs, "utf8");
  }

  console.log(
    `Done! Encoded: ${encodedCount}, Kept existing vault: ${keptVaultCount}, No URL: ${missingCount}` +
      (KEEP_PLAIN ? " (--keep-plain: data/channels.js unchanged)" : " (plaintext removed from data/channels.js)")
  );
  console.log(`Vault written: ${VAULT_PATH}`);
}

main();
