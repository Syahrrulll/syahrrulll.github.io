import { getContent } from "./store.js";
import { icon } from "./icons.js";

const LAB_SCORES_KEY = "syahrul_arcade_scores_v1";

const labState = {
  subTab: "tools", // tools | arcade | terminal
  activeTool: "img-conv", // img-conv | palette | pass-gen | markdown | qr-gen | json-fmt | pomodoro
  activeGame: "snake", // snake | tetris | flappy
  palette: [
    { hex: "#6366F1", locked: false },
    { hex: "#10B981", locked: false },
    { hex: "#38BDF8", locked: false },
    { hex: "#F59E0B", locked: false },
    { hex: "#F472B6", locked: false },
  ],
  pomo: {
    mode: "focus", // focus | short | long
    secondsLeft: 25 * 60,
    running: false,
    timerId: null,
  },
  termHistory: [
    { type: "sys", text: "SyahrulOS Spatial Terminal v3.0 — Kendari, WITA (GMT+8)" },
    { type: "sys", text: "Ketik 'help' untuk melihat seluruh perintah yang tersedia." },
  ],
  chatMessages: [
    {
      role: "bot",
      html: "Halo! Saya <strong>Asisten Portofolio Syahrul</strong>. Tanya apa saja tentang proyek live, sertifikat, skill, setup laptop, game favorit, atau modul kuliahnya.",
    },
  ],
};

let activeGameCleanup = null;

