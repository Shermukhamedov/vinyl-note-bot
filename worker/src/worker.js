import { MINIAPP_HTML } from "./miniapp.js";

const RPM_OPTIONS = [12, 8, 20, 33.3333];
const MAX_INPUT_BYTES = 20 * 1024 * 1024;
const KV_PREFIX = "vinyl:user:";
const KV_TTL_SEC = 60 * 60 * 24 * 30;
const HEX_COLOR_RE = /^#[0-9A-Fa-f]{6}$/;

const AUDIO_MIMES = new Set([
  "audio/mpeg", "audio/mp3", "audio/ogg", "audio/opus", "audio/mp4",
  "audio/x-m4a", "audio/m4a", "audio/aac", "audio/wav", "audio/x-wav",
  "audio/wave", "audio/vnd.wave",
]);
const AUDIO_EXTS = [".mp3", ".ogg", ".oga", ".opus", ".m4a", ".wav"];
const IMAGE_MIMES = new Set(["image/jpeg", "image/jpg", "image/png", "image/webp"]);

const DEFAULT_PREFS = {
  style: "center_label",
  labelScale: 38,
  discColor: "#141418",
  tonearm: true,
  rpm: 12,
  longAudioMode: "trim",
  photoFileId: null,
  photoKind: null,
  photoUpdatedAt: null,
};

function normalizeHexColor(val) {
  if (typeof val !== "string") return DEFAULT_PREFS.discColor;
  const trimmed = val.trim();
  if (HEX_COLOR_RE.test(trimmed)) return trimmed.toUpperCase();
  return DEFAULT_PREFS.discColor;
}

function normalizeLabelScale(raw) {
  if (typeof raw?.labelScale === "number" && Number.isFinite(raw.labelScale)) {
    return Math.max(0, Math.min(100, Math.round(raw.labelScale)));
  }
  return raw?.style === "full_disc" ? 100 : DEFAULT_PREFS.labelScale;
}

function normalizePrefs(raw) {
  if (!raw || typeof raw !== "object") return { ...DEFAULT_PREFS };
  const rpm = typeof raw.rpm === "number" && RPM_OPTIONS.includes(raw.rpm)
    ? raw.rpm
    : DEFAULT_PREFS.rpm;
  const labelScale = normalizeLabelScale(raw);
  const style = labelScale >= 98 ? "full_disc" : "center_label";
  const discColor = normalizeHexColor(raw.discColor);
  const photoFileId = typeof raw.photoFileId === "string" && raw.photoFileId ? raw.photoFileId : null;
  const photoKind = photoFileId
    ? (raw.photoKind === "sticker" ? "sticker" : "photo")
    : null;
  return {
    style,
    labelScale,
    discColor,
    tonearm: typeof raw.tonearm === "boolean" ? raw.tonearm : true,
    rpm,
    longAudioMode: raw.longAudioMode === "split" ? "split" : "trim",
    photoFileId,
    photoKind,
    photoUpdatedAt: typeof raw.photoUpdatedAt === "number" ? raw.photoUpdatedAt : null,
  };
}

function formatStyle(p) {
  if (p.labelScale === 0) return "Pure Disc (0% label)";
  if (p.labelScale >= 98) return "Full Cover (100%)";
  return `Center Label (${p.labelScale}%)`;
}

function formatRpm(rpm) {
  if (rpm === 8) return "8 RPM (Ultra Slow)";
  if (rpm === 12) return "12 RPM (Slow)";
  if (rpm === 20) return "20 RPM (Medium)";
  return "33⅓ RPM (Classic)";
}

function nextRpm(rpm) {
  const idx = RPM_OPTIONS.indexOf(rpm);
  return RPM_OPTIONS[(idx + 1) % RPM_OPTIONS.length] ?? 12;
}

function isSupportedAudio(mime, fileName) {
  if (mime && AUDIO_MIMES.has((mime.toLowerCase().split(";")[0] ?? "").trim())) return true;
  if (fileName) {
    const lower = fileName.toLowerCase();
    return AUDIO_EXTS.some((ext) => lower.endsWith(ext));
  }
  return false;
}

function isSupportedImage(mime) {
  if (!mime) return false;
  return IMAGE_MIMES.has((mime.toLowerCase().split(";")[0] ?? "").trim());
}

