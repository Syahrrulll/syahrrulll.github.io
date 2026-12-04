import {
  clearAdminAuthentication,
  compressImageFile,
  getContent,
  getStoreMeta,
  hashPasscode,
  importContentJson,
  initStore,
  isAdminAuthenticated,
  loadGithubConfig,
  publishContentToGitHub,
  resetFactoryDefaults,
  resetLocalChanges,
  saveGithubConfig,
  serializeContentJson,
  setAdminAuthenticated,
  subscribeContent,
  updateContent,
  verifyAdminPasscode,
} from "./store.js";
import { icon } from "./icons.js";

/* ============================================================
   LOCAL INTERACTION STORAGE (SHARED WITH index.html)
   ============================================================ */
const STORAGE_KEYS = {
  guestbook: "syahrul_guestbook",
  inquiries: "syahrul_inquiries_v1",
  bookings: "syahrul_bookings_v1",
};

function loadJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function saveJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* ignore */
  }
}

const getInquiries = () => loadJSON(STORAGE_KEYS.inquiries, []);
const getBookings = () => loadJSON(STORAGE_KEYS.bookings, []);
const getGuestbook = () =>
  loadJSON(STORAGE_KEYS.guestbook, [
    {
      id: "welcome-sys",
      name: "Syahrul Mubarak",
      msg: "Selamat datang di Spatial Space saya! Silakan tinggalkan pesan, kesan, atau ajakan kolaborasi di dinding buku tamu ini.",
      time: "PINNED",
    },
  ]);

/* ============================================================
   STUDIO STATE & UTILITIES
   ============================================================ */
const VALID_SECTIONS = [
  "dashboard",
  "visual",
  "projects",
  "media",
  "certificates",
  "editorial",
  "skills-cv",
  "inbox",
  "publish",
];

const state = {
  section: "dashboard",
  editorialTab: "articles", // articles | experience | modules
  selectedProjectId: null,
  selectedCertId: null,
  selectedArticleId: null,
  mediaFilter: "All",
  publishing: false,
  mobileMenuOpen: false,
};