function esc(str) {
  return String(str ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function loadHighScores() {
  try {
    return { snake: 0, tetris: 0, flappy: 0, ...JSON.parse(localStorage.getItem(LAB_SCORES_KEY) || "{}") };
  } catch {
    return { snake: 0, tetris: 0, flappy: 0 };
  }
}

function saveHighScore(game, score) {
  const scores = loadHighScores();
  if (score > (scores[game] || 0)) {
    scores[game] = score;
    try {
      localStorage.setItem(LAB_SCORES_KEY, JSON.stringify(scores));
    } catch {
      /* ignore */
    }
  }
  return scores[game];
}

export function cleanupLab() {
  if (activeGameCleanup) {
    activeGameCleanup();
    activeGameCleanup = null;
  }
  if (labState.pomo.timerId) {
    clearInterval(labState.pomo.timerId);
    labState.pomo.timerId = null;
    labState.pomo.running = false;
  }
}

/* ============================================================
   RENDER LAB VIEW (TOOLS + MINI GAMES + TERMINAL & AI CHAT)
   ============================================================ */
export function renderLabView(ctx) {
  const subs = [
    { id: "tools", icon: "wrench", label: "7 Tools Produktivitas" },
    { id: "arcade", icon: "gamepad", label: "3 Mini Games Arcade" },
    { id: "terminal", icon: "terminal", label: "Terminal.exe, AI Chat & Tampilan" },
  ];

  let body = "";
  if (labState.subTab === "tools") body = renderToolsSection();
  else if (labState.subTab === "arcade") body = renderArcadeSection();
  else body = renderTerminalAndChatSection(ctx);

  return `
    <div class="sub-toolbar">
      <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
        <span class="icon-inline" style="font-family:var(--font-display);font-size:15px;font-weight:800;">${icon("bolt", 16)} Spatial Tools &amp; Arcade Lab</span>
        <span class="pill-tag pill-tag--indigo" style="font-size:10.5px;">Terintegrasi dari Projek Dinamis &amp; Terminal.exe</span>
      </div>
      <div class="segmented" aria-label="Ganti suasana latar">
        <button type="button" class="${ctx.prefs.ambience === "studio" ? "active" : ""}" data-set-ambience="studio">Studio</button>
        <button type="button" class="${ctx.prefs.ambience === "obsidian" ? "active" : ""}" data-set-ambience="obsidian">Obsidian</button>
        <button type="button" class="${ctx.prefs.ambience === "aurora" ? "active" : ""}" data-set-ambience="aurora">Aurora</button>
      </div>
    </div>

    <div class="filter-chips" style="margin-bottom:16px;" role="tablist" aria-label="Kategori Lab">
      ${subs
        .map(
          (s) => `
        <button type="button" class="filter-chip ${labState.subTab === s.id ? "active" : ""}" data-lab-sub="${s.id}" role="tab" aria-selected="${labState.subTab === s.id}">
          ${icon(s.icon, 14)}<span>${s.label}</span>
        </button>
      `
        )
        .join("")}
    </div>

    <div id="lab-body">${body}</div>
  `;
}

/* ============================================================
   SUB-TAB 1: 7 PRODUCTIVITY TOOLS
   ============================================================ */
function renderToolsSection() {
  const toolTabs = [
    { id: "img-conv", icon: "image", label: "Image Converter" },
    { id: "palette", icon: "palette", label: "Color Palette" },
    { id: "pass-gen", icon: "key", label: "Password Gen" },
    { id: "markdown", icon: "fileText", label: "Markdown Live" },
    { id: "qr-gen", icon: "qrCode", label: "QR Generator" },
    { id: "json-fmt", icon: "braces", label: "JSON Formatter" },
    { id: "pomodoro", icon: "timer", label: "Pomodoro" },
  ];

  let panel = "";
  if (labState.activeTool === "img-conv") {
    panel = `
      <div class="lab-tool-grid">
        <div style="display:flex;flex-direction:column;gap:12px;">
          <h3 class="panel-title">Image Converter &amp; Compressor</h3>
          <p style="font-size:12px;color:var(--text-secondary);">Ubah format gambar (WebP / PNG / JPEG) &amp; perkecil ukuran file langsung di browser tanpa upload ke server.</p>
          <label class="admin-dropzone" id="tool-img-drop">
            <input type="file" id="tool-img-file" accept="image/*" style="display:none;" />
            <div class="icon-inline" style="font-family:var(--font-display);font-weight:700;">${icon("upload", 16)} Pilih atau Tarik Gambar</div>
            <div id="tool-img-meta" style="font-size:11.5px;color:var(--text-muted);margin-top:4px;">Mendukung PNG, JPG, WebP</div>
          </label>
          <div class="form-grid-2">
            <div>
              <label class="field-label">Format Tujuan</label>
              <select class="glass-input" id="tool-img-fmt" style="padding:9px 11px;">
                <option value="image/webp" style="background:#1c1d22;">WebP (Paling Ringan)</option>
                <option value="image/jpeg" style="background:#1c1d22;">JPEG (.jpg)</option>
                <option value="image/png" style="background:#1c1d22;">PNG (Lossless)</option>
              </select>
            </div>
            <div>
              <label class="field-label">Kualitas: <span id="tool-img-q-val">85%</span></label>
              <input type="range" id="tool-img-q" min="20" max="100" value="85" style="width:100%;margin-top:10px;" />
            </div>
          </div>
          <button type="button" class="btn-primary" id="tool-img-download" disabled>${icon("download", 14)} Unduh Gambar Hasil Konversi</button>
        </div>
        <div class="skill-col" style="display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:240px;gap:10px;">
          <img id="tool-img-preview" alt="" style="max-height:220px;border-radius:12px;display:none;border:1px solid rgba(255,255,255,0.22);" />
          <div id="tool-img-placeholder" style="font-size:12.5px;color:var(--text-muted);text-align:center;">Pratinjau gambar &amp; perbandingan ukuran akan tampil di sini.</div>
          <div id="tool-img-stats" style="font-family:var(--font-mono);font-size:11px;color:#6EE7B7;"></div>
        </div>
      </div>
    `;
  } else if (labState.activeTool === "palette") {
    panel = `
      <div style="display:flex;flex-direction:column;gap:14px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
          <div>
            <h3 class="panel-title">Color Palette Generator</h3>
            <p style="font-size:12px;color:var(--text-muted);">Kunci warna favorit lalu klik Generate untuk mencari kombinasi palet baru.</p>
          </div>
          <button type="button" class="btn-primary" style="height:36px;padding:0 16px;font-size:12px;" id="tool-pal-gen">${icon("shuffle", 14)} Generate Palet Baru</button>
        </div>
        <div class="palette-grid" id="tool-pal-grid">
          ${renderPaletteCards()}
        </div>
      </div>
    `;
  } else if (labState.activeTool === "pass-gen") {
    panel = `
      <div style="display:flex;flex-direction:column;gap:14px;max-width:640px;">
        <h3 class="panel-title">Strong Password Generator</h3>
        <div style="display:flex;gap:8px;align-items:center;">
          <input class="glass-input" id="tool-pass-out" readonly style="font-family:var(--font-mono);font-size:16px;font-weight:700;letter-spacing:0.04em;" />
          <button type="button" class="btn-glass" style="height:44px;padding:0 16px;flex-shrink:0;" id="tool-pass-copy">Salin</button>
          <button type="button" class="btn-primary" style="height:44px;padding:0 16px;flex-shrink:0;" id="tool-pass-regen">↻ Baru</button>
        </div>
        <div style="display:flex;align-items:center;gap:10px;">
          <span style="font-size:12px;color:var(--text-muted);">Kekuatan:</span>
          <span id="tool-pass-strength" class="pill-tag pill-tag--emerald">Sangat Kuat</span>
        </div>
        <div>
          <label class="field-label">Panjang Karakter: <strong id="tool-pass-len-val">16</strong></label>
          <input type="range" id="tool-pass-len" min="8" max="40" value="16" style="width:100%;" />
        </div>
        <div style="display:flex;gap:16px;flex-wrap:wrap;font-size:12.5px;">
          <label style="display:inline-flex;align-items:center;gap:6px;cursor:pointer;"><input type="checkbox" id="pass-upper" checked /> Huruf Besar (A-Z)</label>
          <label style="display:inline-flex;align-items:center;gap:6px;cursor:pointer;"><input type="checkbox" id="pass-nums" checked /> Angka (0-9)</label>
          <label style="display:inline-flex;align-items:center;gap:6px;cursor:pointer;"><input type="checkbox" id="pass-syms" checked /> Simbol (!@#$)</label>
        </div>
      </div>
    `;
  } else if (labState.activeTool === "markdown") {
    const sample = `# Halo dari Spatial Lab!\n\nIni adalah **Markdown Live Preview** buatan *Syahrul Mubarak*.\n\n- Mendukung heading, **tebal**, *miring*, dan \`inline code\`\n- Cocok untuk menulis README GitHub cepat\n- Klik **Salin HTML** di kanan atas!`;
    panel = `
      <div style="display:flex;flex-direction:column;gap:12px;">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <h3 class="panel-title">Markdown Live Preview</h3>
          <button type="button" class="btn-glass" style="height:34px;padding:0 14px;font-size:12px;" id="tool-md-copy">Salin HTML</button>
        </div>
        <div class="lab-tool-grid">
          <textarea class="glass-textarea" id="tool-md-input" style="min-height:240px;font-family:var(--font-mono);font-size:12.5px;">${esc(sample)}</textarea>
          <div class="skill-col md-preview-box" id="tool-md-preview" style="min-height:240px;overflow-y:auto;"></div>
        </div>
      </div>
    `;
  } else if (labState.activeTool === "qr-gen") {
    const defaultUrl = `https://${getContent().profile.domain}/`;
    panel = `
      <div class="lab-tool-grid">
        <div style="display:flex;flex-direction:column;gap:12px;">
          <h3 class="panel-title">QR Code Generator</h3>
          <p style="font-size:12px;color:var(--text-secondary);">Buat QR Code cepat untuk link portofolio, WhatsApp, Saweria, atau teks apa pun.</p>
          <div>
            <label class="field-label">URL atau Teks</label>
            <input class="glass-input" id="tool-qr-text" value="${esc(defaultUrl)}" placeholder="https://..." />
          </div>
          <div>
            <label class="field-label">Ukuran (px)</label>
            <select class="glass-input" id="tool-qr-size" style="padding:9px 11px;">
              <option value="220" style="background:#1c1d22;">220 × 220 px</option>
              <option value="320" selected style="background:#1c1d22;">320 × 320 px</option>
              <option value="480" style="background:#1c1d22;">480 × 480 px (HD)</option>
            </select>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="btn-primary" id="tool-qr-make">Generate QR →</button>
            <a class="btn-glass" id="tool-qr-open" href="#" target="_blank" rel="noopener noreferrer">Buka / Simpan PNG ↗</a>
          </div>
        </div>
        <div class="skill-col" style="display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;min-height:240px;">
          <div style="padding:14px;border-radius:18px;background:#ffffff;box-shadow:0 12px 30px rgba(0,0,0,0.35);">
            <img id="tool-qr-img" alt="QR Code" width="190" height="190" style="display:block;border-radius:6px;" />
          </div>
          <span id="tool-qr-caption" style="font-family:var(--font-mono);font-size:10.5px;color:var(--text-muted);max-width:260px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(defaultUrl)}</span>
        </div>
      </div>
    `;
  } else if (labState.activeTool === "json-fmt") {
    const sampleJson = `{"name":"Muhammad Syahrul Mubarak","campus":"Universitas Halu Oleo","liveApps":["Meambo.id","We Care You","Library Book","Literise"],"games":["Mobile Legends","Tekken 8","Valorant"]}`;
    panel = `
      <div style="display:flex;flex-direction:column;gap:12px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <h3 class="panel-title">JSON Formatter &amp; Validator</h3>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="btn-primary" style="height:34px;padding:0 14px;font-size:12px;" id="tool-json-pretty">Rapikan (2 Spasi)</button>
            <button type="button" class="btn-glass" style="height:34px;padding:0 14px;font-size:12px;" id="tool-json-mini">Minify</button>
            <button type="button" class="btn-glass" style="height:34px;padding:0 14px;font-size:12px;" id="tool-json-copy">Salin</button>
          </div>
        </div>
        <textarea class="glass-textarea" id="tool-json-input" style="min-height:220px;font-family:var(--font-mono);font-size:12px;">${esc(sampleJson)}</textarea>
        <div id="tool-json-status" style="font-family:var(--font-mono);font-size:11.5px;color:#6EE7B7;">✓ Siap divalidasi</div>
      </div>
    `;
  } else if (labState.activeTool === "pomodoro") {
    const mins = String(Math.floor(labState.pomo.secondsLeft / 60)).padStart(2, "0");
    const secs = String(labState.pomo.secondsLeft % 60).padStart(2, "0");
    panel = `
      <div style="display:flex;flex-direction:column;align-items:center;text-align:center;gap:16px;padding:12px 0;">
        <div class="segmented">
          <button type="button" class="${labState.pomo.mode === "focus" ? "active" : ""}" data-pomo-mode="focus">Fokus 25m</button>
          <button type="button" class="${labState.pomo.mode === "short" ? "active" : ""}" data-pomo-mode="short">Istirahat 5m</button>
          <button type="button" class="${labState.pomo.mode === "long" ? "active" : ""}" data-pomo-mode="long">Panjang 15m</button>
        </div>
        <div id="tool-pomo-display" style="font-family:var(--font-mono);font-size:clamp(54px,7vw,76px);font-weight:800;letter-spacing:0.04em;line-height:1;">
          ${mins}:${secs}
        </div>
        <div style="display:flex;gap:10px;">
          <button type="button" class="btn-primary" id="tool-pomo-toggle" style="min-width:130px;">${labState.pomo.running ? `${icon("pause", 13)} Jeda` : `${icon("play", 13)} Mulai`}</button>
          <button type="button" class="btn-glass" id="tool-pomo-reset">${icon("rotateCcw", 14)} Reset</button>
        </div>
      </div>
    `;
  }

  return `
    <div class="glass-panel" style="display:flex;flex-direction:column;gap:16px;">
      <div class="filter-chips" id="lab-tool-pills">
        ${toolTabs
          .map(
            (t) => `
          <button type="button" class="filter-chip ${labState.activeTool === t.id ? "active" : ""}" style="height:32px;font-size:11.5px;" data-lab-tool="${t.id}">
            ${icon(t.icon, 13)}<span>${t.label}</span>
          </button>
        `
          )
          .join("")}
      </div>
      <div id="lab-tool-stage">${panel}</div>
    </div>
  `;
}

function renderPaletteCards() {
  return labState.palette
    .map(
      (c, i) => `
    <div class="palette-card" style="background:${c.hex};">
      <button type="button" class="palette-lock-btn" data-pal-lock="${i}" title="${c.locked ? "Buka kunci" : "Kunci warna"}">${icon(c.locked ? "lock" : "unlock", 14)}</button>
      <button type="button" class="palette-hex-btn" data-pal-copy="${c.hex}">${c.hex}</button>
    </div>
  `
    )
    .join("");
}

/* ============================================================
   SUB-TAB 2: 3 MINI GAMES ARCADE (SNAKE, TETRIS, FLAPPY)
   ============================================================ */
function renderArcadeSection() {
  const scores = loadHighScores();
  const games = [
    { id: "snake", icon: "snake", label: "Spatial Snake", best: scores.snake },
    { id: "tetris", icon: "blocks", label: "Spatial Tetris", best: scores.tetris },
    { id: "flappy", icon: "rocket", label: "Flappy Neon", best: scores.flappy },
  ];

  const isTetris = labState.activeGame === "tetris";
  const canvasW = isTetris ? 240 : labState.activeGame === "flappy" ? 360 : 380;
  const canvasH = isTetris ? 440 : labState.activeGame === "flappy" ? 420 : 380;
  const hint =
    labState.activeGame === "snake"
      ? "Gunakan tombol Panah / WASD atau D-Pad di samping untuk mengarahkan ular."
      : labState.activeGame === "tetris"
      ? "Panah Kiri/Kanan geser, Atas putar blok, Bawah percepat jatuh."
      : "Tekan Spasi atau klik/tap area kanvas untuk terbang melewati celah neon.";

  return `
    <div class="glass-panel" style="display:flex;flex-direction:column;gap:16px;">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
        <div class="filter-chips">
          ${games
            .map(
              (g) => `
            <button type="button" class="filter-chip ${labState.activeGame === g.id ? "active" : ""}" data-lab-game="${g.id}">
              ${icon(g.icon, 14)}<span>${g.label} · Best ${g.best}</span>
            </button>
          `
            )
            .join("")}
        </div>
        <div style="display:flex;gap:10px;align-items:center;">
          <span class="pill-tag" style="font-family:var(--font-mono);">Skor: <strong id="arcade-score">0</strong></span>
          <span class="pill-tag pill-tag--amber" style="font-family:var(--font-mono);">Best: <strong id="arcade-best">${scores[labState.activeGame] || 0}</strong></span>
        </div>
      </div>

      <div class="arcade-layout">
        <div class="arcade-canvas-wrap">
          <canvas id="arcade-canvas" width="${canvasW}" height="${canvasH}" class="arcade-canvas"></canvas>
          <div class="arcade-overlay" id="arcade-overlay">
            <div id="arcade-overlay-title" style="font-family:var(--font-display);font-size:20px;font-weight:800;">Siap Bermain?</div>
            <p style="font-size:12px;color:var(--text-secondary);max-width:250px;">${hint}</p>
            <button type="button" class="btn-primary" id="arcade-start-btn">${icon("play", 13)} Mulai Game</button>
          </div>
        </div>

        <div class="skill-col" style="display:flex;flex-direction:column;gap:14px;justify-content:space-between;">
          <div>
            <h3 class="panel-title" style="margin-bottom:6px;">Kontrol &amp; Panduan</h3>
            <p style="font-size:12px;line-height:1.55;color:var(--text-secondary);">${hint}</p>
          </div>

          <div class="arcade-pad" id="arcade-pad">
            ${
              labState.activeGame === "flappy"
                ? `<button type="button" class="btn-primary" style="width:100%;height:50px;" data-pad="action">${icon("rocket", 16)} FLAP / LOMPAT (Spasi)</button>`
                : `
                <div style="display:grid;grid-template-columns:repeat(3,52px);gap:8px;justify-content:center;">
                  <span></span>
                  <button type="button" class="btn-glass" style="height:46px;padding:0;" data-pad="up">${isTetris ? "↻" : "↑"}</button>
                  <span></span>
                  <button type="button" class="btn-glass" style="height:46px;padding:0;" data-pad="left">←</button>
                  <button type="button" class="btn-glass" style="height:46px;padding:0;" data-pad="down">↓</button>
                  <button type="button" class="btn-glass" style="height:46px;padding:0;" data-pad="right">→</button>
                </div>
              `
            }
          </div>

          <div style="display:flex;gap:8px;">
            <button type="button" class="btn-glass" style="flex:1;height:38px;font-size:12px;" id="arcade-restart-btn">${icon("rotateCcw", 13)} Ulangi</button>
            <button type="button" class="btn-glass" style="flex:1;height:38px;font-size:12px;" id="arcade-pause-btn">${icon("pause", 13)} Jeda</button>
          </div>
        </div>
      </div>
    </div>
  `;
}

/* ============================================================
   SUB-TAB 3: TERMINAL.EXE + SMART PORTFOLIO AI + VISUAL CONTROLS
   ============================================================ */
function renderTerminalAndChatSection(ctx) {
  const quickCmds = ["help", "whoami", "projects", "skills", "certs", "games", "setup", "modul", "clear"];
  const quickAsks = [
    "Proyek live apa saja?",
    "Skill & persentase?",
    "Daftar sertifikat?",
    "Setup laptop & game?",
    "Cara hubungi Syahrul?",
  ];

  return `
    <div class="admin-stack">
      <div class="admin-split-2">
        <!-- Terminal.exe -->
        <div class="glass-panel glass-panel--strong" style="display:flex;flex-direction:column;gap:10px;">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <h3 class="panel-title" style="font-family:var(--font-mono);font-size:13.5px;">&gt;_ Terminal.exe</h3>
            <span class="pill-tag pill-tag--emerald" style="font-size:10px;height:22px;">● Interactive CLI</span>
          </div>

          <div class="terminal-screen" id="lab-term-output">
            ${labState.termHistory
              .map((line) => `<div class="term-line term-line--${line.type}">${line.html ? line.html : esc(line.text)}</div>`)
              .join("")}
          </div>

          <form id="lab-term-form" style="display:flex;gap:8px;align-items:center;">
            <span style="font-family:var(--font-mono);font-size:12px;color:#34D399;flex-shrink:0;">$</span>
            <input class="glass-input" id="lab-term-input" autocomplete="off" placeholder="Ketik perintah (mis. help, projects, certs, open resume)..." style="padding:9px 12px;font-family:var(--font-mono);font-size:12px;" />
            <button type="submit" class="btn-primary" style="height:38px;padding:0 14px;font-size:12px;">Run</button>
          </form>

          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            ${quickCmds
              .map(
                (c) =>
                  `<button type="button" class="pill-tag" style="font-family:var(--font-mono);font-size:10px;height:24px;cursor:pointer;" data-term-cmd="${c}">${c}</button>`
              )
              .join("")}
          </div>
        </div>

        <!-- Smart Portfolio Assistant Chat (from syahrul-portfolio AiChat) -->
        <div class="glass-panel glass-panel--strong" style="display:flex;flex-direction:column;gap:10px;">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <h3 class="panel-title">${icon("bot", 15)} Asisten Portofolio Syahrul</h3>
            <span class="pill-tag pill-tag--indigo" style="font-size:10px;height:22px;">Data Live CMS</span>
          </div>

          <div class="chat-screen" id="lab-chat-list">
            ${labState.chatMessages
              .map(
                (m) => `
              <div class="chat-bubble chat-bubble--${m.role}">
                ${m.html ? m.html : esc(m.text)}
              </div>
            `
              )
              .join("")}
          </div>

          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            ${quickAsks
              .map(
                (q) =>
                  `<button type="button" class="pill-tag" style="font-size:10.5px;height:26px;cursor:pointer;" data-chat-ask="${esc(q)}">${esc(q)}</button>`
              )
              .join("")}
          </div>

          <form id="lab-chat-form" style="display:flex;gap:8px;">
            <input class="glass-input" id="lab-chat-input" autocomplete="off" placeholder="Tanyakan proyek, skill, sertifikat, atau kontak Syahrul..." style="padding:9px 12px;font-size:12.5px;" />
            <button type="submit" class="btn-primary" style="height:38px;padding:0 16px;font-size:12px;">Tanya</button>
          </form>
        </div>
      </div>

      <!-- Spatial Visual System Controls -->
      <div class="glass-panel" style="display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap;">
        <div>
          <div style="font-family:var(--font-display);font-size:14px;font-weight:700;">Kontrol Efek Visual Spatial Glass</div>
          <div style="font-size:11.5px;color:var(--text-muted);">Atur efek blur kaca, kilau kursor, dan audio UI secara langsung.</div>
        </div>
        <div style="display:flex;gap:18px;flex-wrap:wrap;align-items:center;">
          <button type="button" class="spatial-switch-wrap" data-sys-toggle="blur" aria-pressed="${ctx.prefs.blur}">
            <span class="spatial-switch ${ctx.prefs.blur ? "on" : ""}"><span class="spatial-switch__knob"></span></span>
            <span style="font-size:12.5px;font-weight:600;">Glass Blur</span>
          </button>
          <button type="button" class="spatial-switch-wrap" data-sys-toggle="eyeGaze" aria-pressed="${ctx.prefs.eyeGaze}">
            <span class="spatial-switch ${ctx.prefs.eyeGaze ? "on" : ""}"><span class="spatial-switch__knob"></span></span>
            <span style="font-size:12.5px;font-weight:600;">Eye Hover</span>
          </button>
          <button type="button" class="spatial-switch-wrap" data-sys-toggle="sound" aria-pressed="${ctx.prefs.sound}">
            <span class="spatial-switch ${ctx.prefs.sound ? "on" : ""}"><span class="spatial-switch__knob"></span></span>
            <span style="font-size:12.5px;font-weight:600;">Sound FX</span>
          </button>
        </div>
      </div>
    </div>
  `;
}

/* ============================================================
   BIND ALL LAB EVENTS
   ============================================================ */
export function bindLabEvents(root, ctx) {
  cleanupLab();

  root.querySelectorAll("[data-lab-sub]").forEach((btn) =>
    btn.addEventListener("click", () => {
      ctx.playGlassChime(720);
      labState.subTab = btn.dataset.labSub;
      ctx.rerenderLab();
    })
  );

  root.querySelectorAll("[data-set-ambience]").forEach((btn) =>
    btn.addEventListener("click", () => {
      ctx.playGlassChime(740);
      ctx.setAmbience(btn.dataset.setAmbience);
    })
  );

  if (labState.subTab === "tools") bindToolsEvents(root, ctx);
  else if (labState.subTab === "arcade") bindArcadeEvents(root, ctx);
  else bindTerminalAndChatEvents(root, ctx);
}

/* ---------- 7 TOOLS LOGIC ---------- */
function bindToolsEvents(root, ctx) {
  root.querySelectorAll("[data-lab-tool]").forEach((btn) =>
    btn.addEventListener("click", () => {
      ctx.playGlassChime(700);
      if (labState.pomo.timerId) {
        clearInterval(labState.pomo.timerId);
        labState.pomo.timerId = null;
        labState.pomo.running = false;
      }
      labState.activeTool = btn.dataset.labTool;
      ctx.rerenderLab();
    })
  );

  // 1. Image Converter
  if (labState.activeTool === "img-conv") {
    let loadedImg = null;
    let origName = "converted";
    let origKB = 0;
    let outputDataUrl = "";
    const fileInput = root.querySelector("#tool-img-file");
    const fmtSel = root.querySelector("#tool-img-fmt");
    const qRange = root.querySelector("#tool-img-q");
    const qVal = root.querySelector("#tool-img-q-val");
    const preview = root.querySelector("#tool-img-preview");
    const placeholder = root.querySelector("#tool-img-placeholder");
    const statsEl = root.querySelector("#tool-img-stats");
    const dlBtn = root.querySelector("#tool-img-download");
    const metaEl = root.querySelector("#tool-img-meta");

    const convert = () => {
      if (!loadedImg) return;
      const mime = fmtSel.value;
      const q = Number(qRange.value) / 100;
      const canvas = document.createElement("canvas");
      canvas.width = loadedImg.naturalWidth;
      canvas.height = loadedImg.naturalHeight;
      const c2d = canvas.getContext("2d");
      if (mime === "image/jpeg") {
        c2d.fillStyle = "#ffffff";
        c2d.fillRect(0, 0, canvas.width, canvas.height);
      }
      c2d.drawImage(loadedImg, 0, 0);
      outputDataUrl = canvas.toDataURL(mime, q);
      const outKB = Math.max(1, Math.round((outputDataUrl.length * 3) / 4 / 1024));
      preview.src = outputDataUrl;
      preview.style.display = "block";
      placeholder.style.display = "none";
      statsEl.textContent = `${loadedImg.naturalWidth}×${loadedImg.naturalHeight}px · Asli ${origKB} KB → Hasil ${outKB} KB`;
      dlBtn.disabled = false;
    };

    const loadFile = (file) => {
      if (!file || !file.type.startsWith("image/")) return;
      origName = file.name.replace(/\.[^.]+$/, "");
      origKB = Math.max(1, Math.round(file.size / 1024));
      metaEl.textContent = `File aktif: ${file.name} (${origKB} KB)`;
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          loadedImg = img;
          convert();
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    };

    fileInput?.addEventListener("change", (e) => loadFile(e.target.files?.[0]));
    const drop = root.querySelector("#tool-img-drop");
    if (drop) {
      ["dragenter", "dragover"].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add("dragover"); }));
      ["dragleave", "drop"].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove("dragover"); }));
      drop.addEventListener("drop", (e) => loadFile(e.dataTransfer?.files?.[0]));
    }
    fmtSel?.addEventListener("change", convert);
    qRange?.addEventListener("input", () => {
      qVal.textContent = `${qRange.value}%`;
      convert();
    });
    dlBtn?.addEventListener("click", () => {
      if (!outputDataUrl) return;
      const ext = fmtSel.value.split("/")[1].replace("jpeg", "jpg");
      const a = document.createElement("a");
      a.href = outputDataUrl;
      a.download = `${origName}.${ext}`;
      a.click();
      ctx.showToast(`Gambar ${origName}.${ext} diunduh`, "success");
    });
  }

  // 2. Color Palette
  if (labState.activeTool === "palette") {
    const bindPalItems = () => {
      root.querySelectorAll("[data-pal-lock]").forEach((btn) =>
        btn.addEventListener("click", () => {
          const i = Number(btn.dataset.palLock);
          labState.palette[i].locked = !labState.palette[i].locked;
          btn.innerHTML = icon(labState.palette[i].locked ? "lock" : "unlock", 14);
        })
      );
      root.querySelectorAll("[data-pal-copy]").forEach((btn) =>
        btn.addEventListener("click", () => ctx.copyText(btn.dataset.palCopy, "Warna disalin"))
      );
    };
    bindPalItems();
    root.querySelector("#tool-pal-gen")?.addEventListener("click", () => {
      ctx.playGlassChime(760);
      const baseHue = Math.floor(Math.random() * 360);
      labState.palette = labState.palette.map((c, idx) => {
        if (c.locked) return c;
        const h = (baseHue + idx * 42 + Math.floor(Math.random() * 18)) % 360;
        const s = 68 + Math.floor(Math.random() * 20);
        const l = 50 + Math.floor(Math.random() * 16);
        return { hex: hslToHex(h, s, l), locked: false };
      });
      const grid = root.querySelector("#tool-pal-grid");
      if (grid) {
        grid.innerHTML = renderPaletteCards();
        bindPalItems();
      }
    });
  }

  // 3. Password Generator
  if (labState.activeTool === "pass-gen") {
    const out = root.querySelector("#tool-pass-out");
    const lenEl = root.querySelector("#tool-pass-len");
    const lenVal = root.querySelector("#tool-pass-len-val");
    const strEl = root.querySelector("#tool-pass-strength");
    const gen = () => {
      let chars = "abcdefghijkmnopqrstuvwxyz";
      if (root.querySelector("#pass-upper")?.checked) chars += "ABCDEFGHJKLMNPQRSTUVWXYZ";
      if (root.querySelector("#pass-nums")?.checked) chars += "23456789";
      if (root.querySelector("#pass-syms")?.checked) chars += "!@#$%^&*()-_=+?";
      const len = Number(lenEl?.value || 16);
      if (lenVal) lenVal.textContent = String(len);
      const arr = new Uint32Array(len);
      crypto.getRandomValues(arr);
      let pass = "";
      for (let i = 0; i < len; i++) pass += chars[arr[i] % chars.length];
      if (out) out.value = pass;
      if (strEl) {
        const strong = len >= 16 && chars.length > 50;
        const med = len >= 12;
        strEl.textContent = strong ? "Sangat Kuat" : med ? "Cukup Kuat" : "Standar";
        strEl.className = `pill-tag ${strong ? "pill-tag--emerald" : med ? "pill-tag--indigo" : "pill-tag--amber"}`;
      }
    };
    gen();
    [lenEl, root.querySelector("#pass-upper"), root.querySelector("#pass-nums"), root.querySelector("#pass-syms")].forEach((el) =>
      el?.addEventListener("input", gen)
    );
    root.querySelector("#tool-pass-regen")?.addEventListener("click", () => {
      ctx.playGlassChime(780);
      gen();
    });
    root.querySelector("#tool-pass-copy")?.addEventListener("click", () => ctx.copyText(out.value, "Password disalin"));
  }

  // 4. Markdown Preview
  if (labState.activeTool === "markdown") {
    const inp = root.querySelector("#tool-md-input");
    const prev = root.querySelector("#tool-md-preview");
    const renderMd = () => {
      const raw = esc(inp.value);
      const html = raw
        .replace(/^### (.*)$/gm, "<h4>$1</h4>")
        .replace(/^## (.*)$/gm, "<h3>$1</h3>")
        .replace(/^# (.*)$/gm, "<h2>$1</h2>")
        .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
        .replace(/\*(.*?)\*/g, "<em>$1</em>")
        .replace(/`([^`]+)`/g, "<code>$1</code>")
        .replace(/^- (.*)$/gm, "<li>$1</li>")
        .replace(/(<li>.*<\/li>\n?)+/g, (m) => `<ul>${m}</ul>`)
        .replace(/\n\n/g, "<br/><br/>");
      prev.innerHTML = html;
    };
    renderMd();
    inp?.addEventListener("input", renderMd);
    root.querySelector("#tool-md-copy")?.addEventListener("click", () => ctx.copyText(prev.innerHTML, "HTML disalin"));
  }

  // 5. QR Generator
  if (labState.activeTool === "qr-gen") {
    const txt = root.querySelector("#tool-qr-text");
    const sz = root.querySelector("#tool-qr-size");
    const img = root.querySelector("#tool-qr-img");
    const cap = root.querySelector("#tool-qr-caption");
    const openLink = root.querySelector("#tool-qr-open");
    const makeQr = () => {
      const val = (txt?.value || "").trim() || `https://${getContent().profile.domain}/`;
      const size = sz?.value || "320";
      const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&margin=8&data=${encodeURIComponent(val)}`;
      if (img) img.src = qrUrl;
      if (cap) cap.textContent = val;
      if (openLink) openLink.href = qrUrl;
    };
    makeQr();
    root.querySelector("#tool-qr-make")?.addEventListener("click", () => {
      ctx.playGlassChime(760);
      makeQr();
    });
    sz?.addEventListener("change", makeQr);
  }

  // 6. JSON Formatter
  if (labState.activeTool === "json-fmt") {
    const area = root.querySelector("#tool-json-input");
    const status = root.querySelector("#tool-json-status");
    const runFmt = (spaces) => {
      try {
        const parsed = JSON.parse(area.value);
        area.value = JSON.stringify(parsed, null, spaces);
        status.style.color = "#6EE7B7";
        status.textContent = `✓ JSON valid (${Object.keys(parsed).length} key utama)`;
        ctx.playGlassChime(780);
      } catch (err) {
        status.style.color = "#FCA5A5";
        status.textContent = `✗ Error JSON: ${err.message}`;
      }
    };
    root.querySelector("#tool-json-pretty")?.addEventListener("click", () => runFmt(2));
    root.querySelector("#tool-json-mini")?.addEventListener("click", () => runFmt(0));
    root.querySelector("#tool-json-copy")?.addEventListener("click", () => ctx.copyText(area.value, "JSON disalin"));
  }

  // 7. Pomodoro Timer
  if (labState.activeTool === "pomodoro") {
    const disp = root.querySelector("#tool-pomo-display");
    const toggleBtn = root.querySelector("#tool-pomo-toggle");
    const durations = { focus: 25 * 60, short: 5 * 60, long: 15 * 60 };
    const syncDisp = () => {
      const m = String(Math.floor(labState.pomo.secondsLeft / 60)).padStart(2, "0");
      const s = String(labState.pomo.secondsLeft % 60).padStart(2, "0");
      if (disp) disp.textContent = `${m}:${s}`;
      if (toggleBtn) toggleBtn.innerHTML = labState.pomo.running ? `${icon("pause", 13)} Jeda` : `${icon("play", 13)} Mulai`;
    };
    root.querySelectorAll("[data-pomo-mode]").forEach((btn) =>
      btn.addEventListener("click", () => {
        clearInterval(labState.pomo.timerId);
        labState.pomo.timerId = null;
        labState.pomo.running = false;
        labState.pomo.mode = btn.dataset.pomoMode;
        labState.pomo.secondsLeft = durations[labState.pomo.mode];
        root.querySelectorAll("[data-pomo-mode]").forEach((b) => b.classList.toggle("active", b === btn));
        syncDisp();
      })
    );
    toggleBtn?.addEventListener("click", () => {
      if (labState.pomo.running) {
        clearInterval(labState.pomo.timerId);
        labState.pomo.timerId = null;
        labState.pomo.running = false;
      } else {
        labState.pomo.running = true;
        labState.pomo.timerId = setInterval(() => {
          labState.pomo.secondsLeft -= 1;
          if (labState.pomo.secondsLeft <= 0) {
            clearInterval(labState.pomo.timerId);
            labState.pomo.timerId = null;
            labState.pomo.running = false;
            labState.pomo.secondsLeft = 0;
            ctx.playGlassChime(960, 0.25);
            ctx.showToast("Sesi Pomodoro selesai! Waktunya rehat sejenak.", "success");
          }
          syncDisp();
        }, 1000);
      }
      syncDisp();
    });
    root.querySelector("#tool-pomo-reset")?.addEventListener("click", () => {
      clearInterval(labState.pomo.timerId);
      labState.pomo.timerId = null;
      labState.pomo.running = false;
      labState.pomo.secondsLeft = durations[labState.pomo.mode];
      syncDisp();
    });
  }
}

function hslToHex(h, s, l) {
  l /= 100;
  const a = (s * Math.min(l, 1 - l)) / 100;
  const f = (n) => {
    const k = (n + h / 30) % 12;
    const col = l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
    return Math.round(255 * col).toString(16).padStart(2, "0");
  };
  return `#${f(0)}${f(8)}${f(4)}`.toUpperCase();
}

/* ---------- 3 PLAYABLE MINI GAMES ---------- */
function bindArcadeEvents(root, ctx) {
  root.querySelectorAll("[data-lab-game]").forEach((btn) =>
    btn.addEventListener("click", () => {
      ctx.playGlassChime(720);
      cleanupLab();
      labState.activeGame = btn.dataset.labGame;
      ctx.rerenderLab();
    })
  );

  const canvas = root.querySelector("#arcade-canvas");
  const overlay = root.querySelector("#arcade-overlay");
  const ovTitle = root.querySelector("#arcade-overlay-title");
  const scoreEl = root.querySelector("#arcade-score");
  const bestEl = root.querySelector("#arcade-best");
  const startBtn = root.querySelector("#arcade-start-btn");
  const restartBtn = root.querySelector("#arcade-restart-btn");
  const pauseBtn = root.querySelector("#arcade-pause-btn");
  if (!canvas) return;

  const setScore = (val) => {
    if (scoreEl) scoreEl.textContent = String(val);
    const best = saveHighScore(labState.activeGame, val);
    if (bestEl) bestEl.textContent = String(best);
  };
  const showOverlay = (title) => {
    if (ovTitle) ovTitle.textContent = title;
    if (overlay) overlay.style.display = "flex";
  };
  const hideOverlay = () => {
    if (overlay) overlay.style.display = "none";
  };

  let controller = null;
  if (labState.activeGame === "snake") controller = createSnakeGame(canvas, setScore, showOverlay, ctx);
  else if (labState.activeGame === "tetris") controller = createTetrisGame(canvas, setScore, showOverlay, ctx);
  else controller = createFlappyGame(canvas, setScore, showOverlay, ctx);

  activeGameCleanup = () => controller.destroy();

  const begin = () => {
    hideOverlay();
    controller.start();
  };
  startBtn?.addEventListener("click", begin);
  restartBtn?.addEventListener("click", begin);
  pauseBtn?.addEventListener("click", () => {
    const paused = controller.togglePause();
    pauseBtn.innerHTML = paused ? `${icon("play", 13)} Lanjut` : `${icon("pause", 13)} Jeda`;
  });

  root.querySelectorAll("[data-pad]").forEach((btn) =>
    btn.addEventListener("click", () => controller.input(btn.dataset.pad))
  );
}

function createSnakeGame(canvas, setScore, showOverlay, ctx) {
  const g = canvas.getContext("2d");
  const grid = 20;
  const cols = Math.floor(canvas.width / grid);
  const rows = Math.floor(canvas.height / grid);
  let snake = [];
  let dir = { x: 1, y: 0 };
  let nextDir = { x: 1, y: 0 };
  let food = { x: 10, y: 10 };
  let score = 0;
  let running = false;
  let paused = false;
  let timer = null;

  const placeFood = () => {
    food = { x: Math.floor(Math.random() * cols), y: Math.floor(Math.random() * rows) };
  };

  const draw = () => {
    g.fillStyle = "#0b0d15";
    g.fillRect(0, 0, canvas.width, canvas.height);
    g.strokeStyle = "rgba(255,255,255,0.04)";
    for (let x = 0; x < cols; x++) {
      g.beginPath(); g.moveTo(x * grid, 0); g.lineTo(x * grid, canvas.height); g.stroke();
    }
    for (let y = 0; y < rows; y++) {
      g.beginPath(); g.moveTo(0, y * grid); g.lineTo(canvas.width, y * grid); g.stroke();
    }
    g.fillStyle = "#F472B6";
    g.beginPath();
    g.arc(food.x * grid + grid / 2, food.y * grid + grid / 2, grid * 0.36, 0, Math.PI * 2);
    g.fill();
    snake.forEach((s, i) => {
      g.fillStyle = i === 0 ? "#34D399" : "rgba(52, 211, 153, 0.68)";
      g.fillRect(s.x * grid + 2, s.y * grid + 2, grid - 4, grid - 4);
    });
  };

  const step = () => {
    if (!running || paused) return;
    dir = nextDir;
    const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };
    if (head.x < 0 || head.y < 0 || head.x >= cols || head.y >= rows || snake.some((s) => s.x === head.x && s.y === head.y)) {
      running = false;
      clearInterval(timer);
      ctx.playGlassChime(280, 0.16);
      showOverlay(`Game Over · Skor ${score}`);
      return;
    }
    snake.unshift(head);
    if (head.x === food.x && head.y === food.y) {
      score += 10;
      setScore(score);
      ctx.playGlassChime(860, 0.06);
      placeFood();
    } else {
      snake.pop();
    }
    draw();
  };

  const input = (cmd) => {
    if (cmd === "up" && dir.y === 0) nextDir = { x: 0, y: -1 };
    if (cmd === "down" && dir.y === 0) nextDir = { x: 0, y: 1 };
    if (cmd === "left" && dir.x === 0) nextDir = { x: -1, y: 0 };
    if (cmd === "right" && dir.x === 0) nextDir = { x: 1, y: 0 };
  };

  const onKey = (e) => {
    if (!running) return;
    const map = { ArrowUp: "up", w: "up", ArrowDown: "down", s: "down", ArrowLeft: "left", a: "left", ArrowRight: "right", d: "right" };
    if (map[e.key]) {
      e.preventDefault();
      input(map[e.key]);
    }
  };
  window.addEventListener("keydown", onKey);

  const start = () => {
    clearInterval(timer);
    snake = [{ x: 6, y: 8 }, { x: 5, y: 8 }, { x: 4, y: 8 }];
    dir = { x: 1, y: 0 };
    nextDir = { x: 1, y: 0 };
    score = 0;
    paused = false;
    running = true;
    setScore(0);
    placeFood();
    draw();
    timer = setInterval(step, 115);
  };

  draw();
  return {
    start,
    input,
    togglePause: () => (paused = !paused),
    destroy: () => {
      clearInterval(timer);
      window.removeEventListener("keydown", onKey);
    },
  };
}

function createTetrisGame(canvas, setScore, showOverlay, ctx) {
  const g = canvas.getContext("2d");
  const COLS = 10;
  const ROWS = 18;
  const SZ = Math.floor(canvas.width / COLS);
  const SHAPES = [
    [[1, 1, 1, 1]],
    [[1, 1], [1, 1]],
    [[0, 1, 0], [1, 1, 1]],
    [[1, 0, 0], [1, 1, 1]],
    [[0, 0, 1], [1, 1, 1]],
    [[0, 1, 1], [1, 1, 0]],
    [[1, 1, 0], [0, 1, 1]],
  ];
  const COLORS = ["#38BDF8", "#FBBF24", "#C084FC", "#FB923C", "#60A5FA", "#34D399", "#F472B6"];

  let board = [];
  let piece = null;
  let score = 0;
  let running = false;
  let paused = false;
  let timer = null;

  const newPiece = () => {
    const idx = Math.floor(Math.random() * SHAPES.length);
    return { m: SHAPES[idx].map((r) => [...r]), color: COLORS[idx], x: 3, y: 0 };
  };

  const collides = (p, ox = 0, oy = 0, mat = p.m) =>
    mat.some((row, dy) =>
      row.some((v, dx) => {
        if (!v) return false;
        const nx = p.x + dx + ox;
        const ny = p.y + dy + oy;
        return nx < 0 || nx >= COLS || ny >= ROWS || (ny >= 0 && board[ny][nx]);
      })
    );

  const draw = () => {
    g.fillStyle = "#0b0d15";
    g.fillRect(0, 0, canvas.width, canvas.height);
    board.forEach((row, y) =>
      row.forEach((col, x) => {
        if (col) {
          g.fillStyle = col;
          g.fillRect(x * SZ + 1, y * SZ + 1, SZ - 2, SZ - 2);
        }
      })
    );
    if (piece) {
      g.fillStyle = piece.color;
      piece.m.forEach((row, dy) =>
        row.forEach((v, dx) => {
          if (v) g.fillRect((piece.x + dx) * SZ + 1, (piece.y + dy) * SZ + 1, SZ - 2, SZ - 2);
        })
      );
    }
  };

  const lockPiece = () => {
    piece.m.forEach((row, dy) =>
      row.forEach((v, dx) => {
        if (v && piece.y + dy >= 0) board[piece.y + dy][piece.x + dx] = piece.color;
      })
    );
    let cleared = 0;
    for (let y = ROWS - 1; y >= 0; y--) {
      if (board[y].every(Boolean)) {
        board.splice(y, 1);
        board.unshift(Array(COLS).fill(null));
        cleared += 1;
        y += 1;
      }
    }
    if (cleared) {
      score += cleared * 100;
      setScore(score);
      ctx.playGlassChime(900, 0.08);
    }
    piece = newPiece();
    if (collides(piece)) {
      running = false;
      clearInterval(timer);
      showOverlay(`Game Over · Skor ${score}`);
    }
  };

  const tick = () => {
    if (!running || paused) return;
    if (!collides(piece, 0, 1)) piece.y += 1;
    else lockPiece();
    draw();
  };

  const input = (cmd) => {
    if (!running || paused || !piece) return;
    if (cmd === "left" && !collides(piece, -1, 0)) piece.x -= 1;
    else if (cmd === "right" && !collides(piece, 1, 0)) piece.x += 1;
    else if (cmd === "down" && !collides(piece, 0, 1)) piece.y += 1;
    else if (cmd === "up") {
      const rot = piece.m[0].map((_, i) => piece.m.map((r) => r[i]).reverse());
      if (!collides(piece, 0, 0, rot)) piece.m = rot;
    }
    draw();
  };

  const onKey = (e) => {
    if (!running) return;
    const map = { ArrowLeft: "left", a: "left", ArrowRight: "right", d: "right", ArrowDown: "down", s: "down", ArrowUp: "up", w: "up" };
    if (map[e.key]) {
      e.preventDefault();
      input(map[e.key]);
    }
  };
  window.addEventListener("keydown", onKey);

  const start = () => {
    clearInterval(timer);
    board = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
    piece = newPiece();
    score = 0;
    paused = false;
    running = true;
    setScore(0);
    draw();
    timer = setInterval(tick, 420);
  };

  board = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
  draw();
  return {
    start,
    input,
    togglePause: () => (paused = !paused),
    destroy: () => {
      clearInterval(timer);
      window.removeEventListener("keydown", onKey);
    },
  };
}

function createFlappyGame(canvas, setScore, showOverlay, ctx) {
  const g = canvas.getContext("2d");
  let y = 180;
  let vy = 0;
  let pipes = [];
  let frame = 0;
  let score = 0;
  let running = false;
  let paused = false;
  let rafId = null;

  const flap = () => {
    if (!running || paused) return;
    vy = -6.2;
    ctx.playGlassChime(760, 0.045);
  };

  const draw = () => {
    g.fillStyle = "#0b0d18";
    g.fillRect(0, 0, canvas.width, canvas.height);
    g.fillStyle = "#6366F1";
    pipes.forEach((p) => {
      g.fillRect(p.x, 0, 44, p.top);
      g.fillRect(p.x, p.top + p.gap, 44, canvas.height - (p.top + p.gap));
    });
    g.fillStyle = "#34D399";
    g.beginPath();
    g.arc(76, y, 12, 0, Math.PI * 2);
    g.fill();
  };

  const loop = () => {
    if (!running) return;
    if (!paused) {
      frame += 1;
      vy += 0.34;
      y += vy;
      if (frame % 92 === 0) {
        pipes.push({ x: canvas.width, top: 60 + Math.random() * 170, gap: 122, passed: false });
      }
      pipes.forEach((p) => {
        p.x -= 2.4;
        if (!p.passed && p.x + 44 < 76) {
          p.passed = true;
          score += 1;
          setScore(score);
        }
      });
      pipes = pipes.filter((p) => p.x > -60);

      const hitPipe = pipes.some((p) => 76 + 11 > p.x && 76 - 11 < p.x + 44 && (y - 11 < p.top || y + 11 > p.top + p.gap));
      if (y < 10 || y > canvas.height - 10 || hitPipe) {
        running = false;
        showOverlay(`Game Over · Skor ${score}`);
        return;
      }
      draw();
    }
    rafId = requestAnimationFrame(loop);
  };

  const onKey = (e) => {
    if (running && (e.code === "Space" || e.key === "ArrowUp")) {
      e.preventDefault();
      flap();
    }
  };
  const onClick = () => flap();
  window.addEventListener("keydown", onKey);
  canvas.addEventListener("pointerdown", onClick);

  const start = () => {
    cancelAnimationFrame(rafId);
    y = 180;
    vy = 0;
    pipes = [];
    frame = 0;
    score = 0;
    paused = false;
    running = true;
    setScore(0);
    loop();
  };

  draw();
  return {
    start,
    input: () => flap(),
    togglePause: () => (paused = !paused),
    destroy: () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("keydown", onKey);
      canvas.removeEventListener("pointerdown", onClick);
    },
  };
}

/* ---------- TERMINAL.EXE + SMART PORTFOLIO ASSISTANT ---------- */
function bindTerminalAndChatEvents(root, ctx) {
  const termOut = root.querySelector("#lab-term-output");
  const termInput = root.querySelector("#lab-term-input");
  const pushTerm = (item) => {
    labState.termHistory.push(item);
    if (labState.termHistory.length > 40) labState.termHistory.shift();
    if (termOut) {
      const div = document.createElement("div");
      div.className = `term-line term-line--${item.type}`;
      if (item.html) div.innerHTML = item.html;
      else div.textContent = item.text;
      termOut.appendChild(div);
      termOut.scrollTop = termOut.scrollHeight;
    }
  };

  const runCmd = (raw) => {
    const cmd = raw.trim();
    if (!cmd) return;
    pushTerm({ type: "cmd", text: `$ ${cmd}` });
    const [head, arg] = cmd.toLowerCase().split(/\s+/);
    const c = getContent();

    if (head === "clear") {
      labState.termHistory = [];
      if (termOut) termOut.innerHTML = "";
      return;
    }
    if (head === "help") {
      pushTerm({ type: "out", text: "Perintah: whoami | projects | skills | certs | modul | games | setup | socials | open <halaman> | clear" });
    } else if (head === "whoami") {
      pushTerm({ type: "out", text: `${c.profile.name} (${c.profile.handle}) — ${c.profile.role} · ${c.profile.location}` });
    } else if (head === "projects") {
      pushTerm({ type: "out", text: c.projects.map((p) => `• ${p.shortTitle} (${p.year})${p.isLive ? " [LIVE]" : ""}`).join("\n") });
    } else if (head === "skills") {
      pushTerm({ type: "out", text: (c.skillMeters || []).map((s) => `${s.name}: ${s.level}%`).join(" | ") });
    } else if (head === "certs") {
      pushTerm({ type: "out", text: (c.certificates || []).map((ct) => `• ${ct.title} (${ct.year})`).join("\n") });
    } else if (head === "modul") {
      pushTerm({ type: "out", text: (c.modules || []).map((m) => `• ${m.title} → ${m.url}`).join("\n") });
    } else if (head === "games") {
      pushTerm({ type: "out", text: (c.profile.gaming || []).map((g) => `• ${g.game}: ${g.detail}`).join("\n") });
    } else if (head === "setup") {
      pushTerm({ type: "out", text: (c.profile.hardware || []).map((h) => `${h.label}: ${h.value}`).join("\n") });
    } else if (head === "socials") {
      pushTerm({ type: "out", text: (c.profile.socials || []).map((s) => `${s.label}: ${s.url}`).join("\n") });
    } else if (head === "open" && arg) {
      ctx.navigate(arg);
    } else {
      pushTerm({ type: "err", text: `Perintah tidak dikenal: '${cmd}'. Ketik 'help' untuk bantuan.` });
    }
    ctx.playGlassChime(740, 0.05);
  };

  root.querySelector("#lab-term-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    runCmd(termInput.value);
    termInput.value = "";
  });
  root.querySelectorAll("[data-term-cmd]").forEach((btn) =>
    btn.addEventListener("click", () => runCmd(btn.dataset.termCmd))
  );
  if (termOut) termOut.scrollTop = termOut.scrollHeight;

  // Smart Portfolio Assistant (dynamically queries live CMS content!)
  const chatList = root.querySelector("#lab-chat-list");
  const chatInput = root.querySelector("#lab-chat-input");
  const pushChat = (role, html) => {
    labState.chatMessages.push({ role, html });
    if (chatList) {
      const el = document.createElement("div");
      el.className = `chat-bubble chat-bubble--${role}`;
      el.innerHTML = html;
      chatList.appendChild(el);
      chatList.scrollTop = chatList.scrollHeight;
    }
  };

  const replySmart = (question) => {
    const q = question.toLowerCase();
    const c = getContent();
    if (q.match(/proyek|project|karya|aplikasi|meambo|we care|library|literise/)) {
      const live = c.projects.filter((p) => p.isLive);
      return `Syahrul memiliki <strong>${c.projects.length} proyek</strong> (${live.length} aktif live):<br/>` +
        live.map((p) => `• <strong>${esc(p.shortTitle)}</strong> — ${esc(p.shortDesc)}`).join("<br/>");
    }
    if (q.match(/skill|keahlian|bahasa|stack|react|python|c\+\+/)) {
      return `Skill utama Syahrul:<br/>` +
        (c.skillMeters || []).map((s) => `• <strong>${esc(s.name)}</strong> (${s.level}%)`).join("<br/>");
    }
    if (q.match(/sertifikat|prestasi|juara|tekken|astra|hafalan|ppmp/)) {
      return `Terdapat <strong>${(c.certificates || []).length} sertifikat</strong> di menu <em>Sertifikat &amp; Modul</em>:<br/>` +
        (c.certificates || []).map((ct) => `• <strong>${esc(ct.title)}</strong> (${esc(ct.year)})`).join("<br/>");
    }
    if (q.match(/laptop|setup|hardware|mouse|keyboard|game|ml|mobile legend|valorant/)) {
      const hw = (c.profile.hardware || []).map((h) => `• <strong>${esc(h.label)}:</strong> ${esc(h.value)}`).join("<br/>");
      const gm = (c.profile.gaming || []).map((g) => `• <strong>${esc(g.game)}</strong> (${esc(g.detail)})`).join("<br/>");
      return `<strong>Hardware Setup:</strong><br/>${hw}<br/><br/><strong>Game Favorit:</strong><br/>${gm}`;
    }
    if (q.match(/kontak|hubungi|email|discord|ig|instagram|linkedin|saweria/)) {
      return `Hubungi Syahrul melalui:<br/>• Email: <strong>${esc(c.profile.email)}</strong><br/>• GitHub / LinkedIn / Discord / Instagram tersedia di halaman <strong>About</strong> &amp; <strong>Contact</strong>!`;
    }
    if (q.match(/modul|kuliah|uho|asisten|dosen|pbo|adpl/)) {
      return `Syahrul berpengalaman <strong>2 tahun sebagai Asisten Dosen Algoritma Pemrograman di Universitas Halu Oleo (2024–2026)</strong>. Materi referensi kuliah dan arsip modul juga dapat dibuka di menu <em>Sertifikat &amp; Modul</em>.`;
    }
    return `Saya bisa bantu cek info tentang <strong>proyek live</strong>, <strong>skill &amp; tech stack</strong>, <strong>7 sertifikat</strong>, <strong>modul kuliah</strong>, <strong>setup laptop &amp; game</strong>, atau <strong>kontak Syahrul</strong>. Coba klik salah satu tombol pertanyaan di bawah.`;
  };

  const ask = (text) => {
    const q = text.trim();
    if (!q) return;
    pushChat("user", esc(q));
    ctx.playGlassChime(780, 0.05);
    setTimeout(() => pushChat("bot", replySmart(q)), 180);
  };

  root.querySelector("#lab-chat-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    ask(chatInput.value);
    chatInput.value = "";
  });
  root.querySelectorAll("[data-chat-ask]").forEach((btn) =>
    btn.addEventListener("click", () => ask(btn.dataset.chatAsk))
  );
  if (chatList) chatList.scrollTop = chatList.scrollHeight;

  // Spatial visual system toggles
  root.querySelectorAll("[data-sys-toggle]").forEach((btn) =>
    btn.addEventListener("click", () => {
      const key = btn.dataset.sysToggle;
      const nextVal = ctx.togglePref(key);
      const sw = btn.querySelector(".spatial-switch");
      if (sw) sw.classList.toggle("on", nextVal);
      btn.setAttribute("aria-pressed", String(nextVal));
    })
  );
}