function getAppUrl(origin) {
  return origin.replace(/\/+$/, "") + "/app";
}

function buildKeyboard(p, origin) {
  const appUrl = getAppUrl(origin);
  const rows = [
    [
      { text: "🎨 Open", web_app: { url: appUrl } },
    ],
    [
      {
        text: (p.labelScale > 0 && p.labelScale < 98 ? "✅ " : "") + "💿 Center Label",
        callback_data: "style:center_label",
      },
      {
        text: (p.labelScale >= 98 ? "✅ " : "") + "🖼️ Full Disc",
        callback_data: "style:full_disc",
      },
    ],
    [
      { text: "🎚️ Tonearm: " + (p.tonearm ? "ON" : "OFF"), callback_data: "toggle:tonearm" },
      { text: "⚡ " + formatRpm(p.rpm), callback_data: "toggle:rpm" },
    ],
    [
      {
        text: "⏱️ >60s: " + (p.longAudioMode === "split" ? "Split Parts" : "Trim 60s"),
        callback_data: "toggle:long",
      },
    ],
  ];
  if (p.photoFileId) {
    rows.push([{ text: "🗑️ Reset Custom Cover", callback_data: "action:reset_photo" }]);
  }
  return { inline_keyboard: rows };
}

function formatCoverLine(p) {
  if (!p.photoFileId) return "Default vintage vinyl cover";
  return p.photoKind === "sticker" ? "Custom sticker saved" : "Custom photo saved";
}

function formatSummary(p) {
  return [
    "• Label size: " + formatStyle(p),
    "• Disk color: " + p.discColor,
    "• Cover art: " + formatCoverLine(p),
    "• Tonearm overlay: " + (p.tonearm ? "ON" : "OFF"),
    "• Spin speed: " + formatRpm(p.rpm),
    "• Audio > 60s: " + (p.longAudioMode === "split" ? "Split (60s parts)" : "Trim (first 60s)"),
  ].join("\n");
}

async function getPrefs(env, userId) {
  if (env.USER_STATE) {
    const raw = await env.USER_STATE.get(KV_PREFIX + userId, "json");
    return normalizePrefs(raw);
  }
  return { ...DEFAULT_PREFS };
}

async function savePrefs(env, userId, prefs) {
  if (env.USER_STATE) {
    await env.USER_STATE.put(KV_PREFIX + userId, JSON.stringify(prefs), {
      expirationTtl: KV_TTL_SEC,
    });
  }
}