function esc(str) {
  return String(str ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function slugify(str) {
  return (
    String(str || "item")
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || `item-${Date.now()}`
  );
}

function formatDate(iso) {
  if (!iso) return "-";
  try {
    return new Intl.DateTimeFormat("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function showToast(message, tone = "ok") {
  const stack = document.getElementById("studio-toast-stack");
  if (!stack) return;
  const dotColor = tone === "warn" ? "#f59e0b" : tone === "danger" ? "#ef4444" : tone === "info" ? "#38bdf8" : "#10b981";
  const el = document.createElement("div");
  el.className = "studio-toast";
  el.innerHTML = `<span class="status-dot" style="background:${dotColor};box-shadow:0 0 8px ${dotColor};"></span><span>${esc(message)}</span>`;
  stack.appendChild(el);
  setTimeout(() => {
    el.style.opacity = "0";
    el.style.transform = "translateY(8px)";
    el.style.transition = "all 0.2s ease";
    setTimeout(() => el.remove(), 220);
  }, 3000);
}

function triggerDownload(filename, text, mime = "application/json;charset=utf-8") {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* ============================================================
   SVG ICON SET (CRISP 16px LINEAR STROKE)
   ============================================================ */
const ICONS = {
  dashboard: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="6" height="6" rx="1.5"/><rect x="11" y="3" width="6" height="4" rx="1.5"/><rect x="11" y="9.5" width="6" height="7.5" rx="1.5"/><rect x="3" y="11.5" width="6" height="5.5" rx="1.5"/></svg>`,
  visual: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="10" cy="7" r="3"/><path d="M4.5 16.5c.8-3 2.8-4.5 5.5-4.5s4.7 1.5 5.5 4.5"/></svg>`,
  projects: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6.5A1.5 1.5 0 0 1 4.5 5h3.8l1.6 1.8h5.6A1.5 1.5 0 0 1 17 8.3v6.7a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 3 15V6.5z"/></svg>`,
  media: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="14" height="12" rx="2"/><circle cx="7.2" cy="8.2" r="1.2"/><path d="M17 13.5l-3.6-3.6-4.4 4.4-2-2L3.8 15.5"/></svg>`,
  certificates: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="10" cy="8" r="4.2"/><path d="M7.3 11.7L6.2 17l3.8-2 3.8 2-1.1-5.3"/></svg>`,
  editorial: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4.5h12M4 9.5h12M4 14.5h7"/></svg>`,
  skills: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5.5 3h6.5L15.5 6.5V16a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z"/><path d="M12 3v3.5h3.5M7.5 10.5h5M7.5 13.5h3.5"/></svg>`,
  inbox: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4.5" width="14" height="11" rx="2"/><path d="M3.5 6l6.5 4.8L16.5 6"/></svg>`,
  publish: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M10 14V4M6 8l4-4 4 4"/><path d="M4 15.5h12"/></svg>`,
};

const SECTION_META = {
  dashboard: { title: "Dashboard", group: "Workspace" },
  visual: { title: "Visual, Profil & Beranda", group: "Workspace" },
  projects: { title: "Manajemen Proyek", group: "Konten" },
  media: { title: "Galeri Media", group: "Konten" },
  certificates: { title: "Sertifikat & Prestasi", group: "Konten" },
  editorial: { title: "Catatan, Karier & Modul", group: "Konten" },
  "skills-cv": { title: "Keahlian & Resume CV", group: "Konten" },
  inbox: { title: "Inbox, Call & Buku Tamu", group: "Operasional" },
  publish: { title: "Publish GitHub & Keamanan", group: "Operasional" },
};

/* ============================================================
   STANDALONE VAULT LOGIN SCREEN
   ============================================================ */
function renderLoginScreen(content) {
  const hint = content.admin?.hint || "Default passcode awal: syahrul2026";
  return `
    <div class="vault-screen">
      <aside class="vault-brand-pane">
        <div class="vault-brand-top">
          <div class="vault-logo-row">
            <div class="vault-logo-mark">SM</div>
            <div>
              <div style="font-family:var(--font-display);font-size:15px;font-weight:800;">Syahrul Studio CMS</div>
              <div style="font-family:var(--font-mono);font-size:11px;color:var(--text-muted);">syahrrulll.github.io/admin</div>
            </div>
          </div>
        </div>

        <div class="vault-brand-mid">
          <span class="pill pill--ok" style="margin-bottom:16px;">● Standalone Content Engine</span>
          <h1 class="vault-headline">Kelola seluruh isi portofolio dari satu studio terpisah.</h1>
          <p class="vault-sub">
            Atur proyek, gambar cover, galeri sertifikat, profil, CV dwi-bahasa, serta publish langsung file <code>data/content.json</code> ke GitHub Pages tanpa menyentuh kode.
          </p>
          <div class="vault-metrics">
            <div class="vault-metric">
              <strong>${content.projects.length}</strong>
              <span>PROYEK</span>
            </div>
            <div class="vault-metric">
              <strong>${(content.certificates || []).length}</strong>
              <span>SERTIFIKAT</span>
            </div>
            <div class="vault-metric">
              <strong>${content.media.length}</strong>
              <span>ASET MEDIA</span>
            </div>
          </div>
        </div>

        <div class="vault-brand-foot">
          <a href="index.html" class="btn btn-ghost">← Kembali ke Situs Portofolio Publik</a>
        </div>
      </aside>

      <main class="vault-form-pane">
        <form class="vault-card" id="vault-login-form">
          <div>
            <span class="pill" style="margin-bottom:10px;">ADMIN AUTHENTICATION</span>
            <h2 style="font-family:var(--font-display);font-size:22px;font-weight:800;letter-spacing:-0.02em;">Masuk ke Admin Studio</h2>
            <p style="font-size:13px;color:var(--text-secondary);margin-top:4px;">
              Halaman ini khusus pemilik portofolio dan terpisah dari tampilan publik.
            </p>
          </div>

          <div class="field">
            <label class="field-label" for="vault-pass">Passcode Admin</label>
            <div style="position:relative;">
              <input class="input" id="vault-pass" type="password" required autocomplete="current-password" placeholder="Masukkan passcode..." style="padding-right:46px;" />
              <button type="button" id="vault-pass-toggle" style="position:absolute;right:10px;top:50%;transform:translateY(-50%);display:inline-flex;align-items:center;color:var(--text-muted);padding:4px 6px;" title="Lihat passcode">${icon("eye", 15)}</button>
            </div>
            <div id="vault-err" style="font-size:12px;color:#fca5a5;min-height:17px;"></div>
          </div>

          <label style="display:flex;align-items:center;gap:8px;font-size:12.5px;color:var(--text-secondary);cursor:pointer;">
            <input type="checkbox" id="vault-remember" checked />
            <span>Simpan sesi masuk di browser ini</span>
          </label>

          <button type="submit" class="btn btn-primary" style="width:100%;height:42px;font-size:13.5px;">Buka Dashboard Studio →</button>

          <div class="callout icon-inline" style="padding:11px 13px;font-size:12px;justify-content:center;">
            ${icon("lightbulb", 14)} <span>${esc(hint)}</span>
          </div>

          <a href="index.html" style="font-size:12px;color:var(--text-muted);text-align:center;text-decoration:underline;">← Kembali ke Halaman Publik</a>
        </form>
      </main>
    </div>
  `;
}

/* ============================================================
   3-ZONE STUDIO SHELL (SIDEBAR + TOPBAR + WORKSPACE)
   ============================================================ */
function renderStudioShell(content) {
  const meta = getStoreMeta();
  const curMeta = SECTION_META[state.section] || SECTION_META.dashboard;
  const inboxTotal = getInquiries().length + getBookings().length + getGuestbook().length;

  const navGroups = [
    {
      label: "Workspace",
      items: [
        { id: "dashboard", label: "Dashboard", icon: ICONS.dashboard },
        { id: "visual", label: "Visual & Beranda", icon: ICONS.visual },
      ],
    },
    {
      label: "Manajemen Konten",
      items: [
        { id: "projects", label: "Proyek", icon: ICONS.projects, badge: content.projects.length },
        { id: "media", label: "Galeri Media", icon: ICONS.media, badge: content.media.length },
        { id: "certificates", label: "Sertifikat", icon: ICONS.certificates, badge: (content.certificates || []).length },
        { id: "editorial", label: "Catatan & Karier", icon: ICONS.editorial, badge: content.articles.length },
        { id: "skills-cv", label: "Keahlian & CV", icon: ICONS.skills },
      ],
    },
    {
      label: "Operasional",
      items: [
        { id: "inbox", label: "Inbox & Buku Tamu", icon: ICONS.inbox, badge: inboxTotal },
        { id: "publish", label: "Publish & Keamanan", icon: ICONS.publish },
      ],
    },
  ];

  let viewHtml = "";
  if (state.section === "dashboard") viewHtml = renderDashboard(content, meta);
  else if (state.section === "visual") viewHtml = renderVisualSection(content);
  else if (state.section === "projects") viewHtml = renderProjectsSection(content);
  else if (state.section === "media") viewHtml = renderMediaSection(content);
  else if (state.section === "certificates") viewHtml = renderCertificatesSection(content);
  else if (state.section === "editorial") viewHtml = renderEditorialSection(content);
  else if (state.section === "skills-cv") viewHtml = renderSkillsCvSection(content);
  else if (state.section === "inbox") viewHtml = renderInboxSection();
  else if (state.section === "publish") viewHtml = renderPublishSection(content, meta);

  return `
    <div class="studio-shell">
      <div class="sidebar-scrim ${state.mobileMenuOpen ? "open" : ""}" id="sidebar-scrim"></div>

      <aside class="studio-sidebar ${state.mobileMenuOpen ? "open" : ""}" aria-label="Menu Admin Studio">
        <div class="sidebar-workspace">
          <img class="sidebar-avatar" src="${esc(content.site.topbarAvatar || "image/profil.jpg")}" alt="${esc(content.profile.name)}" />
          <div style="min-width:0;">
            <div class="sidebar-ws-name">Syahrul Studio</div>
            <div class="sidebar-ws-sub">
              <span class="status-dot ${meta.hasLocalOverride ? "status-dot--draft" : "status-dot--ok"}"></span>
              <span>${meta.hasLocalOverride ? "Draft Lokal" : "Tersinkron"}</span>
            </div>
          </div>
        </div>

        ${navGroups
          .map(
            (g) => `
          <div class="sidebar-group">
            <div class="sidebar-group__label">${esc(g.label)}</div>
            ${g.items
              .map(
                (item) => `
              <button type="button" class="nav-item ${state.section === item.id ? "active" : ""}" data-nav="${item.id}">
                <span class="nav-item__left">
                  ${item.icon}
                  <span>${esc(item.label)}</span>
                </span>
                ${item.badge !== undefined ? `<span class="nav-badge">${item.badge}</span>` : ""}
              </button>
            `
              )
              .join("")}
          </div>
        `
          )
          .join("")}

        <div class="sidebar-footer">
          <a href="index.html" target="_blank" rel="noopener noreferrer" class="btn btn-ghost" style="width:100%;justify-content:flex-start;">
            ${icon("externalLink", 14)} Buka Situs Publik
          </a>
          <button type="button" class="btn btn-ghost" id="studio-lock-btn" style="width:100%;justify-content:flex-start;color:var(--text-secondary);">
            ${icon("lock", 14)} Kunci Sesi Admin
          </button>
        </div>
      </aside>

      <div class="studio-main">
        <header class="studio-topbar">
          <div class="topbar-left">
            <button type="button" class="mobile-menu-btn" id="mobile-menu-btn" aria-label="Buka menu">${icon("menu", 16)}</button>
            <div class="breadcrumb">
              <span>Syahrul Studio</span>
              <span>/</span>
              <span>${esc(curMeta.group)}</span>
              <span>/</span>
              <strong>${esc(curMeta.title)}</strong>
            </div>
          </div>

          <div class="topbar-actions">
            <span class="pill ${meta.hasLocalOverride ? "pill--warn" : "pill--ok"}" title="Status perubahan konten">
              <span class="status-dot ${meta.hasLocalOverride ? "status-dot--draft" : "status-dot--ok"}"></span>
              ${meta.hasLocalOverride ? "Draft Lokal Aktif" : "Tersinkron"}
            </span>
            <a href="index.html" target="_blank" rel="noopener noreferrer" class="btn btn-ghost btn-sm">${icon("eye", 14)} Preview</a>
            <button type="button" class="btn btn-ghost btn-sm" id="topbar-export-btn">${icon("download", 13)} JSON</button>
            <button type="button" class="btn btn-accent btn-sm" data-nav="publish">${icon("upload", 13)} Publish</button>
          </div>
        </header>

        <main class="studio-content" id="studio-content">
          ${viewHtml}
        </main>
      </div>
    </div>
  `;
}

/* ============================================================
   SECTION 1: DASHBOARD
   ============================================================ */
function renderDashboard(content, meta) {
  const liveCount = content.projects.filter((p) => p.isLive).length;
  const inquiries = getInquiries();
  const bookings = getBookings();
  const guestbook = getGuestbook();

  return `
    <div class="page-header">
      <div>
        <h1 class="page-title">Ringkasan Workspace</h1>
        <p class="page-desc">Setiap perubahan di studio ini langsung tersinkron secara real-time ke halaman portofolio utama.</p>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button type="button" class="btn btn-primary" id="dash-new-project">+ Tambah Proyek</button>
        <button type="button" class="btn btn-ghost" data-nav="media">↑ Upload Gambar</button>
      </div>
    </div>

    <div class="kpi-strip">
      <div class="kpi-card">
        <div class="kpi-card__label">Total Proyek</div>
        <div class="kpi-card__val">${content.projects.length}</div>
        <div class="kpi-card__sub">${liveCount} aplikasi live online</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-card__label">Sertifikat &amp; Modul</div>
        <div class="kpi-card__val" style="color:var(--accent);">${(content.certificates || []).length} / ${(content.modules || []).length}</div>
        <div class="kpi-card__sub">${content.articles.length} catatan pengalaman aktif</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-card__label">Galeri Media</div>
        <div class="kpi-card__val" style="color:var(--info);">${content.media.length}</div>
        <div class="kpi-card__sub">Siap dipasang ke kartu &amp; banner</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-card__label">Interaksi Pengunjung</div>
        <div class="kpi-card__val" style="color:var(--warn);">${inquiries.length + bookings.length + guestbook.length}</div>
        <div class="kpi-card__sub">${inquiries.length} brief · ${bookings.length} call · ${guestbook.length} tamu</div>
      </div>
    </div>

    <div class="grid-2">
      <div class="card" style="display:flex;flex-direction:column;gap:14px;">
        <div class="card-header" style="margin-bottom:0;">
          <div>
            <h2 class="card-title">Aset Visual Aktif</h2>
            <p class="card-sub">Pratinjau gambar utama yang tampil di situs publik.</p>
          </div>
          <button type="button" class="btn btn-ghost btn-sm" data-nav="visual">Atur Visual →</button>
        </div>
        <div class="grid-3">
          <div class="asset-card" style="padding:8px;">
            <div class="asset-preview" style="height:96px;"><img src="${esc(content.site.backdropImage)}" alt="Backdrop" /></div>
            <div style="font-size:11.5px;font-weight:600;text-align:center;">Backdrop Utama</div>
          </div>
          <div class="asset-card" style="padding:8px;">
            <div class="asset-preview" style="height:96px;"><img src="${esc(content.site.aboutPortrait)}" alt="Portrait" /></div>
            <div style="font-size:11.5px;font-weight:600;text-align:center;">Foto Profil</div>
          </div>
          <div class="asset-card" style="padding:8px;">
            <div class="asset-preview" style="height:96px;"><img src="${esc(content.projects[0]?.image || "")}" alt="Hero" /></div>
            <div style="font-size:11.5px;font-weight:600;text-align:center;">Proyek #1</div>
          </div>
        </div>
        <div class="callout">
          <strong>Alur publikasi GitHub Pages:</strong><br/>
          1. Edit gambar/teks di studio ini → otomatis tersimpan di <strong>IndexedDB</strong> dan tab portofolio publik langsung berubah secara real-time.<br/>
          2. Buka menu <strong>Publish &amp; Keamanan</strong> untuk commit langsung <code>data/content.json</code> ke repo GitHub Anda agar aktif untuk semua pengunjung.
        </div>
      </div>

      <div class="card" style="display:flex;flex-direction:column;gap:12px;">
        <div class="card-header" style="margin-bottom:0;">
          <div>
            <h2 class="card-title">Status Sistem &amp; Akses Cepat</h2>
            <p class="card-sub">Informasi sinkronisasi penyimpanan lokal dan repo.</p>
          </div>
        </div>
        <div class="meta-table">
          <div class="meta-row"><span>URL Admin Terpisah</span><strong><code>/admin.html</code> &amp; <code>/admin/</code></strong></div>
          <div class="meta-row"><span>Terakhir diperbarui</span><strong>${formatDate(meta.updatedAt)}</strong></div>
          <div class="meta-row"><span>Status Draft</span><strong>${meta.hasLocalOverride ? "Perubahan Lokal Aktif (Belum Publish)" : "Sinkron dengan content.json"}</strong></div>
          <div class="meta-row"><span>Latest Work Aktif</span><strong>${(content.site.latestWorkIds || []).length} kartu scrollable</strong></div>
          <div class="meta-row"><span>Live Sync Tab Publik</span><strong style="color:var(--accent);">● Aktif (BroadcastChannel)</strong></div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:auto;">
          <button type="button" class="btn btn-ghost" data-nav="certificates">${icon("award", 14)} Kelola Sertifikat</button>
          <button type="button" class="btn btn-ghost" data-nav="skills-cv">${icon("fileText", 14)} Edit Skill &amp; CV</button>
          <button type="button" class="btn btn-ghost" data-nav="inbox">${icon("mail", 14)} Buka Inbox (${inquiries.length})</button>
          <button type="button" class="btn btn-accent" data-nav="publish">${icon("rocket", 14)} Publish GitHub</button>
        </div>
      </div>
    </div>
  `;
}

/* ============================================================
   SECTION 2: VISUAL, PROFIL & KURASI BERANDA
   ============================================================ */
function renderVisualSection(content) {
  const { site, profile, projects } = content;
  const globalImgs = [
    { key: "backdropImage", label: "Background Utama", val: site.backdropImage, hint: "Latar ruang kaca portofolio" },
    { key: "aboutPortrait", label: "Foto Profil About", val: site.aboutPortrait, hint: "Foto besar di kartu About" },
    { key: "topbarAvatar", label: "Avatar Topbar", val: site.topbarAvatar, hint: "Foto kecil di header situs" },
    { key: "contactHeroImage", label: "Banner Contact", val: site.contactHeroImage, hint: "Latar kartu ajakan kontak" },
  ];

  const slotSelect = (name, selectedId) => `
    <select class="select" name="${name}">
      ${projects.map((p) => `<option value="${esc(p.id)}" ${p.id === selectedId ? "selected" : ""}>${esc(p.shortTitle)} (${esc(p.year)})</option>`).join("")}
    </select>
  `;

  return `
    <div class="page-header">
      <div>
        <h1 class="page-title">Visual, Profil &amp; Kurasi Beranda</h1>
        <p class="page-desc">Ganti gambar global situs, identitas profil, dan susunan proyek di halaman beranda.</p>
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">Gambar Global Situs</h2>
          <p class="card-sub">Upload langsung dari perangkat atau pilih aset dari Galeri Media.</p>
        </div>
        <button type="button" class="btn btn-ghost btn-sm" data-nav="media">Buka Galeri Media →</button>
      </div>
      <div class="grid-4">
        ${globalImgs
          .map(
            (g) => `
          <div class="asset-card">
            <div class="asset-preview"><img src="${esc(g.val)}" alt="${esc(g.label)}" id="prev-site-${g.key}" /></div>
            <div>
              <div style="font-family:var(--font-display);font-size:13px;font-weight:700;">${esc(g.label)}</div>
              <div style="font-size:11.5px;color:var(--text-muted);">${esc(g.hint)}</div>
            </div>
            <input class="input" data-site-img-input="${g.key}" value="${esc(g.val)}" style="font-size:11.5px;padding:7px 9px;" />
            <div style="display:flex;gap:6px;">
              <label class="btn btn-ghost btn-sm" style="flex:1;cursor:pointer;">
                <input type="file" accept="image/*" data-site-img-upload="${g.key}" style="display:none;" />
                ↑ Upload
              </label>
              <button type="button" class="btn btn-ghost btn-sm" style="flex:1;" data-pick-media="site:${g.key}">${icon("image", 13)} Galeri</button>
            </div>
          </div>
        `
          )
          .join("")}
      </div>
    </div>

    <form class="card" id="form-profile" style="display:flex;flex-direction:column;gap:16px;">
      <div class="card-header" style="margin-bottom:0;">
        <div>
          <h2 class="card-title">Identitas Profil &amp; Bio</h2>
          <p class="card-sub">Tampil di topbar, halaman About, Resume, dan Contact.</p>
        </div>
        <button type="submit" class="btn btn-primary">Simpan Profil ✓</button>
      </div>
      <div class="grid-3">
        <div class="field"><label class="field-label">Nama Lengkap</label><input class="input" name="name" value="${esc(profile.name)}" required /></div>
        <div class="field"><label class="field-label">Nama Pendek (Topbar)</label><input class="input" name="shortName" value="${esc(profile.shortName || "Syahrul Mubarak")}" placeholder="Syahrul Mubarak" /></div>
        <div class="field"><label class="field-label">Role Singkat (Topbar)</label><input class="input" name="shortRole" value="${esc(profile.shortRole)}" /></div>
        <div class="field"><label class="field-label">Role / Jabatan Lengkap</label><input class="input" name="role" value="${esc(profile.role)}" required /></div>
        <div class="field"><label class="field-label">Email Langsung</label><input class="input" name="email" type="email" value="${esc(profile.email)}" required /></div>
        <div class="field"><label class="field-label">Status Ketersediaan</label><input class="input" name="availability" value="${esc(profile.availability)}" /></div>
      </div>
      <div class="grid-2">
        <div class="field"><label class="field-label">Lokasi &amp; Zona Waktu</label><input class="input" name="location" value="${esc(profile.location)}" /></div>
        <div class="field"><label class="field-label">Judul Tab Browser (Page Title)</label><input class="input" name="siteTitle" value="${esc(site.title)}" /></div>
      </div>
      <div class="field"><label class="field-label">Headline Bio (About)</label><input class="input" name="bioHeadline" value="${esc(profile.bioHeadline)}" /></div>
      <div class="field"><label class="field-label">Deskripsi Bio</label><textarea class="textarea" name="bioBody">${esc(profile.bioBody)}</textarea></div>
    </form>

    <form class="card" id="form-curation" style="display:flex;flex-direction:column;gap:16px;">
      <div class="card-header" style="margin-bottom:0;">
        <div>
          <h2 class="card-title">Kurasi Susunan Halaman Beranda</h2>
          <p class="card-sub">Tentukan slide Hero, daftar scroll Latest Work, dan 4 kartu Selected Projects.</p>
        </div>
        <button type="submit" class="btn btn-primary">Simpan Susunan ✓</button>
      </div>
      <div class="grid-3">
        <div class="asset-card">
          <div style="font-family:var(--font-display);font-size:13px;font-weight:700;color:var(--info);">Hero Carousel (3 Slide)</div>
          ${[0, 1, 2].map((i) => slotSelect(`hero_${i}`, site.heroSlideIds?.[i] || projects[i]?.id)).join("")}
        </div>
        <div class="asset-card">
          <div style="font-family:var(--font-display);font-size:13px;font-weight:700;color:var(--warn);">Latest Work (Scroll Panel Kiri)</div>
          <div style="display:flex;flex-direction:column;gap:6px;max-height:190px;overflow-y:auto;padding-right:4px;">
            ${projects
              .map((p) => {
                const checked = (site.latestWorkIds || []).includes(p.id);
                return `
                  <label style="display:flex;align-items:center;gap:8px;font-size:12px;cursor:pointer;padding:5px 8px;border-radius:7px;background:rgba(255,255,255,0.03);">
                    <input type="checkbox" name="latest_work_ids" value="${esc(p.id)}" ${checked ? "checked" : ""} />
                    <span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(p.shortTitle)} <span style="color:var(--text-muted);">(${esc(p.year)})</span></span>
                  </label>
                `;
              })
              .join("")}
          </div>
        </div>
        <div class="asset-card">
          <div style="font-family:var(--font-display);font-size:13px;font-weight:700;color:var(--accent);">Selected Projects (4 Kartu Bawah)</div>
          ${[0, 1, 2, 3].map((i) => slotSelect(`selected_${i}`, site.selectedHomeIds?.[i] || projects[i]?.id)).join("")}
        </div>
      </div>
    </form>

    <form class="card" id="form-socials" style="display:flex;flex-direction:column;gap:16px;">
      <div class="card-header" style="margin-bottom:0;">
        <div>
          <h2 class="card-title">Akun Media Sosial &amp; Foto Profil (Dropdown Topbar)</h2>
          <p class="card-sub">Atur foto profil, username, dan tautan tiap akun media sosial yang tampil di menu dropdown kanan atas.</p>
        </div>
        <button type="submit" class="btn btn-primary">Simpan Medsos ✓</button>
      </div>
      <div class="grid-3">
        ${(profile.socials || [])
          .map(
            (s, i) => `
          <div class="asset-card" style="gap:10px;">
            <div style="display:flex;align-items:center;gap:10px;">
              <img src="${esc(s.avatar || "image/profil.jpg")}" alt="${esc(s.label)}" style="width:42px;height:42px;border-radius:50%;object-fit:cover;border:1.5px solid var(--border-subtle);flex-shrink:0;" />
              <div style="min-width:0;flex:1;">
                <div style="font-family:var(--font-display);font-size:13px;font-weight:700;">${esc(s.label)}</div>
                <div style="font-size:11px;color:var(--text-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(s.handle || "")}</div>
              </div>
            </div>
            <input class="input" name="soc_handle_${i}" value="${esc(s.handle || "")}" placeholder="Username / Handle" style="font-size:12px;padding:7px 9px;" />
            <input class="input" name="soc_url_${i}" value="${esc(s.url)}" placeholder="https://..." style="font-size:11.5px;padding:7px 9px;" />
            <input class="input" name="soc_avatar_${i}" value="${esc(s.avatar || "image/profil.jpg")}" placeholder="assets/avatars/..." style="font-size:11px;padding:6px 9px;" />
            <div style="display:flex;gap:6px;">
              <label class="btn btn-ghost btn-sm" style="flex:1;cursor:pointer;">
                <input type="file" accept="image/*" data-social-avatar-upload="${i}" style="display:none;" />
                ↑ Upload Foto
              </label>
              <button type="button" class="btn btn-ghost btn-sm" style="flex:1;" data-pick-media="social-avatar:${i}">${icon("image", 13)} Galeri</button>
            </div>
          </div>
        `
          )
          .join("")}
      </div>
    </form>
  `;
}

/* ============================================================
   SECTION 3: PROJECTS MASTER-DETAIL INSPECTOR
   ============================================================ */
function renderProjectsSection(content) {
  const projects = content.projects;
  if (!state.selectedProjectId || !projects.some((p) => p.id === state.selectedProjectId)) {
    state.selectedProjectId = projects[0]?.id || null;
  }
  const active = projects.find((p) => p.id === state.selectedProjectId);
  const allCats = ["Live Apps", "AI & Data", "Web App", "Mobile App", "GitHub Repo", "Arsip"];

  return `
    <div class="page-header">
      <div>
        <h1 class="page-title">Manajemen Proyek (${projects.length})</h1>
        <p class="page-desc">Tambah, ubah urutan, ganti cover &amp; screenshot, atau edit studi kasus secara dinamis.</p>
      </div>
      <button type="button" class="btn btn-primary" id="btn-add-project">+ Tambah Proyek Baru</button>
    </div>

    <div class="inspector-layout">
      <div class="card inspector-list-card">
        <div style="font-family:var(--font-mono);font-size:11px;color:var(--text-muted);text-transform:uppercase;">Daftar Proyek</div>
        <div class="inspector-list">
          ${projects
            .map(
              (p, i) => `
            <div class="inspector-row ${p.id === active?.id ? "active" : ""}" data-select-proj="${esc(p.id)}">
              <img src="${esc(p.image)}" alt="${esc(p.shortTitle)}" />
              <div style="min-width:0;flex:1;">
                <div class="inspector-row__title">${esc(p.shortTitle)}</div>
                <div class="inspector-row__meta">${esc(p.category)} · ${esc(p.year)}${p.isLive ? " · ● Live" : ""}</div>
              </div>
              <div class="order-btns">
                <button type="button" class="order-btn" data-move-proj="${esc(p.id)}" data-dir="-1" ${i === 0 ? "disabled" : ""} title="Naik">↑</button>
                <button type="button" class="order-btn" data-move-proj="${esc(p.id)}" data-dir="1" ${i === projects.length - 1 ? "disabled" : ""} title="Turun">↓</button>
              </div>
            </div>
          `
            )
            .join("")}
        </div>
      </div>

      ${
        active
          ? `
        <form class="card" id="form-project" style="display:flex;flex-direction:column;gap:18px;">
          <div class="card-header" style="margin-bottom:0;padding-bottom:14px;border-bottom:1px solid var(--border-hairline);">
            <div>
              <h2 style="font-family:var(--font-display);font-size:18px;font-weight:800;">${esc(active.shortTitle)}</h2>
              <span style="font-family:var(--font-mono);font-size:11.5px;color:var(--text-muted);">slug: ${esc(active.id)}</span>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" class="btn btn-ghost btn-sm" id="btn-dup-project">Duplikat</button>
              <button type="button" class="btn btn-danger btn-sm" id="btn-del-project">Hapus</button>
              <button type="submit" class="btn btn-primary btn-sm">Simpan Proyek ✓</button>
            </div>
          </div>

          <div class="grid-2">
            <div class="asset-card">
              <span class="field-label">Gambar Cover Utama</span>
              <div class="asset-preview" style="height:165px;"><img src="${esc(active.image)}" alt="" id="proj-cover-prev" /></div>
              <input class="input" name="image" id="proj-cover-input" value="${esc(active.image)}" style="font-size:12px;" />
              <div style="display:flex;gap:8px;">
                <label class="btn btn-ghost btn-sm" style="flex:1;cursor:pointer;">
                  <input type="file" accept="image/*" id="proj-cover-upload" style="display:none;" />
                  ↑ Upload Cover
                </label>
                <button type="button" class="btn btn-ghost btn-sm" style="flex:1;" data-pick-media="project-cover:${esc(active.id)}">${icon("image", 13)} Dari Galeri</button>
              </div>
            </div>

            <div class="asset-card">
              <span class="field-label">Screenshot Preview (${(active.previewImages || []).length})</span>
              <div class="preview-strip">
                ${(active.previewImages || [])
                  .map(
                    (src, idx) => `
                  <div class="mini-shot">
                    <img src="${esc(src)}" alt="Preview ${idx + 1}" />
                    <button type="button" class="mini-shot__del" data-del-preview="${idx}" title="Hapus">✕</button>
                  </div>
                `
                  )
                  .join("")}
              </div>
              <div style="display:flex;gap:8px;margin-top:auto;">
                <label class="btn btn-ghost btn-sm" style="flex:1;cursor:pointer;">
                  <input type="file" accept="image/*" id="proj-preview-upload" style="display:none;" />
                  + Upload Screen
                </label>
                <button type="button" class="btn btn-ghost btn-sm" style="flex:1;" data-pick-media="project-preview:${esc(active.id)}">+ Dari Galeri</button>
              </div>
            </div>
          </div>

          <div class="grid-2">
            <div class="field"><label class="field-label">Judul Lengkap</label><input class="input" name="title" value="${esc(active.title)}" required /></div>
            <div class="field"><label class="field-label">Nama Singkat Kartu</label><input class="input" name="shortTitle" value="${esc(active.shortTitle)}" required /></div>
            <div class="field">
              <label class="field-label">Kategori Utama</label>
              <select class="select" name="category">
                ${allCats.map((c) => `<option value="${esc(c)}" ${active.category === c ? "selected" : ""}>${esc(c)}</option>`).join("")}
              </select>
            </div>
            <div class="grid-2" style="gap:10px;">
              <div class="field"><label class="field-label">Tahun</label><input class="input" name="year" value="${esc(active.year)}" /></div>
              <div class="field"><label class="field-label">Badge</label><input class="input" name="badge" value="${esc(active.badge)}" /></div>
            </div>
            <div class="field"><label class="field-label">URL Live / Tautan Utama</label><input class="input" name="liveUrl" value="${esc(active.liveUrl)}" placeholder="https://... atau Modul/index.html" /></div>
            <div class="field"><label class="field-label">Label Tombol Utama</label><input class="input" name="liveLabel" value="${esc(active.liveLabel)}" /></div>
            <div class="field"><label class="field-label">URL Repo GitHub (Opsional)</label><input class="input" name="repoUrl" value="${esc(active.repoUrl || "")}" placeholder="https://github.com/Syahrrulll/..." /></div>
            <div class="field"><label class="field-label">Label Tombol Repo</label><input class="input" name="repoLabel" value="${esc(active.repoLabel || "Repo GitHub ↗")}" /></div>
          </div>

          <div style="display:flex;gap:20px;flex-wrap:wrap;align-items:center;">
            <label style="display:inline-flex;align-items:center;gap:8px;font-size:12.5px;cursor:pointer;">
              <input type="checkbox" name="isLive" ${active.isLive ? "checked" : ""} /> <span>Status Live Online</span>
            </label>
            <label style="display:inline-flex;align-items:center;gap:8px;font-size:12.5px;cursor:pointer;">
              <input type="checkbox" name="featured" ${active.featured ? "checked" : ""} /> <span>Tandai Unggulan (Featured)</span>
            </label>
          </div>

          <div class="field">
            <span class="field-label">Filter Kategori Tambahan</span>
            <div class="chip-row">
              ${allCats
                .map(
                  (c) => `
                <label class="pill" style="cursor:pointer;">
                  <input type="checkbox" name="categories" value="${esc(c)}" ${(active.categories || []).includes(c) ? "checked" : ""} />
                  <span>${esc(c)}</span>
                </label>
              `
                )
                .join("")}
            </div>
          </div>

          <div class="grid-2">
            <div class="field"><label class="field-label">Tags (pisahkan koma)</label><input class="input" name="tags" value="${esc((active.tags || []).join(", "))}" /></div>
            <div class="field"><label class="field-label">Spec Tag</label><input class="input" name="specTag" value="${esc(active.specTag || "")}" /></div>
            <div class="field"><label class="field-label">Peran (Role)</label><input class="input" name="role" value="${esc(active.role || "")}" /></div>
            <div class="field"><label class="field-label">Tim</label><input class="input" name="team" value="${esc(active.team || "")}" /></div>
          </div>

          <div class="field"><label class="field-label">Deskripsi Ringkas (Kartu Galeri)</label><input class="input" name="shortDesc" value="${esc(active.shortDesc)}" /></div>
          <div class="field"><label class="field-label">Tagline Hero &amp; Case Study</label><textarea class="textarea" name="tagline" style="min-height:74px;">${esc(active.tagline)}</textarea></div>

          <div class="grid-2">
            <div class="field"><label class="field-label">Judul Tantangan (Discovery)</label><input class="input" name="challengeTitle" value="${esc(active.challengeTitle || "")}" /></div>
            <div class="field"><label class="field-label">Ringkasan Deliverable</label><input class="input" name="deliverableSummary" value="${esc(active.deliverableSummary || "")}" /></div>
          </div>
          <div class="field"><label class="field-label">Uraian Masalah &amp; Solusi</label><textarea class="textarea" name="challengeBody">${esc(active.challengeBody || "")}</textarea></div>
          <div class="field"><label class="field-label">Poin Sorotan (1 baris per poin)</label><textarea class="textarea" name="highlights" style="min-height:80px;">${esc((active.highlights || []).join("\n"))}</textarea></div>

          <div class="field">
            <span class="field-label">Token Warna (Swatches)</span>
            <div style="display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px;">
              ${[0, 1, 2, 3, 4]
                .map((i) => {
                  const sw = active.swatches?.[i] || { hex: "#10B981", token: `token.${i + 1}` };
                  return `
                    <div style="display:flex;flex-direction:column;gap:5px;">
                      <input type="color" name="swatch_hex_${i}" value="${esc(sw.hex)}" style="width:100%;height:34px;border-radius:7px;border:1px solid var(--border-subtle);background:transparent;cursor:pointer;" />
                      <input class="input" name="swatch_tok_${i}" value="${esc(sw.token)}" style="font-family:var(--font-mono);font-size:10.5px;padding:5px 7px;" />
                    </div>
                  `;
                })
                .join("")}
            </div>
          </div>
        </form>
      `
          : `<div class="card">Belum ada proyek.</div>`
      }
    </div>
  `;
}

/* ============================================================
   SECTION 4: MEDIA LIBRARY
   ============================================================ */
function renderMediaSection(content) {
  const cats = ["All", "Uploaded", "Project", "Certificate", "Backdrop", "Portrait", "Archive"];
  const list = content.media.filter((m) => {
    if (state.mediaFilter === "All") return true;
    if (state.mediaFilter === "Uploaded") return m.source === "uploaded" || m.source === "external";
    return m.category === state.mediaFilter;
  });

  return `
    <div class="page-header">
      <div>
        <h1 class="page-title">Galeri Media (${content.media.length})</h1>
        <p class="page-desc">Upload gambar dengan kompresi otomatis atau tambahkan URL eksternal untuk dipakai di seluruh halaman.</p>
      </div>
    </div>

    <div class="grid-2">
      <label class="dropzone" id="media-dropzone">
        <input type="file" id="media-file-input" accept="image/*" multiple style="display:none;" />
        <div style="font-family:var(--font-display);font-size:15px;font-weight:700;">↑ Klik atau Tarik Gambar ke Sini</div>
        <div style="font-size:12px;color:var(--text-muted);">Mendukung JPG, PNG, WebP · Otomatis dikompresi agar tetap cepat dimuat</div>
      </label>

      <form class="card" id="form-media-url" style="display:flex;flex-direction:column;gap:10px;justify-content:center;">
        <div style="font-family:var(--font-display);font-size:14px;font-weight:700;">Tambah Media via URL Eksternal</div>
        <input class="input" id="media-url-name" placeholder="Nama aset (mis. Cover App Baru)" required />
        <input class="input" id="media-url-src" type="url" placeholder="https://..." required />
        <div style="display:flex;gap:8px;">
          <select class="select" id="media-url-cat">
            <option value="Project">Project</option>
            <option value="Certificate">Certificate</option>
            <option value="Backdrop">Backdrop</option>
            <option value="Portrait">Portrait</option>
          </select>
          <button type="submit" class="btn btn-primary">+ Tambah</button>
        </div>
      </form>
    </div>

    <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
      <div class="chip-row">
        ${cats.map((c) => `<button type="button" class="chip ${state.mediaFilter === c ? "active" : ""}" data-media-filter="${c}">${c}</button>`).join("")}
      </div>
      <span style="font-family:var(--font-mono);font-size:11.5px;color:var(--text-muted);">Menampilkan ${list.length} dari ${content.media.length}</span>
    </div>

    <div class="grid-4">
      ${list
        .map(
          (m) => `
        <div class="media-tile">
          <div class="media-tile__img">
            <img src="${esc(m.url)}" alt="${esc(m.name)}" loading="lazy" />
            <span class="pill" style="position:absolute;top:8px;left:8px;background:rgba(9,10,13,0.82);">${esc(m.category)}</span>
          </div>
          <div class="media-tile__body">
            <div style="font-family:var(--font-display);font-size:12.5px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title="${esc(m.name)}">${esc(m.name)}</div>
            <div style="display:flex;gap:5px;flex-wrap:wrap;">
              <button type="button" class="btn btn-ghost btn-sm" data-apply-bg="${esc(m.url)}">Backdrop</button>
              <button type="button" class="btn btn-ghost btn-sm" data-apply-portrait="${esc(m.url)}">Profil</button>
              ${m.source !== "builtin" ? `<button type="button" class="btn btn-danger btn-sm" data-del-media="${esc(m.id)}">Hapus</button>` : ""}
            </div>
          </div>
        </div>
      `
        )
        .join("")}
    </div>
  `;
}

/* ============================================================
   SECTION 5: CERTIFICATES INSPECTOR
   ============================================================ */
function renderCertificatesSection(content) {
  const certs = content.certificates || [];
  if (!state.selectedCertId || !certs.some((c) => c.id === state.selectedCertId)) {
    state.selectedCertId = certs[0]?.id || null;
  }
  const active = certs.find((c) => c.id === state.selectedCertId);
  const certCats = ["Esports", "Akademik", "Nasional", "Kewirausahaan", "Tahfidz", "Kepemimpinan", "Bahasa", "Teknologi"];

  return `
    <div class="page-header">
      <div>
        <h1 class="page-title">Sertifikat &amp; Prestasi (${certs.length})</h1>
        <p class="page-desc">Kelola seluruh scan sertifikat yang tampil di halaman Sertifikat &amp; Modul.</p>
      </div>
      <button type="button" class="btn btn-primary" id="btn-add-cert">+ Tambah Sertifikat</button>
    </div>

    <div class="inspector-layout">
      <div class="card inspector-list-card">
        <div style="font-family:var(--font-mono);font-size:11px;color:var(--text-muted);text-transform:uppercase;">Daftar Sertifikat</div>
        <div class="inspector-list">
          ${certs
            .map(
              (c) => `
            <div class="inspector-row ${c.id === active?.id ? "active" : ""}" data-select-cert="${esc(c.id)}">
              <img src="${esc(c.image)}" alt="${esc(c.title)}" />
              <div style="min-width:0;flex:1;">
                <div class="inspector-row__title">${esc(c.title)}</div>
                <div class="inspector-row__meta">${esc(c.category)} · ${esc(c.year)}</div>
              </div>
            </div>
          `
            )
            .join("")}
        </div>
      </div>

      ${
        active
          ? `
        <form class="card" id="form-cert" style="display:flex;flex-direction:column;gap:16px;">
          <div class="card-header" style="margin-bottom:0;padding-bottom:14px;border-bottom:1px solid var(--border-hairline);">
            <div>
              <h2 style="font-family:var(--font-display);font-size:18px;font-weight:800;">${esc(active.title)}</h2>
              <span style="font-size:12px;color:var(--text-muted);">${esc(active.issuer)}</span>
            </div>
            <div style="display:flex;gap:8px;">
              <button type="button" class="btn btn-danger btn-sm" id="btn-del-cert">Hapus</button>
              <button type="submit" class="btn btn-primary btn-sm">Simpan Sertifikat ✓</button>
            </div>
          </div>

          <div style="display:grid;grid-template-columns:220px minmax(0,1fr);gap:16px;align-items:center;">
            <div class="asset-preview" style="height:142px;"><img src="${esc(active.image)}" alt="" id="cert-img-prev" /></div>
            <div style="display:flex;flex-direction:column;gap:10px;">
              <div class="field">
                <label class="field-label">Path / Data Gambar Scan Sertifikat</label>
                <input class="input" name="image" id="cert-img-input" value="${esc(active.image)}" style="font-size:12px;" />
              </div>
              <div style="display:flex;gap:8px;flex-wrap:wrap;">
                <label class="btn btn-ghost btn-sm" style="cursor:pointer;">
                  <input type="file" accept="image/*" id="cert-img-upload" style="display:none;" />
                  ↑ Upload Scan Baru
                </label>
                <button type="button" class="btn btn-ghost btn-sm" data-pick-media="cert-image:${esc(active.id)}">${icon("image", 13)} Pilih dari Galeri</button>
              </div>
            </div>
          </div>

          <div class="grid-2">
            <div class="field"><label class="field-label">Judul Sertifikat</label><input class="input" name="title" value="${esc(active.title)}" required /></div>
            <div class="field"><label class="field-label">Penerbit / Penyelenggara</label><input class="input" name="issuer" value="${esc(active.issuer)}" required /></div>
            <div class="field">
              <label class="field-label">Kategori</label>
              <select class="select" name="category">
                ${[...new Set([...certCats, active.category])].map((cat) => `<option value="${esc(cat)}" ${cat === active.category ? "selected" : ""}>${esc(cat)}</option>`).join("")}
              </select>
            </div>
            <div style="display:grid;grid-template-columns:1fr 78px;gap:10px;">
              <div class="field"><label class="field-label">Tahun</label><input class="input" name="year" value="${esc(active.year)}" /></div>
              <div class="field"><label class="field-label">Aksen</label><input type="color" name="accent" value="${esc(active.accent || "#38BDF8")}" style="width:100%;height:38px;border-radius:8px;border:1px solid var(--border-subtle);background:transparent;cursor:pointer;" /></div>
            </div>
          </div>

          <div class="field"><label class="field-label">Ringkasan Pencapaian</label><textarea class="textarea" name="summary">${esc(active.summary)}</textarea></div>
        </form>
      `
          : `<div class="card">Belum ada sertifikat.</div>`
      }
    </div>
  `;
}

/* ============================================================
   SECTION 6: EDITORIAL (CATATAN, PENGALAMAN & MODUL)
   ============================================================ */
function renderEditorialSection(content) {
  const subTabs = [
    { id: "articles", label: `Catatan (${content.articles.length})` },
    { id: "experience", label: `Pengalaman Karier (${content.experience.length})` },
    { id: "modules", label: `Modul & Arsip (${(content.modules || []).length})` },
  ];

  let body = "";
  if (state.editorialTab === "articles") {
    const articles = content.articles;
    if (!state.selectedArticleId || !articles.some((a) => a.id === state.selectedArticleId)) {
      state.selectedArticleId = articles[0]?.id || null;
    }
    const art = articles.find((a) => a.id === state.selectedArticleId);
    body = `
      <div class="inspector-layout">
        <div class="card inspector-list-card">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <span style="font-family:var(--font-mono);font-size:11px;color:var(--text-muted);">CATATAN</span>
            <button type="button" class="btn btn-primary btn-sm" id="btn-add-article">+ Catatan</button>
          </div>
          <div class="inspector-list">
            ${articles
              .map(
                (a) => `
              <div class="inspector-row ${a.id === art?.id ? "active" : ""}" data-select-art="${esc(a.id)}">
                <img src="${esc(a.image)}" alt="" />
                <div style="min-width:0;flex:1;">
                  <div class="inspector-row__title">${esc(a.title)}</div>
                  <div class="inspector-row__meta">${esc(a.category)}</div>
                </div>
              </div>
            `
              )
              .join("")}
          </div>
        </div>
        ${
          art
            ? `
          <form class="card" id="form-article" style="display:flex;flex-direction:column;gap:14px;">
            <div class="card-header" style="margin-bottom:0;">
              <h2 class="card-title">Edit Catatan</h2>
              <div style="display:flex;gap:8px;">
                <button type="button" class="btn btn-danger btn-sm" id="btn-del-article">Hapus</button>
                <button type="submit" class="btn btn-primary btn-sm">Simpan ✓</button>
              </div>
            </div>
            <div style="display:grid;grid-template-columns:180px minmax(0,1fr);gap:14px;align-items:center;">
              <div class="asset-preview" style="height:105px;"><img src="${esc(art.image)}" alt="" id="art-img-prev" /></div>
              <div style="display:flex;flex-direction:column;gap:8px;">
                <input class="input" name="image" value="${esc(art.image)}" style="font-size:12px;" />
                <div style="display:flex;gap:8px;">
                  <label class="btn btn-ghost btn-sm" style="cursor:pointer;"><input type="file" accept="image/*" id="art-img-upload" style="display:none;" />↑ Upload</label>
                  <button type="button" class="btn btn-ghost btn-sm" data-pick-media="article-cover:${esc(art.id)}">${icon("image", 13)} Galeri</button>
                </div>
              </div>
            </div>
            <div class="grid-2">
              <div class="field"><label class="field-label">Judul Catatan</label><input class="input" name="title" value="${esc(art.title)}" required /></div>
              <div class="grid-2" style="gap:8px;">
                <div class="field"><label class="field-label">Kategori</label><input class="input" name="category" value="${esc(art.category)}" /></div>
                <div class="field"><label class="field-label">Tag Label</label><input class="input" name="tag" value="${esc(art.tag)}" /></div>
              </div>
            </div>
            <div class="field"><label class="field-label">Ringkasan</label><textarea class="textarea" name="summary" style="min-height:66px;">${esc(art.summary)}</textarea></div>
            <div class="field"><label class="field-label">Isi Catatan (pisahkan paragraf dengan baris kosong)</label><textarea class="textarea" name="content" style="min-height:150px;">${esc((art.content || []).join("\n\n"))}</textarea></div>
          </form>
        `
            : ""
        }
      </div>
    `;
  } else if (state.editorialTab === "experience") {
    body = `
      <form class="card" id="form-exp" style="display:flex;flex-direction:column;gap:14px;">
        <div class="card-header" style="margin-bottom:0;">
          <div>
            <h2 class="card-title">Timeline Pengalaman Karier &amp; Organisasi</h2>
            <p class="card-sub">Tampil di kartu Experience Beranda dan halaman About.</p>
          </div>
          <div style="display:flex;gap:8px;">
            <button type="button" class="btn btn-ghost btn-sm" id="btn-add-exp">+ Tambah Baris</button>
            <button type="submit" class="btn btn-primary btn-sm">Simpan Pengalaman ✓</button>
          </div>
        </div>
        ${content.experience
          .map(
            (exp, i) => `
          <div class="asset-card" style="gap:10px;">
            <div style="display:grid;grid-template-columns:70px 1fr 1fr 150px auto;gap:8px;align-items:center;">
              <input class="input" name="exp_code_${i}" value="${esc(exp.code)}" maxlength="3" style="text-align:center;font-weight:700;" />
              <input class="input" name="exp_role_${i}" value="${esc(exp.role)}" placeholder="Role" />
              <input class="input" name="exp_company_${i}" value="${esc(exp.company)}" placeholder="Institusi / Proyek" />
              <input class="input" name="exp_period_${i}" value="${esc(exp.period)}" placeholder="2024 – Sekarang" />
              <button type="button" class="btn btn-danger btn-sm" data-del-exp="${i}" title="Hapus">✕</button>
            </div>
            <input class="input" name="exp_summary_${i}" value="${esc(exp.summary)}" placeholder="Ringkasan pencapaian..." />
          </div>
        `
          )
          .join("")}
      </form>
    `;
  } else {
    const mods = content.modules || [];
    body = `
      <form class="card" id="form-modules" style="display:flex;flex-direction:column;gap:14px;">
        <div class="card-header" style="margin-bottom:0;">
          <div>
            <h2 class="card-title">Modul Kuliah &amp; Arsip Repo</h2>
            <p class="card-sub">Atur kartu modul pembelajaran dan tautan dokumen di halaman Sertifikat &amp; Modul.</p>
          </div>
          <button type="submit" class="btn btn-primary btn-sm">Simpan Modul ✓</button>
        </div>
        ${mods
          .map(
            (m, i) => `
          <div class="asset-card">
            <div class="grid-3">
              <div class="field"><label class="field-label">Judul Modul</label><input class="input" name="mod_title_${i}" value="${esc(m.title)}" /></div>
              <div class="field"><label class="field-label">Tag Label</label><input class="input" name="mod_tag_${i}" value="${esc(m.tag)}" /></div>
              <div class="field"><label class="field-label">Tautan Utama</label><input class="input" name="mod_url_${i}" value="${esc(m.url)}" /></div>
            </div>
            <div class="field"><label class="field-label">Ringkasan</label><input class="input" name="mod_summary_${i}" value="${esc(m.summary)}" /></div>
          </div>
        `
          )
          .join("")}
      </form>
    `;
  }

  return `
    <div class="page-header">
      <div>
        <h1 class="page-title">Catatan, Karier &amp; Modul</h1>
        <p class="page-desc">Kelola tulisan pengalaman, riwayat karier, serta tautan modul pembelajaran.</p>
      </div>
    </div>
    <div class="chip-row">
      ${subTabs.map((t) => `<button type="button" class="chip ${state.editorialTab === t.id ? "active" : ""}" data-ed-tab="${t.id}">${esc(t.label)}</button>`).join("")}
    </div>
    ${body}
  `;
}

/* ============================================================
   SECTION 7: SKILLS, METERS & BILINGUAL CV
   ============================================================ */
function renderSkillsCvSection(content) {
  const idCv = content.resume.id;
  const enCv = content.resume.en;
  const meters = content.skillMeters || [];

  return `
    <div class="page-header">
      <div>
        <h1 class="page-title">Keahlian &amp; Resume CV</h1>
        <p class="page-desc">Atur kelompok keahlian, bar persentase penguasaan, dan isi CV Indonesia &amp; English.</p>
      </div>
    </div>

    <form class="card" id="form-skills" style="display:flex;flex-direction:column;gap:16px;">
      <div class="card-header" style="margin-bottom:0;">
        <div>
          <h2 class="card-title">Stack Keahlian &amp; Meter Penguasaan</h2>
          <p class="card-sub">Tampil di halaman About dan digunakan oleh Spotlight Search &amp; Asisten AI.</p>
        </div>
        <button type="submit" class="btn btn-primary btn-sm">Simpan Keahlian ✓</button>
      </div>
      <div class="grid-3">
        ${content.skills
          .map(
            (col, i) => `
          <div class="asset-card">
            <div class="field"><label class="field-label">Grup ${i + 1}</label><input class="input" name="sk_title_${i}" value="${esc(col.title)}" /></div>
            <div class="field"><label class="field-label">Daftar Skill (pisahkan koma)</label><textarea class="textarea" name="sk_items_${i}" style="min-height:86px;">${esc(col.items.join(", "))}</textarea></div>
          </div>
        `
          )
          .join("")}
      </div>
      ${
        meters.length
          ? `
        <div>
          <div style="font-family:var(--font-display);font-size:13px;font-weight:700;margin-bottom:10px;">Bar Persentase Penguasaan (%)</div>
          <div class="grid-2" style="gap:10px;">
            ${meters
              .map(
                (sm, i) => `
              <div class="asset-card" style="flex-direction:row;align-items:center;padding:9px 10px;">
                <input class="input" name="sm_name_${i}" value="${esc(sm.name)}" style="flex:1;" />
                <input class="input" name="sm_level_${i}" type="number" min="10" max="100" value="${sm.level}" style="width:74px;text-align:center;" />
                <input type="color" name="sm_color_${i}" value="${esc(sm.color || "#10B981")}" style="width:38px;height:36px;border-radius:7px;border:1px solid var(--border-subtle);background:transparent;cursor:pointer;" />
              </div>
            `
              )
              .join("")}
          </div>
        </div>
      `
          : ""
      }
    </form>

    <form class="card" id="form-resume" style="display:flex;flex-direction:column;gap:16px;">
      <div class="card-header" style="margin-bottom:0;">
        <div>
          <h2 class="card-title">Editor Resume / CV (Indonesia &amp; English)</h2>
          <p class="card-sub">Perubahan langsung berlaku saat CV dilihat atau diekspor ke PDF/TXT.</p>
        </div>
        <button type="submit" class="btn btn-primary btn-sm">Simpan CV ✓</button>
      </div>
      <div class="grid-2">
        <div class="asset-card">
          <strong style="color:var(--accent);font-size:13px;">Versi Bahasa Indonesia (ID)</strong>
          <div class="field"><label class="field-label">Headline Jabatan</label><input class="input" name="id_roleLine" value="${esc(idCv.roleLine)}" /></div>
          <div class="field"><label class="field-label">Ringkasan Eksekutif</label><textarea class="textarea" name="id_summaryText">${esc(idCv.summaryText)}</textarea></div>
          <div class="field"><label class="field-label">Sorotan &amp; Pencapaian (1 baris/poin)</label><textarea class="textarea" name="id_awards">${esc(idCv.awards.join("\n"))}</textarea></div>
        </div>
        <div class="asset-card">
          <strong style="color:var(--info);font-size:13px;">English Version (EN)</strong>
          <div class="field"><label class="field-label">Role Headline</label><input class="input" name="en_roleLine" value="${esc(enCv.roleLine)}" /></div>
          <div class="field"><label class="field-label">Executive Summary</label><textarea class="textarea" name="en_summaryText">${esc(enCv.summaryText)}</textarea></div>
          <div class="field"><label class="field-label">Highlights (1 line per bullet)</label><textarea class="textarea" name="en_awards">${esc(enCv.awards.join("\n"))}</textarea></div>
        </div>
      </div>
    </form>
  `;
}

/* ============================================================
   SECTION 8: INBOX, CALLS & GUESTBOOK MODERATION
   ============================================================ */
function renderInboxSection() {
  const inquiries = getInquiries();
  const bookings = getBookings();
  const guestbook = getGuestbook();

  return `
    <div class="page-header">
      <div>
        <h1 class="page-title">Inbox, Discovery Call &amp; Buku Tamu</h1>
        <p class="page-desc">Kelola pesan proyek masuk, jadwal call, serta moderasi buku tamu pengunjung.</p>
      </div>
    </div>

    <div class="grid-2">
      <div class="card" style="display:flex;flex-direction:column;gap:12px;">
        <div class="card-header" style="margin-bottom:0;">
          <h2 class="card-title">Brief Proyek Masuk (${inquiries.length})</h2>
          ${inquiries.length ? `<button type="button" class="btn btn-danger btn-sm" id="btn-clear-inq">Hapus Semua</button>` : ""}
        </div>
        ${
          inquiries.length
            ? inquiries
                .map(
                  (inq, i) => `
              <div class="inbox-item">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
                  <strong>${esc(inq.name)} <span style="font-weight:400;color:var(--text-muted);">(${esc(inq.email)})</span></strong>
                  <span class="pill pill--info">${esc(inq.budget)}</span>
                </div>
                <div style="font-size:11.5px;color:var(--accent);">${esc((inq.scopes || []).join(" · "))}</div>
                <p style="font-size:12.5px;color:var(--text-secondary);">${esc(inq.brief)}</p>
                <div style="display:flex;justify-content:space-between;align-items:center;margin-top:4px;">
                  <span style="font-family:var(--font-mono);font-size:10.5px;color:var(--text-muted);">${formatDate(inq.time)}</span>
                  <div style="display:flex;gap:6px;">
                    <a class="btn btn-ghost btn-sm" href="${esc(inq.mailtoUrl || `mailto:${inq.email}`)}">Balas Email ↗</a>
                    <button type="button" class="btn btn-danger btn-sm" data-del-inq="${i}">Hapus</button>
                  </div>
                </div>
              </div>
            `
                )
                .join("")
            : `<div class="callout">Belum ada brief proyek yang masuk dari formulir Contact.</div>`
        }
      </div>

      <div style="display:flex;flex-direction:column;gap:18px;">
        <div class="card" style="display:flex;flex-direction:column;gap:12px;">
          <h2 class="card-title">Jadwal Discovery Call (${bookings.length})</h2>
          ${
            bookings.length
              ? bookings
                  .map(
                    (b) => `
                <div class="inbox-item" style="flex-direction:row;justify-content:space-between;align-items:center;">
                  <div>
                    <div style="font-weight:700;font-size:13px;">${esc(b.dayFull)} · ${esc(b.slotRange)}</div>
                    <div style="font-size:12px;color:var(--text-secondary);">${esc(b.name)} (${esc(b.email)})${b.note ? ` — ${esc(b.note)}` : ""}</div>
                  </div>
                  <button type="button" class="btn btn-danger btn-sm" data-del-bk="${esc(b.id)}">Batalkan</button>
                </div>
              `
                  )
                  .join("")
              : `<div class="callout">Belum ada jadwal call tercatat.</div>`
          }
        </div>

        <div class="card" style="display:flex;flex-direction:column;gap:12px;">
          <h2 class="card-title">Moderasi Buku Tamu (${guestbook.length})</h2>
          <div style="display:flex;flex-direction:column;gap:8px;max-height:300px;overflow-y:auto;">
            ${guestbook
              .map(
                (g, i) => `
              <div class="inbox-item" style="flex-direction:row;justify-content:space-between;align-items:flex-start;gap:10px;">
                <div style="min-width:0;">
                  <div style="font-size:12.5px;font-weight:700;">${esc(g.name)} <span style="font-weight:400;color:var(--text-muted);font-size:11px;">· ${esc(g.time)}</span></div>
                  <p style="font-size:12.5px;color:var(--text-secondary);margin-top:2px;">${esc(g.msg)}</p>
                </div>
                <button type="button" class="btn btn-danger btn-sm" data-del-gb="${i}" title="Hapus">✕</button>
              </div>
            `
              )
              .join("")}
          </div>
        </div>
      </div>
    </div>
  `;
}

/* ============================================================
   SECTION 9: PUBLISH TO GITHUB PAGES, BACKUP & SECURITY
   ============================================================ */
function renderPublishSection(content, meta) {
  const gh = loadGithubConfig();
  return `
    <div class="page-header">
      <div>
        <h1 class="page-title">Publish GitHub Pages &amp; Keamanan</h1>
        <p class="page-desc">Tayangkan perubahan lokal Anda ke seluruh pengunjung publik di <code>syahrrulll.github.io</code>.</p>
      </div>
    </div>

    <div class="grid-2">
      <form class="card" id="form-github" style="display:flex;flex-direction:column;gap:14px;">
        <div>
          <h2 class="card-title icon-inline">${icon("rocket", 16)} Publish Langsung via GitHub REST API</h2>
          <p class="card-sub">Commit otomatis file <code>data/content.json</code> ke repository GitHub Pages Anda.</p>
        </div>
        <div class="grid-2" style="gap:10px;">
          <div class="field"><label class="field-label">GitHub Owner</label><input class="input" name="owner" value="${esc(gh.owner)}" required /></div>
          <div class="field"><label class="field-label">Repository</label><input class="input" name="repo" value="${esc(gh.repo)}" required /></div>
          <div class="field"><label class="field-label">Branch</label><input class="input" name="branch" value="${esc(gh.branch)}" required /></div>
          <div class="field"><label class="field-label">Target File</label><input class="input" name="path" value="${esc(gh.path)}" required /></div>
        </div>
        <div class="field">
          <label class="field-label">Personal Access Token (Contents: Read &amp; Write)</label>
          <input class="input" name="token" type="password" value="${esc(gh.token)}" placeholder="github_pat_... (hanya disimpan lokal di browser ini)" />
        </div>
        <div class="field">
          <label class="field-label">Pesan Commit (opsional)</label>
          <input class="input" name="message" placeholder="chore(cms): update konten & aset portofolio" />
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="submit" class="btn btn-accent" id="btn-gh-publish" style="flex:1;" ${state.publishing ? "disabled" : ""}>
            ${state.publishing ? "Mengirim ke GitHub..." : `${icon("rocket", 14)} Publish ke GitHub Pages`}
          </button>
          <button type="button" class="btn btn-ghost" id="btn-gh-save">Simpan Konfig</button>
        </div>
        <div id="gh-status" style="font-size:12.5px;color:var(--text-secondary);"></div>
      </form>

      <div style="display:flex;flex-direction:column;gap:18px;">
        <div class="card" style="display:flex;flex-direction:column;gap:14px;">
          <div>
            <h2 class="card-title">Backup &amp; Sinkronisasi Manual JSON</h2>
            <p class="card-sub">Unduh atau impor file <code>data/content.json</code> kapan saja.</p>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="btn btn-primary" id="btn-export-json">↓ Unduh content.json</button>
            <label class="btn btn-ghost" style="cursor:pointer;">
              <input type="file" accept=".json,application/json" id="input-import-json" style="display:none;" />
              ↑ Impor JSON
            </label>
            ${meta.hasLocalOverride ? `<button type="button" class="btn btn-ghost" id="btn-discard-local" style="color:#fcd34d;">↺ Batalkan Draft Lokal</button>` : ""}
            <button type="button" class="btn btn-danger" id="btn-reset-factory">${icon("alertTriangle", 14)} Reset Bawaan</button>
          </div>
        </div>

        <form class="card" id="form-passcode" style="display:flex;flex-direction:column;gap:12px;">
          <div>
            <h2 class="card-title">Ubah Passcode Admin</h2>
            <p class="card-sub">Passcode di-hash menggunakan SHA-256 sebelum disimpan ke <code>data/content.json</code>.</p>
          </div>
          <div class="grid-2" style="gap:10px;">
            <div class="field"><label class="field-label">Passcode Baru (min 4 karakter)</label><input class="input" id="new-pass" type="password" minlength="4" required placeholder="••••••••" /></div>
            <div class="field"><label class="field-label">Hint Pengingat (opsional)</label><input class="input" id="new-hint" value="${esc(content.admin?.hint || "")}" /></div>
          </div>
          <div><button type="submit" class="btn btn-primary">Perbarui Passcode ✓</button></div>
        </form>
      </div>
    </div>
  `;
}

/* ============================================================
   MEDIA PICKER MODAL
   ============================================================ */
function openMediaPicker(targetSpec) {
  const backdrop = document.getElementById("studio-modal-backdrop");
  const card = document.getElementById("studio-modal-card");
  if (!backdrop || !card) return;
  const content = getContent();

  card.innerHTML = `
    <div style="display:flex;flex-direction:column;gap:16px;">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;">
        <div>
          <h2 style="font-family:var(--font-display);font-size:18px;font-weight:800;">Pilih Gambar dari Galeri Media</h2>
          <p style="font-size:12px;color:var(--text-muted);">Klik gambar yang ingin dipakai atau upload langsung dari perangkat.</p>
        </div>
        <button type="button" class="btn btn-ghost btn-sm" id="picker-close">✕</button>
      </div>
      <label class="btn btn-primary" style="width:fit-content;cursor:pointer;">
        <input type="file" accept="image/*" id="picker-upload" style="display:none;" />
        ↑ Upload Gambar Baru &amp; Pasang
      </label>
      <div class="picker-grid">
        ${content.media
          .map(
            (m) => `
          <button type="button" class="picker-item" data-picked="${esc(m.url)}">
            <img src="${esc(m.url)}" alt="${esc(m.name)}" loading="lazy" />
            <span>${esc(m.name)}</span>
          </button>
        `
          )
          .join("")}
      </div>
    </div>
  `;

  const close = () => {
    backdrop.classList.remove("open");
    backdrop.setAttribute("aria-hidden", "true");
  };

  backdrop.classList.add("open");
  backdrop.setAttribute("aria-hidden", "false");
  card.querySelector("#picker-close")?.addEventListener("click", close);
  backdrop.onclick = (e) => {
    if (e.target === backdrop) close();
  };

  card.querySelectorAll("[data-picked]").forEach((btn) =>
    btn.addEventListener("click", async () => {
      await applyPickedMedia(btn.dataset.picked, targetSpec);
      close();
    })
  );

  card.querySelector("#picker-upload")?.addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const { dataUrl, approxKB } = await compressImageFile(file, 1440, 0.84);
      await updateContent((d) => {
        d.media.unshift({
          id: `up-${Date.now()}`,
          name: `${file.name.replace(/\.[^.]+$/, "")} (${approxKB}KB)`,
          url: dataUrl,
          category: targetSpec.startsWith("cert-image") ? "Certificate" : "Project",
          source: "uploaded",
          addedAt: new Date().toISOString(),
        });
      });
      await applyPickedMedia(dataUrl, targetSpec);
      close();
    } catch (err) {
      showToast(err.message, "warn");
    }
  });
}

async function applyPickedMedia(url, spec) {
  const [kind, target] = spec.split(":");
  if (kind === "site") {
    await updateContent((d) => {
      d.site[target] = url;
    });
    showToast("Gambar situs diperbarui!");
  } else if (kind === "project-cover") {
    await updateContent((d) => {
      const p = d.projects.find((x) => x.id === target);
      if (p) p.image = url;
    });
    showToast("Cover proyek diperbarui!");
  } else if (kind === "project-preview") {
    await updateContent((d) => {
      const p = d.projects.find((x) => x.id === target);
      if (p) {
        p.previewImages = p.previewImages || [];
        p.previewImages.push(url);
      }
    });
    showToast("Screenshot preview ditambahkan!");
  } else if (kind === "cert-image") {
    await updateContent((d) => {
      const c = (d.certificates || []).find((x) => x.id === target);
      if (c) c.image = url;
    });
    showToast("Scan sertifikat diperbarui!");
  } else if (kind === "article-cover") {
    await updateContent((d) => {
      const a = d.articles.find((x) => x.id === target);
      if (a) a.image = url;
    });
    showToast("Cover catatan diperbarui!");
  } else if (kind === "social-avatar") {
    const idx = Number(target);
    await updateContent((d) => {
      if (d.profile.socials?.[idx]) d.profile.socials[idx].avatar = url;
    });
    showToast("Foto profil media sosial diperbarui!");
  }
  render();
}

async function createNewProject() {
  const newId = slugify(`proyek-${Date.now().toString().slice(-4)}`);
  await updateContent((d) => {
    d.projects.unshift({
      id: newId,
      title: "Proyek Baru: Judul Lengkap",
      shortTitle: "Proyek Baru",
      category: "Live Apps",
      categories: ["Live Apps"],
      tags: ["Web App", "UI/UX"],
      year: String(new Date().getFullYear()),
      featured: false,
      isLive: true,
      badge: "New Build",
      tagline: "Deskripsi singkat proyek baru Anda yang tampil di Hero & Case Study.",
      shortDesc: "Deskripsi ringkas kartu galeri.",
      image: d.media[0]?.url || "assets/spatial/proj_meambo.jpg",
      previewImages: ["assets/spatial/case_system.jpg"],
      liveUrl: "https://",
      liveLabel: "Open Live App ↗",
      role: "Full Stack Developer",
      team: "Solo Build",
      deliverables: "Web App · UI Design",
      specTag: "Modern Web · 2026",
      kpis: [
        { value: "Live", label: "Status produksi", color: "#34D399" },
        { value: "100%", label: "Responsif", color: "#60A5FA" },
        { value: "Fast", label: "Performa tinggi", color: "#FBBF24" },
        { value: "Clean", label: "Arsitektur modular", color: "#C084FC" },
      ],
      challengeTitle: "Tantangan Utama",
      challengeBody: "Jelaskan masalah pengguna dan solusi teknis yang Anda bangun.",
      highlights: ["Fitur utama pertama", "Antarmuka cepat & responsif", "Arsitektur bersih"],
      swatches: [
        { hex: "#10B981", token: "brand.primary" },
        { hex: "#38BDF8", token: "brand.accent" },
        { hex: "#0F172A", token: "surface.dark" },
        { hex: "#F8FAFC", token: "surface.light" },
        { hex: "#F59E0B", token: "status.warn" },
      ],
      deliverableSummary: "Ringkasan hasil akhir proyek.",
    });
  });
  state.section = "projects";
  state.selectedProjectId = newId;
  window.location.hash = "#projects";
  showToast("Proyek baru dibuat — lengkapi detail & gambarnya!");
  render();
}

/* ============================================================
   RENDER & EVENT BINDING
   ============================================================ */
function navigateSection(sec) {
  if (!VALID_SECTIONS.includes(sec)) return;
  state.section = sec;
  state.mobileMenuOpen = false;
  if (window.location.hash !== `#${sec}`) {
    history.replaceState(null, "", `#${sec}`);
  }
  render();
  window.scrollTo({ top: 0, behavior: "instant" });
}

function render() {
  const root = document.getElementById("admin-root");
  if (!root) return;
  const content = getContent();
  if (!isAdminAuthenticated()) {
    root.innerHTML = renderLoginScreen(content);
    bindLoginEvents(root);
    return;
  }
  root.innerHTML = renderStudioShell(content);
  bindStudioEvents(root);
}

function bindLoginEvents(root) {
  const form = root.querySelector("#vault-login-form");
  const passInput = root.querySelector("#vault-pass");
  const errEl = root.querySelector("#vault-err");
  passInput?.focus();
  root.querySelector("#vault-pass-toggle")?.addEventListener("click", () => {
    if (!passInput) return;
    passInput.type = passInput.type === "password" ? "text" : "password";
  });
  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const ok = await verifyAdminPasscode(passInput?.value || "");
    if (!ok) {
      if (errEl) errEl.textContent = "Passcode salah. Coba lagi (default awal: syahrul2026).";
      return;
    }
    const remember = Boolean(root.querySelector("#vault-remember")?.checked);
    setAdminAuthenticated(remember);
    showToast("Berhasil masuk ke Syahrul Studio CMS!");
    render();
  });
}

