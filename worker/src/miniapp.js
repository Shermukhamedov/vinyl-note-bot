// Telegram Mini App HTML for Vinyl Note Bot advanced customization
export const MINIAPP_HTML = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
  <title>Vinyl Studio — Customization</title>
  <script src="https://telegram.org/js/telegram-web-app.js"></script>
  <style>
    :root {
      color-scheme: light dark;
      --bg: var(--tg-theme-bg-color, #0f1115);
      --surface: var(--tg-theme-secondary-bg-color, #181c24);
      --text: var(--tg-theme-text-color, #f4f6fa);
      --muted: var(--tg-theme-hint-color, #9aa4b2);
      --accent: var(--tg-theme-button-color, #3b82f6);
      --accent-text: var(--tg-theme-button-text-color, #ffffff);
      --border: color-mix(in oklab, var(--text) 14%, transparent);
      --track: color-mix(in oklab, var(--text) 24%, transparent);
      --radius: 16px;
    }

    @media (prefers-color-scheme: light) {
      :root {
        --bg: var(--tg-theme-bg-color, #f3f5f9);
        --surface: var(--tg-theme-secondary-bg-color, #ffffff);
        --text: var(--tg-theme-text-color, #111827);
        --muted: var(--tg-theme-hint-color, #5b6472);
        --accent: var(--tg-theme-button-color, #2563eb);
        --accent-text: var(--tg-theme-button-text-color, #ffffff);
      }
    }

    * { box-sizing: border-box; }

    body {
      margin: 0;
      padding: 16px 16px calc(28px + env(safe-area-inset-bottom, 0px));
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, sans-serif;
      background: var(--bg);
      color: var(--text);
      -webkit-font-smoothing: antialiased;
    }

    .app {
      max-width: 480px;
      margin: 0 auto;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }

    .header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }

    .title {
      margin: 0;
      font-size: 1.2rem;
      font-weight: 700;
      letter-spacing: -0.01em;
    }

    .badge {
      font-size: 0.78rem;
      font-weight: 600;
      padding: 4px 10px;
      border-radius: 999px;
      background: var(--surface);
      border: 1px solid var(--border);
      color: var(--muted);
    }

    .card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: var(--radius);
      padding: 16px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .preview-card {
      align-items: center;
      padding: 20px 16px 16px;
      gap: 10px;
    }

    .canvas-wrap {
      width: 224px;
      height: 224px;
      border-radius: 50%;
      overflow: hidden;
      box-shadow: 0 14px 36px rgba(0, 0, 0, 0.35);
      border: 2px solid var(--border);
      background: #0d0f14;
      position: relative;
    }

    canvas#preview {
      width: 100%;
      height: 100%;
      display: block;
    }

    .preview-caption {
      font-size: 0.82rem;
      color: var(--muted);
      text-align: center;
    }

    .section-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }

    .section-label {
      font-size: 0.94rem;
      font-weight: 600;
    }

    .value-pill {
      font-size: 0.82rem;
      font-weight: 700;
      color: var(--accent);
      background: color-mix(in oklab, var(--accent) 14%, transparent);
      padding: 3px 10px;
      border-radius: 999px;
      font-variant-numeric: tabular-nums;
    }

    /* Volume-style range slider (Modern Web Guidance compliant) */
    input[type="range"].volume-slider {
      --slider-track-size: 0.55rem;
      --slider-thumb-size: 1.45rem;
      --slider-track-radius: 999px;
      --slider-thumb-radius: 50%;
      --slider-track-color: var(--track);
      --slider-fill-color: var(--accent);
      --slider-thumb-color: var(--accent-text);
      --slider-direction: to right;

      --attr-min: 0;
      --attr-max: 100;
      --control-value: 38;
      --slider-progress: calc(
        progress(var(--control-value), var(--attr-min), var(--attr-max)) * 100%
      );

      appearance: none;
      -webkit-appearance: none;
      inline-size: 100%;
      block-size: 2.75rem;
      margin: 0;
      padding: 0;
      border: 0;
      border-radius: 0;
      background: transparent;
      cursor: pointer;
      touch-action: manipulation;
    }

    @supports not (opacity: progress(1, 0, 100)) {
      input[type="range"].volume-slider {
        --slider-progress: calc(
          (var(--control-value) - var(--attr-min)) /
          (var(--attr-max) - var(--attr-min)) * 100%
        );
      }
    }

    input[type="range"].volume-slider::-webkit-slider-runnable-track {
      block-size: var(--slider-track-size);
      border: 0;
      border-radius: var(--slider-track-radius);
      background: linear-gradient(
        var(--slider-direction),
        var(--slider-fill-color) var(--slider-progress),
        var(--slider-track-color) var(--slider-progress)
      );
    }

    input[type="range"].volume-slider::-webkit-slider-thumb {
      -webkit-appearance: none;
      appearance: none;
      inline-size: var(--slider-thumb-size);
      block-size: var(--slider-thumb-size);
      margin-block-start: calc(
        (var(--slider-track-size) - var(--slider-thumb-size)) / 2
      );
      border: 2px solid var(--slider-fill-color);
      border-radius: var(--slider-thumb-radius);
      background: var(--slider-thumb-color);
      box-shadow: 0 2px 8px rgba(0, 0, 0, 0.28);
    }

    input[type="range"].volume-slider::-moz-range-track {
      block-size: var(--slider-track-size);
      border: 0;
      border-radius: var(--slider-track-radius);
      background: var(--slider-track-color);
    }

    input[type="range"].volume-slider::-moz-range-progress {
      block-size: var(--slider-track-size);
      border-radius: var(--slider-track-radius);
      background: var(--slider-fill-color);
    }

    input[type="range"].volume-slider::-moz-range-thumb {
      inline-size: var(--slider-thumb-size);
      block-size: var(--slider-thumb-size);
      border: 2px solid var(--slider-fill-color);
      border-radius: var(--slider-thumb-radius);
      background: var(--slider-thumb-color);
      box-shadow: 0 2px 8px rgba(0, 0, 0, 0.28);
    }

    input[type="range"].volume-slider:focus-visible {
      outline: 2px solid var(--accent);
      outline-offset: 4px;
    }

    .slider-scale-labels {
      display: flex;
      justify-content: space-between;
      font-size: 0.74rem;
      color: var(--muted);
      margin-top: -8px;
    }

    .preset-row {
      display: grid;
      grid-template-columns: repeat(5, 1fr);
      gap: 6px;
    }

    .chip-btn {
      appearance: none;
      border: 1px solid var(--border);
      background: transparent;
      color: var(--text);
      font-size: 0.78rem;
      font-weight: 600;
      padding: 7px 4px;
      border-radius: 10px;
      cursor: pointer;
      transition: background 120ms ease, border-color 120ms ease;
    }

    .chip-btn[aria-pressed="true"] {
      background: var(--accent);
      color: var(--accent-text);
      border-color: var(--accent);
    }

    .chip-btn:focus-visible {
      outline: 2px solid var(--accent);
      outline-offset: 2px;
    }

    /* Color swatches + custom color wheel */
    .swatch-grid {
      display: grid;
      grid-template-columns: repeat(5, 1fr);
      gap: 10px;
    }

    .swatch {
      forced-color-adjust: none;
      appearance: none;
      height: 40px;
      border-radius: 12px;
      border: 2px solid var(--border);
      background: var(--swatch-color);
      cursor: pointer;
      display: grid;
      place-items: center;
      font-size: 0.9rem;
      font-weight: 800;
      position: relative;
      transition: transform 120ms ease, border-color 120ms ease;
    }

    .swatch:active {
      transform: scale(0.95);
    }

    .swatch[aria-pressed="true"] {
      border-color: var(--accent);
      outline: 2px solid var(--accent);
      outline-offset: 2px;
    }

    .swatch:focus-visible {
      outline: 2px solid var(--accent);
      outline-offset: 3px;
    }

    .custom-color-row {
      display: flex;
      align-items: center;
      gap: 10px;
      padding-top: 4px;
    }

    .color-picker-wrap {
      display: flex;
      align-items: center;
      gap: 10px;
      flex: 1;
      padding: 8px 12px;
      border-radius: 12px;
      border: 1px solid var(--border);
      background: color-mix(in oklab, var(--bg) 55%, var(--surface));
      cursor: pointer;
    }

    input[type="color"]#disc-color-picker {
      forced-color-adjust: none;
      width: 34px;
      height: 34px;
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 0;
      background: transparent;
      cursor: pointer;
      flex-shrink: 0;
    }

    .color-picker-meta {
      display: flex;
      flex-direction: column;
      gap: 1px;
      font-size: 0.84rem;
    }

    .color-picker-meta small {
      color: var(--muted);
      font-size: 0.74rem;
    }

    input[type="text"]#disc-color-hex {
      width: 96px;
      padding: 10px 10px;
      border-radius: 12px;
      border: 1px solid var(--border);
      background: color-mix(in oklab, var(--bg) 55%, var(--surface));
      color: var(--text);
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 0.88rem;
      font-weight: 600;
      text-transform: uppercase;
      text-align: center;
    }

    input[type="text"]#disc-color-hex:focus-visible {
      outline: 2px solid var(--accent);
      outline-offset: 2px;
    }

    /* Extra turntable controls */
    .setting-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }

    .setting-row + .setting-row {
      padding-top: 10px;
      border-top: 1px solid var(--border);
    }

    .setting-desc {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }

    .setting-desc span {
      font-size: 0.9rem;
      font-weight: 600;
    }

    .setting-desc small {
      font-size: 0.76rem;
      color: var(--muted);
    }

    /* Accessible switch with fallback for Chromium/WebView */
    input[type="checkbox"].toggle-switch {
      appearance: none;
      -webkit-appearance: none;
      width: 48px;
      height: 28px;
      border-radius: 999px;
      background: var(--track);
      border: 1px solid var(--border);
      position: relative;
      cursor: pointer;
      flex-shrink: 0;
      transition: background 150ms ease;
    }

    input[type="checkbox"].toggle-switch::after {
      content: "";
      position: absolute;
      top: 2px;
      left: 2px;
      width: 22px;
      height: 22px;
      border-radius: 50%;
      background: #ffffff;
      box-shadow: 0 1px 4px rgba(0, 0, 0, 0.35);
      transition: transform 150ms ease;
    }

    input[type="checkbox"].toggle-switch:checked {
      background: var(--accent);
      border-color: var(--accent);
    }

    input[type="checkbox"].toggle-switch:checked::after {
      transform: translateX(20px);
    }

    input[type="checkbox"].toggle-switch:focus-visible {
      outline: 2px solid var(--accent);
      outline-offset: 3px;
    }

    .segmented {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 6px;
      width: 100%;
    }

    .segmented-2 {
      grid-template-columns: repeat(2, 1fr);
    }

    .save-btn {
      appearance: none;
      width: 100%;
      border: 0;
      border-radius: 14px;
      padding: 14px 16px;
      font-size: 0.98rem;
      font-weight: 700;
      background: var(--accent);
      color: var(--accent-text);
      cursor: pointer;
      transition: opacity 120ms ease;
    }

    .save-btn:disabled {
      opacity: 0.55;
      cursor: wait;
    }

    .status-banner {
      display: none;
      align-items: center;
      gap: 8px;
      padding: 10px 12px;
      border-radius: 12px;
      font-size: 0.84rem;
      font-weight: 600;
      border: 1px solid var(--border);
      background: var(--surface);
    }

    .status-banner.visible { display: flex; }

    @media (forced-colors: active) {
      .card, .chip-btn, .save-btn { border: 1px solid CanvasText; }
      .chip-btn[aria-pressed="true"] { border: 2px solid Highlight; }
    }
  </style>
</head>
<body>
  <main class="app">
    <div class="header">
      <h1 class="title">🎛️ Vinyl Studio</h1>
      <span class="badge" id="cover-badge">Default cover</span>
    </div>

    <section class="card preview-card" aria-label="Live Vinyl Preview">
      <div class="canvas-wrap">
        <canvas id="preview" width="448" height="448"></canvas>
      </div>
      <div class="preview-caption" id="preview-caption">
        Center Label 38% · Black Vinyl · 12 RPM
      </div>
    </section>

    <section class="card" aria-label="Center Label Size">
      <div class="section-head">
        <label class="section-label" for="label-scale">Center Label Size</label>
        <span class="value-pill" id="label-scale-readout">38%</span>
      </div>
      <input
        type="range"
        id="label-scale"
        class="volume-slider"
        min="0"
        max="100"
        step="1"
        value="38"
        aria-valuetext="38 percent"
      />
      <div class="slider-scale-labels" aria-hidden="true">
        <span>0% Pure Disc</span>
        <span>38% Classic</span>
        <span>100% Full Cover</span>
      </div>
      <div class="preset-row" role="group" aria-label="Label size presets">
        <button type="button" class="chip-btn" data-scale="0" aria-pressed="false">0%</button>
        <button type="button" class="chip-btn" data-scale="25" aria-pressed="false">25%</button>
        <button type="button" class="chip-btn" data-scale="38" aria-pressed="true">38%</button>
        <button type="button" class="chip-btn" data-scale="65" aria-pressed="false">65%</button>
        <button type="button" class="chip-btn" data-scale="100" aria-pressed="false">100%</button>
      </div>
    </section>

    <section class="card" aria-label="Vinyl Disc Color">
      <div class="section-head">
        <span class="section-label">Disk Color</span>
        <span class="value-pill" id="disc-color-readout">#141418</span>
      </div>
      <div class="swatch-grid" id="swatch-grid" role="group" aria-label="Preset disk colors"></div>
      <div class="custom-color-row">
        <label class="color-picker-wrap" for="disc-color-picker">
          <input type="color" id="disc-color-picker" value="#141418" aria-label="Pick any custom disk color" />
          <div class="color-picker-meta">
            <strong>Custom Color</strong>
            <small>Pick any color you like</small>
          </div>
        </label>
        <input
          type="text"
          id="disc-color-hex"
          value="#141418"
          maxlength="7"
          spellcheck="false"
          aria-label="Hex color code"
        />
      </div>
    </section>

    <section class="card" aria-label="Turntable Options">
      <div class="setting-row">
        <div class="setting-desc">
          <span>Tonearm Overlay</span>
          <small>Show metallic turntable arm on video note</small>
        </div>
        <input type="checkbox" id="tonearm-toggle" class="toggle-switch" switch checked aria-label="Tonearm overlay" />
      </div>

      <div class="setting-row" style="flex-direction: column; align-items: stretch;">
        <div class="section-head">
          <span class="section-label" style="font-size: 0.9rem;">Spin Speed</span>
          <span class="badge" id="rpm-readout">12 RPM</span>
        </div>
        <div class="segmented" role="group" aria-label="Spin speed">
          <button type="button" class="chip-btn" data-rpm="8" aria-pressed="false">8 RPM</button>
          <button type="button" class="chip-btn" data-rpm="12" aria-pressed="true">12 RPM</button>
          <button type="button" class="chip-btn" data-rpm="20" aria-pressed="false">20 RPM</button>
          <button type="button" class="chip-btn" data-rpm="33.3333" aria-pressed="false">33⅓</button>
        </div>
      </div>

      <div class="setting-row" style="flex-direction: column; align-items: stretch;">
        <div class="section-head">
          <span class="section-label" style="font-size: 0.9rem;">Audio Longer Than 60s</span>
        </div>
        <div class="segmented segmented-2" role="group" aria-label="Long audio behavior">
          <button type="button" class="chip-btn" data-long="trim" aria-pressed="true">✂️ Trim to 60s</button>
          <button type="button" class="chip-btn" data-long="split" aria-pressed="false">📑 Split Parts</button>
        </div>
      </div>
    </section>

    <div class="status-banner" id="status-banner" role="status" aria-live="polite"></div>

    <button type="button" class="save-btn" id="save-btn">Save Customization</button>
  </main>

  <script>
    const tg = window.Telegram && window.Telegram.WebApp ? window.Telegram.WebApp : null;
    if (tg) {
      tg.ready();
      tg.expand();
    }

    const SWATCHES = [
      { name: "Classic Black", hex: "#141418" },
      { name: "Crimson Red",   hex: "#B91C1C" },
      { name: "Cobalt Blue",   hex: "#1D4ED8" },
      { name: "Emerald",       hex: "#047857" },
      { name: "Amber Gold",    hex: "#D97706" },
      { name: "Royal Purple",  hex: "#7C3AED" },
      { name: "Rose Pink",     hex: "#DB2777" },
      { name: "Ocean Teal",    hex: "#0D9488" },
      { name: "Pearl White",   hex: "#EAECEF" },
      { name: "Warm Cream",    hex: "#E8D7B9" }
    ];

    const state = {
      labelScale: 38,
      discColor: "#141418",
      tonearm: true,
      rpm: 12,
      longAudioMode: "trim",
      photoFileId: null,
      photoKind: null,
      coverImage: null,
      coverHasAlpha: false,
      saving: false,
    };

    const canvas = document.getElementById("preview");
    const ctx = canvas.getContext("2d");
    const slider = document.getElementById("label-scale");
    const scaleReadout = document.getElementById("label-scale-readout");
    const colorReadout = document.getElementById("disc-color-readout");
    const colorPicker = document.getElementById("disc-color-picker");
    const colorHexInput = document.getElementById("disc-color-hex");
    const swatchGrid = document.getElementById("swatch-grid");
    const tonearmToggle = document.getElementById("tonearm-toggle");
    const rpmReadout = document.getElementById("rpm-readout");
    const previewCaption = document.getElementById("preview-caption");
    const coverBadge = document.getElementById("cover-badge");
    const statusBanner = document.getElementById("status-banner");
    const saveBtn = document.getElementById("save-btn");

    function haptic(kind) {
      try {
        if (!tg || !tg.HapticFeedback) return;
        if (kind === "tick") tg.HapticFeedback.selectionChanged();
        else if (kind === "success") tg.HapticFeedback.notificationOccurred("success");
        else if (kind === "error") tg.HapticFeedback.notificationOccurred("error");
      } catch {}
    }

    function normalizeHex(val) {
      const cleaned = String(val || "").trim().replace(/^#/, "");
      if (/^[0-9a-fA-F]{6}$/.test(cleaned)) return "#" + cleaned.toUpperCase();
      return null;
    }

    function hexToRgb(hex) {
      const h = (normalizeHex(hex) || "#141418").slice(1);
      return {
        r: parseInt(h.slice(0, 2), 16),
        g: parseInt(h.slice(2, 4), 16),
        b: parseInt(h.slice(4, 6), 16),
      };
    }

    function luminance(hex) {
      const { r, g, b } = hexToRgb(hex);
      return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    }

    function showStatus(icon, text) {
      statusBanner.textContent = icon + " " + text;
      statusBanner.classList.add("visible");
    }

    function hideStatus() {
      statusBanner.classList.remove("visible");
    }

    function syncSliderVisuals() {
      slider.style.setProperty("--attr-min", slider.min || 0);
      slider.style.setProperty("--attr-max", slider.max || 100);
      slider.style.setProperty("--control-value", slider.value);
      const val = Number(slider.value);
      let label = val + "%";
      if (val === 0) label = "0% · Pure Disc";
      else if (val === 100) label = "100% · Full Cover";
      scaleReadout.textContent = label;
      slider.setAttribute("aria-valuetext", label);
    }

    function renderSwatches() {
      swatchGrid.innerHTML = "";
      for (const sw of SWATCHES) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "swatch";
        btn.style.setProperty("--swatch-color", sw.hex);
        btn.title = sw.name;
        btn.setAttribute("aria-label", sw.name + " " + sw.hex);
        const isActive = state.discColor.toUpperCase() === sw.hex.toUpperCase();
        btn.setAttribute("aria-pressed", String(isActive));
        btn.style.color = luminance(sw.hex) > 0.55 ? "#111827" : "#ffffff";
        btn.textContent = isActive ? "✓" : "";
        btn.addEventListener("click", () => {
          setDiscColor(sw.hex);
          haptic("tick");
        });
        swatchGrid.appendChild(btn);
      }
    }

    function setDiscColor(hex) {
      const valid = normalizeHex(hex);
      if (!valid) return;
      state.discColor = valid;
      colorPicker.value = valid;
      colorHexInput.value = valid;
      colorReadout.textContent = valid;
      renderSwatches();
      updateCaption();
    }

    function setLabelScale(val) {
      const clamped = Math.max(0, Math.min(100, Math.round(Number(val) || 0)));
      state.labelScale = clamped;
      slider.value = String(clamped);
      syncSliderVisuals();
      document.querySelectorAll("[data-scale]").forEach((btn) => {
        btn.setAttribute("aria-pressed", String(Number(btn.dataset.scale) === clamped));
      });
      updateCaption();
    }

    function setRpm(rpm) {
      state.rpm = Number(rpm);
      rpmReadout.textContent = state.rpm === 33.3333 ? "33⅓ RPM" : state.rpm + " RPM";
      document.querySelectorAll("[data-rpm]").forEach((btn) => {
        btn.setAttribute("aria-pressed", String(Number(btn.dataset.rpm) === state.rpm));
      });
      updateCaption();
    }

    function setLongAudioMode(mode) {
      state.longAudioMode = mode === "split" ? "split" : "trim";
      document.querySelectorAll("[data-long]").forEach((btn) => {
        btn.setAttribute("aria-pressed", String(btn.dataset.long === state.longAudioMode));
      });
    }

    function updateCaption() {
      const labelDesc = state.labelScale === 0
        ? "Pure Disc (0%)"
        : state.labelScale === 100
          ? "Full Cover (100%)"
          : "Center Label " + state.labelScale + "%";
      const rpmDesc = state.rpm === 33.3333 ? "33⅓ RPM" : state.rpm + " RPM";
      previewCaption.textContent = labelDesc + " · " + state.discColor + " · " + rpmDesc;
      if (state.photoFileId) {
        coverBadge.textContent = state.photoKind === "sticker" ? "Sticker cover" : "Photo cover";
      } else {
        coverBadge.textContent = "Default cover";
      }
    }

    // Bind controls
    slider.addEventListener("input", () => {
      setLabelScale(slider.value);
    });
    slider.addEventListener("change", () => haptic("tick"));

    document.querySelectorAll("[data-scale]").forEach((btn) => {
      btn.addEventListener("click", () => {
        setLabelScale(Number(btn.dataset.scale));
        haptic("tick");
      });
    });

    colorPicker.addEventListener("input", () => {
      setDiscColor(colorPicker.value);
    });

    colorHexInput.addEventListener("input", () => {
      const valid = normalizeHex(colorHexInput.value);
      if (valid) setDiscColor(valid);
    });
    colorHexInput.addEventListener("blur", () => {
      colorHexInput.value = state.discColor;
    });

    tonearmToggle.addEventListener("change", () => {
      state.tonearm = tonearmToggle.checked;
      haptic("tick");
    });

    document.querySelectorAll("[data-rpm]").forEach((btn) => {
      btn.addEventListener("click", () => {
        setRpm(Number(btn.dataset.rpm));
        haptic("tick");
      });
    });

    document.querySelectorAll("[data-long]").forEach((btn) => {
      btn.addEventListener("click", () => {
        setLongAudioMode(btn.dataset.long);
        haptic("tick");
      });
    });

    // Live spinning vinyl canvas preview
    let angle = 0;
    let lastTs = performance.now();

    function drawVinyl(ts) {
      const dt = Math.min(0.1, (ts - lastTs) / 1000);
      lastTs = ts;
      angle += dt * (state.rpm / 60) * Math.PI * 2;

      const W = canvas.width;
      const H = canvas.height;
      const cx = W / 2;
      const cy = H / 2;
      const discR = W * 0.47;
      const isLight = luminance(state.discColor) > 0.55;

      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = "#0b0d12";
      ctx.fillRect(0, 0, W, H);

      // Rotating disc layer
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);

      // Base vinyl body
      ctx.beginPath();
      ctx.arc(0, 0, discR, 0, Math.PI * 2);
      ctx.fillStyle = state.discColor;
      ctx.fill();

      // Subtle concentric grooves
      const grooveStroke = isLight ? "rgba(0,0,0,0.11)" : "rgba(255,255,255,0.09)";
      ctx.strokeStyle = grooveStroke;
      ctx.lineWidth = 1.2;
      for (let r = discR * 0.22; r < discR * 0.96; r += 6) {
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Outer rim bevel
      ctx.beginPath();
      ctx.arc(0, 0, discR - 2, 0, Math.PI * 2);
      ctx.strokeStyle = isLight ? "rgba(0,0,0,0.22)" : "rgba(255,255,255,0.18)";
      ctx.lineWidth = 3;
      ctx.stroke();

      // Center Label (0% to 100% Full Cover)
      if (state.labelScale > 0) {
        const labelR = discR * (state.labelScale / 100);
        ctx.save();
        ctx.beginPath();
        ctx.arc(0, 0, labelR, 0, Math.PI * 2);
        ctx.clip();

        if (state.coverImage) {
          // Backdrop behind transparent stickers
          if (state.photoKind === "sticker" || state.coverHasAlpha) {
            ctx.fillStyle = state.labelScale >= 98
              ? state.discColor
              : (isLight ? "#18181b" : "#f4f1ea");
            ctx.fillRect(-labelR, -labelR, labelR * 2, labelR * 2);
            const pad = labelR * 0.14;
            const box = (labelR - pad) * 2;
            const ratio = Math.min(box / state.coverImage.width, box / state.coverImage.height);
            const dw = state.coverImage.width * ratio;
            const dh = state.coverImage.height * ratio;
            ctx.drawImage(state.coverImage, -dw / 2, -dh / 2, dw, dh);
          } else {
            const box = labelR * 2;
            const ratio = Math.max(box / state.coverImage.width, box / state.coverImage.height);
            const dw = state.coverImage.width * ratio;
            const dh = state.coverImage.height * ratio;
            ctx.drawImage(state.coverImage, -dw / 2, -dh / 2, dw, dh);
          }
        } else {
          // Default vintage label gradient
          const grad = ctx.createRadialGradient(0, 0, labelR * 0.1, 0, 0, labelR);
          grad.addColorStop(0, "#f59e0b");
          grad.addColorStop(0.65, "#dc2626");
          grad.addColorStop(1, "#7f1d1d");
          ctx.fillStyle = grad;
          ctx.fillRect(-labelR, -labelR, labelR * 2, labelR * 2);

          ctx.strokeStyle = "rgba(255,255,255,0.45)";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 0, labelR * 0.86, 0, Math.PI * 2);
          ctx.stroke();

          ctx.fillStyle = "rgba(255,255,255,0.92)";
          ctx.font = "bold " + Math.max(10, Math.round(labelR * 0.19)) + "px sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          if (labelR > 32) {
            ctx.fillText("VINYL NOTE", 0, -labelR * 0.42);
            ctx.font = "600 " + Math.max(9, Math.round(labelR * 0.13)) + "px sans-serif";
            ctx.fillText("STEREO", 0, labelR * 0.46);
          }
        }
        ctx.restore();

        // Crisp border around label when smaller than full disc
        if (state.labelScale < 99) {
          ctx.beginPath();
          ctx.arc(0, 0, labelR, 0, Math.PI * 2);
          ctx.strokeStyle = isLight ? "rgba(0,0,0,0.28)" : "rgba(255,255,255,0.22)";
          ctx.lineWidth = 2;
          ctx.stroke();
        }
      }

      // Spindle hole
      ctx.beginPath();
      ctx.arc(0, 0, discR * 0.048, 0, Math.PI * 2);
      ctx.fillStyle = "#0b0d12";
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.35)";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.restore();

      // Static glossy vinyl sheen overlay
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, discR, 0, Math.PI * 2);
      ctx.clip();
      const sheen = ctx.createLinearGradient(0, 0, W, H);
      sheen.addColorStop(0.0, "rgba(255,255,255,0.16)");
      sheen.addColorStop(0.28, "rgba(255,255,255,0.02)");
      sheen.addColorStop(0.5, "rgba(255,255,255,0.0)");
      sheen.addColorStop(0.75, "rgba(255,255,255,0.09)");
      sheen.addColorStop(1.0, "rgba(0,0,0,0.22)");
      ctx.fillStyle = sheen;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();

      // Static tonearm overlay
      if (state.tonearm) {
        ctx.save();
        const px = W * 0.84;
        const py = H * 0.16;
        // Shadow
        ctx.strokeStyle = "rgba(0,0,0,0.45)";
        ctx.lineWidth = 10;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(px + 3, py + 4);
        ctx.lineTo(W * 0.74 + 3, H * 0.56 + 4);
        ctx.lineTo(W * 0.64 + 3, H * 0.67 + 4);
        ctx.stroke();

        // Metallic arm
        ctx.strokeStyle = "#d1d5db";
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(W * 0.74, H * 0.56);
        ctx.lineTo(W * 0.64, H * 0.67);
        ctx.stroke();

        // Pivot base
        ctx.beginPath();
        ctx.arc(px, py, 20, 0, Math.PI * 2);
        ctx.fillStyle = "#374151";
        ctx.fill();
        ctx.strokeStyle = "#9ca3af";
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(px, py, 7, 0, Math.PI * 2);
        ctx.fillStyle = "#e5e7eb";
        ctx.fill();

        // Headshell cartridge
        ctx.save();
        ctx.translate(W * 0.64, H * 0.67);
        ctx.rotate(0.72);
        ctx.fillStyle = "#1f2937";
        ctx.strokeStyle = "#9ca3af";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-8, -6, 16, 28, 4);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
        ctx.restore();
      }

      requestAnimationFrame(drawVinyl);
    }

    function loadCoverPreview() {
      if (!state.photoFileId || !tg || !tg.initData) {
        state.coverImage = null;
        return;
      }
      fetch("/api/cover", {
        headers: { "X-Telegram-Init-Data": tg.initData }
      })
        .then((res) => {
          if (!res.ok) throw new Error("No cover");
          return res.blob();
        })
        .then((blob) => {
          const url = URL.createObjectURL(blob);
          const img = new Image();
          img.onload = () => {
            state.coverImage = img;
            state.coverHasAlpha = blob.type === "image/webp" || blob.type === "image/png";
          };
          img.src = url;
        })
        .catch(() => {
          state.coverImage = null;
        });
    }

    async function loadInitialPrefs() {
      if (!tg || !tg.initData) {
        showStatus("ℹ️", "Preview mode (open inside Telegram to save to your bot).");
        return;
      }
      try {
        const res = await fetch("/api/prefs", {
          headers: { "X-Telegram-Init-Data": tg.initData }
        });
        if (!res.ok) throw new Error("HTTP " + res.status);
        const data = await res.json();
        if (data.prefs) {
          state.photoFileId = data.prefs.photoFileId || null;
          state.photoKind = data.prefs.photoKind || null;
          setLabelScale(data.prefs.labelScale ?? (data.prefs.style === "full_disc" ? 100 : 38));
          setDiscColor(data.prefs.discColor || "#141418");
          state.tonearm = typeof data.prefs.tonearm === "boolean" ? data.prefs.tonearm : true;
          tonearmToggle.checked = state.tonearm;
          setRpm(data.prefs.rpm || 12);
          setLongAudioMode(data.prefs.longAudioMode || "trim");
          updateCaption();
          loadCoverPreview();
        }
      } catch (err) {
        showStatus("⚠️", "Could not load saved settings.");
      }
    }

    async function savePrefs() {
      if (state.saving) return;
      if (!tg || !tg.initData) {
        showStatus("ℹ️", "Open this studio from Telegram to save your vinyl settings.");
        return;
      }
      state.saving = true;
      saveBtn.disabled = true;
      if (tg.MainButton) {
        tg.MainButton.showProgress();
      }
      hideStatus();

      try {
        const res = await fetch("/api/prefs", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Telegram-Init-Data": tg.initData
          },
          body: JSON.stringify({
            labelScale: state.labelScale,
            discColor: state.discColor,
            tonearm: state.tonearm,
            rpm: state.rpm,
            longAudioMode: state.longAudioMode
          })
        });
        if (!res.ok) {
          const text = await res.text();
          throw new Error(text || "HTTP " + res.status);
        }
        haptic("success");
        showStatus("✅", "Customization saved! Send an audio file in chat to press your vinyl.");
        if (tg.MainButton) tg.MainButton.hideProgress();
        setTimeout(() => {
          try { tg.close(); } catch {}
        }, 550);
      } catch (err) {
        haptic("error");
        showStatus("❌", "Failed to save: " + (err.message || err));
        if (tg.MainButton) tg.MainButton.hideProgress();
      } finally {
        state.saving = false;
        saveBtn.disabled = false;
      }
    }

    saveBtn.addEventListener("click", savePrefs);

    if (tg && tg.MainButton) {
      saveBtn.style.display = "none";
      tg.MainButton.setText("Save Customization");
      tg.MainButton.show();
      tg.MainButton.onClick(savePrefs);
    }

    // Initialize UI & animation
    renderSwatches();
    syncSliderVisuals();
    updateCaption();
    loadInitialPrefs();
    requestAnimationFrame(drawVinyl);
  </script>
</body>
</html>
`;