async function tg(token, method, body) {
  const res = await fetch("https://api.telegram.org/bot" + token + "/" + method, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  return res.json();
}

async function verifySecretConstantTime(provided, expected) {
  if (typeof provided !== "string" || typeof expected !== "string" || !expected) {
    return false;
  }
  const enc = new TextEncoder();
  const [a, b] = await Promise.all([
    crypto.subtle.digest("SHA-256", enc.encode(provided)),
    crypto.subtle.digest("SHA-256", enc.encode(expected)),
  ]);
  return crypto.subtle.timingSafeEqual(a, b);
}

async function verifyTelegramInitData(initData, botToken) {
  if (!initData || !botToken) return null;
  const params = new URLSearchParams(initData);
  const providedHash = params.get("hash");
  if (!providedHash) return null;

  const authDate = Number(params.get("auth_date") || 0);
  const nowSec = Math.floor(Date.now() / 1000);
  if (!authDate || Math.abs(nowSec - authDate) > 86400) {
    return null;
  }

  const pairs = [];
  for (const [k, v] of params.entries()) {
    if (k !== "hash") pairs.push(`${k}=${v}`);
  }
  pairs.sort();
  const dataCheckString = pairs.join("\n");

  const enc = new TextEncoder();
  const webAppKey = await crypto.subtle.importKey(
    "raw",
    enc.encode("WebAppData"),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const secretKeyBytes = await crypto.subtle.sign("HMAC", webAppKey, enc.encode(botToken));
  const dataKey = await crypto.subtle.importKey(
    "raw",
    secretKeyBytes,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sigBuf = await crypto.subtle.sign("HMAC", dataKey, enc.encode(dataCheckString));
  const computedHex = Array.from(new Uint8Array(sigBuf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

  const valid = await verifySecretConstantTime(providedHash.toLowerCase(), computedHex);
  if (!valid) return null;

  const userStr = params.get("user");
  if (!userStr) return null;
  try {
    const user = JSON.parse(userStr);
    if (!user || typeof user.id !== "number") return null;
    return user;
  } catch {
    return null;
  }
}

async function ensureChatMenuButton(token, chatId, origin) {
  const menuButton = {
    type: "web_app",
    text: "Open",
    web_app: { url: getAppUrl(origin) },
  };
  await Promise.all([
    tg(token, "setChatMenuButton", { chat_id: chatId, menu_button: menuButton }).catch(() => {}),
    tg(token, "setChatMenuButton", { menu_button: menuButton }).catch(() => {}),
  ]);
}

async function handleUpdate(update, env, ctx, origin) {
  const token = env.TELEGRAM_BOT_TOKEN;

  if (update.callback_query) {
    const cb = update.callback_query;
    const userId = cb.from?.id;
    const data = String(cb.data ?? "");
    if (!userId) return;

    let prefs = await getPrefs(env, userId);
    let toast = "Updated";
    if (data === "style:center_label") {
      prefs = normalizePrefs({ ...prefs, style: "center_label", labelScale: 38 });
      toast = "Label: Center Label (38%)";
    } else if (data === "style:full_disc") {
      prefs = normalizePrefs({ ...prefs, style: "full_disc", labelScale: 100 });
      toast = "Label: Full Cover (100%)";
    } else if (data === "toggle:tonearm") {
      prefs = normalizePrefs({ ...prefs, tonearm: !prefs.tonearm });
      toast = "Tonearm: " + (prefs.tonearm ? "ON" : "OFF");
    } else if (data === "toggle:rpm") {
      prefs = normalizePrefs({ ...prefs, rpm: nextRpm(prefs.rpm) });
      toast = "Speed: " + formatRpm(prefs.rpm);
    } else if (data === "toggle:long") {
      prefs = normalizePrefs({
        ...prefs,
        longAudioMode: prefs.longAudioMode === "trim" ? "split" : "trim",
      });
      toast = prefs.longAudioMode === "split"
        ? "Long audio: Split into 60s parts"
        : "Long audio: Trim to 60s";
    } else if (data === "action:reset_photo") {
      prefs = normalizePrefs({ ...prefs, photoFileId: null, photoKind: null, photoUpdatedAt: null });
      toast = "Cover reset to default vinyl";
    }

    await savePrefs(env, userId, prefs);
    await tg(token, "answerCallbackQuery", { callback_query_id: cb.id, text: toast });
    if (cb.message?.chat?.id && cb.message?.message_id) {
      await tg(token, "editMessageText", {
        chat_id: cb.message.chat.id,
        message_id: cb.message.message_id,
        text:
          "🎛️ Turntable Settings\n\n" +
          formatSummary(prefs) +
          "\n\nTap Open for label size slider (0–100%) & custom disk colors, or send an audio file whenever you're ready!",
        reply_markup: buildKeyboard(prefs, origin),
      }).catch(() => {});
    }
    return;
  }

  const msg = update.message;
  if (!msg) return;
  const userId = msg.from?.id;
  const chatId = msg.chat?.id;
  if (!userId || !chatId) return;

  const text = typeof msg.text === "string" ? msg.text.trim() : "";
  const cmd = text.startsWith("/") ? (text.split(/[\s@]/)[0] ?? "").toLowerCase() : "";

  if (cmd === "/start") {
    ctx.waitUntil(ensureChatMenuButton(token, chatId, origin));
    const prefs = await getPrefs(env, userId);
    await tg(token, "sendMessage", {
      chat_id: chatId,
      text: [
        "🎵 Welcome to Vinyl Note Bot!",
        "",
        "Turn any music track or voice message into a spinning vinyl turntable Video Note.",
        "",
        "How it works:",
        "1. (Optional) Send a photo or static sticker for your vinyl cover art.",
        "2. Tap Open to resize your Center Label (0%–100%) and choose any Disk Color.",
        "3. Send an MP3, OGG (voice note), M4A, or WAV file.",
        "",
        "Current turntable setup:",
        formatSummary(prefs),
      ].join("\n"),
      reply_markup: buildKeyboard(prefs, origin),
    });
    return;
  }

  if (cmd === "/settings" || cmd === "/style") {
    ctx.waitUntil(ensureChatMenuButton(token, chatId, origin));
    const prefs = await getPrefs(env, userId);
    await tg(token, "sendMessage", {
      chat_id: chatId,
      text: "🎛️ Turntable Settings\n\n" + formatSummary(prefs),
      reply_markup: buildKeyboard(prefs, origin),
    });
    return;
  }

  if (cmd === "/reset") {
    const prefs = { ...DEFAULT_PREFS };
    await savePrefs(env, userId, prefs);
    await tg(token, "sendMessage", {
      chat_id: chatId,
      text: "♻️ Reset to default vinyl setup.\n\n" + formatSummary(prefs),
      reply_markup: buildKeyboard(prefs, origin),
    });
    return;
  }

  if (cmd === "/help") {
    await tg(token, "sendMessage", {
      chat_id: chatId,
      text: [
        "💿 Vinyl Note Bot — Help",
        "",
        "Supported cover art:",
        "• Photos & image files (JPG, PNG, WEBP)",
        "• Static stickers (animated/video stickers are not supported)",
        "",
        "Advanced customization (tap Open):",
        "• Center Label Size slider from 0% (pure disc) to 100% (Full Cover)",
        "• Custom Disk Color picker (choose any color)",
        "• Tonearm toggle, spin speed (RPM), and >60s Trim/Split",
        "",
        "Supported audio inputs:",
        "• Voice messages (OGG/Opus)",
        "• Audio files & documents: MP3, OGG, M4A, WAV (max 20 MB)",
        "",
        "Commands: /start · /settings · /style · /reset · /help",
      ].join("\n"),
      reply_markup: buildKeyboard(await getPrefs(env, userId), origin),
    });
    return;
  }

  const saveCoverArt = async (fileId, kind) => {
    const current = await getPrefs(env, userId);
    const updated = normalizePrefs({
      ...current,
      photoFileId: fileId,
      photoKind: kind,
      photoUpdatedAt: Date.now(),
    });
    await savePrefs(env, userId, updated);
    const header = kind === "sticker" ? "🏷️ Sticker cover saved!" : "🖼️ Cover photo saved!";
    await tg(token, "sendMessage", {
      chat_id: chatId,
      text:
        header +
        "\n\nTap Open to adjust label size (0%–100%) or disk color, or send any audio or voice message now:\n\n" +
        formatSummary(updated),
      reply_markup: buildKeyboard(updated, origin),
    });
  };

  // Feature 1: Static stickers as cover art (block animated/video stickers)
  if (msg.sticker) {
    if (msg.sticker.is_animated || msg.sticker.is_video) {
      await tg(token, "sendMessage", {
        chat_id: chatId,
        text: "⚠️ Animated and video stickers are not allowed.\n\nPlease send a static sticker or a regular photo (JPG/PNG/WEBP) instead.",
      });
      return;
    }
    if (msg.sticker.file_id) {
      await saveCoverArt(msg.sticker.file_id, "sticker");
    }
    return;
  }

  if (Array.isArray(msg.photo) && msg.photo.length > 0) {
    const largest = msg.photo[msg.photo.length - 1];
    if (largest?.file_id) await saveCoverArt(largest.file_id, "photo");
    return;
  }

  if (msg.document && isSupportedImage(msg.document.mime_type)) {
    await saveCoverArt(msg.document.file_id, "photo");
    return;
  }

  let audio = null;
  if (msg.voice) {
    audio = {
      fileId: msg.voice.file_id,
      fileSize: msg.voice.file_size,
      fileName: "voice-note.ogg",
      mimeType: msg.voice.mime_type ?? "audio/ogg",
      durationSec: msg.voice.duration,
    };
  } else if (msg.audio) {
    if (!isSupportedAudio(msg.audio.mime_type, msg.audio.file_name)) {
      await tg(token, "sendMessage", {
        chat_id: chatId,
        text: "⚠️ Unsupported audio format. Please send an MP3, OGG, M4A, or WAV file.",
      });
      return;
    }
    audio = {
      fileId: msg.audio.file_id,
      fileSize: msg.audio.file_size,
      fileName: msg.audio.file_name ?? "track.mp3",
      mimeType: msg.audio.mime_type,
      durationSec: msg.audio.duration,
    };
  } else if (msg.document) {
    if (!isSupportedAudio(msg.document.mime_type, msg.document.file_name)) {
      await tg(token, "sendMessage", {
        chat_id: chatId,
        text: "Unsupported file type. Send an audio file (MP3, OGG, M4A, WAV), a voice message, a static sticker, or a cover photo (JPG/PNG/WEBP).",
      });
      return;
    }
    audio = {
      fileId: msg.document.file_id,
      fileSize: msg.document.file_size,
      fileName: msg.document.file_name ?? "audio-file.mp3",
      mimeType: msg.document.mime_type,
    };
  }

  if (!audio) return;
  if (audio.fileSize !== undefined && audio.fileSize > MAX_INPUT_BYTES) {
    await tg(token, "sendMessage", {
      chat_id: chatId,
      text: "⚠️ That file is larger than 20 MB (Telegram Bot API limit). Please send a smaller clip.",
    });
    return;
  }

  const prefs = await getPrefs(env, userId);
  const statusRes = await tg(token, "sendMessage", {
    chat_id: chatId,
    text:
      "🎧 Pressing your vinyl (" +
      formatStyle(prefs) +
      " · " +
      prefs.discColor +
      " · " +
      formatRpm(prefs.rpm) +
      (prefs.tonearm ? " · Tonearm ON" : "") +
      ")...",
  });
  const statusMessageId = statusRes.result?.message_id;

  const jobId = crypto.randomUUID();
  const payload = {
    jobId,
    chatId,
    replyToMessageId: msg.message_id,
    statusMessageId,
    workerBaseUrl: origin.replace(/\/+$/, ""),
    audioFileId: audio.fileId,
    audioFileName: audio.fileName,
    audioMimeType: audio.mimeType,
    audioDurationHintSec: audio.durationSec,
    photoFileId: prefs.photoFileId,
    photoKind: prefs.photoKind,
    preferences: {
      style: prefs.style,
      labelScale: prefs.labelScale,
      discColor: prefs.discColor,
      tonearm: prefs.tonearm,
      rpm: prefs.rpm,
      longAudioMode: prefs.longAudioMode,
    },
  };

  const renderUrl = env.RENDER_SERVICE_URL.replace(/\/+$/, "");
  const headers = { "content-type": "application/json" };
  if (env.RENDER_SHARED_SECRET) {
    headers.authorization = "Bearer " + env.RENDER_SHARED_SECRET;
  }

  ctx.waitUntil(
    fetch(renderUrl + "/render", {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
    })
      .then(async (res) => {
        if (!res.ok) throw new Error("HTTP " + res.status + ": " + (await res.text()));
      })
      .catch(async (err) => {
        const reason = err instanceof Error ? err.message : String(err);
        console.error(JSON.stringify({ event: "render_dispatch_failed", jobId, reason }));
        if (statusMessageId) {
          await tg(token, "editMessageText", {
            chat_id: chatId,
            message_id: statusMessageId,
            text: "⚠️ Render service unavailable right now.\nDetails: " + reason,
          }).catch(() => {});
        }
      })
  );
}

async function authorizeInternal(request, env) {
  if (!env.RENDER_SHARED_SECRET) return false;
  const auth = request.headers.get("authorization") || "";
  if (!auth.startsWith("Bearer ")) return false;
  const provided = auth.slice(7);
  return verifySecretConstantTime(provided, env.RENDER_SHARED_SECRET);
}

const ALLOWED_INTERNAL_TG_METHODS = new Set([
  "sendVideoNote",
  "sendMessage",
  "editMessageText",
  "deleteMessage",
  "sendChatAction",
  "setChatMenuButton",
  "getWebhookInfo",
  "getMe",
]);

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const origin = url.origin;

    try {
      // Health check
      if (request.method === "GET" && url.pathname === "/health") {
        return Response.json({
          ok: true,
          service: "vinyl-note-worker",
          storage: env.USER_STATE ? "cloudflare-kv" : "none",
          rendererConfigured: Boolean(env.RENDER_SERVICE_URL),
          features: ["static_stickers", "miniapp_open", "label_scale_0_100", "custom_disc_color"],
        });
      }

      // Telegram Mini App UI ("Open")
      if ((request.method === "GET" || request.method === "HEAD") && (url.pathname === "/app" || url.pathname === "/")) {
        return new Response(request.method === "HEAD" ? null : MINIAPP_HTML, {
          status: 200,
          headers: {
            "content-type": "text/html; charset=utf-8",
            "cache-control": "no-store",
            "x-content-type-options": "nosniff",
          },
        });
      }

      // Mini App API: Get user preferences
      if (request.method === "GET" && url.pathname === "/api/prefs") {
        const initData = request.headers.get("x-telegram-init-data") || "";
        const user = await verifyTelegramInitData(initData, env.TELEGRAM_BOT_TOKEN);
        if (!user) return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });
        const prefs = await getPrefs(env, user.id);
        return Response.json({ ok: true, prefs });
      }

      // Mini App API: Save user preferences
      if (request.method === "POST" && url.pathname === "/api/prefs") {
        const initData = request.headers.get("x-telegram-init-data") || "";
        const user = await verifyTelegramInitData(initData, env.TELEGRAM_BOT_TOKEN);
        if (!user) return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });
        const body = await request.json().catch(() => null);
        if (!body || typeof body !== "object") {
          return Response.json({ ok: false, error: "Invalid JSON body" }, { status: 400 });
        }
        const current = await getPrefs(env, user.id);
        const updated = normalizePrefs({
          ...current,
          labelScale: typeof body.labelScale === "number" ? body.labelScale : current.labelScale,
          discColor: typeof body.discColor === "string" ? body.discColor : current.discColor,
          tonearm: typeof body.tonearm === "boolean" ? body.tonearm : current.tonearm,
          rpm: typeof body.rpm === "number" ? body.rpm : current.rpm,
          longAudioMode: typeof body.longAudioMode === "string" ? body.longAudioMode : current.longAudioMode,
        });
        await savePrefs(env, user.id, updated);
        return Response.json({ ok: true, prefs: updated });
      }

      // Mini App API: Stream user's saved cover image/sticker for live preview
      if (request.method === "GET" && url.pathname === "/api/cover") {
        const initData = request.headers.get("x-telegram-init-data") || "";
        const user = await verifyTelegramInitData(initData, env.TELEGRAM_BOT_TOKEN);
        if (!user) return new Response("Unauthorized", { status: 401 });
        const prefs = await getPrefs(env, user.id);
        if (!prefs.photoFileId) return new Response("Not Found", { status: 404 });

        const info = await tg(env.TELEGRAM_BOT_TOKEN, "getFile", { file_id: prefs.photoFileId });
        const filePath = info?.result?.file_path;
        if (!filePath) return new Response("Not Found", { status: 404 });

        const fileRes = await fetch(
          `https://api.telegram.org/file/bot${env.TELEGRAM_BOT_TOKEN}/${filePath}`
        );
        if (!fileRes.ok) return new Response("Upstream Error", { status: 502 });

        let contentType = fileRes.headers.get("content-type") || "application/octet-stream";
        if (filePath.endsWith(".webp")) contentType = "image/webp";
        else if (filePath.endsWith(".png")) contentType = "image/png";
        else if (filePath.endsWith(".jpg") || filePath.endsWith(".jpeg")) contentType = "image/jpeg";

        return new Response(fileRes.body, {
          status: 200,
          headers: {
            "content-type": contentType,
            "cache-control": "private, max-age=300",
          },
        });
      }

      // Internal authenticated Telegram setup (registers webhook + Open menu button)
      if (request.method === "POST" && url.pathname === "/internal/setup-telegram") {
        if (!(await authorizeInternal(request, env))) {
          return new Response("Forbidden", { status: 403 });
        }
        const webhookUrl = origin.replace(/\/+$/, "") + "/webhook";
        const appUrl = getAppUrl(origin);
        const webhookBody = {
          url: webhookUrl,
          allowed_updates: ["message", "callback_query"],
        };
        if (env.WEBHOOK_SECRET_TOKEN) {
          webhookBody.secret_token = env.WEBHOOK_SECRET_TOKEN;
        }
        const [me, setWh, setMenu] = await Promise.all([
          tg(env.TELEGRAM_BOT_TOKEN, "getMe", {}),
          tg(env.TELEGRAM_BOT_TOKEN, "setWebhook", webhookBody),
          tg(env.TELEGRAM_BOT_TOKEN, "setChatMenuButton", {
            menu_button: { type: "web_app", text: "Open", web_app: { url: appUrl } },
          }),
        ]);
        const whInfo = await tg(env.TELEGRAM_BOT_TOKEN, "getWebhookInfo", {});
        return Response.json({
          ok: Boolean(setWh?.ok),
          bot: me?.result ? { id: me.result.id, username: me.result.username, first_name: me.result.first_name } : me,
          setWebhook: setWh,
          setChatMenuButton: setMenu,
          webhookInfo: whInfo?.result
            ? {
                url: whInfo.result.url,
                pending_update_count: whInfo.result.pending_update_count,
                last_error_message: whInfo.result.last_error_message || null,
              }
            : whInfo,
        });
      }

      // Internal authenticated file download relay for Renderer service
      if (request.method === "GET" && url.pathname.startsWith("/internal/file/")) {
        if (!(await authorizeInternal(request, env))) {
          return new Response("Forbidden", { status: 403 });
        }
        const fileId = decodeURIComponent(url.pathname.slice("/internal/file/".length));
        if (!fileId) return new Response("Bad Request", { status: 400 });

        const info = await tg(env.TELEGRAM_BOT_TOKEN, "getFile", { file_id: fileId });
        const filePath = info?.result?.file_path;
        if (!filePath) {
          return Response.json({ ok: false, error: "Telegram getFile failed", info }, { status: 404 });
        }
        const fileRes = await fetch(
          `https://api.telegram.org/file/bot${env.TELEGRAM_BOT_TOKEN}/${filePath}`
        );
        if (!fileRes.ok) return new Response("Upstream Error", { status: 502 });

        return new Response(fileRes.body, {
          status: 200,
          headers: {
            "content-type": fileRes.headers.get("content-type") || "application/octet-stream",
            "x-telegram-file-path": filePath,
          },
        });
      }

      // Internal authenticated Telegram Bot API relay for Renderer service (streams multipart video notes)
      if (request.method === "POST" && url.pathname.startsWith("/internal/tg/")) {
        if (!(await authorizeInternal(request, env))) {
          return new Response("Forbidden", { status: 403 });
        }
        const method = url.pathname.slice("/internal/tg/".length);
        if (!ALLOWED_INTERNAL_TG_METHODS.has(method)) {
          return Response.json({ ok: false, error: "Method not allowed" }, { status: 403 });
        }
        const forwardHeaders = new Headers();
        const ct = request.headers.get("content-type");
        if (ct) forwardHeaders.set("content-type", ct);

        const tgRes = await fetch(
          `https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/${method}`,
          {
            method: "POST",
            headers: forwardHeaders,
            body: request.body,
          }
        );
        return new Response(tgRes.body, {
          status: tgRes.status,
          headers: {
            "content-type": tgRes.headers.get("content-type") || "application/json",
          },
        });
      }

      // Telegram Webhook
      if (request.method === "POST" && url.pathname === "/webhook") {
        if (!env.TELEGRAM_BOT_TOKEN || !env.RENDER_SERVICE_URL) {
          return Response.json({ ok: false, error: "Worker not fully configured" }, { status: 500 });
        }
        if (env.WEBHOOK_SECRET_TOKEN) {
          const provided = request.headers.get("x-telegram-bot-api-secret-token") || "";
          const ok = await verifySecretConstantTime(provided, env.WEBHOOK_SECRET_TOKEN);
          if (!ok) return new Response("Forbidden", { status: 403 });
        }
        const update = await request.json().catch(() => null);
        if (!update) return new Response("Bad Request", { status: 400 });
        await handleUpdate(update, env, ctx, origin);
        return new Response("OK", { status: 200 });
      }

      return new Response("Not Found", { status: 404 });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.error(JSON.stringify({ event: "unhandled_error", path: url.pathname, message }));
      return Response.json({ ok: false, error: "Internal server error" }, { status: 500 });
    }
  },

  async scheduled(event, env, ctx) {
    if (!env.RENDER_SERVICE_URL) return;
    const renderUrl = env.RENDER_SERVICE_URL.replace(/\/+$/, "");
    ctx.waitUntil(
      fetch(renderUrl + "/health", { method: "GET" })
        .then((res) => {
          console.log(JSON.stringify({ event: "renderer_keepalive", status: res.status }));
        })
        .catch((err) => {
          console.error(JSON.stringify({ event: "renderer_keepalive_failed", error: String(err) }));
        })
    );
  },
};