function bindStudioEvents(root) {
  // Navigation & mobile drawer
  root.querySelectorAll("[data-nav]").forEach((btn) =>
    btn.addEventListener("click", () => navigateSection(btn.dataset.nav))
  );
  root.querySelector("#mobile-menu-btn")?.addEventListener("click", () => {
    state.mobileMenuOpen = !state.mobileMenuOpen;
    root.querySelector(".studio-sidebar")?.classList.toggle("open", state.mobileMenuOpen);
    root.querySelector("#sidebar-scrim")?.classList.toggle("open", state.mobileMenuOpen);
  });
  root.querySelector("#sidebar-scrim")?.addEventListener("click", () => {
    state.mobileMenuOpen = false;
    root.querySelector(".studio-sidebar")?.classList.remove("open");
    root.querySelector("#sidebar-scrim")?.classList.remove("open");
  });

  // Lock & Export
  root.querySelector("#studio-lock-btn")?.addEventListener("click", () => {
    clearAdminAuthentication();
    showToast("Sesi Admin dikunci", "info");
    render();
  });

  const doExport = () => {
    triggerDownload("content.json", serializeContentJson());
    showToast("File data/content.json berhasil diunduh");
  };
  root.querySelector("#topbar-export-btn")?.addEventListener("click", doExport);
  root.querySelector("#btn-export-json")?.addEventListener("click", doExport);

  // Media Picker triggers
  root.querySelectorAll("[data-pick-media]").forEach((btn) =>
    btn.addEventListener("click", () => openMediaPicker(btn.dataset.pickMedia))
  );

  // Dashboard quick create
  root.querySelector("#dash-new-project")?.addEventListener("click", createNewProject);

  // VISUAL & PROFILE
  root.querySelectorAll("[data-site-img-input]").forEach((inp) =>
    inp.addEventListener("change", async () => {
      const key = inp.dataset.siteImgInput;
      const val = inp.value.trim();
      if (!val) return;
      await updateContent((d) => {
        d.site[key] = val;
      });
      const prev = root.querySelector(`#prev-site-${key}`);
      if (prev) prev.src = val;
      showToast("Gambar situs diperbarui!");
    })
  );

  root.querySelectorAll("[data-site-img-upload]").forEach((inp) =>
    inp.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const key = inp.dataset.siteImgUpload;
      try {
        const maxW = key === "topbarAvatar" ? 512 : key === "aboutPortrait" ? 1000 : 1600;
        const { dataUrl, approxKB } = await compressImageFile(file, maxW, 0.85);
        await updateContent((d) => {
          d.site[key] = dataUrl;
          d.media.unshift({
            id: `up-${Date.now()}`,
            name: `${file.name.replace(/\.[^.]+$/, "")} (${approxKB}KB)`,
            url: dataUrl,
            category: key === "backdropImage" ? "Backdrop" : "Portrait",
            source: "uploaded",
            addedAt: new Date().toISOString(),
          });
        });
        showToast(`Gambar diunggah & dipasang (${approxKB} KB)`);
        render();
      } catch (err) {
        showToast(err.message, "warn");
      }
    })
  );

  root.querySelector("#form-profile")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    await updateContent((d) => {
      d.profile.name = String(fd.get("name") || "").trim();
      d.profile.shortName = String(fd.get("shortName") || "").trim() || "Syahrul Mubarak";
      d.profile.shortRole = String(fd.get("shortRole") || "").trim();
      d.profile.role = String(fd.get("role") || "").trim();
      d.profile.email = String(fd.get("email") || "").trim();
      d.profile.availability = String(fd.get("availability") || "").trim();
      d.profile.location = String(fd.get("location") || "").trim();
      d.profile.bioHeadline = String(fd.get("bioHeadline") || "").trim();
      d.profile.bioBody = String(fd.get("bioBody") || "").trim();
      d.site.title = String(fd.get("siteTitle") || "").trim() || d.site.title;
    });
    showToast("Identitas profil disimpan!");
    render();
  });

  root.querySelector("#form-curation")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const chosenLatest = fd.getAll("latest_work_ids").map(String).filter(Boolean);
    await updateContent((d) => {
      d.site.heroSlideIds = [0, 1, 2].map((i) => String(fd.get(`hero_${i}`)));
      d.site.latestWorkIds = chosenLatest.length ? chosenLatest : d.projects.slice(0, 7).map((p) => p.id);
      d.site.selectedHomeIds = [0, 1, 2, 3].map((i) => String(fd.get(`selected_${i}`)));
    });
    showToast(`Susunan Beranda disimpan (${chosenLatest.length || 7} item di Latest Work)!`);
    render();
  });

  root.querySelectorAll("[data-social-avatar-upload]").forEach((inp) =>
    inp.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const idx = Number(inp.dataset.socialAvatarUpload);
      try {
        const { dataUrl, approxKB } = await compressImageFile(file, 400, 0.85);
        await updateContent((d) => {
          if (d.profile.socials?.[idx]) d.profile.socials[idx].avatar = dataUrl;
          d.media.unshift({
            id: `up-${Date.now()}`,
            name: `Avatar ${d.profile.socials?.[idx]?.label || "Social"} (${approxKB}KB)`,
            url: dataUrl,
            category: "Portrait",
            source: "uploaded",
            addedAt: new Date().toISOString(),
          });
        });
        showToast(`Foto profil medsos diunggah (${approxKB} KB)`);
        render();
      } catch (err) {
        showToast(err.message, "warn");
      }
    })
  );

  root.querySelector("#form-socials")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    await updateContent((d) => {
      d.profile.socials = (d.profile.socials || []).map((s, i) => ({
        ...s,
        handle: String(fd.get(`soc_handle_${i}`) || s.handle || "").trim(),
        url: String(fd.get(`soc_url_${i}`) || s.url).trim(),
        avatar: String(fd.get(`soc_avatar_${i}`) || s.avatar || "image/profil.jpg").trim(),
      }));
    });
    showToast("Akun & foto profil media sosial disimpan!");
    render();
  });

  // PROJECTS CRUD
  root.querySelector("#btn-add-project")?.addEventListener("click", createNewProject);
  root.querySelectorAll("[data-select-proj]").forEach((row) =>
    row.addEventListener("click", (e) => {
      if (e.target.closest("[data-move-proj]")) return;
      state.selectedProjectId = row.dataset.selectProj;
      render();
    })
  );
  root.querySelectorAll("[data-move-proj]").forEach((btn) =>
    btn.addEventListener("click", async (e) => {
      e.stopPropagation();
      const id = btn.dataset.moveProj;
      const dir = Number(btn.dataset.dir);
      await updateContent((d) => {
        const idx = d.projects.findIndex((p) => p.id === id);
        const target = idx + dir;
        if (idx >= 0 && target >= 0 && target < d.projects.length) {
          [d.projects[idx], d.projects[target]] = [d.projects[target], d.projects[idx]];
        }
      });
      render();
    })
  );
  root.querySelector("#btn-dup-project")?.addEventListener("click", async () => {
    let newId = "";
    await updateContent((d) => {
      const orig = d.projects.find((p) => p.id === state.selectedProjectId);
      if (!orig) return;
      const copy = JSON.parse(JSON.stringify(orig));
      newId = `${orig.id}-copy-${Date.now().toString().slice(-4)}`;
      copy.id = newId;
      copy.shortTitle = `${orig.shortTitle} (Copy)`;
      copy.title = `${orig.title} (Copy)`;
      d.projects.unshift(copy);
    });
    if (newId) state.selectedProjectId = newId;
    showToast("Proyek berhasil diduplikasi");
    render();
  });
  root.querySelector("#btn-del-project")?.addEventListener("click", async () => {
    if (getContent().projects.length <= 1) return showToast("Minimal harus tersisa 1 proyek", "warn");
    if (!confirm("Hapus proyek ini secara permanen?")) return;
    const delId = state.selectedProjectId;
    await updateContent((d) => {
      d.projects = d.projects.filter((p) => p.id !== delId);
      const fb = d.projects[0]?.id;
      d.site.heroSlideIds = d.site.heroSlideIds.map((x) => (x === delId ? fb : x));
      d.site.latestWorkIds = d.site.latestWorkIds.filter((x) => x !== delId);
      d.site.selectedHomeIds = d.site.selectedHomeIds.map((x) => (x === delId ? fb : x));
    });
    state.selectedProjectId = getContent().projects[0]?.id || null;
    showToast("Proyek dihapus", "info");
    render();
  });
  root.querySelector("#proj-cover-input")?.addEventListener("input", (e) => {
    const prev = root.querySelector("#proj-cover-prev");
    if (prev && e.target.value.trim()) prev.src = e.target.value.trim();
  });
  root.querySelector("#proj-cover-upload")?.addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const { dataUrl, approxKB } = await compressImageFile(file, 1440, 0.84);
      await updateContent((d) => {
        const p = d.projects.find((x) => x.id === state.selectedProjectId);
        if (p) p.image = dataUrl;
        d.media.unshift({
          id: `up-${Date.now()}`,
          name: `${file.name.replace(/\.[^.]+$/, "")} (${approxKB}KB)`,
          url: dataUrl,
          category: "Project",
          source: "uploaded",
          addedAt: new Date().toISOString(),
        });
      });
      showToast(`Cover proyek diperbarui (${approxKB} KB)`);
      render();
    } catch (err) {
      showToast(err.message, "warn");
    }
  });
  root.querySelector("#proj-preview-upload")?.addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const { dataUrl, approxKB } = await compressImageFile(file, 1280, 0.82);
      await updateContent((d) => {
        const p = d.projects.find((x) => x.id === state.selectedProjectId);
        if (p) {
          p.previewImages = p.previewImages || [];
          p.previewImages.push(dataUrl);
        }
        d.media.unshift({
          id: `up-${Date.now()}`,
          name: `${file.name.replace(/\.[^.]+$/, "")} (${approxKB}KB)`,
          url: dataUrl,
          category: "Project",
          source: "uploaded",
          addedAt: new Date().toISOString(),
        });
      });
      showToast(`Screenshot ditambahkan (${approxKB} KB)`);
      render();
    } catch (err) {
      showToast(err.message, "warn");
    }
  });
  root.querySelectorAll("[data-del-preview]").forEach((btn) =>
    btn.addEventListener("click", async () => {
      const idx = Number(btn.dataset.delPreview);
      await updateContent((d) => {
        const p = d.projects.find((x) => x.id === state.selectedProjectId);
        if (p && Array.isArray(p.previewImages)) p.previewImages.splice(idx, 1);
      });
      render();
    })
  );
  root.querySelector("#form-project")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const cats = fd.getAll("categories").map(String);
    const mainCat = String(fd.get("category") || "Live Apps");
    if (!cats.includes(mainCat)) cats.unshift(mainCat);
    await updateContent((d) => {
      const p = d.projects.find((x) => x.id === state.selectedProjectId);
      if (!p) return;
      p.title = String(fd.get("title") || "").trim();
      p.shortTitle = String(fd.get("shortTitle") || "").trim();
      p.category = mainCat;
      p.categories = cats;
      p.year = String(fd.get("year") || "2026").trim();
      p.badge = String(fd.get("badge") || "").trim();
      p.image = String(fd.get("image") || "").trim() || p.image;
      p.liveUrl = String(fd.get("liveUrl") || "").trim();
      p.liveLabel = String(fd.get("liveLabel") || "Open Live ↗").trim();
      const repoUrlVal = String(fd.get("repoUrl") || "").trim();
      if (repoUrlVal) {
        p.repoUrl = repoUrlVal;
        p.repoLabel = String(fd.get("repoLabel") || "Repo GitHub ↗").trim();
      } else {
        delete p.repoUrl;
        delete p.repoLabel;
      }
      p.isLive = fd.get("isLive") === "on";
      p.featured = fd.get("featured") === "on";
      p.tags = String(fd.get("tags") || "").split(",").map((s) => s.trim()).filter(Boolean);
      p.shortDesc = String(fd.get("shortDesc") || "").trim();
      p.tagline = String(fd.get("tagline") || "").trim();
      p.role = String(fd.get("role") || "").trim();
      p.team = String(fd.get("team") || "").trim();
      p.specTag = String(fd.get("specTag") || "").trim();
      p.challengeTitle = String(fd.get("challengeTitle") || "").trim();
      p.challengeBody = String(fd.get("challengeBody") || "").trim();
      p.highlights = String(fd.get("highlights") || "").split("\n").map((s) => s.trim()).filter(Boolean);
      p.deliverableSummary = String(fd.get("deliverableSummary") || "").trim();
      p.swatches = [0, 1, 2, 3, 4].map((i) => ({
        hex: String(fd.get(`swatch_hex_${i}`) || "#10B981"),
        token: String(fd.get(`swatch_tok_${i}`) || `token.${i + 1}`).trim(),
      }));
    });
    showToast("Perubahan proyek disimpan!");
    render();
  });

  // MEDIA LIBRARY
  const uploadMany = async (fileList) => {
    const files = [...fileList].filter((f) => f.type.startsWith("image/"));
    if (!files.length) return;
    let totalKB = 0;
    const added = [];
    for (const file of files) {
      try {
        const { dataUrl, approxKB } = await compressImageFile(file, 1440, 0.84);
        totalKB += approxKB;
        added.push({
          id: `up-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: `${file.name.replace(/\.[^.]+$/, "")} (${approxKB}KB)`,
          url: dataUrl,
          category: "Project",
          source: "uploaded",
          addedAt: new Date().toISOString(),
        });
      } catch (err) {
        showToast(err.message, "warn");
      }
    }
    if (added.length) {
      await updateContent((d) => {
        d.media.unshift(...added);
      });
      showToast(`${added.length} gambar diunggah (${totalKB} KB)`);
      render();
    }
  };
  root.querySelector("#media-file-input")?.addEventListener("change", (e) => uploadMany(e.target.files || []));
  const dz = root.querySelector("#media-dropzone");
  if (dz) {
    ["dragenter", "dragover"].forEach((ev) => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.add("dragover"); }));
    ["dragleave", "drop"].forEach((ev) => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.remove("dragover"); }));
    dz.addEventListener("drop", (e) => uploadMany(e.dataTransfer?.files || []));
  }
  root.querySelector("#form-media-url")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = root.querySelector("#media-url-name")?.value.trim();
    const url = root.querySelector("#media-url-src")?.value.trim();
    const category = root.querySelector("#media-url-cat")?.value || "Project";
    if (!name || !url) return;
    await updateContent((d) => {
      d.media.unshift({ id: `ext-${Date.now()}`, name, url, category, source: "external", addedAt: new Date().toISOString() });
    });
    showToast(`Media "${name}" ditambahkan`);
    render();
  });
  root.querySelectorAll("[data-media-filter]").forEach((btn) =>
    btn.addEventListener("click", () => {
      state.mediaFilter = btn.dataset.mediaFilter;
      render();
    })
  );
  root.querySelectorAll("[data-apply-bg]").forEach((btn) =>
    btn.addEventListener("click", async () => {
      await updateContent((d) => {
        d.site.backdropImage = btn.dataset.applyBg;
      });
      showToast("Background utama situs diperbarui!");
      render();
    })
  );
  root.querySelectorAll("[data-apply-portrait]").forEach((btn) =>
    btn.addEventListener("click", async () => {
      await updateContent((d) => {
        d.site.aboutPortrait = btn.dataset.applyPortrait;
        d.site.topbarAvatar = btn.dataset.applyPortrait;
      });
      showToast("Foto profil & avatar diperbarui!");
      render();
    })
  );
  root.querySelectorAll("[data-del-media]").forEach((btn) =>
    btn.addEventListener("click", async () => {
      const id = btn.dataset.delMedia;
      await updateContent((d) => {
        d.media = d.media.filter((m) => m.id !== id);
      });
      showToast("Media dihapus", "info");
      render();
    })
  );

  // CERTIFICATES CRUD
  root.querySelectorAll("[data-select-cert]").forEach((row) =>
    row.addEventListener("click", () => {
      state.selectedCertId = row.dataset.selectCert;
      render();
    })
  );
  root.querySelector("#btn-add-cert")?.addEventListener("click", async () => {
    const newId = `cert-${Date.now()}`;
    await updateContent((d) => {
      d.certificates = d.certificates || [];
      d.certificates.unshift({
        id: newId,
        title: "Sertifikat Baru",
        issuer: "Institusi / Penyelenggara",
        year: String(new Date().getFullYear()),
        category: "Akademik",
        accent: "#38BDF8",
        image: "image/ppmp.jpg",
        summary: "Ringkasan pencapaian sertifikat.",
      });
    });
    state.selectedCertId = newId;
    showToast("Sertifikat baru dibuat!");
    render();
  });
  root.querySelector("#btn-del-cert")?.addEventListener("click", async () => {
    if (!confirm("Hapus sertifikat ini?")) return;
    const delId = state.selectedCertId;
    await updateContent((d) => {
      d.certificates = (d.certificates || []).filter((c) => c.id !== delId);
    });
    state.selectedCertId = getContent().certificates?.[0]?.id || null;
    showToast("Sertifikat dihapus", "info");
    render();
  });
  root.querySelector("#cert-img-input")?.addEventListener("input", (e) => {
    const prev = root.querySelector("#cert-img-prev");
    if (prev && e.target.value.trim()) prev.src = e.target.value.trim();
  });
  root.querySelector("#cert-img-upload")?.addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const { dataUrl, approxKB } = await compressImageFile(file, 1440, 0.85);
      await updateContent((d) => {
        const c = (d.certificates || []).find((x) => x.id === state.selectedCertId);
        if (c) c.image = dataUrl;
        d.media.unshift({
          id: `up-${Date.now()}`,
          name: `${file.name.replace(/\.[^.]+$/, "")} (${approxKB}KB)`,
          url: dataUrl,
          category: "Certificate",
          source: "uploaded",
          addedAt: new Date().toISOString(),
        });
      });
      showToast(`Scan sertifikat diunggah (${approxKB} KB)`);
      render();
    } catch (err) {
      showToast(err.message, "warn");
    }
  });
  root.querySelector("#form-cert")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    await updateContent((d) => {
      const c = (d.certificates || []).find((x) => x.id === state.selectedCertId);
      if (!c) return;
      c.title = String(fd.get("title") || "").trim();
      c.issuer = String(fd.get("issuer") || "").trim();
      c.category = String(fd.get("category") || "Akademik").trim();
      c.year = String(fd.get("year") || "2026").trim();
      c.accent = String(fd.get("accent") || "#38BDF8");
      c.image = String(fd.get("image") || "").trim() || c.image;
      c.summary = String(fd.get("summary") || "").trim();
    });
    showToast("Sertifikat berhasil disimpan!");
    render();
  });

  // EDITORIAL (ARTICLES, EXPERIENCE, MODULES)
  root.querySelectorAll("[data-ed-tab]").forEach((btn) =>
    btn.addEventListener("click", () => {
      state.editorialTab = btn.dataset.edTab;
      render();
    })
  );
  root.querySelectorAll("[data-select-art]").forEach((row) =>
    row.addEventListener("click", () => {
      state.selectedArticleId = row.dataset.selectArt;
      render();
    })
  );
  root.querySelector("#btn-add-article")?.addEventListener("click", async () => {
    const newId = `catatan-${Date.now()}`;
    await updateContent((d) => {
      d.articles.push({
        id: newId,
        featured: false,
        tag: "CATATAN BARU",
        category: "Pengembangan",
        accent: "#38BDF8",
        accentBg: "rgba(56,189,248,0.18)",
        accentBorder: "rgba(56,189,248,0.34)",
        title: "Judul Catatan Baru",
        summary: "Ringkasan singkat catatan.",
        image: d.site.contactHeroImage || "assets/spatial/proj_meambo.jpg",
        content: ["Paragraf pembuka catatan Anda."],
      });
    });
    state.selectedArticleId = newId;
    showToast("Catatan baru dibuat");
    render();
  });
  root.querySelector("#btn-del-article")?.addEventListener("click", async () => {
    if (getContent().articles.length <= 1) return showToast("Minimal tersisa 1 catatan", "warn");
    const delId = state.selectedArticleId;
    await updateContent((d) => {
      d.articles = d.articles.filter((a) => a.id !== delId);
    });
    state.selectedArticleId = getContent().articles[0]?.id || null;
    showToast("Catatan dihapus", "info");
    render();
  });
  root.querySelector("#art-img-upload")?.addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const { dataUrl, approxKB } = await compressImageFile(file, 1280, 0.84);
      await updateContent((d) => {
        const a = d.articles.find((x) => x.id === state.selectedArticleId);
        if (a) a.image = dataUrl;
        d.media.unshift({
          id: `up-${Date.now()}`,
          name: `${file.name.replace(/\.[^.]+$/, "")} (${approxKB}KB)`,
          url: dataUrl,
          category: "Project",
          source: "uploaded",
          addedAt: new Date().toISOString(),
        });
      });
      showToast("Cover catatan diperbarui!");
      render();
    } catch (err) {
      showToast(err.message, "warn");
    }
  });
  root.querySelector("#form-article")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    await updateContent((d) => {
      const a = d.articles.find((x) => x.id === state.selectedArticleId);
      if (!a) return;
      a.title = String(fd.get("title") || "").trim();
      a.category = String(fd.get("category") || "").trim();
      a.tag = String(fd.get("tag") || "").trim();
      a.image = String(fd.get("image") || "").trim() || a.image;
      a.summary = String(fd.get("summary") || "").trim();
      a.content = String(fd.get("content") || "").split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
    });
    showToast("Catatan berhasil disimpan!");
    render();
  });
  root.querySelector("#btn-add-exp")?.addEventListener("click", async () => {
    await updateContent((d) => {
      d.experience.unshift({
        code: "NEW",
        gradient: "linear-gradient(135deg,#10B981,#064E3B)",
        role: "Peran Baru",
        company: "Institusi / Proyek",
        period: "2026 – Sekarang",
        current: true,
        summary: "Deskripsi kontribusi utama.",
      });
    });
    render();
  });
  root.querySelectorAll("[data-del-exp]").forEach((btn) =>
    btn.addEventListener("click", async () => {
      const idx = Number(btn.dataset.delExp);
      await updateContent((d) => {
        d.experience.splice(idx, 1);
      });
      render();
    })
  );
  root.querySelector("#form-exp")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    await updateContent((d) => {
      d.experience = d.experience.map((exp, i) => ({
        ...exp,
        code: String(fd.get(`exp_code_${i}`) || exp.code).trim().toUpperCase(),
        role: String(fd.get(`exp_role_${i}`) || exp.role).trim(),
        company: String(fd.get(`exp_company_${i}`) || exp.company).trim(),
        period: String(fd.get(`exp_period_${i}`) || exp.period).trim(),
        summary: String(fd.get(`exp_summary_${i}`) || exp.summary).trim(),
      }));
    });
    showToast("Pengalaman karier disimpan!");
  });
  root.querySelector("#form-modules")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    await updateContent((d) => {
      d.modules = (d.modules || []).map((m, i) => ({
        ...m,
        title: String(fd.get(`mod_title_${i}`) || m.title).trim(),
        tag: String(fd.get(`mod_tag_${i}`) || m.tag).trim(),
        url: String(fd.get(`mod_url_${i}`) || m.url).trim(),
        summary: String(fd.get(`mod_summary_${i}`) || m.summary).trim(),
      }));
    });
    showToast("Daftar modul & arsip disimpan!");
  });

  // SKILLS & CV
  root.querySelector("#form-skills")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    await updateContent((d) => {
      d.skills = d.skills.map((col, i) => ({
        ...col,
        title: String(fd.get(`sk_title_${i}`) || col.title).trim(),
        items: String(fd.get(`sk_items_${i}`) || "").split(",").map((s) => s.trim()).filter(Boolean),
      }));
      if (Array.isArray(d.skillMeters)) {
        d.skillMeters = d.skillMeters.map((sm, i) => ({
          ...sm,
          name: String(fd.get(`sm_name_${i}`) || sm.name).trim(),
          level: Math.min(100, Math.max(10, Number(fd.get(`sm_level_${i}`) || sm.level))),
          color: String(fd.get(`sm_color_${i}`) || sm.color),
        }));
      }
    });
    showToast("Keahlian & meter penguasaan disimpan!");
  });
  root.querySelector("#form-resume")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    await updateContent((d) => {
      d.resume.id.roleLine = String(fd.get("id_roleLine") || "").trim();
      d.resume.id.summaryText = String(fd.get("id_summaryText") || "").trim();
      d.resume.id.awards = String(fd.get("id_awards") || "").split("\n").map((s) => s.trim()).filter(Boolean);
      d.resume.en.roleLine = String(fd.get("en_roleLine") || "").trim();
      d.resume.en.summaryText = String(fd.get("en_summaryText") || "").trim();
      d.resume.en.awards = String(fd.get("en_awards") || "").split("\n").map((s) => s.trim()).filter(Boolean);
    });
    showToast("Resume ID & EN berhasil disimpan!");
  });

  // INBOX MODERATION
  root.querySelector("#btn-clear-inq")?.addEventListener("click", () => {
    saveJSON(STORAGE_KEYS.inquiries, []);
    showToast("Semua brief dibersihkan", "info");
    render();
  });
  root.querySelectorAll("[data-del-inq]").forEach((btn) =>
    btn.addEventListener("click", () => {
      const list = getInquiries();
      list.splice(Number(btn.dataset.delInq), 1);
      saveJSON(STORAGE_KEYS.inquiries, list);
      render();
    })
  );
  root.querySelectorAll("[data-del-bk]").forEach((btn) =>
    btn.addEventListener("click", () => {
      saveJSON(STORAGE_KEYS.bookings, getBookings().filter((b) => b.id !== btn.dataset.delBk));
      showToast("Jadwal call dibatalkan", "info");
      render();
    })
  );
  root.querySelectorAll("[data-del-gb]").forEach((btn) =>
    btn.addEventListener("click", () => {
      const list = getGuestbook();
      list.splice(Number(btn.dataset.delGb), 1);
      saveJSON(STORAGE_KEYS.guestbook, list);
      showToast("Pesan buku tamu dihapus", "info");
      render();
    })
  );

  // PUBLISH & SECURITY
  const ghForm = root.querySelector("#form-github");
  const readGh = () => {
    const fd = new FormData(ghForm);
    return {
      owner: String(fd.get("owner") || "").trim(),
      repo: String(fd.get("repo") || "").trim(),
      branch: String(fd.get("branch") || "main").trim(),
      path: String(fd.get("path") || "data/content.json").trim(),
      token: String(fd.get("token") || "").trim(),
      message: String(fd.get("message") || "").trim(),
    };
  };
  root.querySelector("#btn-gh-save")?.addEventListener("click", () => {
    const cfg = readGh();
    saveGithubConfig({ owner: cfg.owner, repo: cfg.repo, branch: cfg.branch, path: cfg.path, token: cfg.token });
    showToast("Konfigurasi GitHub disimpan di browser ini");
  });
  ghForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const cfg = readGh();
    saveGithubConfig({ owner: cfg.owner, repo: cfg.repo, branch: cfg.branch, path: cfg.path, token: cfg.token });
    const statusEl = root.querySelector("#gh-status");
    const btn = root.querySelector("#btn-gh-publish");
    state.publishing = true;
    if (btn) {
      btn.disabled = true;
      btn.textContent = "Mengirim ke GitHub...";
    }
    if (statusEl) statusEl.textContent = "Menghubungkan ke GitHub REST API...";
    try {
      const res = await publishContentToGitHub(cfg);
      showToast(`Berhasil dipublish! Commit ${res.sha}`);
      if (statusEl) {
        statusEl.innerHTML = `<span style="color:#6ee7b7;">✓ Commit <code>${esc(res.sha)}</code> berhasil!</span> <a href="${esc(res.commitUrl)}" target="_blank" rel="noopener noreferrer" style="text-decoration:underline;">Lihat Commit ↗</a>`;
      }
    } catch (err) {
      showToast(err.message, "warn");
      if (statusEl) statusEl.innerHTML = `<span style="color:#fca5a5;">✗ ${esc(err.message)}</span>`;
    } finally {
      state.publishing = false;
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = `${icon("rocket", 14)} Publish ke GitHub Pages`;
      }
    }
  });
  root.querySelector("#input-import-json")?.addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await importContentJson(await file.text());
      showToast("Backup content.json berhasil diimpor!");
      render();
    } catch (err) {
      showToast(err.message, "warn");
    }
  });
  root.querySelector("#btn-discard-local")?.addEventListener("click", async () => {
    if (!confirm("Batalkan semua draft lokal dan kembali ke data/content.json?")) return;
    await resetLocalChanges();
    showToast("Draft lokal dibatalkan", "info");
    render();
  });
  root.querySelector("#btn-reset-factory")?.addEventListener("click", async () => {
    if (!confirm("Reset seluruh konten ke konfigurasi bawaan pabrik?")) return;
    await resetFactoryDefaults();
    showToast("Konten di-reset ke default bawaan", "info");
    render();
  });
  root.querySelector("#form-passcode")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const nextPass = root.querySelector("#new-pass")?.value || "";
    const nextHint = root.querySelector("#new-hint")?.value.trim() || "";
    if (nextPass.length < 4) return;
    const hash = await hashPasscode(nextPass);
    await updateContent((d) => {
      d.admin.passHash = hash;
      d.admin.hint = nextHint || "Passcode kustom aktif";
    });
    showToast("Passcode Admin diperbarui! Jangan lupa Publish / Export JSON.");
    e.currentTarget.reset();
  });
}

/* ============================================================
   BOOT STANDALONE STUDIO
   ============================================================ */
async function boot() {
  await initStore();
  const initialHash = window.location.hash.replace(/^#/, "").trim();
  if (VALID_SECTIONS.includes(initialHash)) state.section = initialHash;

  window.addEventListener("hashchange", () => {
    const h = window.location.hash.replace(/^#/, "").trim();
    if (VALID_SECTIONS.includes(h) && h !== state.section) {
      state.section = h;
      render();
    }
  });

  // Live refresh if another tab modifies storage
  subscribeContent(() => {
    if (document.activeElement?.tagName !== "INPUT" && document.activeElement?.tagName !== "TEXTAREA") {
      // Only silently update badges/status without losing active typing
      const syncPill = document.querySelector(".studio-topbar .pill");
      if (syncPill) {
        const hasOverride = getStoreMeta().hasLocalOverride;
        syncPill.className = `pill ${hasOverride ? "pill--warn" : "pill--ok"}`;
        syncPill.innerHTML = `<span class="status-dot ${hasOverride ? "status-dot--draft" : "status-dot--ok"}"></span> ${hasOverride ? "Draft Lokal Aktif" : "Tersinkron"}`;
      }
    }
  });

  render();
}

boot();
