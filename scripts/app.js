import { BOOKING_SLOTS, getUpcomingBookingDays } from "./data.js";
import { getContent, initStore, subscribeContent } from "./store.js";
import { bindLabEvents, cleanupLab, renderLabView } from "./lab.js";
import { icon } from "./icons.js";

/* Dynamic Live Data Accessors (always reflect live Admin CMS updates!) */
const getSite = () => getContent().site;
const getProfile = () => getContent().profile;
const getProjects = () => getContent().projects;
const getExperience = () => getContent().experience;
const getSkills = () => getContent().skills;
const getSkillMeters = () => getContent().skillMeters || [];
const getCertificates = () => getContent().certificates || [];
const getModules = () => getContent().modules || [];
const getArticles = () => getContent().articles;
const getResumeContent = () => getContent().resume;
const getHeroSlideIds = () => {
  const ids = getSite().heroSlideIds || [];
  const projs = getProjects();
  const valid = ids.filter((id) => projs.some((p) => p.id === id));
  return valid.length ? valid : projs.slice(0, 3).map((p) => p.id);
};
const getLatestWorkIds = () => {
  const ids = getSite().latestWorkIds || [];
  const projs = getProjects();
  const valid = ids.filter((id) => projs.some((p) => p.id === id));
  return valid.length ? valid : projs.slice(0, 7).map((p) => p.id);
};
const getSelectedHomeIds = () => {
  const ids = getSite().selectedHomeIds || [];
  const projs = getProjects();
  const valid = ids.filter((id) => projs.some((p) => p.id === id));
  return valid.length ? valid : projs.slice(0, 4).map((p) => p.id);
};

/* ============================================================
   STATE & PERSISTENCE
   ============================================================ */
const STORAGE_KEYS = {
  prefs: "syahrul_spatial_prefs_v2",
  guestbook: "syahrul_guestbook",
  inquiries: "syahrul_inquiries_v1",
  bookings: "syahrul_bookings_v1",
  newsletter: "syahrul_newsletter_v1",
};

const VALID_ROUTES = ["home", "projects", "certificates", "lab", "about", "resume", "contact"];

const defaultPrefs = {
  blur: true,
  eyeGaze: true,
  sound: false,
  ambience: "studio", // studio | obsidian | aurora
  cvLang: "id",
  cvZoom: 100,
  portraitMode: "custom", // custom (Admin/real photo) | github | studio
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
    /* ignore storage quota errors */
  }
}

const initialBookingDays = getUpcomingBookingDays(5);

const state = {
  route: "home",
  previousRoute: "home",
  caseStudyId: "library-book",
  caseStudySection: "overview",
  highlightExpCode: null,
  heroIndex: 0,
  latestSort: "recent", // recent | featured | az
  galleryFilter: "All",
  gallerySort: "featured", // featured | newest | az
  gallerySearch: "",
  galleryListMode: false,
  certFilter: "Semua",
  journalFilter: "All",
  contactScopes: new Set(["Product Design", "Full Stack Web"]),
  contactBudget: "$5k – $15k",
  contactAttachment: "",
  bookingDay: initialBookingDays[0]?.id || "",
  bookingSlot: "1400",
  bookingDraft: { name: "", email: "", note: "" },
  spotlightQuery: "",
  spotlightIdx: 0,
  spotlightResults: [],
  motionPressCount: 0,
  motionChips: new Set(["Spatial UI"]),
  modal: null, // null | { type, payload }
  history: [],
  historyIndex: -1,
  prefs: { ...defaultPrefs, ...loadJSON(STORAGE_KEYS.prefs, {}) },
};

/* ============================================================
   UTILITIES (ESCAPE, SOUND, TOAST, CLOCK, ICS, DOWNLOAD)
   ============================================================ */
function esc(str) {
  return String(str ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

let audioCtx = null;
function playGlassChime(pitch = 680, duration = 0.085) {
  if (!state.prefs.sound) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === "suspended") audioCtx.resume();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(pitch, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(pitch * 1.22, audioCtx.currentTime + duration);
    gain.gain.setValueAtTime(0.035, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0008, audioCtx.currentTime + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
  } catch {
    /* ignore audio errors */
  }
}

function showToast(message, tone = "info") {
  const stack = document.getElementById("toast-stack");
  if (!stack) return;
  const el = document.createElement("div");
  el.className = "toast";
  const dotColor = tone === "success" ? "#34D399" : tone === "warn" ? "#FBBF24" : "#60A5FA";
  el.innerHTML = `<span style="width:8px;height:8px;border-radius:50%;background:${dotColor};display:inline-block;flex-shrink:0;"></span><span>${esc(message)}</span>`;
  stack.appendChild(el);
  setTimeout(() => {
    el.style.opacity = "0";
    el.style.transform = "translateY(8px) scale(0.95)";
    el.style.transition = "all 0.25s ease";
    setTimeout(() => el.remove(), 260);
  }, 2600);
}

async function copyText(text, label = "Disalin") {
  try {
    await navigator.clipboard.writeText(text);
    playGlassChime(840);
    showToast(`${label}: ${text}`, "success");
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
      playGlassChime(840);
      showToast(`${label}: ${text}`, "success");
      return true;
    } catch {
      showToast(text, "info");
      return false;
    }
  }
}

function triggerFileDownload(filename, content, mime = "text/plain;charset=utf-8") {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function getWitaClock() {
  try {
    return new Intl.DateTimeFormat("id-ID", {
      timeZone: "Asia/Makassar",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(new Date());
  } catch {
    return "WITA";
  }
}

function formatShortTimestamp(iso) {
  try {
    return new Intl.DateTimeFormat("id-ID", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return "Baru saja";
  }
}

function buildCalendarIcs({ day, slot, name, email, note }) {
  const [y, m, d] = day.iso.split("-");
  const pad = (n) => String(n).padStart(2, "0");
  const startH = slot.startHour;
  const startM = slot.startMin;
  const endTotal = startH * 60 + startM + 30;
  const endH = Math.floor(endTotal / 60);
  const endM = endTotal % 60;
  const dtStart = `${y}${m}${d}T${pad(startH)}${pad(startM)}00`;
  const dtEnd = `${y}${m}${d}T${pad(endH)}${pad(endM)}00`;
  const desc = `Discovery Call dengan ${getProfile().name} (${getProfile().email})\\nPeserta: ${name} (${email})${note ? `\\nTopik: ${note}` : ""}`;
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Syahrul Mubarak//Spatial Portfolio//ID",
    "BEGIN:VEVENT",
    `UID:booking-${day.iso}-${slot.id}@syahrrulll.github.io`,
    `DTSTART;TZID=Asia/Makassar:${dtStart}`,
    `DTEND;TZID=Asia/Makassar:${dtEnd}`,
    `SUMMARY:Discovery Call · ${getProfile().name}`,
    `DESCRIPTION:${desc}`,
    "LOCATION:Google Meet (Link dikirim via email)",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
}

function buildGoogleCalendarUrl({ day, slot, name, email, note }) {
  const [y, m, d] = day.iso.split("-");
  const pad = (n) => String(n).padStart(2, "0");
  const startTotal = slot.startHour * 60 + slot.startMin;
  const endTotal = startTotal + 30;
  const dtStart = `${y}${m}${d}T${pad(slot.startHour)}${pad(slot.startMin)}00`;
  const dtEnd = `${y}${m}${d}T${pad(Math.floor(endTotal / 60))}${pad(endTotal % 60)}00`;
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: `Discovery Call · ${getProfile().name}`,
    dates: `${dtStart}/${dtEnd}`,
    ctz: "Asia/Makassar",
    details: `Peserta: ${name} (${email})${note ? `\nTopik: ${note}` : ""}\nKontak: ${getProfile().email}`,
    location: "Google Meet",
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

function syncDynamicShell() {
  const site = getSite();
  const profile = getProfile();
  if (site.title) document.title = site.title;
  const bgImg = document.getElementById("backdrop-img");
  if (bgImg && site.backdropImage) bgImg.src = site.backdropImage;
  const avImg = document.getElementById("topbar-avatar-img");
  if (avImg) {
    avImg.style.display = "";
    avImg.src = site.topbarAvatar || profile.avatarLocal || profile.avatarGithub;
    avImg.alt = profile.name;
  }
  const nameEl = document.getElementById("topbar-profile-name");
  if (nameEl) nameEl.textContent = profile.shortName || profile.name;
  const roleEl = document.getElementById("topbar-profile-role");
  if (roleEl) roleEl.textContent = profile.shortRole || profile.role;
  renderProfileDropdown();
}

function renderProfileDropdown() {
  const host = document.getElementById("profile-social-dropdown");
  if (!host) return;
  const profile = getProfile();
  const site = getSite();
  const socials = profile.socials || [];
  const mainAvatar = site.topbarAvatar || profile.avatarLocal || "image/profil.jpg";

  host.innerHTML = `
    <div class="profile-dd__head">
      <div class="profile-dd__me">
        <img src="${esc(mainAvatar)}" alt="${esc(profile.name)}" />
        <div style="min-width:0;">
          <div style="font-family:var(--font-display);font-size:13px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(profile.name)}</div>
          <div style="font-family:var(--font-mono);font-size:10.5px;color:var(--text-muted);">${esc(profile.handle)} · Kendari</div>
        </div>
      </div>
      <button type="button" class="pill-tag" style="height:26px;font-size:10.5px;cursor:pointer;flex-shrink:0;" data-dd-go="about">Profil →</button>
    </div>

    <div class="profile-dd__label">
      <span>Akun Media Sosial</span>
      <span>${socials.length} Platform</span>
    </div>

    <div class="profile-dd__list">
      ${socials
        .map((s) => {
          const av = s.avatar || mainAvatar;
          const iconKey = s.id || s.icon || s.label.toLowerCase();
          return `
            <a class="social-acc-row" href="${esc(s.url)}" target="_blank" rel="noopener noreferrer" role="menuitem">
              <span class="social-acc-avatar">
                <img src="${esc(av)}" alt="Foto profil ${esc(s.label)}" loading="lazy" onerror="this.src='image/profil.jpg';" />
                <span class="social-acc-badge" style="color:${s.accent || "#ffffff"};">${icon(iconKey, 10)}</span>
              </span>
              <span class="social-acc-info">
                <span class="social-acc-name">
                  <span>${esc(s.label)}</span>
                </span>
                <span class="social-acc-handle">${esc(s.handle || s.label)}${s.meta ? ` · ${esc(s.meta)}` : ""}</span>
              </span>
              <span class="social-acc-ext">${icon("externalLink", 13)}</span>
            </a>
          `;
        })
        .join("")}
    </div>

    <div class="profile-dd__foot">
      <button type="button" data-dd-go="about">About</button>
      <button type="button" data-dd-go="resume">Resume CV</button>
      <button type="button" data-dd-go="contact">Kontak</button>
    </div>
  `;

  host.querySelectorAll("[data-dd-go]").forEach((btn) =>
    btn.addEventListener("click", () => {
      toggleProfileDropdown(false);
      navigate(btn.dataset.ddGo);
    })
  );
}

function toggleProfileDropdown(force) {
  const wrap = document.getElementById("profile-menu-wrap");
  const trigger = document.getElementById("topbar-profile");
  const menu = document.getElementById("profile-social-dropdown");
  if (!wrap || !trigger || !menu) return;
  const next = typeof force === "boolean" ? force : !wrap.classList.contains("open");
  wrap.classList.toggle("open", next);
  trigger.setAttribute("aria-expanded", String(next));
  menu.setAttribute("aria-hidden", String(!next));
  if (next) playGlassChime(720, 0.04);
}

function syncAmbienceUI() {
  const chromeBtn = document.getElementById("chrome-ambience-btn");
  if (chromeBtn) {
    chromeBtn.title = `Suasana latar: ${state.prefs.ambience.toUpperCase()} (klik untuk ganti)`;
    chromeBtn.classList.toggle("active-tint", state.prefs.ambience !== "studio");
  }
  document.querySelectorAll("[data-set-ambience]").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.setAmbience === state.prefs.ambience);
  });
}

function applyPrefs() {
  document.documentElement.dataset.blur = state.prefs.blur ? "on" : "off";
  document.documentElement.dataset.eyegaze = state.prefs.eyeGaze ? "on" : "off";
  document.documentElement.dataset.ambience = state.prefs.ambience;
  saveJSON(STORAGE_KEYS.prefs, state.prefs);
  syncAmbienceUI();
}

/* ============================================================
   ROUTING, VALID HASH URLS & HISTORY
   ============================================================ */
function getRouteEntry(route = state.route, caseId = state.caseStudyId) {
  return route === "case-study" ? `case-study/${caseId}` : route;
}

function getDisplayUrl() {
  const domain = getProfile().domain || "syahrrulll.github.io";
  if (state.route === "home") return domain;
  return `${domain}/#${getRouteEntry()}`;
}

function getShareableUrl() {
  const domain = getProfile().domain || "syahrrulll.github.io";
  const base =
    window.location.protocol.startsWith("http") && !window.location.hostname.match(/^(localhost|127\.0\.0\.1)$/)
      ? `${window.location.origin}${window.location.pathname}`
      : `https://${domain}/`;
  const cleanBase = base.endsWith("/") ? base : `${base}/`;
  return state.route === "home" ? cleanBase : `${cleanBase}#${getRouteEntry()}`;
}

function updateDockIndicator(immediate = false) {
  const dock = document.getElementById("floating-dock");
  const indicator = document.getElementById("dock-indicator");
  if (!dock || !indicator) return;

  const activeBtn = dock.querySelector(".dock-btn.active");
  if (!activeBtn) {
    indicator.style.opacity = "0";
    return;
  }

  if (immediate) indicator.style.transition = "none";
  indicator.style.width = `${activeBtn.offsetWidth}px`;
  indicator.style.height = `${activeBtn.offsetHeight}px`;
  indicator.style.transform = `translate3d(${activeBtn.offsetLeft}px, ${activeBtn.offsetTop}px, 0)`;
  indicator.style.opacity = "1";

  if (immediate) {
    void indicator.offsetWidth;
    indicator.style.transition = "";
  }
}

function updateNavPillIndicator(immediate = false) {
  const bar = document.getElementById("topbar-nav-pills");
  const indicator = document.getElementById("nav-pill-indicator");
  if (!bar || !indicator) return;

  const activePill = bar.querySelector(".nav-pill.active");
  if (!activePill) {
    bar.classList.remove("has-glider");
    indicator.style.opacity = "0";
    return;
  }

  bar.classList.add("has-glider");
  if (immediate) indicator.style.transition = "none";
  indicator.style.width = `${activePill.offsetWidth}px`;
  indicator.style.height = `${activePill.offsetHeight}px`;
  indicator.style.transform = `translate3d(${activePill.offsetLeft}px, ${activePill.offsetTop}px, 0)`;
  indicator.style.opacity = "1";

  if (immediate) {
    void indicator.offsetWidth;
    indicator.style.transition = "";
  }

  if (bar.scrollWidth > bar.clientWidth + 4) {
    activePill.scrollIntoView({ behavior: immediate ? "instant" : "smooth", inline: "center", block: "nearest" });
  }
}

function applyStaggerCascade(scope) {
  if (!scope) return;
  const targets = scope.querySelectorAll(
    ".latest-card, .project-card, .exp-row, .cs-process-card, .kpi-box, .cert-card, .article-card, .stat-tile, .timeline-item, .skill-col"
  );
  targets.forEach((el, idx) => {
    el.style.setProperty("--i", String(Math.min(idx, 10)));
    el.classList.remove("stagger-in");
    void el.offsetWidth;
    el.classList.add("stagger-in");
    el.addEventListener(
      "animationend",
      (ev) => {
        if (ev.animationName === "cardCascadeIn") {
          el.classList.remove("stagger-in");
        }
      },
      { once: true }
    );
  });

  scope.querySelectorAll(".skill-meter-bar span").forEach((bar, idx) => {
    bar.style.setProperty("--i", String(idx));
  });
}

function normalizeRoute(route) {
  if (route === "journal") return "certificates";
  if (route === "motion-kit") return "lab";
  return route;
}

function navigate(rawRoute, opts = {}) {
  if (rawRoute === "admin") {
    window.location.href = "admin.html";
    return;
  }
  const route = normalizeRoute(rawRoute);
  const {
    id,
    skipHistory = false,
    silent = false,
    immediateDock = false,
    fromRoute,
    highlightExpCode = null,
  } = opts;

  if (!silent) playGlassChime(640);
  if (state.route === "lab" && route !== "lab") cleanupLab();

  const prevRoute = state.route;
  const prevCaseId = state.caseStudyId;

  if (route === "case-study") {
    if (fromRoute) state.previousRoute = normalizeRoute(fromRoute);
    else if (prevRoute !== "case-study") state.previousRoute = prevRoute;
    if (id) {
      state.caseStudyId = id;
      state.caseStudySection = "overview";
    }
  }

  state.highlightExpCode = route === "about" ? highlightExpCode : null;
  state.route = route;

  const entry = getRouteEntry();
  if (!skipHistory) {
    const current = state.history[state.historyIndex];
    if (current !== entry) {
      state.history = state.history.slice(0, state.historyIndex + 1);
      state.history.push(entry);
      state.historyIndex = state.history.length - 1;
    }
    const targetHash = route === "home" ? "#home" : `#${entry}`;
    if (window.location.hash !== targetHash) {
      if (state.history.length <= 1) history.replaceState({ entry }, "", targetHash);
      else history.pushState({ entry }, "", targetHash);
    }
  }

  closeModal();
  toggleProfileDropdown(false);
  renderChromeAndNav(immediateDock);
  renderView();

  if (prevRoute !== route || prevCaseId !== state.caseStudyId) {
    window.scrollTo({ top: 0, behavior: "instant" });
  }
}

function parseHashRoute() {
  const raw = window.location.hash.replace(/^#/, "").trim();
  if (!raw || raw === "home") return { route: "home" };
  if (raw === "admin") {
    window.location.replace("admin.html");
    return { route: "home" };
  }
  if (raw.startsWith("case-study/")) {
    const slug = raw.slice("case-study/".length);
    const projs = getProjects();
    const exists = projs.some((p) => p.id === slug);
    return { route: "case-study", id: exists ? slug : projs[0]?.id };
  }
  const mapped = normalizeRoute(raw);
  return VALID_ROUTES.includes(mapped) ? { route: mapped } : { route: "home" };
}

function renderChromeAndNav(immediateDock = false) {
  const urlEl = document.getElementById("chrome-url");
  if (urlEl) urlEl.textContent = getDisplayUrl();

  const backBtn = document.getElementById("chrome-back");
  const fwdBtn = document.getElementById("chrome-fwd");
  if (backBtn) backBtn.disabled = state.historyIndex <= 0;
  if (fwdBtn) fwdBtn.disabled = state.historyIndex >= state.history.length - 1;

  // Browser chrome contextual highlight
  document.getElementById("chrome-new-inquiry")?.classList.toggle("active-tint", state.route === "contact");
  document.getElementById("chrome-motion-kit")?.classList.toggle("active-tint", state.route === "lab");

  // Dock active state (1-to-1 for every view; case-study highlights projects)
  const dockRoute = state.route === "case-study" ? "projects" : state.route;
  document.querySelectorAll(".dock-btn").forEach((btn) => {
    const isActive = btn.dataset.route === dockRoute;
    btn.classList.toggle("active", isActive);
    if (isActive) btn.setAttribute("aria-current", "page");
    else btn.removeAttribute("aria-current");
  });
  updateDockIndicator(immediateDock);

  // Persistent Top Nav Pills (always visible on all 8 views!)
  const navRoute = state.route === "case-study" ? "projects" : state.route;
  document.querySelectorAll(".nav-pill[data-route]").forEach((pill) => {
    const isActive = pill.dataset.route === navRoute;
    pill.classList.toggle("active", isActive);
    pill.setAttribute("aria-selected", String(isActive));
  });
  updateNavPillIndicator(immediateDock);

  // Topbar Bell (Contact) & Profile (About) active rings
  document.getElementById("topbar-bell")?.classList.toggle("active-ring", state.route === "contact");
  document.getElementById("topbar-profile")?.classList.toggle("active-ring", state.route === "about");
}

function goHistory(delta) {
  const nextIdx = state.historyIndex + delta;
  if (nextIdx < 0 || nextIdx >= state.history.length) return;
  state.historyIndex = nextIdx;
  const entry = state.history[state.historyIndex];
  const [r, id] = entry.split("/");
  const targetHash = `#${entry}`;
  if (window.location.hash !== targetHash) {
    history.replaceState({ entry }, "", targetHash);
  }
  navigate(r, { id, skipHistory: true });
}

/* ============================================================
   SHARED HELPERS & CARD RENDERING
   ============================================================ */
function getProject(id) {
  const projs = getProjects();
  return projs.find((p) => p.id === id) || projs[0];
}

function getSortedLatestWork() {
  let latestList = getLatestWorkIds().map(getProject);
  if (state.latestSort === "az") {
    latestList = [...latestList].sort((a, b) => a.shortTitle.localeCompare(b.shortTitle));
  } else if (state.latestSort === "featured") {
    latestList = [...latestList].sort((a, b) => Number(b.isLive) - Number(a.isLive));
  }
  return latestList;
}

function renderLatestCardsMarkup() {
  return getSortedLatestWork()
    .map(
      (p) => `
    <article class="latest-card glass-interactive" data-open-case="${p.id}" tabindex="0" role="button" aria-label="Buka studi kasus ${esc(p.shortTitle)}">
      <img src="${esc(p.image)}" alt="${esc(p.shortTitle)}" loading="lazy" />
      <div class="latest-card__scrim"></div>
      <div class="latest-card__content">
        <div style="min-width:0;">
          <div class="latest-card__title">${esc(p.shortTitle)}</div>
          <div class="latest-card__meta">${esc(p.category)} · ${esc(p.year)}${p.isLive ? " · ● Live" : ""}</div>
        </div>
        <span class="btn-circle btn-circle--sm" aria-hidden="true" style="flex-shrink:0;">
          <svg width="9" height="10" viewBox="0 0 9 10" fill="currentColor"><path d="M1 1l7 4-7 4V1z"/></svg>
        </span>
      </div>
    </article>
  `
    )
    .join("");
}

function isDirectOpenUrl(url) {
  return Boolean(url && !url.startsWith("#"));
}

function renderProjectCard(p) {
  const canOpenDirect = p.isLive && isDirectOpenUrl(p.liveUrl);
  return `
    <article class="project-card glass-interactive" data-open-case="${p.id}" tabindex="0" role="button" aria-label="Studi kasus ${esc(p.shortTitle)}">
      <img class="project-card__img" src="${esc(p.image)}" alt="${esc(p.shortTitle)}" loading="lazy" />
      <div class="project-card__scrim"></div>
      <div class="project-card__top">
        ${
          canOpenDirect
            ? `<a class="project-card__live-dot" href="${esc(p.liveUrl)}" target="_blank" rel="noopener noreferrer" data-stop-prop title="Buka aplikasi live ${esc(p.shortTitle)}">● Live ↗</a>`
            : `<span></span>`
        }
        <span class="project-card__year">${esc(p.year)}</span>
      </div>
      <div class="project-card__bottom">
        <span class="pill-tag" style="width:fit-content;font-size:10px;height:22px;">${esc(p.tags[0] || p.category)}</span>
        <div class="project-card__footer">
          <div style="min-width:0;">
            <h3 class="project-card__title">${esc(p.shortTitle)}</h3>
            <p class="project-card__desc">${esc(p.shortDesc)}</p>
          </div>
          <span class="btn-circle btn-circle--white" aria-hidden="true" style="flex-shrink:0;" title="Lihat Case Study">
            <svg width="10" height="11" viewBox="0 0 10 11" fill="currentColor"><path d="M1 1l8 4.5L1 10V1z"/></svg>
          </span>
        </div>
      </div>
    </article>
  `;
}

/* ============================================================
   VIEW 01: HOME / FEATURED (NON-DESTRUCTIVE HERO & SCROLLABLE LATEST WORK)
   ============================================================ */
function renderHeroInnerMarkup() {
  const heroSlides = getHeroSlideIds().map(getProject);
  const hero = heroSlides[state.heroIndex % heroSlides.length];
  const isExternal = hero.isLive && isDirectOpenUrl(hero.liveUrl);

  return `
    <img class="hero-card__bg" src="${esc(hero.image)}" alt="${esc(hero.title)}" />
    <div class="hero-card__scrim"></div>

    <div class="hero-top">
      <span class="pill-tag" style="background:rgba(20,21,28,0.68);">
        <svg width="11" height="13" viewBox="0 0 13 15" fill="#FB923C"><path d="M6.5 0.5C8.7 3.8 12 6 12 9.8 12 12.7 9.5 14.5 6.5 14.5S1 12.7 1 9.8C1 7.6 2.3 5.8 3.7 4.7c-.1 1.5.7 2.4 1.5 2.4-.3-2.2.4-4.8 1.3-6.6z"/></svg>
        ${esc(hero.badge)} · ${state.heroIndex + 1} / ${heroSlides.length}
      </span>
      <div class="carousel-dots" role="tablist" aria-label="Slide Hero">
        ${heroSlides
          .map(
            (s, i) => `
          <button
            class="carousel-dot ${i === state.heroIndex ? "active" : ""}"
            data-hero-dot="${i}"
            aria-label="Slide ${i + 1}: ${esc(s.shortTitle)}"
            aria-selected="${i === state.heroIndex}"
          ></button>
        `
          )
          .join("")}
      </div>
    </div>

    <div class="hero-bottom-block hero-body-anim">
      <div class="hero-tags">
        ${hero.tags.map((t) => `<span class="pill-tag">${esc(t)}</span>`).join("")}
        ${hero.isLive ? `<span class="pill-tag pill-tag--emerald">● Live Online</span>` : ""}
      </div>
      <h1 class="hero-title">${esc(hero.title).replace(": ", ":<br/>")}</h1>
      <p class="hero-desc">${esc(hero.tagline)}</p>

      <div class="hero-actions">
        <div class="hero-actions__left">
          <button class="btn-primary" data-open-case="${hero.id}">
            <svg width="10" height="11" viewBox="0 0 10 11" fill="currentColor"><path d="M1 1l8 4.5L1 10V1z"/></svg>
            Lihat Case Study
          </button>
          ${
            isExternal
              ? `<a class="btn-glass" href="${esc(hero.liveUrl)}" target="_blank" rel="noopener noreferrer">${esc(hero.liveLabel)}</a>`
              : `<button class="btn-glass" data-go="resume">
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M7 1.5v8M4 6.8L7 9.8l3-3M2 12.5h10" />
                  </svg>
                  Lihat &amp; Unduh CV
                </button>`
          }
          <button class="btn-circle" data-open-modal="share" title="Bagikan portofolio" aria-label="Bagikan portofolio">
            <svg width="16" height="4" viewBox="0 0 16 4" fill="currentColor"><circle cx="2" cy="2" r="1.7"/><circle cx="8" cy="2" r="1.7"/><circle cx="14" cy="2" r="1.7"/></svg>
          </button>
        </div>
        <div class="hero-actions__right">
          <button class="btn-circle btn-circle--sm" id="hero-prev" aria-label="Slide sebelumnya">
            <svg width="7" height="11" viewBox="0 0 7 11" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M5.5 1.5L1.5 5.5l4 4"/></svg>
          </button>
          <button class="btn-circle btn-circle--sm" id="hero-next" style="background:rgba(255,255,255,0.28);" aria-label="Slide berikutnya">
            <svg width="7" height="11" viewBox="0 0 7 11" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M1.5 1.5l4 4-4 4"/></svg>
          </button>
        </div>
      </div>
    </div>
    <div class="hero-progress-track" aria-hidden="true"><span class="hero-progress-fill"></span></div>
  `;
}

function renderHomeView() {
  const sortLabels = { recent: "Terbaru ↓", featured: "Live ↑", az: "A–Z ↓" };
  const selectedProjects = getSelectedHomeIds().map(getProject);
  const experience = getExperience();
  const projects = getProjects();

  return `
    <div class="home-grid">
      <div class="home-left">
        <!-- Latest Work Panel -->
        <div class="glass-panel latest-work-panel">
          <div class="panel-header">
            <h2 class="panel-title">
              <svg width="13" height="15" viewBox="0 0 13 15" fill="#FB923C"><path d="M6.5 0.5C8.7 3.8 12 6 12 9.8 12 12.7 9.5 14.5 6.5 14.5S1 12.7 1 9.8C1 7.6 2.3 5.8 3.7 4.7c-.1 1.5.7 2.4 1.5 2.4-.3-2.2.4-4.8 1.3-6.6z"/></svg>
              Latest Work <span style="font-size:10.5px;color:var(--text-muted);font-weight:500;">(${getLatestWorkIds().length})</span>
            </h2>
            <button class="sort-toggle" id="home-sort-latest" title="Ganti urutan Latest Work">
              Urut: <strong id="home-sort-label">${sortLabels[state.latestSort]}</strong>
            </button>
          </div>
          <div class="latest-cards" id="latest-cards">
            ${renderLatestCardsMarkup()}
          </div>
        </div>

        <!-- Experience Compact Panel -->
        <div class="glass-panel">
          <div class="panel-header">
            <h2 class="panel-title">Aktivitas &amp; Riwayat</h2>
            <button class="sort-toggle" data-go="about"><strong>Selengkapnya →</strong></button>
          </div>
          <div class="exp-list">
            ${experience.map(
              (item) => `
              <div class="exp-row" data-go-exp="${esc(item.code)}" role="button" tabindex="0" aria-label="Lihat detail ${esc(item.role)} di ${esc(item.company)}">
                <div class="exp-row__left">
                  <div class="exp-badge" style="background:${item.gradient}">${esc(item.code)}</div>
                  <div style="min-width:0;">
                    <div class="exp-role">${esc(item.role)}</div>
                    <div class="exp-company">${esc(item.company)} · ${esc(item.period)}</div>
                  </div>
                </div>
                <span class="exp-arrow" aria-hidden="true">
                  <svg width="7" height="8" viewBox="0 0 7 8" fill="rgba(255,255,255,0.85)"><path d="M1 1l5 3-5 3V1z"/></svg>
                </span>
              </div>
            `
            ).join("")}
          </div>
        </div>
      </div>

      <div class="home-right">
        <!-- Hero 3-Slide Spatial Carousel (Updated In-Place!) -->
        <article class="hero-card glass-interactive" id="hero-carousel">
          ${renderHeroInnerMarkup()}
        </article>

        <!-- Selected Projects 4 Cards -->
        <div>
          <div class="section-header-row">
            <h2 class="section-heading">Selected Projects</h2>
            <button class="see-all-btn" data-go="projects">Lihat semua (${projects.length})</button>
          </div>
          <div class="cards-row-4">
            ${selectedProjects.map((p) => renderProjectCard(p)).join("")}
          </div>
        </div>
      </div>
    </div>
  `;
}

function updateHeroCarouselInPlace() {
  const heroEl = document.getElementById("hero-carousel");
  if (!heroEl) return;
  heroEl.innerHTML = renderHeroInnerMarkup();
  bindCommonTriggers(heroEl);
  bindHeroControls(heroEl);
  startHeroAutoplay();
}

/* ============================================================
   VIEW 02: DYNAMIC CASE STUDY DETAIL (SMART BACK + LIGHTBOX)
   ============================================================ */
function renderCaseStudyView() {
  const projects = getProjects();
  const p = getProject(state.caseStudyId);
  const idx = projects.findIndex((item) => item.id === p.id);
  const next = projects[(idx + 1) % projects.length];
  const prev = projects[(idx - 1 + projects.length) % projects.length];
  const isExternal = isDirectOpenUrl(p.liveUrl);

  const backLabels = {
    home: "← Kembali ke Featured",
    projects: "← Kembali ke Projects",
    about: "← Kembali ke About",
    certificates: "← Kembali ke Sertifikat",
  };
  const backTarget = VALID_ROUTES.includes(state.previousRoute) ? state.previousRoute : "projects";
  const backLabel = backLabels[backTarget] || "← Kembali ke Projects";

  const galleryImages = [
    { src: p.image, caption: `${p.title} — Hero Overview` },
    ...p.previewImages.map((src, i) => ({ src, caption: `${p.shortTitle} — Screen Preview ${i + 1}` })),
  ];

  return `
    <div class="sub-toolbar">
      <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;">
        <button class="btn-glass" style="height:36px;padding:0 15px;font-size:12.5px;" data-go="${backTarget}">${backLabel}</button>
        <span style="font-size:12px;color:var(--text-muted);">Case Study &nbsp;/&nbsp; <strong style="color:#fff;">${esc(p.shortTitle)}</strong></span>
      </div>

      <div class="nav-pills" role="tablist" aria-label="Bagian Case Study">
        ${[
          { id: "overview", label: "Overview" },
          { id: "discovery", label: "Discovery" },
          { id: "tokens", label: "Tokens" },
          { id: "deliverables", label: "Screens" },
        ]
          .map(
            (sec) => `
          <button class="nav-pill ${state.caseStudySection === sec.id ? "active" : ""}" style="height:32px;padding:0 13px;font-size:12px;" data-cs-sec="${sec.id}">
            ${sec.label}
          </button>
        `
          )
          .join("")}
      </div>

      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
        ${
          p.repoUrl
            ? `<a class="btn-glass" style="height:36px;padding:0 14px;font-size:12px;" href="${esc(p.repoUrl)}" target="_blank" rel="noopener noreferrer">${esc(p.repoLabel || "Repo GitHub ↗")}</a>`
            : ""
        }
        ${
          isExternal
            ? `<a class="btn-primary" style="height:36px;padding:0 16px;font-size:12.5px;" href="${esc(p.liveUrl)}" target="_blank" rel="noopener noreferrer">${esc(p.liveLabel)}</a>`
            : `<button class="btn-primary" style="height:36px;padding:0 16px;font-size:12.5px;" data-go="lab">Buka Tools &amp; Lab ↗</button>`
        }
        <button class="btn-circle btn-circle--sm" data-open-modal="share" title="Bagikan tautan Case Study">
          <svg width="14" height="14" viewBox="0 0 14 15" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M7 1.2V9.5M4 4.2L7 1.2l3 3M2 8.5v4.5h10V8.5"/></svg>
        </button>
      </div>
    </div>

    <div class="cs-upper" id="cs-sec-overview">
      <div class="cs-hero glass-interactive" data-open-lightbox="0" role="button" tabindex="0" title="Klik untuk memperbesar preview">
        <img class="hero-card__bg" src="${esc(p.image)}" alt="${esc(p.title)}" />
        <div class="hero-card__scrim"></div>
        <div style="position:relative;z-index:2;display:flex;justify-content:space-between;align-items:center;gap:10px;">
          <span class="pill-tag" style="background:rgba(20,21,28,0.72);">${esc(p.badge)} · ${esc(p.year)}</span>
          <div style="display:flex;gap:8px;align-items:center;">
            ${p.isLive ? `<span class="pill-tag pill-tag--emerald">● Deployed Live</span>` : ""}
            <span class="pill-tag" style="background:rgba(16,17,23,0.68);font-size:10.5px;">⤢ Zoom</span>
          </div>
        </div>
        <div style="position:relative;z-index:2;display:flex;align-items:flex-end;justify-content:space-between;gap:14px;flex-wrap:wrap;">
          <div style="max-width:480px;">
            <h1 style="font-family:var(--font-display);font-size:clamp(24px,2.8vw,32px);font-weight:800;line-height:1.15;letter-spacing:-0.03em;margin-bottom:8px;">
              ${esc(p.title)}
            </h1>
            <p style="font-size:13px;line-height:1.55;color:rgba(255,255,255,0.78);">${esc(p.tagline)}</p>
          </div>
          <span class="pill-tag" style="background:rgba(16,17,23,0.72);font-family:var(--font-mono);font-size:10.5px;">${esc(p.specTag)}</span>
        </div>
      </div>

      <div class="glass-panel glass-panel--strong" style="display:flex;flex-direction:column;justify-content:space-between;">
        <div>
          <h2 class="panel-title" style="font-size:15px;">Impact &amp; Scope</h2>
          <div class="kpi-grid">
            ${p.kpis
              .map(
                (k) => `
              <div class="kpi-box">
                <div class="kpi-val" style="color:${k.color};">${esc(k.value)}</div>
                <div class="kpi-lbl">${esc(k.label)}</div>
              </div>
            `
              )
              .join("")}
          </div>
        </div>
        <div class="meta-rows">
          <div class="meta-row"><span>Role</span><strong>${esc(p.role)}</strong></div>
          <div class="meta-row"><span>Team</span><strong>${esc(p.team)}</strong></div>
          <div class="meta-row"><span>Deliverables</span><strong>${esc(p.deliverables)}</strong></div>
        </div>
      </div>
    </div>

    <div class="cs-process-grid" data-lightbox-payload="${esc(JSON.stringify(galleryImages))}" id="cs-lightbox-host">
      <div class="glass-panel cs-process-card ${state.caseStudySection === "discovery" ? "highlighted" : ""}" id="cs-sec-discovery">
        <span class="pill-tag pill-tag--indigo" style="width:fit-content;font-size:10px;">01 · DISCOVERY</span>
        <h3 style="font-family:var(--font-display);font-size:16.5px;font-weight:700;">${esc(p.challengeTitle)}</h3>
        <p style="font-size:12.4px;line-height:1.56;color:var(--text-secondary);">${esc(p.challengeBody)}</p>
        <div style="display:flex;flex-direction:column;gap:7px;margin-top:auto;">
          ${p.highlights.map((h) => `<div class="bullet-chip">✓ &nbsp;${esc(h)}</div>`).join("")}
        </div>
      </div>

      <div class="glass-panel cs-process-card ${state.caseStudySection === "tokens" ? "highlighted" : ""}" id="cs-sec-tokens">
        <span class="pill-tag" style="width:fit-content;font-size:10px;background:rgba(168,85,247,0.24);border-color:rgba(192,132,252,0.4);color:#e9d5ff;">02 · DESIGN TOKENS</span>
        <h3 style="font-family:var(--font-display);font-size:16.5px;font-weight:700;">Optical Color &amp; Type System</h3>
        <div class="swatch-row">
          ${p.swatches
            .map(
              (s) => `
            <button class="swatch-btn" style="background:${s.hex};" data-copy-text="${esc(s.hex)}" data-copy-label="Warna disalin" title="Klik untuk salin ${esc(s.token)} (${esc(s.hex)})"></button>
          `
            )
            .join("")}
        </div>
        <div style="padding:12px 14px;border-radius:14px;background:rgba(255,255,255,0.08);border:1px solid rgba(255,255,255,0.14);">
          <div style="font-family:var(--font-display);font-size:19px;font-weight:700;">Plus Jakarta · Aa Bb Cc</div>
          <div style="font-family:var(--font-mono);font-size:10.5px;color:var(--text-muted);margin-top:4px;">Klik warna atau token di bawah untuk menyalin</div>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:auto;">
          ${p.swatches
            .slice(0, 3)
            .map(
              (s) =>
                `<button class="pill-tag" style="font-family:var(--font-mono);font-size:10px;cursor:pointer;" data-copy-text="${esc(s.token)}: ${esc(s.hex)}" data-copy-label="Token disalin">${esc(s.token)}</button>`
            )
            .join("")}
        </div>
      </div>

      <div class="glass-panel cs-process-card ${state.caseStudySection === "deliverables" ? "highlighted" : ""}" id="cs-sec-deliverables">
        <span class="pill-tag pill-tag--emerald" style="width:fit-content;font-size:10px;">03 · TAMPILAN PROYEK</span>
        <h3 style="font-family:var(--font-display);font-size:16.5px;font-weight:700;">Cuplikan Layar &amp; Fitur</h3>
        <div class="mini-shots">
          ${p.previewImages
            .map(
              (img, i) => `
            <button class="mini-shot" data-open-lightbox="${i + 1}" title="Klik untuk perbesar layar ${i + 1}">
              <img src="${esc(img)}" alt="Preview ${i + 1}" loading="lazy" />
            </button>
          `
            )
            .join("")}
        </div>
        <p style="font-size:12.2px;line-height:1.55;color:var(--text-secondary);margin-top:auto;">${esc(p.deliverableSummary)}</p>
      </div>
    </div>

    <div class="cs-next-bar">
      <div style="display:flex;align-items:center;gap:14px;">
        <img src="${esc(next.image)}" alt="${esc(next.shortTitle)}" style="width:48px;height:48px;border-radius:12px;object-fit:cover;border:1px solid rgba(255,255,255,0.24);" />
        <div>
          <div style="font-size:11px;color:var(--text-muted);">Studi Kasus Berikutnya</div>
          <div style="font-family:var(--font-display);font-size:15px;font-weight:700;">${esc(next.title)}</div>
        </div>
      </div>
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
        <button class="btn-glass" style="height:38px;padding:0 15px;font-size:12.5px;" data-open-case="${prev.id}">← Sebelumnya</button>
        <button class="btn-glass" style="height:38px;padding:0 15px;font-size:12.5px;" data-go="projects">Semua Proyek</button>
        <button class="btn-primary" style="height:38px;padding:0 18px;font-size:12.5px;" data-open-case="${next.id}">Lanjut →</button>
      </div>
    </div>
  `;
}

/* ============================================================
   VIEW 03: ALL PROJECTS GALLERY (IN-PLACE FILTER & SEARCH)
   ============================================================ */
function getFilteredProjects() {
  const q = state.gallerySearch.trim().toLowerCase();
  let list = getProjects().filter((p) => {
    const matchCat =
      state.galleryFilter === "All" || p.categories.includes(state.galleryFilter) || p.category === state.galleryFilter;
    const matchQ =
      !q ||
      p.title.toLowerCase().includes(q) ||
      p.shortDesc.toLowerCase().includes(q) ||
      p.tagline.toLowerCase().includes(q) ||
      p.tags.some((t) => t.toLowerCase().includes(q));
    return matchCat && matchQ;
  });

  if (state.gallerySort === "newest") {
    list = [...list].sort((a, b) => Number(b.year) - Number(a.year));
  } else if (state.gallerySort === "az") {
    list = [...list].sort((a, b) => a.shortTitle.localeCompare(b.shortTitle));
  } else {
    list = [...list].sort((a, b) => Number(b.isLive) - Number(a.isLive) || Number(b.featured) - Number(a.featured));
  }
  return list;
}

function renderGalleryGridMarkup(list) {
  if (!list.length) {
    return `
      <div class="glass-panel" style="text-align:center;padding:56px 20px;margin-bottom:18px;">
        <p style="font-family:var(--font-display);font-size:16px;font-weight:700;margin-bottom:8px;">Tidak ada proyek yang cocok</p>
        <p style="font-size:12.5px;color:var(--text-muted);margin-bottom:16px;">Coba ubah kategori atau kata pencarian Anda.</p>
        <button class="btn-primary" id="gallery-reset">Reset Filter</button>
      </div>
    `;
  }
  return `<div class="gallery-grid ${state.galleryListMode ? "list-mode" : ""}">${list.map((p) => renderProjectCard(p)).join("")}</div>`;
}

function updateGalleryInPlace() {
  const list = getFilteredProjects();
  const projects = getProjects();
  const host = document.getElementById("gallery-results-host");
  const countEl = document.getElementById("gallery-count-text");
  const liveCount = projects.filter((p) => p.isLive).length;

  if (host) {
    host.innerHTML = renderGalleryGridMarkup(list);
    bindCommonTriggers(host);
    applyStaggerCascade(host);
    host.querySelector("#gallery-reset")?.addEventListener("click", () => {
      state.galleryFilter = "All";
      state.gallerySearch = "";
      const inp = document.getElementById("gallery-inline-search");
      if (inp) inp.value = "";
      document.querySelectorAll("[data-filter-cat]").forEach((b) => {
        b.classList.toggle("active", b.dataset.filterCat === "All");
      });
      updateGalleryInPlace();
    });
  }
  if (countEl) {
    countEl.innerHTML = `Menampilkan <strong>${list.length}</strong> dari <strong>${projects.length}</strong> proyek · ${liveCount} aplikasi live online`;
  }
}

function renderProjectsView() {
  const categories = ["All", "Live Apps", "AI & Data", "Web App", "Mobile App", "GitHub Repo", "Arsip"];
  const projects = getProjects();
  const list = getFilteredProjects();
  const liveCount = projects.filter((p) => p.isLive).length;

  return `
    <div class="filter-bar">
      <div class="filter-chips" role="tablist" aria-label="Filter kategori proyek">
        ${categories
          .map((cat) => {
            const count =
              cat === "All"
                ? projects.length
                : projects.filter((p) => p.categories.includes(cat) || p.category === cat).length;
            return `
              <button class="filter-chip ${state.galleryFilter === cat ? "active" : ""}" data-filter-cat="${esc(cat)}">
                ${esc(cat)} (${count})
              </button>
            `;
          })
          .join("")}
      </div>

      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
        <input
          type="search"
          id="gallery-inline-search"
          class="glass-input"
          style="width:190px;height:34px;padding:0 12px;border-radius:999px;font-size:12px;"
          placeholder="Cari judul / teknologi..."
          value="${esc(state.gallerySearch)}"
        />
        <select
          id="gallery-sort-select"
          class="glass-input"
          style="width:auto;height:34px;padding:0 12px;border-radius:999px;font-size:12px;cursor:pointer;"
          aria-label="Urutkan proyek"
        >
          <option value="featured" ${state.gallerySort === "featured" ? "selected" : ""} style="background:#1c1d22;">Urut: Live &amp; Unggulan</option>
          <option value="newest" ${state.gallerySort === "newest" ? "selected" : ""} style="background:#1c1d22;">Urut: Terbaru</option>
          <option value="az" ${state.gallerySort === "az" ? "selected" : ""} style="background:#1c1d22;">Urut: A–Z</option>
        </select>
        <button class="btn-glass" style="height:34px;padding:0 13px;font-size:12px;" id="gallery-layout-toggle" title="Ganti tampilan Grid / Compact">
          ${state.galleryListMode ? "⊞ Grid" : "≡ Compact"}
        </button>
      </div>
    </div>

    <div id="gallery-results-host">${renderGalleryGridMarkup(list)}</div>

    <div class="gallery-footer-strip">
      <span id="gallery-count-text" style="font-size:13px;color:rgba(255,255,255,0.88);">
        Menampilkan <strong>${list.length}</strong> dari <strong>${projects.length}</strong> proyek · ${liveCount} aplikasi live online
      </span>
      <button class="btn-primary" style="height:38px;padding:0 20px;" data-go="contact">Mulai Proyek →</button>
    </div>
  `;
}

/* ============================================================
   VIEW 04: ABOUT, EXPERIENCE & HARDWARE
   ============================================================ */
function getAboutPortraitUrl() {
  const site = getSite();
  const profile = getProfile();
  if (state.prefs.portraitMode === "github") return profile.avatarGithub || "assets/avatars/github.jpg";
  return site.aboutPortrait || profile.avatarLocal || "image/profil.jpg";
}

function getPortraitModeLabel() {
  return state.prefs.portraitMode === "github" ? "Foto Utama" : "Avatar GitHub";
}

function renderAboutView() {
  const profile = getProfile();
  const projects = getProjects();
  const experience = getExperience();
  const skills = getSkills();
  const portraitSrc = getAboutPortraitUrl();
  const liveCount = projects.filter((p) => p.isLive).length;
  const dynamicStats = [
    { value: "28 Repo", label: "Repositori GitHub Publik", tone: "white" },
    { value: `${getCertificates().length} Sertifikat`, label: "Akademik, Organisasi & Esports", tone: "emerald" },
    { value: `${liveCount} Live`, label: "Demo Web & APK Aktif", tone: "violet" },
  ];

  return `
    <div class="about-grid">
      <aside class="profile-card">
        <div class="profile-hero-wrap">
          <img id="about-portrait-img" src="${esc(portraitSrc)}" alt="${esc(profile.name)}" />
          <div class="profile-hero-wrap__scrim"></div>
          <div class="profile-hero-wrap__top">
            <span class="pill-tag pill-tag--emerald">● ${esc(profile.availability)}</span>
            <button class="pill-tag" id="toggle-portrait-btn" title="Ganti variasi foto profil" style="cursor:pointer;">
              ${getPortraitModeLabel()}
            </button>
          </div>
          <div class="profile-hero-wrap__bottom">
            <h1 style="font-family:var(--font-display);font-size:24px;font-weight:800;">${esc(profile.name)}</h1>
            <p style="font-size:12.5px;color:rgba(255,255,255,0.8);margin-top:2px;">${esc(profile.role)}</p>
            <p style="font-size:11.2px;color:var(--text-muted);margin-top:3px;">${esc(profile.location)}</p>
          </div>
        </div>

        <div class="profile-card__body">
          <div class="meta-rows">
            <div class="meta-row"><span>Fokus</span><strong>Web &amp; AI · Ilkom UHO</strong></div>
            <div class="meta-row"><span>Bahasa</span><strong>Indonesia · English</strong></div>
            <div class="meta-row">
              <span>Email Langsung</span>
              <button style="color:#93C5FD;font-weight:600;font-size:12px;" data-copy-text="${esc(profile.email)}" data-copy-label="Email disalin">${esc(profile.email)}</button>
            </div>
          </div>

          <div class="social-pills">
            ${(profile.socials || [])
              .map(
                (s) => `
              <a class="social-pill" href="${esc(s.url)}" target="_blank" rel="noopener noreferrer" title="${esc(s.handle || s.label)}" style="padding-left:5px;">
                <img src="${esc(s.avatar || "image/profil.jpg")}" alt="" style="width:20px;height:20px;border-radius:50%;object-fit:cover;border:1px solid rgba(255,255,255,0.28);" onerror="this.src='image/profil.jpg';" />
                ${esc(s.label)}
              </a>
            `
              )
              .join("")}
          </div>

          <div style="display:flex;flex-direction:column;gap:10px;margin-top:auto;">
            <button class="btn-primary" style="width:100%;" data-go="resume">Buka Interactive Resume →</button>
            <button class="btn-glass" style="width:100%;" data-open-modal="booking">Jadwalkan Discovery Call</button>
          </div>
        </div>
      </aside>

      <div class="about-right">
        <div class="glass-panel">
          <span class="pill-tag pill-tag--indigo" style="margin-bottom:10px;">TENTANG SAYA</span>
          <h2 style="font-family:var(--font-display);font-size:22px;font-weight:800;line-height:1.25;letter-spacing:-0.02em;margin-bottom:8px;">
            ${esc(profile.bioHeadline)}
          </h2>
          <p style="font-size:13px;line-height:1.6;color:var(--text-secondary);">${esc(profile.bioBody)}</p>
          <div class="stats-row-3">
            ${dynamicStats
              .map(
                (st) => `
              <div class="stat-tile">
                <strong style="color:${st.tone === "emerald" ? "#34D399" : st.tone === "violet" ? "#C084FC" : "#FFFFFF"};">${esc(st.value)}</strong>
                <span>${esc(st.label)}</span>
              </div>
            `
              )
              .join("")}
          </div>
        </div>

        <div class="glass-panel">
          <div class="panel-header">
            <h2 class="panel-title" style="font-size:15.5px;">Riwayat &amp; Aktivitas</h2>
            <span class="pill-tag" style="font-family:var(--font-mono);font-size:10.5px;">2022 – Sekarang</span>
          </div>
          <div style="display:flex;flex-direction:column;gap:9px;">
            ${experience
              .map(
                (item) => `
              <div class="timeline-item ${state.highlightExpCode === item.code ? "timeline-item--active" : ""}" id="exp-item-${esc(item.code)}">
                <div style="display:flex;align-items:center;gap:12px;min-width:0;">
                  <div class="exp-badge" style="background:${item.gradient};">${esc(item.code)}</div>
                  <div style="min-width:0;">
                    <div style="font-family:var(--font-display);font-size:13px;font-weight:700;">${esc(item.role)} · ${esc(item.company)}</div>
                    <div style="font-size:11.5px;color:var(--text-secondary);margin-top:2px;">${esc(item.summary)}</div>
                  </div>
                </div>
                <span class="pill-tag ${item.current ? "pill-tag--emerald" : ""}" style="flex-shrink:0;font-size:10.5px;">${esc(item.period)}</span>
              </div>
            `
              )
              .join("")}
          </div>
        </div>

        <div class="glass-panel">
          <div class="panel-header">
            <h2 class="panel-title" style="font-size:15.5px;">Keahlian, Perangkat &amp; Gaming</h2>
            <a class="pill-tag" style="font-size:10.5px;" href="https://github.com/Syahrrulll" target="_blank" rel="noopener noreferrer">${icon("github", 12)} @Syahrrulll ↗</a>
          </div>
          <div class="skill-meters-grid">
            ${getSkillMeters()
              .map(
                (sm) => `
              <div class="skill-meter-item">
                <div style="display:flex;justify-content:space-between;font-size:11.5px;margin-bottom:5px;">
                  <strong style="font-family:var(--font-display);">${esc(sm.name)}</strong>
                  <span style="font-family:var(--font-mono);color:${sm.color};font-weight:700;">${sm.level}%</span>
                </div>
                <div class="skill-meter-bar"><span style="width:${sm.level}%;background:${sm.color};"></span></div>
              </div>
            `
              )
              .join("")}
          </div>

          <div class="skills-grid-3">
            ${skills
              .map(
                (col) => `
              <div class="skill-col">
                <div style="font-family:var(--font-display);font-size:12px;font-weight:700;color:${col.accent};">${esc(col.title)}</div>
                <div class="skill-tags">
                  ${col.items
                    .map(
                      (sk) =>
                        `<button class="skill-tag skill-tag--btn" data-search-skill="${esc(sk)}" title="Cari karya atau topik terkait ${esc(sk)}">${esc(sk)}</button>`
                    )
                    .join("")}
                </div>
              </div>
            `
              )
              .join("")}
          </div>
          <div class="about-gear-grid">
            <div class="skill-col">
              <div style="font-family:var(--font-mono);font-size:10.5px;color:var(--text-muted);margin-bottom:6px;">PERANGKAT KERJA</div>
              <div class="hardware-grid">
                ${(profile.hardware || []).map((h) => `<div><strong style="color:#fff;">${esc(h.label)}:</strong> ${esc(h.value)}</div>`).join("")}
              </div>
            </div>
            <div class="skill-col">
              <div style="font-family:var(--font-mono);font-size:10.5px;color:var(--text-muted);margin-bottom:6px;">OFF-DUTY GAMING</div>
              <div style="display:flex;flex-direction:column;gap:6px;">
                ${(profile.gaming || [])
                  .map(
                    (g) => `
                  <div style="display:flex;justify-content:space-between;align-items:center;font-size:11.5px;gap:8px;">
                    <strong style="color:${g.accent};">${esc(g.game)}</strong>
                    <span style="color:var(--text-secondary);font-family:var(--font-mono);font-size:10.5px;">${esc(g.detail)}</span>
                  </div>
                `
                  )
                  .join("")}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
}

/* ============================================================
   VIEW 05: INTERACTIVE RESUME / CV (PROPER ZOOM + SCROLL-SPY)
   ============================================================ */
function buildResumePlainText(lang) {
  const cv = getResumeContent()[lang === "id" ? "id" : "en"];
  const profile = getProfile();
  const lines = [
    `${profile.name.toUpperCase()} — ${cv.roleLine}`,
    cv.contactRight.replaceAll("\n", " | "),
    "=".repeat(60),
    "",
    cv.summaryLabel,
    cv.summaryText,
    "",
    cv.expLabel,
    ...cv.jobs.flatMap((j) => [`• ${j.title} (${j.date})`, ...j.bullets.map((b) => `  - ${b}`), ""]),
    cv.eduLabel,
    `${cv.eduTitle} — ${cv.eduSub.replaceAll("\n", " | ")}`,
    "",
    cv.awardsLabel,
    ...cv.awards.map((a) => `• ${a}`),
    "",
    cv.stackLabel,
    ...cv.stackLines.map((s) => `• ${s}`),
  ];
  return lines.join("\n");
}

function renderCvPaperInner(lang) {
  const cv = getResumeContent()[lang];
  const profile = getProfile();
  return `
    <div class="cv-sheet__header">
      <div>
        <h1 style="font-family:var(--font-display);font-size:1.65em;font-weight:800;letter-spacing:-0.03em;color:#111216;">${esc(profile.name.toUpperCase())}</h1>
        <div style="font-family:var(--font-display);font-size:0.86em;font-weight:700;color:#4F46E5;margin-top:3px;">${esc(cv.roleLine)}</div>
      </div>
      <div style="font-size:0.72em;line-height:1.6;color:#52525B;text-align:right;white-space:pre-line;">${esc(cv.contactRight)}</div>
    </div>

    <section id="cv-sec-summary" class="cv-section" style="padding:1em 0;border-bottom:1px solid rgba(0,0,0,0.08);">
      <div class="cv-kicker">${esc(cv.summaryLabel)}</div>
      <p style="font-size:0.79em;line-height:1.6;color:#3F3F46;">${esc(cv.summaryText)}</p>
    </section>

    <div class="cv-columns">
      <section id="cv-sec-exp" class="cv-section">
        <div class="cv-kicker">${esc(cv.expLabel)}</div>
        <div style="display:flex;flex-direction:column;gap:1em;margin-top:0.65em;">
          ${cv.jobs
            .map(
              (job) => `
            <div>
              <div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;margin-bottom:5px;">
                <h3 style="font-family:var(--font-display);font-size:0.85em;font-weight:700;color:#111216;">${esc(job.title)}</h3>
                <span style="font-size:0.7em;font-weight:600;color:#71717A;flex-shrink:0;">${esc(job.date)}</span>
              </div>
              <ul style="padding-left:1.1em;font-size:0.76em;line-height:1.58;color:#3F3F46;display:flex;flex-direction:column;gap:4px;">
                ${job.bullets.map((b) => `<li>${esc(b)}</li>`).join("")}
              </ul>
            </div>
          `
            )
            .join("")}
        </div>
      </section>

      <div style="display:flex;flex-direction:column;gap:1.25em;">
        <section id="cv-sec-edu" class="cv-section">
          <div class="cv-kicker">${esc(cv.eduLabel)}</div>
          <div style="font-family:var(--font-display);font-size:0.82em;font-weight:700;color:#111216;">${esc(cv.eduTitle)}</div>
          <div style="font-size:0.74em;line-height:1.55;color:#52525B;margin-top:3px;white-space:pre-line;">${esc(cv.eduSub)}</div>
        </section>

        <section id="cv-sec-awards" class="cv-section">
          <div class="cv-kicker">${esc(cv.awardsLabel)}</div>
          <ul style="padding-left:1.05em;font-size:0.74em;line-height:1.65;color:#3F3F46;">
            ${cv.awards.map((a) => `<li>${esc(a)}</li>`).join("")}
          </ul>
        </section>

        <section id="cv-sec-stack" class="cv-section">
          <div class="cv-kicker">${esc(cv.stackLabel)}</div>
          <div style="display:flex;flex-direction:column;gap:0.5em;font-size:0.73em;line-height:1.55;color:#3F3F46;">
            ${cv.stackLines.map((line) => `<div>${esc(line)}</div>`).join("")}
          </div>
        </section>
      </div>
    </div>
  `;
}

function renderResumeView() {
  const lang = state.prefs.cvLang === "id" ? "id" : "en";
  const cv = getResumeContent()[lang];
  const liveCount = getProjects().filter((p) => p.isLive).length;

  return `
    <div class="sub-toolbar resume-toolbar">
      <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
        <span id="cv-filename" style="font-family:var(--font-mono);font-size:13px;font-weight:600;">${esc(cv.fileName)}</span>
        <span id="cv-updated" class="pill-tag pill-tag--emerald" style="font-size:10.5px;">${esc(cv.updated)}</span>
      </div>

      <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
        <div class="segmented" aria-label="Zoom CV">
          <button id="cv-zoom-out" title="Perkecil">−</button>
          <span id="cv-zoom-val" style="font-family:var(--font-mono);font-size:11.5px;padding:0 10px;min-width:48px;text-align:center;">${state.prefs.cvZoom}%</span>
          <button id="cv-zoom-in" title="Perbesar">+</button>
        </div>
        <div class="segmented" aria-label="Bahasa CV">
          <button class="${lang === "id" ? "active" : ""}" data-cv-lang="id">ID</button>
          <button class="${lang === "en" ? "active" : ""}" data-cv-lang="en">EN</button>
        </div>
      </div>

      <div style="display:flex;align-items:center;gap:8px;">
        <button class="btn-glass" style="height:36px;padding:0 15px;font-size:12.5px;" id="cv-print-btn">Cetak</button>
        <button class="btn-primary" style="height:36px;padding:0 16px;font-size:12.5px;" data-open-modal="export-cv">↓ Ekspor CV</button>
      </div>
    </div>

    <div class="resume-grid">
      <aside class="resume-left-rail" style="display:flex;flex-direction:column;gap:16px;">
        <div class="glass-panel">
          <h2 class="panel-title" style="margin-bottom:12px;">Daftar Bagian</h2>
          <div style="display:flex;flex-direction:column;gap:7px;" id="cv-outline-list">
            <button class="outline-btn active" data-cv-jump="cv-sec-summary">01 · ${lang === "id" ? "Profil Singkat" : "Profile Summary"}</button>
            <button class="outline-btn" data-cv-jump="cv-sec-exp">02 · ${lang === "id" ? "Pengalaman & Proyek" : "Experience & Projects"}</button>
            <button class="outline-btn" data-cv-jump="cv-sec-edu">03 · ${lang === "id" ? "Pendidikan" : "Education"}</button>
            <button class="outline-btn" data-cv-jump="cv-sec-awards">04 · ${lang === "id" ? "Sertifikat & Prestasi" : "Certificates"}</button>
            <button class="outline-btn" data-cv-jump="cv-sec-stack">05 · ${lang === "id" ? "Keahlian Teknis" : "Technical Skills"}</button>
          </div>
        </div>

        <div class="glass-panel" style="display:flex;flex-direction:column;gap:10px;flex:1;">
          <h2 class="panel-title">Sorotan Utama</h2>
          <div class="kpi-box">
            <div class="kpi-val" style="color:#60A5FA;font-size:18px;">2 Tahun Asdos</div>
            <div class="kpi-lbl">Asisten Dosen Algoritma Pemrograman di S1 Ilmu Komputer UHO.</div>
          </div>
          <div class="kpi-box">
            <div class="kpi-val" style="color:#34D399;font-size:18px;">28 Repo GitHub</div>
            <div class="kpi-lbl">Proyek web Laravel, Flask, C++, sistem pakar CF &amp; eksperimen NLP.</div>
          </div>
          <div class="kpi-box">
            <div class="kpi-val" style="color:#FBBF24;font-size:18px;">${liveCount} Demo Aktif</div>
            <div class="kpi-lbl">Library Book, Rekomendasi UKM AI, We Care You, Literise &amp; APK.</div>
          </div>
          <button class="btn-primary" style="width:100%;margin-top:auto;" data-go="contact">Hubungi Saya →</button>
        </div>
      </aside>

      <div class="cv-sheet-wrap" id="cv-sheet-wrap">
        <article class="cv-sheet" id="cv-sheet" style="font-size:${(16 * (state.prefs.cvZoom / 100)).toFixed(2)}px;">
          ${renderCvPaperInner(lang)}
        </article>
      </div>
    </div>
  `;
}

function triggerCleanResumePrint(lang = state.prefs.cvLang) {
  const cv = getResumeContent()[lang === "id" ? "id" : "en"];
  const prevTitle = document.title;
  document.title = cv.fileName.replace(/\.pdf$/i, "");
  window.print();
  setTimeout(() => {
    document.title = prevTitle;
  }, 500);
}

/* ============================================================
   VIEW 06: CONTACT, SAVED INQUIRIES & LIVE GUESTBOOK (NO DATA LOSS!)
   ============================================================ */
function getGuestbookEntries() {
  return loadJSON(STORAGE_KEYS.guestbook, [
    {
      id: "welcome-sys",
      name: "Syahrul Mubarak",
      msg: "Selamat datang di Spatial Space saya! Silakan tinggalkan pesan, kesan, atau ajakan kolaborasi di dinding buku tamu ini.",
      time: "PINNED",
      own: false,
    },
  ]);
}

function getSavedInquiries() {
  return loadJSON(STORAGE_KEYS.inquiries, []);
}

function getSavedBookings() {
  return loadJSON(STORAGE_KEYS.bookings, []);
}

function renderGuestbookListMarkup() {
  const entries = getGuestbookEntries();
  return entries
    .map(
      (e, idx) => `
    <div class="gb-card">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:4px;">
        <strong style="font-family:var(--font-display);font-size:12.5px;">${esc(e.name)}</strong>
        <div style="display:flex;align-items:center;gap:8px;">
          <span style="font-family:var(--font-mono);font-size:10px;color:var(--text-muted);">${esc(e.time)}</span>
          ${
            e.own
              ? `<button type="button" class="gb-del-btn" data-del-gb="${esc(e.id || idx)}" title="Hapus pesan ini" aria-label="Hapus pesan">✕</button>`
              : ""
          }
        </div>
      </div>
      <p style="font-size:12.2px;color:rgba(255,255,255,0.84);line-height:1.45;">${esc(e.msg)}</p>
    </div>
  `
    )
    .join("");
}

function renderSavedInquiriesMarkup() {
  const list = getSavedInquiries();
  if (!list.length) return "";
  return `
    <div class="saved-inquiries-box">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
        <span style="font-family:var(--font-mono);font-size:10.5px;color:var(--text-muted);">RIWAYAT BRIEF TERSIMPAN (${list.length})</span>
        <button type="button" id="clear-inquiries-btn" style="font-size:11px;color:#FCA5A5;">Bersihkan</button>
      </div>
      <div style="display:flex;flex-direction:column;gap:7px;">
        ${list
          .slice(0, 3)
          .map(
            (item) => `
          <div class="gb-card" style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
            <div style="min-width:0;">
              <div style="font-family:var(--font-display);font-size:12px;font-weight:700;">${esc(item.name)} · <span style="color:#93C5FD;">${esc(item.budget)}</span></div>
              <div style="font-size:11px;color:var(--text-muted);">${esc(item.scopes.join(", "))} · ${formatShortTimestamp(item.time)}</div>
            </div>
            <a class="pill-tag" style="font-size:10.5px;" href="${esc(item.mailtoUrl || `mailto:${getProfile().email}`)}">Kirim Email ↗</a>
          </div>
        `
          )
          .join("")}
      </div>
    </div>
  `;
}

function renderContactView() {
  const profile = getProfile();
  const site = getSite();
  const scopes = ["Product Design", "Full Stack Web", "Spatial / 3D UI", "Design System", "Mobile App"];
  const budgets = ["< $5k", "$5k – $15k", "$15k – $30k", "$30k+"];
  const entries = getGuestbookEntries();
  const bookings = getSavedBookings();

  return `
    <div class="contact-grid">
      <div style="display:flex;flex-direction:column;gap:16px;">
        <div class="contact-hero glass-interactive">
          <img class="hero-card__bg" src="${esc(site.contactHeroImage || "assets/spatial/proj_meambo.jpg")}" alt="" />
          <div class="hero-card__scrim" style="background:linear-gradient(180deg,rgba(11,13,22,0.72),rgba(11,13,22,0.92));"></div>
          <div style="position:relative;z-index:2;">
            <span class="pill-tag pill-tag--emerald">● ${esc(profile.availability)}</span>
          </div>
          <div style="position:relative;z-index:2;">
            <h1 style="font-family:var(--font-display);font-size:30px;font-weight:800;line-height:1.15;letter-spacing:-0.03em;margin-bottom:10px;">
              Mari bangun produk<br/>digital bersama.
            </h1>
            <p style="font-size:13px;line-height:1.58;color:rgba(255,255,255,0.78);margin-bottom:18px;">
              Tersedia untuk kolaborasi pengembangan web full-stack, perancangan UI/UX, design system, hingga portal digital.
            </p>
            <div class="pill-tag" style="font-family:var(--font-mono);font-size:11px;height:34px;padding:0 14px;">
              ${icon("bolt", 13)} Respon &lt; 24 jam · Waktu WITA: <strong id="live-wita-clock">${getWitaClock()}</strong>
            </div>
          </div>
        </div>

        <div class="glass-panel" style="display:flex;flex-direction:column;gap:11px;">
          <h2 class="panel-title">Kanal Langsung</h2>
          <div class="channel-row">
            <div style="min-width:0;">
              <div style="font-size:11px;color:var(--text-muted);">Email Langsung</div>
              <div style="font-family:var(--font-display);font-size:13px;font-weight:700;overflow:hidden;text-overflow:ellipsis;">${esc(profile.email)}</div>
            </div>
            <button class="pill-tag" style="cursor:pointer;flex-shrink:0;" data-copy-text="${esc(profile.email)}" data-copy-label="Email disalin">Salin</button>
          </div>
          <div class="channel-row">
            <div style="min-width:0;">
              <div style="font-size:11px;color:var(--text-muted);">Discovery Call 30 Menit</div>
              <div style="font-family:var(--font-display);font-size:13px;font-weight:700;">
                ${bookings.length ? `${bookings.length} jadwal tercatat` : esc(profile.calendarUrl)}
              </div>
            </div>
            <button class="btn-primary" style="height:32px;padding:0 14px;font-size:11.5px;flex-shrink:0;" data-open-modal="booking">Jadwalkan ↗</button>
          </div>
          <div class="channel-row">
            <div>
              <div style="font-size:11px;color:var(--text-muted);">Lokasi &amp; Dukungan</div>
              <div style="font-family:var(--font-display);font-size:13px;font-weight:700;">Kendari, ID · Remote Worldwide</div>
            </div>
            <a class="pill-tag pill-tag--amber" style="flex-shrink:0;" href="https://saweria.co/syahrulofficial" target="_blank" rel="noopener noreferrer">${icon("bolt", 12)} Saweria ↗</a>
          </div>
        </div>
      </div>

      <div style="display:flex;flex-direction:column;gap:16px;">
        <!-- Project Inquiry Form (Non-destructive state updates!) -->
        <form class="glass-panel glass-panel--strong" id="inquiry-form" style="display:flex;flex-direction:column;gap:14px;">
          <div>
            <h2 style="font-family:var(--font-display);font-size:20px;font-weight:800;">Kirim Brief Proyek</h2>
            <p style="font-size:12.5px;color:var(--text-muted);margin-top:3px;">Pilih ruang lingkup proyek, estimasi anggaran, lalu kirim detail singkat Anda.</p>
          </div>

          <div>
            <span class="field-label">Ruang Lingkup Proyek (bisa pilih lebih dari satu)</span>
            <div class="filter-chips" id="contact-scope-chips">
              ${scopes
                .map(
                  (sc) => `
                <button type="button" class="filter-chip ${state.contactScopes.has(sc) ? "active" : ""}" data-toggle-scope="${esc(sc)}">${esc(sc)}</button>
              `
                )
                .join("")}
            </div>
          </div>

          <div>
            <span class="field-label">Estimasi Anggaran</span>
            <div class="budget-grid" id="contact-budget-grid">
              ${budgets
                .map(
                  (b) => `
                <button type="button" class="budget-btn ${state.contactBudget === b ? "active" : ""}" data-set-budget="${esc(b)}">${esc(b)}</button>
              `
                )
                .join("")}
            </div>
          </div>

          <div class="form-grid-2">
            <div>
              <label class="field-label" for="inq-name">Nama Anda</label>
              <input class="glass-input" id="inq-name" required minlength="2" placeholder="Nama lengkap / Perusahaan" />
            </div>
            <div>
              <label class="field-label" for="inq-email">Email Kerja</label>
              <input class="glass-input" id="inq-email" type="email" required placeholder="nama@studio.com" />
            </div>
          </div>

          <div>
            <label class="field-label" for="inq-brief">Ringkasan Proyek &amp; Target Waktu</label>
            <textarea class="glass-textarea" id="inq-brief" required minlength="10" placeholder="Ceritakan produk, target waktu, dan tujuan desain atau pengembangan Anda..."></textarea>
          </div>

          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <label class="btn-glass" style="height:38px;padding:0 15px;font-size:12px;cursor:pointer;">
                <input type="file" id="inq-file" accept=".pdf,.doc,.docx,.fig,.png,.jpg" style="display:none;" />
                <span id="inq-file-label" class="icon-inline">${state.contactAttachment ? `${icon("paperclip", 13)} ${esc(state.contactAttachment)}` : "+ Lampirkan Brief (PDF)"}</span>
              </label>
              <button type="button" id="inq-file-clear" class="pill-tag" style="display:${state.contactAttachment ? "inline-flex" : "none"};cursor:pointer;" title="Hapus lampiran">✕</button>
            </div>
            <button type="submit" class="btn-primary">Kirim Brief Proyek →</button>
          </div>

          <div id="saved-inquiries-host">${renderSavedInquiriesMarkup()}</div>
        </form>

        <!-- Live Guestbook (Updates In-Place without touching Inquiry Form!) -->
        <div class="glass-panel" style="display:flex;flex-direction:column;gap:12px;">
          <div class="panel-header" style="margin-bottom:0;">
            <h2 class="panel-title">Buku Tamu Digital</h2>
            <span id="guestbook-count" class="pill-tag" style="font-family:var(--font-mono);font-size:10.5px;">${entries.length} pesan tersimpan</span>
          </div>
          <form id="guestbook-form" class="guestbook-form-grid">
            <input class="glass-input" id="gb-name" maxlength="24" placeholder="Nama / Nick" required style="padding:10px 12px;" />
            <input class="glass-input" id="gb-msg" maxlength="160" placeholder="Tinggalkan pesan, kesan, atau ajakan mabar..." required style="padding:10px 12px;" />
            <button type="submit" class="btn-primary" style="height:42px;padding:0 18px;">Kirim</button>
          </form>
          <div class="guestbook-list" id="guestbook-list">
            ${renderGuestbookListMarkup()}
          </div>
        </div>
      </div>
    </div>
  `;
}

/* ============================================================
   VIEW 07: SPATIAL JOURNAL & INSIGHTS (FILTER + PERSISTENT NEWSLETTER)
   ============================================================ */
/* ============================================================
   VIEW 07: SERTIFIKAT, MODUL & CATATAN (RELEVAN DENGAN REPO ASLI)
   ============================================================ */
function renderCertGridMarkup() {
  const certs = getCertificates();
  const filtered = state.certFilter === "Semua" ? certs : certs.filter((c) => c.category === state.certFilter);
  if (!filtered.length) {
    return `<div class="glass-panel" style="text-align:center;padding:36px;color:var(--text-muted);">Belum ada sertifikat pada kategori ini.</div>`;
  }
  return `
    <div class="cert-grid">
      ${filtered
        .map((c) => {
          const globalIdx = certs.findIndex((x) => x.id === c.id);
          return `
          <article class="cert-card glass-interactive" data-open-cert="${globalIdx}" tabindex="0" role="button" title="Klik untuk memperbesar sertifikat">
            <div class="cert-card__img">
              <img src="${esc(c.image)}" alt="${esc(c.title)}" loading="lazy" />
              <span class="pill-tag" style="position:absolute;top:10px;right:10px;height:22px;font-size:10px;background:rgba(12,13,18,0.78);">${esc(c.year)}</span>
              <span class="pill-tag" style="position:absolute;top:10px;left:10px;height:22px;font-size:9.5px;background:rgba(12,13,18,0.74);color:${c.accent};">${esc(c.category)}</span>
            </div>
            <div class="cert-card__body">
              <h3 style="font-family:var(--font-display);font-size:14.5px;font-weight:700;line-height:1.3;">${esc(c.title)}</h3>
              <div style="font-size:11px;color:${c.accent};font-weight:600;">${esc(c.issuer)}</div>
              <p style="font-size:11.8px;line-height:1.48;color:var(--text-secondary);">${esc(c.summary)}</p>
              <span style="font-family:var(--font-display);font-size:11.5px;font-weight:700;margin-top:auto;">⤢ Perbesar Sertifikat</span>
            </div>
          </article>
        `;
        })
        .join("")}
    </div>
  `;
}

function renderCertificatesAndModulesView() {
  const certs = getCertificates();
  const modules = getModules();
  const articles = getArticles();
  const certCats = ["Semua", ...new Set(certs.map((c) => c.category))];

  return `
    <div class="sub-toolbar">
      <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
        <span class="icon-inline" style="font-family:var(--font-display);font-size:15px;font-weight:800;">${icon("award", 16)} Sertifikat, Modul Kuliah &amp; Catatan</span>
        <span class="pill-tag pill-tag--emerald" style="font-size:10.5px;">${certs.length} Sertifikat · ${modules.length} Modul &amp; Arsip</span>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button type="button" class="btn-glass" style="height:34px;padding:0 13px;font-size:12px;" data-go="lab">${icon("gamepad", 14)} Buka Tools &amp; Arcade</button>
        <button type="button" class="btn-primary" style="height:34px;padding:0 14px;font-size:12px;" data-go="resume">${icon("fileText", 14)} Lihat Resume CV</button>
      </div>
    </div>

    <!-- Section 1: 7 Real Certificates from portfolio.html + image/ -->
    <div class="glass-panel" style="display:flex;flex-direction:column;gap:14px;margin-bottom:18px;">
      <div class="filter-bar" style="margin-bottom:0;">
        <div>
          <h1 style="font-family:var(--font-display);font-size:19px;font-weight:800;">Koleksi Sertifikat &amp; Prestasi</h1>
          <p style="font-size:12px;color:var(--text-muted);margin-top:2px;">Klik kartu sertifikat mana pun untuk membuka tampilan penuh (Lightbox Zoom).</p>
        </div>
        <div class="filter-chips" id="cert-filter-chips">
          ${certCats
            .map(
              (cat) => `
            <button type="button" class="filter-chip ${state.certFilter === cat ? "active" : ""}" style="height:30px;font-size:11.5px;" data-cert-cat="${esc(cat)}">${esc(cat)}</button>
          `
            )
            .join("")}
        </div>
      </div>

      <div id="cert-grid-host">${renderCertGridMarkup()}</div>
    </div>

    <!-- Section 2: Real Modules & Archives from Modul/ and root -->
    <div class="glass-panel" style="display:flex;flex-direction:column;gap:14px;margin-bottom:18px;">
      <div class="panel-header" style="margin-bottom:0;">
        <div>
          <h2 class="icon-inline" style="font-family:var(--font-display);font-size:17.5px;font-weight:800;">${icon("bookOpen", 17)} Modul Pembelajaran &amp; Arsip Repo</h2>
          <p style="font-size:12px;color:var(--text-muted);margin-top:2px;">Akses langsung folder <code>Modul/</code>, PDF Pemrograman Berorientasi Objek, serta arsip portofolio sebelumnya.</p>
        </div>
      </div>
      <div class="articles-grid" style="margin-bottom:0;">
        ${modules
          .map(
            (m) => `
          <article class="article-card glass-interactive" style="cursor:default;">
            <div class="article-card__img">
              <img src="${esc(m.image)}" alt="${esc(m.title)}" loading="lazy" />
            </div>
            <div class="article-card__body">
              <span class="pill-tag" style="width:fit-content;font-size:10px;color:${m.accent};">${esc(m.tag)}</span>
              <h3 style="font-family:var(--font-display);font-size:15.5px;font-weight:700;line-height:1.3;">${esc(m.title)}</h3>
              <p style="font-size:12px;line-height:1.5;color:var(--text-secondary);">${esc(m.summary)}</p>
              <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:auto;padding-top:6px;">
                <a class="btn-primary" style="height:34px;padding:0 14px;font-size:11.5px;" href="${esc(m.url)}" target="_blank" rel="noopener noreferrer">Buka ${esc(m.type)} ↗</a>
                ${
                  m.secondaryUrl
                    ? `<a class="btn-glass" style="height:34px;padding:0 12px;font-size:11.5px;" href="${esc(m.secondaryUrl)}" target="_blank" rel="noopener noreferrer">${esc(m.secondaryLabel || "Tautan Lain ↗")}</a>`
                    : ""
                }
              </div>
            </div>
          </article>
        `
          )
          .join("")}
      </div>
    </div>

    <!-- Section 3: Relevant Experience Notes -->
    <div class="glass-panel" style="display:flex;flex-direction:column;gap:14px;">
      <div class="panel-header" style="margin-bottom:0;">
        <h2 class="icon-inline" style="font-family:var(--font-display);font-size:17px;font-weight:800;">${icon("penLine", 16)} Catatan Pengalaman &amp; Pengembangan</h2>
        <span style="font-size:11.5px;color:var(--text-muted);">${articles.length} catatan asli</span>
      </div>
      <div class="articles-grid" style="margin-bottom:0;">
        ${articles
          .map(
            (a) => `
          <article class="article-card glass-interactive" data-open-article="${a.id}" tabindex="0" role="button">
            <div class="article-card__img" style="height:132px;">
              <img src="${esc(a.image)}" alt="${esc(a.title)}" loading="lazy" />
            </div>
            <div class="article-card__body">
              <span class="pill-tag" style="width:fit-content;font-size:9.5px;color:${a.accent};background:${a.accentBg};border-color:${a.accentBorder};">${esc(a.tag)}</span>
              <h3 style="font-family:var(--font-display);font-size:14.5px;font-weight:700;line-height:1.3;">${esc(a.title)}</h3>
              <p style="font-size:11.8px;line-height:1.5;color:var(--text-secondary);">${esc(a.summary)}</p>
              <span style="font-family:var(--font-display);font-size:11.5px;font-weight:700;margin-top:auto;">Baca catatan →</span>
            </div>
          </article>
        `
          )
          .join("")}
      </div>
    </div>
  `;
}

function getLabContext() {
  return {
    prefs: state.prefs,
    playGlassChime,
    showToast,
    copyText,
    navigate,
    rerenderLab: () => renderView(true),
    setAmbience: (mode) => {
      state.prefs.ambience = mode;
      applyPrefs();
      showToast(`Suasana latar: ${mode.toUpperCase()}`, "info");
    },
    togglePref: (key) => {
      state.prefs[key] = !state.prefs[key];
      applyPrefs();
      if (key === "sound" && state.prefs.sound) playGlassChime(880);
      else playGlassChime(660);
      const labels = { blur: "Optical Glass Blur", eyeGaze: "Eye-Gaze Hover Glow", sound: "Spatial Sound FX" };
      showToast(`${labels[key]}: ${state.prefs[key] ? "ON" : "OFF"}`, state.prefs[key] ? "success" : "info");
      return state.prefs[key];
    },
  };
}

/* ============================================================
   6 SPATIAL GLASS OVERLAYS (SPOTLIGHT, SHARE, BOOKING, EXPORT CV, ARTICLE, LIGHTBOX, SUCCESS)
   ============================================================ */
function openModal(type, payload = {}) {
  playGlassChime(740);
  state.modal = { type, payload };
  if (type === "search") {
    state.spotlightQuery = payload.query || "";
    state.spotlightIdx = 0;
  }
  renderModal();
}

function closeModal() {
  state.modal = null;
  const backdrop = document.getElementById("modal-backdrop");
  if (backdrop) {
    backdrop.classList.remove("open");
    backdrop.setAttribute("aria-hidden", "true");
  }
}

function getSpotlightItems(query) {
  const q = query.trim().toLowerCase();
  const projects = getProjects();
  const articles = getArticles();
  const skills = getSkills();

  const projectHits = projects.map((p) => ({
    kind: p.isLive ? "Live App" : "Case Study",
    badge: p.shortTitle.slice(0, 2).toUpperCase(),
    gradient: p.isLive ? "linear-gradient(135deg,#10B981,#064E3B)" : "linear-gradient(135deg,#6366F1,#1E1B4B)",
    title: p.title,
    meta: `${p.category} · ${p.year}${p.isLive ? " · Online" : ""}`,
    action: () => navigate("case-study", { id: p.id, fromRoute: state.route }),
    keywords: `${p.title} ${p.shortTitle} ${p.category} ${p.categories.join(" ")} ${p.tags.join(" ")} ${p.shortDesc} ${p.tagline} ${p.isLive ? "live online" : ""}`.toLowerCase(),
  }));

  const certHits = getCertificates().map((ct, idx) => ({
    kind: "Sertifikat",
    badge: "SR",
    gradient: "linear-gradient(135deg,#F59E0B,#7C2D12)",
    title: ct.title,
    meta: `${ct.issuer} · ${ct.year}`,
    action: () => {
      const certs = getCertificates();
      openModal("lightbox", {
        images: certs.map((x) => ({ src: x.image, caption: `${x.title} — ${x.issuer} (${x.year})` })),
        index: idx,
      });
    },
    keywords: `${ct.title} ${ct.issuer} ${ct.category} ${ct.year} sertifikat prestasi`.toLowerCase(),
  }));

  const articleHits = articles.map((a) => ({
    kind: "Catatan",
    badge: "ES",
    gradient: "linear-gradient(135deg,#F59E0B,#7C2D12)",
    title: a.title,
    meta: `${a.category} · Catatan Syahrul`,
    action: () => {
      if (state.route !== "certificates") navigate("certificates", { silent: true });
      openModal("article", { id: a.id });
    },
    keywords: `${a.title} ${a.category} ${a.summary} artikel catatan uho`.toLowerCase(),
  }));

  const skillHits = skills.flatMap((col) =>
    col.items.map((sk) => ({
      kind: "Skill",
      badge: "SK",
      gradient: "linear-gradient(135deg,#38BDF8,#1E3A8A)",
      title: `${sk} — ${col.title}`,
      meta: "Keahlian & Stack Utama · Buka di About",
      action: () => navigate("about"),
      keywords: `${sk} ${col.title} skill keahlian stack tech`.toLowerCase(),
    }))
  );

  const pageHits = [
    {
      kind: "Halaman",
      badge: "PR",
      gradient: "linear-gradient(135deg,#0EA5E9,#0F172A)",
      title: "All Projects & Filter Gallery",
      meta: `${projects.length} Proyek · Termasuk Forum Belajar & Live Apps`,
      action: () => navigate("projects"),
      keywords: "projects gallery all karya aplikasi portfolio",
    },
    {
      kind: "Halaman",
      badge: "SR",
      gradient: "linear-gradient(135deg,#F59E0B,#7C2D12)",
      title: "Sertifikat, Modul Kuliah & Arsip",
      meta: `${getCertificates().length} Sertifikat · Forum Belajar ADPL · PDF PBO`,
      action: () => navigate("certificates"),
      keywords: "sertifikat modul pdf pbo forum belajar adpl arsip journal tekken astra",
    },
    {
      kind: "Halaman",
      badge: "LB",
      gradient: "linear-gradient(135deg,#A855F7,#312E81)",
      title: "Tools Produktivitas, Mini Games & Terminal.exe",
      meta: "7 Tools · Snake, Tetris, Flappy · Terminal · AI Chat",
      action: () => navigate("lab"),
      keywords: "tools arcade games snake tetris flappy qr password pomodoro markdown json terminal ai chat motion kit",
    },
    {
      kind: "Halaman",
      badge: "CV",
      gradient: "linear-gradient(135deg,#10B981,#064E3B)",
      title: "Interactive Resume & CV Viewer (ID / EN)",
      meta: `${getProfile().name} · Cetak PDF & Unduh ATS .txt`,
      action: () => navigate("resume"),
      keywords: "resume cv pdf download print pengalaman uho",
    },
    {
      kind: "Halaman",
      badge: "HI",
      gradient: "linear-gradient(135deg,#EC4899,#831843)",
      title: "Contact, Booking Call & Buku Tamu",
      meta: "Kirim Brief Proyek · Jadwalkan Call · Guestbook",
      action: () => navigate("contact"),
      keywords: "contact email call booking guestbook buku tamu",
    },
    {
      kind: "Studio",
      badge: "AD",
      gradient: "linear-gradient(135deg,#10B981,#064E3B)",
      title: "Buka Syahrul Studio Admin CMS (Halaman Terpisah)",
      meta: "admin.html · Kelola Gambar, Proyek, Sertifikat & Publish",
      action: () => {
        window.location.href = "admin.html";
      },
      keywords: "admin cms dashboard upload gambar edit media publish github pengaturan studio",
    },
  ];

  if (!q) return [projectHits[0], pageHits[1], pageHits[2], pageHits[3], pageHits[4]].filter(Boolean);
  return [...projectHits, ...certHits, ...pageHits, ...articleHits, ...skillHits].filter((item) => item.keywords.includes(q)).slice(0, 7);
}

function updateSpotlightResultsInPlace() {
  const results = getSpotlightItems(state.spotlightQuery);
  state.spotlightResults = results;
  state.spotlightIdx = Math.min(state.spotlightIdx, Math.max(0, results.length - 1));

  const listEl = document.getElementById("spotlight-results");
  if (listEl) {
    listEl.innerHTML = results.length
      ? results
          .map(
            (r, i) => `
          <button class="spotlight-row ${i === state.spotlightIdx ? "selected" : ""}" data-spot-run="${i}">
            <div style="display:flex;align-items:center;gap:12px;min-width:0;">
              <span class="exp-badge" style="background:${r.gradient};width:40px;height:40px;">${esc(r.badge)}</span>
              <div style="min-width:0;">
                <div style="font-family:var(--font-display);font-size:13.5px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(r.title)}</div>
                <div style="font-size:11.5px;color:var(--text-muted);">${esc(r.meta)}</div>
              </div>
            </div>
            <span class="pill-tag" style="flex-shrink:0;">${i === state.spotlightIdx ? "Buka ↵" : esc(r.kind)}</span>
          </button>
        `
          )
          .join("")
      : `<div style="text-align:center;padding:28px;color:var(--text-muted);font-size:13px;">Tidak ditemukan hasil untuk "${esc(state.spotlightQuery)}"</div>`;

    listEl.querySelectorAll("[data-spot-run]").forEach((row) => {
      row.addEventListener("click", () => {
        const idx = Number(row.dataset.spotRun);
        if (state.spotlightResults[idx]) state.spotlightResults[idx].action();
      });
    });
  }

  document.querySelectorAll("[data-spot-chip]").forEach((chip) => {
    chip.classList.toggle("active", state.spotlightQuery.toLowerCase() === chip.dataset.spotChip.toLowerCase());
  });
}

function renderBookingModalContent(card) {
  const days = getUpcomingBookingDays(5);
  if (!days.some((d) => d.id === state.bookingDay)) state.bookingDay = days[0].id;
  const bookings = getSavedBookings();
  const isSlotBooked = (dayId, slotId) => bookings.some((b) => b.dayId === dayId && b.slotId === slotId);

  const activeDay = days.find((d) => d.id === state.bookingDay) || days[0];
  if (isSlotBooked(activeDay.id, state.bookingSlot)) {
    const firstFree = BOOKING_SLOTS.find((s) => !isSlotBooked(activeDay.id, s.id));
    state.bookingSlot = firstFree ? firstFree.id : "";
  }
  const activeSlot = BOOKING_SLOTS.find((s) => s.id === state.bookingSlot);

  card.innerHTML = `
    <form id="booking-form" style="display:flex;flex-direction:column;gap:15px;">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;">
        <div>
          <h2 style="font-family:var(--font-display);font-size:20px;font-weight:800;">Jadwalkan Discovery Call 30 Menit</h2>
          <p style="font-size:12px;color:var(--text-muted);margin-top:2px;">Google Meet · Gratis · Zona Waktu WITA (GMT+8)</p>
        </div>
        <button type="button" class="btn-circle btn-circle--sm" data-close-modal aria-label="Tutup">✕</button>
      </div>

      <div>
        <span class="field-label">Pilih Hari Kerja Terdekat</span>
        <div class="days-grid" id="booking-days-grid">
          ${days
            .map(
              (d) => `
            <button type="button" class="day-btn ${d.id === state.bookingDay ? "active" : ""}" data-book-day="${d.id}">
              <span style="font-size:10px;font-weight:600;opacity:0.72;">${d.day}</span>
              <strong style="font-family:var(--font-display);font-size:18px;line-height:1.1;">${d.num}</strong>
              <span style="font-size:10px;opacity:0.72;">${d.month}</span>
            </button>
          `
            )
            .join("")}
        </div>
      </div>

      <div>
        <span class="field-label">Slot Waktu Tersedia</span>
        <div class="slots-grid" id="booking-slots-grid">
          ${BOOKING_SLOTS.map((s) => {
            const booked = isSlotBooked(activeDay.id, s.id);
            const selected = !booked && s.id === state.bookingSlot;
            return `
              <button type="button" class="slot-btn ${selected ? "active" : ""}" data-book-slot="${s.id}" ${booked ? "disabled" : ""}>
                ${booked ? `${esc(s.label)} · Terisi` : `${esc(s.label)}${selected ? " ✓" : ""}`}
              </button>
            `;
          }).join("")}
        </div>
      </div>

      <div class="form-grid-2">
        <div>
          <label class="field-label" for="book-name">Nama Anda</label>
          <input class="glass-input" id="book-name" required minlength="2" placeholder="Nama lengkap" value="${esc(state.bookingDraft.name)}" />
        </div>
        <div>
          <label class="field-label" for="book-email">Email / WhatsApp</label>
          <input class="glass-input" id="book-email" required placeholder="email@anda.com" value="${esc(state.bookingDraft.email)}" />
        </div>
      </div>

      <div>
        <label class="field-label" for="book-note">Topik Singkat (opsional)</label>
        <input class="glass-input" id="book-note" placeholder="Contoh: Diskusi pembuatan web app / redesign UI..." value="${esc(state.bookingDraft.note)}" />
      </div>

      <div id="booking-summary-pill" style="padding:11px 14px;border-radius:14px;background:rgba(14,14,18,0.56);border:1px solid rgba(255,255,255,0.16);font-size:12.5px;">
        ${
          activeSlot
            ? `Dipilih: <strong>${esc(activeDay.full)} · ${esc(activeSlot.range)}</strong>`
            : `<span style="color:#FBBF24;">Semua slot pada hari ini sudah terisi — silakan pilih hari lain.</span>`
        }
      </div>

      ${
        bookings.length
          ? `<div style="display:flex;flex-direction:column;gap:6px;">
              <span style="font-family:var(--font-mono);font-size:10px;color:var(--text-muted);">JADWAL ANDA YANG TERCATAT (${bookings.length})</span>
              ${bookings
                .slice(0, 2)
                .map(
                  (b) => `
                <div class="gb-card" style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:9px 12px;">
                  <span style="font-size:11.5px;"><strong>${esc(b.dayFull)}</strong> · ${esc(b.slotRange)} (${esc(b.name)})</span>
                  <button type="button" class="pill-tag" style="font-size:10px;cursor:pointer;" data-cancel-booking="${esc(b.id)}">Batalkan</button>
                </div>
              `
                )
                .join("")}
            </div>`
          : ""
      }

      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;">
        <button type="button" class="btn-glass" data-close-modal>Batal</button>
        <button type="submit" class="btn-primary" id="confirm-booking-btn" ${!activeSlot ? "disabled" : ""}>Konfirmasi Jadwal →</button>
      </div>
    </form>
  `;

  // Preserve draft fields cleanly without re-render loss
  const syncDraft = () => {
    state.bookingDraft.name = card.querySelector("#book-name")?.value || "";
    state.bookingDraft.email = card.querySelector("#book-email")?.value || "";
    state.bookingDraft.note = card.querySelector("#book-note")?.value || "";
  };
  ["#book-name", "#book-email", "#book-note"].forEach((sel) => {
    card.querySelector(sel)?.addEventListener("input", syncDraft);
  });

  card.querySelectorAll("[data-book-day]").forEach((b) =>
    b.addEventListener("click", () => {
      syncDraft();
      playGlassChime(700);
      state.bookingDay = b.dataset.bookDay;
      renderBookingModalContent(card);
    })
  );

  card.querySelectorAll("[data-book-slot]").forEach((b) =>
    b.addEventListener("click", () => {
      syncDraft();
      playGlassChime(760);
      state.bookingSlot = b.dataset.bookSlot;
      renderBookingModalContent(card);
    })
  );

  card.querySelectorAll("[data-cancel-booking]").forEach((btn) =>
    btn.addEventListener("click", () => {
      syncDraft();
      const updated = getSavedBookings().filter((b) => b.id !== btn.dataset.cancelBooking);
      saveJSON(STORAGE_KEYS.bookings, updated);
      showToast("Jadwal call dibatalkan", "info");
      renderBookingModalContent(card);
    })
  );

  card.querySelector("#booking-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    syncDraft();
    const { name, email, note } = state.bookingDraft;
    if (!name.trim() || !email.trim() || !activeSlot) return;

    const newBooking = {
      id: `bk-${Date.now()}`,
      dayId: activeDay.id,
      dayFull: activeDay.full,
      slotId: activeSlot.id,
      slotRange: activeSlot.range,
      name: name.trim(),
      email: email.trim(),
      note: note.trim(),
    };
    const updated = [newBooking, ...getSavedBookings()];
    saveJSON(STORAGE_KEYS.bookings, updated);

    const gcalUrl = buildGoogleCalendarUrl({ day: activeDay, slot: activeSlot, name: newBooking.name, email: newBooking.email, note: newBooking.note });
    const icsContent = buildCalendarIcs({ day: activeDay, slot: activeSlot, name: newBooking.name, email: newBooking.email, note: newBooking.note });
    state.bookingDraft = { name: "", email: "", note: "" };

    openModal("success", {
      title: "Jadwal Call Terkonfirmasi!",
      desc: `Sesi Google Meet pada ${activeDay.full} (${activeSlot.range}) atas nama ${newBooking.name} telah disimpan.`,
      extraActions: [
        { label: "Tambah ke Google Calendar ↗", href: gcalUrl },
        {
          label: "↓ Unduh File .ics",
          onClick: () => {
            triggerFileDownload(`Discovery_Call_Syahrul_${activeDay.iso}.ics`, icsContent, "text/calendar;charset=utf-8");
            showToast("Undangan kalender (.ics) diunduh", "success");
          },
        },
      ],
    });
  });

  card.querySelectorAll("[data-close-modal]").forEach((b) => b.addEventListener("click", closeModal));
}

function renderModal() {
  const backdrop = document.getElementById("modal-backdrop");
  const card = document.getElementById("modal-card");
  if (!backdrop || !card || !state.modal) return;

  const { type, payload } = state.modal;
  card.className = "modal-card";

  if (type === "search") {
    card.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:14px;">
        <div class="spotlight-input-wrap">
          <svg width="18" height="18" viewBox="0 0 16 16" fill="none" stroke="rgba(255,255,255,0.8)" stroke-width="1.7" stroke-linecap="round">
            <circle cx="7" cy="7" r="5"/><path d="M11 11l3.5 3.5"/>
          </svg>
          <input id="spotlight-input" class="spotlight-input" placeholder="Cari proyek, skill (React, FigCraft), artikel, atau halaman..." value="${esc(state.spotlightQuery)}" autocomplete="off" />
          <button type="button" class="kbd-hint" data-close-modal>ESC</button>
        </div>

        <div class="filter-chips">
          ${["", "Live", "Spatial", "React", "FigCraft", "CV"]
            .map(
              (term) => `
            <button type="button" class="filter-chip ${state.spotlightQuery.toLowerCase() === term.toLowerCase() ? "active" : ""}" style="height:28px;font-size:11px;" data-spot-chip="${esc(term)}">
              ${term || "Pilihan Cepat"}
            </button>
          `
            )
            .join("")}
        </div>

        <div id="spotlight-results" style="display:flex;flex-direction:column;gap:9px;"></div>

        <div style="display:flex;justify-content:space-between;font-family:var(--font-mono);font-size:11px;color:var(--text-muted);padding:10px 14px;border-radius:14px;background:rgba(14,14,18,0.45);gap:8px;flex-wrap:wrap;">
          <span>↑↓ Pilih · ↵ Buka · 1–8 Pintas Halaman</span>
          <span>Klik luar / ESC tutup</span>
        </div>
      </div>
    `;

    updateSpotlightResultsInPlace();

    const input = card.querySelector("#spotlight-input");
    if (input) {
      input.focus();
      input.setSelectionRange(input.value.length, input.value.length);
      input.addEventListener("input", () => {
        state.spotlightQuery = input.value;
        state.spotlightIdx = 0;
        updateSpotlightResultsInPlace();
      });
      input.addEventListener("keydown", (e) => {
        const len = Math.max(1, state.spotlightResults.length);
        if (e.key === "ArrowDown") {
          e.preventDefault();
          state.spotlightIdx = (state.spotlightIdx + 1) % len;
          updateSpotlightResultsInPlace();
        } else if (e.key === "ArrowUp") {
          e.preventDefault();
          state.spotlightIdx = (state.spotlightIdx - 1 + len) % len;
          updateSpotlightResultsInPlace();
        } else if (e.key === "Enter" && state.spotlightResults[state.spotlightIdx]) {
          e.preventDefault();
          state.spotlightResults[state.spotlightIdx].action();
        }
      });
    }

    card.querySelectorAll("[data-spot-chip]").forEach((chip) =>
      chip.addEventListener("click", () => {
        state.spotlightQuery = chip.dataset.spotChip;
        state.spotlightIdx = 0;
        if (input) {
          input.value = state.spotlightQuery;
          input.focus();
        }
        updateSpotlightResultsInPlace();
      })
    );
  } else if (type === "share") {
    card.classList.add("modal-card--sm");
    const shareUrl = getShareableUrl();
    card.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:16px;">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <h2 style="font-family:var(--font-display);font-size:18px;font-weight:800;">Bagikan Portofolio</h2>
          <button type="button" class="btn-circle btn-circle--sm" data-close-modal aria-label="Tutup">✕</button>
        </div>

        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 8px 8px 14px;border-radius:16px;background:rgba(14,14,18,0.62);border:1px solid rgba(255,255,255,0.16);">
          <span style="font-family:var(--font-mono);font-size:11.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(shareUrl)}</span>
          <button type="button" class="btn-primary" style="height:34px;padding:0 14px;font-size:11.5px;flex-shrink:0;" id="share-copy-btn">Salin Link</button>
        </div>

        <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px;">
          <a class="kpi-box" style="text-align:center;" href="https://twitter.com/intent/tweet?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent("Cek portofolio Spatial Glassmorphism Syahrul Mubarak!")}" target="_blank" rel="noopener noreferrer">
            <div style="font-size:18px;font-weight:800;">𝕏</div><div class="kpi-lbl">X / Post</div>
          </a>
          <a class="kpi-box" style="text-align:center;" href="https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareUrl)}" target="_blank" rel="noopener noreferrer">
            <div style="font-size:18px;font-weight:800;color:#60A5FA;">in</div><div class="kpi-lbl">LinkedIn</div>
          </a>
          <a class="kpi-box" style="text-align:center;" href="https://wa.me/?text=${encodeURIComponent(`Cek portofolio Syahrul Mubarak: ${shareUrl}`)}" target="_blank" rel="noopener noreferrer">
            <div style="font-size:18px;font-weight:800;color:#34D399;">WA</div><div class="kpi-lbl">WhatsApp</div>
          </a>
          <a class="kpi-box" style="text-align:center;" href="mailto:?subject=${encodeURIComponent("Portofolio Syahrul Mubarak")}&body=${encodeURIComponent(shareUrl)}">
            <div style="display:flex;justify-content:center;color:#F472B6;padding:3px 0;">${icon("mail", 18)}</div><div class="kpi-lbl">Email</div>
          </a>
        </div>

        <div style="display:flex;justify-content:space-between;align-items:center;padding-top:4px;">
          <span style="font-size:11.5px;color:var(--text-muted);">Tautan langsung siap dibuka di GitHub Pages</span>
          <button type="button" class="btn-glass" style="height:34px;padding:0 16px;font-size:12px;" data-close-modal>Selesai</button>
        </div>
      </div>
    `;
    const copyBtn = card.querySelector("#share-copy-btn");
    copyBtn?.addEventListener("click", async () => {
      await copyText(shareUrl, "Link portofolio disalin");
      copyBtn.textContent = "✓ Tersalin";
      setTimeout(() => {
        if (copyBtn) copyBtn.textContent = "Salin Link";
      }, 2000);
    });
  } else if (type === "booking") {
    renderBookingModalContent(card);
  } else if (type === "export-cv") {
    card.classList.add("modal-card--sm");
    card.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:14px;">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <h2 style="font-family:var(--font-display);font-size:18px;font-weight:800;">Ekspor Resume / CV</h2>
          <button type="button" class="btn-circle btn-circle--sm" data-close-modal aria-label="Tutup">✕</button>
        </div>

        <div class="channel-row">
          <div>
            <div style="font-family:var(--font-display);font-size:13px;font-weight:700;">CV Bahasa Indonesia (PDF)</div>
            <div style="font-size:11px;color:var(--text-muted);">Print-to-PDF · Layout Editorial Bersih</div>
          </div>
          <button type="button" class="btn-primary" style="height:34px;padding:0 14px;font-size:11.5px;" data-export-pdf="id">↓ PDF (ID)</button>
        </div>

        <div class="channel-row">
          <div>
            <div style="font-family:var(--font-display);font-size:13px;font-weight:700;">Visual Spatial CV (English)</div>
            <div style="font-size:11px;color:var(--text-muted);">Print-to-PDF · International Version</div>
          </div>
          <button type="button" class="btn-glass" style="height:34px;padding:0 14px;font-size:11.5px;" data-export-pdf="en">↓ PDF (EN)</button>
        </div>

        <div class="channel-row">
          <div>
            <div style="font-family:var(--font-display);font-size:13px;font-weight:700;">ATS Plain-Text Resume (.txt)</div>
            <div style="font-size:11px;color:var(--text-muted);">Unduh file langsung tanpa dialog cetak</div>
          </div>
          <button type="button" class="btn-glass" style="height:34px;padding:0 14px;font-size:11.5px;" id="export-cv-txt">↓ Unduh .txt</button>
        </div>

        <div style="font-size:11px;color:var(--text-muted);text-align:center;">
          Mode cetak otomatis membersihkan background &amp; dock agar hasil PDF tajam.
        </div>
      </div>
    `;
    card.querySelectorAll("[data-export-pdf]").forEach((btn) =>
      btn.addEventListener("click", () => {
        const targetLang = btn.dataset.exportPdf;
        state.prefs.cvLang = targetLang;
        applyPrefs();
        closeModal();
        if (state.route !== "resume") navigate("resume", { silent: true });
        else renderView(true);
        setTimeout(() => triggerCleanResumePrint(targetLang), 220);
      })
    );
    card.querySelector("#export-cv-txt")?.addEventListener("click", () => {
      const lang = state.prefs.cvLang === "id" ? "id" : "en";
      const fileName = lang === "id" ? "Syahrul_Mubarak_CV_2026_ID.txt" : "Syahrul_Mubarak_CV_2026_EN.txt";
      triggerFileDownload(fileName, buildResumePlainText(lang));
      playGlassChime(860);
      showToast(`File ${fileName} berhasil diunduh`, "success");
    });
  } else if (type === "article") {
    card.classList.add("modal-card--lg");
    const articles = getArticles();
    const idx = Math.max(0, articles.findIndex((a) => a.id === payload.id));
    const art = articles[idx];
    const prevArt = articles[(idx - 1 + articles.length) % articles.length];
    const nextArt = articles[(idx + 1) % articles.length];

    card.innerHTML = `
      <div class="article-progress-bar"><span id="article-progress-fill"></span></div>
      <div style="display:flex;flex-direction:column;gap:16px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;">
          <span class="pill-tag" style="color:${art.accent};background:${art.accentBg};border-color:${art.accentBorder};">${esc(art.tag)}</span>
          <button type="button" class="btn-circle btn-circle--sm" data-close-modal aria-label="Tutup">✕</button>
        </div>
        <div style="height:220px;border-radius:18px;overflow:hidden;border:1px solid rgba(255,255,255,0.2);">
          <img src="${esc(art.image)}" alt="${esc(art.title)}" style="width:100%;height:100%;object-fit:cover;" />
        </div>
        <h2 style="font-family:var(--font-display);font-size:24px;font-weight:800;line-height:1.2;">${esc(art.title)}</h2>
        <div style="display:flex;flex-direction:column;gap:12px;font-size:14px;line-height:1.72;color:rgba(255,255,255,0.86);">
          ${art.content.map((para) => `<p>${esc(para)}</p>`).join("")}
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;padding-top:12px;border-top:1px solid rgba(255,255,255,0.14);gap:8px;flex-wrap:wrap;">
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="btn-glass" style="height:36px;padding:0 14px;font-size:12px;" data-jump-art="${prevArt.id}">← Esai Sebelumnya</button>
            <button type="button" class="btn-glass" style="height:36px;padding:0 14px;font-size:12px;" data-jump-art="${nextArt.id}">Esai Berikutnya →</button>
          </div>
          <div style="display:flex;gap:8px;">
            <button type="button" class="btn-glass" style="height:36px;padding:0 14px;font-size:12px;" id="art-go-kit">Buka Tools &amp; Arcade</button>
            <button type="button" class="btn-primary" style="height:36px;padding:0 18px;font-size:12px;" data-close-modal>Selesai</button>
          </div>
        </div>
      </div>
    `;
    card.scrollTop = 0;
    const fillEl = card.querySelector("#article-progress-fill");
    const updateReadProgress = () => {
      if (!fillEl) return;
      const max = card.scrollHeight - card.clientHeight;
      const pct = max <= 0 ? 100 : Math.min(100, Math.round((card.scrollTop / max) * 100));
      fillEl.style.width = `${pct}%`;
    };
    card.onscroll = updateReadProgress;
    requestAnimationFrame(updateReadProgress);

    card.querySelectorAll("[data-jump-art]").forEach((btn) =>
      btn.addEventListener("click", () => openModal("article", { id: btn.dataset.jumpArt }))
    );
    card.querySelector("#art-go-kit")?.addEventListener("click", () => navigate("lab"));
  } else if (type === "lightbox") {
    card.classList.add("modal-card--lg");
    const images = payload.images || [];
    const idx = Math.max(0, Math.min(payload.index || 0, images.length - 1));
    const current = images[idx] || { src: "", caption: "" };

    card.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:14px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;">
          <span style="font-family:var(--font-display);font-size:14px;font-weight:700;">${esc(current.caption)} (${idx + 1} / ${images.length})</span>
          <button type="button" class="btn-circle btn-circle--sm" data-close-modal aria-label="Tutup">✕</button>
        </div>
        <div style="border-radius:18px;overflow:hidden;border:1px solid rgba(255,255,255,0.22);background:#0c0d14;max-height:62vh;">
          <img src="${esc(current.src)}" alt="${esc(current.caption)}" style="width:100%;max-height:62vh;object-fit:contain;" />
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;">
          <button type="button" class="btn-glass" style="height:36px;padding:0 16px;font-size:12px;" id="lb-prev" ${images.length <= 1 ? "disabled" : ""}>← Sebelumnya</button>
          <button type="button" class="btn-glass" style="height:36px;padding:0 16px;font-size:12px;" id="lb-next" ${images.length <= 1 ? "disabled" : ""}>Berikutnya →</button>
        </div>
      </div>
    `;
    card.querySelector("#lb-prev")?.addEventListener("click", () => {
      openModal("lightbox", { images, index: (idx - 1 + images.length) % images.length });
    });
    card.querySelector("#lb-next")?.addEventListener("click", () => {
      openModal("lightbox", { images, index: (idx + 1) % images.length });
    });
  } else if (type === "success") {
    card.classList.add("modal-card--sm", "modal-card--success");
    const extras = payload.extraActions || [];
    card.innerHTML = `
      <div style="display:flex;flex-direction:column;align-items:center;text-align:center;gap:14px;padding:10px 4px;">
        <div style="width:66px;height:66px;border-radius:50%;background:rgba(16,185,129,0.2);border:1.5px solid rgba(52,211,153,0.65);display:flex;align-items:center;justify-content:center;">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#34D399" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12.5l5.5 5.5L20 6"/></svg>
        </div>
        <h2 style="font-family:var(--font-display);font-size:23px;font-weight:800;">${esc(payload.title || "Berhasil!")}</h2>
        <p style="font-size:13px;line-height:1.58;color:rgba(255,255,255,0.84);max-width:360px;">
          ${esc(payload.desc || `Pesan Anda telah tercatat untuk ${getProfile().email}.`)}
        </p>
        ${
          extras.length
            ? `<div style="display:flex;flex-direction:column;gap:8px;width:100%;margin-top:2px;">
                ${extras
                  .map((act, i) =>
                    act.href
                      ? `<a class="btn-glass" style="width:100%;height:38px;font-size:12.5px;" href="${esc(act.href)}" target="_blank" rel="noopener noreferrer">${esc(act.label)}</a>`
                      : `<button type="button" class="btn-glass" style="width:100%;height:38px;font-size:12.5px;" data-extra-act="${i}">${esc(act.label)}</button>`
                  )
                  .join("")}
              </div>`
            : ""
        }
        <div style="display:flex;gap:10px;margin-top:4px;">
          <button type="button" class="btn-glass" id="succ-go-home">Ke Beranda</button>
          <button type="button" class="btn-primary" data-close-modal>Selesai</button>
        </div>
      </div>
    `;
    extras.forEach((act, i) => {
      if (act.onClick) {
        card.querySelector(`[data-extra-act="${i}"]`)?.addEventListener("click", act.onClick);
      }
    });
    card.querySelector("#succ-go-home")?.addEventListener("click", () => navigate("home"));
  }

  if (type !== "article") card.onscroll = null;
  card.querySelectorAll("[data-close-modal]").forEach((b) => b.addEventListener("click", closeModal));
  backdrop.classList.add("open");
  backdrop.setAttribute("aria-hidden", "false");
}

/* ============================================================
   RENDER DISPATCH & NON-DESTRUCTIVE EVENT BINDING
   ============================================================ */
let heroTimer = null;
function startHeroAutoplay() {
  clearInterval(heroTimer);
  if (state.route !== "home") return;
  heroTimer = setInterval(() => {
    const heroCard = document.getElementById("hero-carousel");
    if (heroCard && !heroCard.matches(":hover") && !state.modal && !document.hidden) {
      const len = getHeroSlideIds().length;
      state.heroIndex = (state.heroIndex + 1) % len;
      updateHeroCarouselInPlace();
    }
  }, 6500);
}

function bindCommonTriggers(scope) {
  scope.querySelectorAll("[data-stop-prop]").forEach((el) => {
    el.addEventListener("click", (e) => e.stopPropagation());
  });
  scope.querySelectorAll("[data-go]").forEach((el) => {
    el.addEventListener("click", () => navigate(el.dataset.go));
  });
  scope.querySelectorAll("[data-go-exp]").forEach((el) => {
    const go = () => navigate("about", { highlightExpCode: el.dataset.goExp });
    el.addEventListener("click", go);
    el.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        go();
      }
    });
  });
  scope.querySelectorAll("[data-open-case]").forEach((el) => {
    const open = () => navigate("case-study", { id: el.dataset.openCase, fromRoute: state.route });
    el.addEventListener("click", open);
    if (el.getAttribute("role") === "button") {
      el.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          open();
        }
      });
    }
  });
  scope.querySelectorAll("[data-open-modal]").forEach((el) => {
    el.addEventListener("click", () => openModal(el.dataset.openModal));
  });
  scope.querySelectorAll("[data-open-article]").forEach((el) => {
    const open = () => openModal("article", { id: el.dataset.openArticle });
    el.addEventListener("click", open);
    if (el.getAttribute("role") === "button") {
      el.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          open();
        }
      });
    }
  });
  scope.querySelectorAll("[data-copy-text]").forEach((el) => {
    el.addEventListener("click", () => copyText(el.dataset.copyText, el.dataset.copyLabel || "Disalin"));
  });
}

function bindHeroControls(heroEl) {
  heroEl.querySelector("#hero-prev")?.addEventListener("click", () => {
    playGlassChime(600);
    const len = getHeroSlideIds().length;
    state.heroIndex = (state.heroIndex - 1 + len) % len;
    updateHeroCarouselInPlace();
  });
  heroEl.querySelector("#hero-next")?.addEventListener("click", () => {
    playGlassChime(740);
    const len = getHeroSlideIds().length;
    state.heroIndex = (state.heroIndex + 1) % len;
    updateHeroCarouselInPlace();
  });
  heroEl.querySelectorAll("[data-hero-dot]").forEach((dot) =>
    dot.addEventListener("click", () => {
      playGlassChime(720);
      state.heroIndex = Number(dot.dataset.heroDot);
      updateHeroCarouselInPlace();
    })
  );
}

function renderView(keepAnim = false) {
  const root = document.getElementById("view-root");
  if (!root) return;

  let html = "";
  if (state.route === "home") html = renderHomeView();
  else if (state.route === "case-study") html = renderCaseStudyView();
  else if (state.route === "projects") html = renderProjectsView();
  else if (state.route === "certificates") html = renderCertificatesAndModulesView();
  else if (state.route === "lab") html = renderLabView(getLabContext());
  else if (state.route === "about") html = renderAboutView();
  else if (state.route === "resume") html = renderResumeView();
  else if (state.route === "contact") html = renderContactView();

  if (!keepAnim) {
    root.style.animation = "none";
    void root.offsetWidth;
    root.style.animation = "";
  }
  root.innerHTML = html;
  if (!keepAnim) applyStaggerCascade(root);
  bindViewEvents(root);
  startHeroAutoplay();
}

function bindViewEvents(root) {
  bindCommonTriggers(root);

  // VIEW 01: HOME
  const heroEl = root.querySelector("#hero-carousel");
  if (heroEl) bindHeroControls(heroEl);

  root.querySelector("#home-sort-latest")?.addEventListener("click", () => {
    playGlassChime(680);
    const order = ["recent", "featured", "az"];
    const sortLabels = { recent: "Terbaru ↓", featured: "Live ↑", az: "A–Z ↓" };
    state.latestSort = order[(order.indexOf(state.latestSort) + 1) % order.length];
    const labelEl = root.querySelector("#home-sort-label");
    if (labelEl) labelEl.textContent = sortLabels[state.latestSort];
    const cardsHost = root.querySelector("#latest-cards");
    if (cardsHost) {
      cardsHost.innerHTML = renderLatestCardsMarkup();
      bindCommonTriggers(cardsHost);
      applyStaggerCascade(cardsHost);
    }
  });

  // VIEW 02: CASE STUDY (In-place section jump + Lightbox)
  root.querySelectorAll("[data-cs-sec]").forEach((btn) =>
    btn.addEventListener("click", () => {
      playGlassChime(700);
      const sec = btn.dataset.csSec;
      state.caseStudySection = sec;
      root.querySelectorAll("[data-cs-sec]").forEach((b) => b.classList.toggle("active", b.dataset.csSec === sec));
      root.querySelectorAll(".cs-process-card").forEach((c) => c.classList.remove("highlighted"));
      const targetEl = root.querySelector(`#cs-sec-${sec}`);
      if (targetEl) {
        if (targetEl.classList.contains("cs-process-card")) targetEl.classList.add("highlighted");
        targetEl.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    })
  );

  const lbHost = root.querySelector("#cs-lightbox-host");
  if (lbHost) {
    const images = JSON.parse(lbHost.dataset.lightboxPayload || "[]");
    root.querySelectorAll("[data-open-lightbox]").forEach((el) => {
      const openLb = () => openModal("lightbox", { images, index: Number(el.dataset.openLightbox) });
      el.addEventListener("click", openLb);
      if (el.getAttribute("role") === "button") {
        el.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            openLb();
          }
        });
      }
    });
  }

  // VIEW 03: PROJECTS GALLERY (In-place updates — input never loses focus!)
  root.querySelectorAll("[data-filter-cat]").forEach((btn) =>
    btn.addEventListener("click", () => {
      playGlassChime(720);
      state.galleryFilter = btn.dataset.filterCat;
      root.querySelectorAll("[data-filter-cat]").forEach((b) => b.classList.toggle("active", b === btn));
      updateGalleryInPlace();
    })
  );
  root.querySelector("#gallery-inline-search")?.addEventListener("input", (e) => {
    state.gallerySearch = e.target.value;
    updateGalleryInPlace();
  });
  root.querySelector("#gallery-sort-select")?.addEventListener("change", (e) => {
    state.gallerySort = e.target.value;
    updateGalleryInPlace();
  });
  root.querySelector("#gallery-layout-toggle")?.addEventListener("click", (e) => {
    playGlassChime(660);
    state.galleryListMode = !state.galleryListMode;
    e.currentTarget.textContent = state.galleryListMode ? "⊞ Grid" : "≡ Compact";
    updateGalleryInPlace();
  });
  root.querySelector("#gallery-reset")?.addEventListener("click", () => {
    state.galleryFilter = "All";
    state.gallerySearch = "";
    const inp = root.querySelector("#gallery-inline-search");
    if (inp) inp.value = "";
    root.querySelectorAll("[data-filter-cat]").forEach((b) => b.classList.toggle("active", b.dataset.filterCat === "All"));
    updateGalleryInPlace();
  });

  // VIEW 04: ABOUT (In-place portrait swap + skill spotlight + exp highlight scroll)
  root.querySelector("#toggle-portrait-btn")?.addEventListener("click", (e) => {
    playGlassChime(740);
    state.prefs.portraitMode = state.prefs.portraitMode === "github" ? "custom" : "github";
    applyPrefs();
    const img = root.querySelector("#about-portrait-img");
    if (img) img.src = getAboutPortraitUrl();
    e.currentTarget.textContent = getPortraitModeLabel();
  });
  root.querySelectorAll("[data-search-skill]").forEach((btn) =>
    btn.addEventListener("click", () => openModal("search", { query: btn.dataset.searchSkill }))
  );
  if (state.route === "about" && state.highlightExpCode) {
    const targetExp = root.querySelector(`#exp-item-${state.highlightExpCode}`);
    if (targetExp) {
      setTimeout(() => targetExp.scrollIntoView({ behavior: "smooth", block: "center" }), 180);
    }
  }

  // VIEW 05: RESUME (In-place zoom + language + live scroll-spy)
  const updateCvZoom = (delta) => {
    state.prefs.cvZoom = Math.max(80, Math.min(125, state.prefs.cvZoom + delta));
    applyPrefs();
    const sheet = root.querySelector("#cv-sheet");
    const val = root.querySelector("#cv-zoom-val");
    if (sheet) sheet.style.fontSize = `${(16 * (state.prefs.cvZoom / 100)).toFixed(2)}px`;
    if (val) val.textContent = `${state.prefs.cvZoom}%`;
  };
  root.querySelector("#cv-zoom-out")?.addEventListener("click", () => updateCvZoom(-10));
  root.querySelector("#cv-zoom-in")?.addEventListener("click", () => updateCvZoom(10));

  root.querySelectorAll("[data-cv-lang]").forEach((btn) =>
    btn.addEventListener("click", () => {
      playGlassChime(740);
      const lang = btn.dataset.cvLang === "id" ? "id" : "en";
      state.prefs.cvLang = lang;
      applyPrefs();
      const cv = getResumeContent()[lang];
      root.querySelectorAll("[data-cv-lang]").forEach((b) => b.classList.toggle("active", b.dataset.cvLang === lang));
      const fn = root.querySelector("#cv-filename");
      const up = root.querySelector("#cv-updated");
      const sheet = root.querySelector("#cv-sheet");
      if (fn) fn.textContent = cv.fileName;
      if (up) up.textContent = cv.updated;
      if (sheet) sheet.innerHTML = renderCvPaperInner(lang);
      const labels =
        lang === "id"
          ? ["01 · Ringkasan Eksekutif", "02 · Pengalaman & Proyek", "03 · Pendidikan & Fokus", "04 · Karya Aktif", "05 · Keahlian Utama"]
          : ["01 · Executive Summary", "02 · Work Experience", "03 · Education & Focus", "04 · Highlights & Ships", "05 · Core Stack"];
      root.querySelectorAll("#cv-outline-list .outline-btn").forEach((b, i) => {
        if (labels[i]) b.textContent = labels[i];
      });
    })
  );

  root.querySelector("#cv-print-btn")?.addEventListener("click", () => triggerCleanResumePrint(state.prefs.cvLang));

  root.querySelectorAll("[data-cv-jump]").forEach((btn) =>
    btn.addEventListener("click", () => {
      playGlassChime(680);
      root.querySelectorAll(".outline-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      const sec = document.getElementById(btn.dataset.cvJump);
      if (sec) {
        sec.scrollIntoView({ behavior: "smooth", block: "start" });
        sec.classList.remove("cv-section-flash");
        void sec.offsetWidth;
        sec.classList.add("cv-section-flash");
      }
    })
  );

  const cvWrap = root.querySelector("#cv-sheet-wrap");
  if (cvWrap) {
    cvWrap.addEventListener(
      "scroll",
      () => {
        const sections = [...cvWrap.querySelectorAll(".cv-section")];
        const wrapTop = cvWrap.getBoundingClientRect().top;
        let currentId = sections[0]?.id;
        for (const s of sections) {
          if (s.getBoundingClientRect().top - wrapTop <= 90) currentId = s.id;
        }
        if (currentId) {
          root.querySelectorAll("[data-cv-jump]").forEach((b) => {
            b.classList.toggle("active", b.dataset.cvJump === currentId);
          });
        }
      },
      { passive: true }
    );
  }

  // VIEW 06: CONTACT & GUESTBOOK (In-place updates — ZERO input loss!)
  root.querySelectorAll("[data-toggle-scope]").forEach((btn) =>
    btn.addEventListener("click", () => {
      playGlassChime(720);
      const val = btn.dataset.toggleScope;
      if (state.contactScopes.has(val)) {
        if (state.contactScopes.size === 1) {
          showToast("Pilih minimal 1 ruang lingkup proyek", "warn");
          return;
        }
        state.contactScopes.delete(val);
      } else {
        state.contactScopes.add(val);
      }
      btn.classList.toggle("active", state.contactScopes.has(val));
    })
  );

  root.querySelectorAll("[data-set-budget]").forEach((btn) =>
    btn.addEventListener("click", () => {
      playGlassChime(700);
      state.contactBudget = btn.dataset.setBudget;
      root.querySelectorAll("[data-set-budget]").forEach((b) => b.classList.toggle("active", b === btn));
    })
  );

  const fileInput = root.querySelector("#inq-file");
  const fileLabel = root.querySelector("#inq-file-label");
  const fileClear = root.querySelector("#inq-file-clear");
  fileInput?.addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (file) {
      state.contactAttachment = file.name;
      if (fileLabel) fileLabel.innerHTML = `${icon("paperclip", 13)} ${esc(file.name)}`;
      if (fileClear) fileClear.style.display = "inline-flex";
      showToast(`Lampiran siap: ${file.name}`, "success");
    }
  });
  fileClear?.addEventListener("click", () => {
    state.contactAttachment = "";
    if (fileInput) fileInput.value = "";
    if (fileLabel) fileLabel.textContent = "+ Lampirkan Brief (PDF)";
    fileClear.style.display = "none";
  });

  const bindSavedInquiriesClear = () => {
    root.querySelector("#clear-inquiries-btn")?.addEventListener("click", () => {
      saveJSON(STORAGE_KEYS.inquiries, []);
      const host = root.querySelector("#saved-inquiries-host");
      if (host) host.innerHTML = "";
      showToast("Riwayat brief dibersihkan", "info");
    });
  };
  bindSavedInquiriesClear();

  root.querySelector("#inquiry-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = root.querySelector("#inq-name")?.value.trim();
    const email = root.querySelector("#inq-email")?.value.trim();
    const brief = root.querySelector("#inq-brief")?.value.trim();
    if (!name || !email || !brief) return;

    const scopesList = [...state.contactScopes];
    const mailSubject = encodeURIComponent(`[Project Inquiry] ${name} — ${scopesList.join(", ")}`);
    const mailBody = encodeURIComponent(
      `Halo Syahrul,\n\nNama: ${name}\nEmail: ${email}\nRuang Lingkup: ${scopesList.join(", ")}\nEstimasi Anggaran: ${state.contactBudget}${
        state.contactAttachment ? `\nLampiran: ${state.contactAttachment}` : ""
      }\n\nBrief Proyek:\n${brief}`
    );
    const mailtoUrl = `mailto:${getProfile().email}?subject=${mailSubject}&body=${mailBody}`;

    const saved = getSavedInquiries();
    saved.unshift({
      name,
      email,
      brief,
      scopes: scopesList,
      budget: state.contactBudget,
      attachment: state.contactAttachment,
      mailtoUrl,
      time: new Date().toISOString(),
    });
    saveJSON(STORAGE_KEYS.inquiries, saved.slice(0, 15));

    e.target.reset();
    state.contactAttachment = "";
    if (fileLabel) fileLabel.textContent = "+ Lampirkan Brief (PDF)";
    if (fileClear) fileClear.style.display = "none";

    const host = root.querySelector("#saved-inquiries-host");
    if (host) {
      host.innerHTML = renderSavedInquiriesMarkup();
      bindSavedInquiriesClear();
    }

    openModal("success", {
      title: "Brief Proyek Tersimpan!",
      desc: `Terima kasih ${name}! Brief (${scopesList.join(", ")} · ${state.contactBudget}) sudah dicatat. Klik tombol di bawah untuk langsung mengirim via aplikasi email Anda.`,
      extraActions: [{ label: "Kirim via Aplikasi Email (mailto) ↗", href: mailtoUrl }],
    });
  });

  const bindGuestbookDelete = () => {
    root.querySelectorAll("[data-del-gb]").forEach((btn) =>
      btn.addEventListener("click", () => {
        const target = btn.dataset.delGb;
        const next = getGuestbookEntries().filter((item, idx) => String(item.id || idx) !== target);
        saveJSON(STORAGE_KEYS.guestbook, next);
        const listEl = root.querySelector("#guestbook-list");
        const countEl = root.querySelector("#guestbook-count");
        if (listEl) {
          listEl.innerHTML = renderGuestbookListMarkup();
          bindGuestbookDelete();
        }
        if (countEl) countEl.textContent = `${next.length} pesan tersimpan`;
        showToast("Pesan buku tamu dihapus", "info");
      })
    );
  };
  bindGuestbookDelete();

  root.querySelector("#guestbook-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const nameEl = root.querySelector("#gb-name");
    const msgEl = root.querySelector("#gb-msg");
    const name = nameEl?.value.trim();
    const msg = msgEl?.value.trim();
    if (!name || !msg) return;

    const entries = getGuestbookEntries();
    entries.unshift({ id: `gb-${Date.now()}`, name, msg, time: `${getWitaClock()} WITA`, own: true });
    const trimmed = entries.slice(0, 30);
    saveJSON(STORAGE_KEYS.guestbook, trimmed);
    if (nameEl) nameEl.value = "";
    if (msgEl) msgEl.value = "";

    const listEl = root.querySelector("#guestbook-list");
    const countEl = root.querySelector("#guestbook-count");
    if (listEl) {
      listEl.innerHTML = renderGuestbookListMarkup();
      bindGuestbookDelete();
    }
    if (countEl) countEl.textContent = `${trimmed.length} pesan tersimpan`;

    playGlassChime(860);
    showToast("Pesan berhasil ditempel ke Buku Tamu!", "success");
  });

  // VIEW 07: SERTIFIKAT, MODUL & CATATAN
  const bindCertClicks = (scope) => {
    scope.querySelectorAll("[data-open-cert]").forEach((el) => {
      const openCert = () => {
        const certs = getCertificates();
        openModal("lightbox", {
          images: certs.map((c) => ({ src: c.image, caption: `${c.title} — ${c.issuer} (${c.year})` })),
          index: Number(el.dataset.openCert),
        });
      };
      el.addEventListener("click", openCert);
      el.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          openCert();
        }
      });
    });
  };
  bindCertClicks(root);

  root.querySelectorAll("[data-cert-cat]").forEach((btn) =>
    btn.addEventListener("click", () => {
      playGlassChime(700);
      state.certFilter = btn.dataset.certCat;
      root.querySelectorAll("[data-cert-cat]").forEach((b) => b.classList.toggle("active", b === btn));
      const host = root.querySelector("#cert-grid-host");
      if (host) {
        host.innerHTML = renderCertGridMarkup();
        bindCertClicks(host);
        applyStaggerCascade(host);
      }
    })
  );

  // VIEW 08: SPATIAL TOOLS, ARCADE MINI GAMES & TERMINAL
  if (state.route === "lab") {
    bindLabEvents(root, getLabContext());
  }
}

/* ============================================================
   GLOBAL CHROME, SPECULAR EYE-GAZE, & KEYBOARD SHORTCUTS
   ============================================================ */
async function initGlobalShell() {
  applyPrefs();
  await initStore();
  syncDynamicShell();

  // Real-time live sync whenever changes are saved in standalone admin.html!
  let booted = false;
  subscribeContent(() => {
    if (!booted) return;
    syncDynamicShell();
    renderView(true);
  });

  // Dock + Persistent Top Nav pills
  document.querySelectorAll(".dock-btn[data-route], .nav-pill[data-route]").forEach((btn) =>
    btn.addEventListener("click", () => {
      if (btn.classList.contains("dock-btn")) {
        btn.classList.remove("dock-pop");
        void btn.offsetWidth;
        btn.classList.add("dock-pop");
      }
      navigate(btn.dataset.route);
    })
  );

  // Top bar triggers
  document.getElementById("topbar-search")?.addEventListener("click", () => openModal("search"));
  document.getElementById("topbar-bell")?.addEventListener("click", () => navigate("contact"));
  document.getElementById("topbar-profile")?.addEventListener("click", (e) => {
    e.stopPropagation();
    toggleProfileDropdown();
  });
  document.addEventListener("click", (e) => {
    if (!e.target.closest?.("#profile-menu-wrap")) toggleProfileDropdown(false);
  });

  // Floating browser chrome actions (clean separate buttons, no nested button!)
  document.getElementById("chrome-address")?.addEventListener("click", () => openModal("search"));
  document.getElementById("chrome-reload")?.addEventListener("click", () => {
    const btn = document.getElementById("chrome-reload");
    btn?.classList.remove("spinning");
    void btn?.offsetWidth;
    btn?.classList.add("spinning");
    playGlassChime(780);
    renderView();
  });

  document.getElementById("chrome-back")?.addEventListener("click", () => goHistory(-1));
  document.getElementById("chrome-fwd")?.addEventListener("click", () => goHistory(1));

  document.getElementById("chrome-share")?.addEventListener("click", () => openModal("share"));
  document.getElementById("chrome-new-inquiry")?.addEventListener("click", () => navigate("contact"));
  document.getElementById("chrome-motion-kit")?.addEventListener("click", () => navigate("lab"));
  document.getElementById("chrome-ambience-btn")?.addEventListener("click", () => {
    const modes = ["studio", "obsidian", "aurora"];
    state.prefs.ambience = modes[(modes.indexOf(state.prefs.ambience) + 1) % modes.length];
    applyPrefs();
    playGlassChime(720);
    showToast(`Suasana latar: ${state.prefs.ambience.toUpperCase()}`, "info");
  });

  // Backdrop click closes modal
  document.getElementById("modal-backdrop")?.addEventListener("click", (e) => {
    if (e.target.id === "modal-backdrop") closeModal();
  });

  // 60fps Spatial Pointer Engine: Specular Sheen + 3D Card Perspective Tilt + Backdrop Depth Parallax
  const backdropEl = document.getElementById("backdrop-img");
  let activeTiltCard = null;
  let pointerRaf = 0;
  let lastPointerEvent = null;

  const resetTiltCard = (card) => {
    if (!card) return;
    card.style.setProperty("--rx", "0deg");
    card.style.setProperty("--ry", "0deg");
  };

  document.addEventListener(
    "pointermove",
    (e) => {
      if (!state.prefs.eyeGaze) return;
      lastPointerEvent = e;
      if (pointerRaf) return;
      pointerRaf = requestAnimationFrame(() => {
        pointerRaf = 0;
        const ev = lastPointerEvent;
        if (!ev) return;

        // Subtle spatial backdrop room parallax (±9px)
        if (backdropEl) {
          const nx = ev.clientX / Math.max(window.innerWidth, 1) - 0.5;
          const ny = ev.clientY / Math.max(window.innerHeight, 1) - 0.5;
          backdropEl.style.setProperty("--px", `${(-nx * 18).toFixed(2)}px`);
          backdropEl.style.setProperty("--py", `${(-ny * 14).toFixed(2)}px`);
        }

        // Specular radial glow on interactive glass surfaces
        const glassTarget = ev.target.closest?.(".glass-interactive");
        if (glassTarget) {
          const rect = glassTarget.getBoundingClientRect();
          glassTarget.style.setProperty("--mx", `${(ev.clientX - rect.left).toFixed(1)}px`);
          glassTarget.style.setProperty("--my", `${(ev.clientY - rect.top).toFixed(1)}px`);
        }

        // Smooth 3D optical tilt on Project & Certificate cards
        const tiltTarget = ev.target.closest?.(".project-card, .cert-card");
        if (activeTiltCard && activeTiltCard !== tiltTarget) {
          resetTiltCard(activeTiltCard);
          activeTiltCard = null;
        }
        if (tiltTarget) {
          activeTiltCard = tiltTarget;
          const rect = tiltTarget.getBoundingClientRect();
          const px = (ev.clientX - rect.left) / Math.max(rect.width, 1) - 0.5;
          const py = (ev.clientY - rect.top) / Math.max(rect.height, 1) - 0.5;
          tiltTarget.style.setProperty("--rx", `${(-py * 9).toFixed(2)}deg`);
          tiltTarget.style.setProperty("--ry", `${(px * 10).toFixed(2)}deg`);
        }
      });
    },
    { passive: true }
  );

  document.addEventListener(
    "pointerleave",
    () => {
      if (activeTiltCard) {
        resetTiltCard(activeTiltCard);
        activeTiltCard = null;
      }
      if (backdropEl) {
        backdropEl.style.setProperty("--px", "0px");
        backdropEl.style.setProperty("--py", "0px");
      }
    },
    { passive: true }
  );

  // Keyboard shortcuts (1-8, K, Cmd/Ctrl+K, Alt+Arrows history, Arrows on Hero/Lightbox, Escape)
  document.addEventListener("keydown", (e) => {
    const typing = ["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName);
    if (e.key === "Escape") {
      if (document.getElementById("profile-menu-wrap")?.classList.contains("open")) {
        e.preventDefault();
        toggleProfileDropdown(false);
        return;
      }
      if (state.modal) {
        e.preventDefault();
        closeModal();
        return;
      }
    }
    if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === "a") {
      e.preventDefault();
      window.location.href = "admin.html";
      return;
    }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      state.modal?.type === "search" ? closeModal() : openModal("search");
      return;
    }
    if (state.modal?.type === "lightbox") {
      if (e.key === "ArrowRight") document.getElementById("lb-next")?.click();
      else if (e.key === "ArrowLeft") document.getElementById("lb-prev")?.click();
      return;
    }
    if (typing) return;

    if (e.altKey && e.key === "ArrowLeft") {
      e.preventDefault();
      goHistory(-1);
      return;
    }
    if (e.altKey && e.key === "ArrowRight") {
      e.preventDefault();
      goHistory(1);
      return;
    }

    if (e.key.toLowerCase() === "k") {
      e.preventDefault();
      openModal("search");
    } else if (e.key === "1") navigate("home");
    else if (e.key === "2") navigate("case-study", { id: state.caseStudyId });
    else if (e.key === "3") navigate("projects");
    else if (e.key === "4") navigate("about");
    else if (e.key === "5") navigate("resume");
    else if (e.key === "6") navigate("contact");
    else if (e.key === "7") navigate("certificates");
    else if (e.key === "8") navigate("lab");
    else if (state.route === "home" && !state.modal && e.key === "ArrowRight") {
      const len = getHeroSlideIds().length;
      state.heroIndex = (state.heroIndex + 1) % len;
      updateHeroCarouselInPlace();
    } else if (state.route === "home" && !state.modal && e.key === "ArrowLeft") {
      const len = getHeroSlideIds().length;
      state.heroIndex = (state.heroIndex - 1 + len) % len;
      updateHeroCarouselInPlace();
    }
  });

  // Live WITA clock updater
  setInterval(() => {
    const clk = document.getElementById("live-wita-clock");
    if (clk) clk.textContent = getWitaClock();
  }, 30000);

  // Keep floating dock & topbar nav glider aligned across resizes, font load & breakpoint switches
  const syncIndicators = () => {
    updateDockIndicator(true);
    updateNavPillIndicator(true);
  };
  const dockEl = document.getElementById("floating-dock");
  const navPillsEl = document.getElementById("topbar-nav-pills");
  if (typeof ResizeObserver !== "undefined") {
    const ro = new ResizeObserver(syncIndicators);
    if (dockEl) ro.observe(dockEl);
    if (navPillsEl) ro.observe(navPillsEl);
  }
  window.addEventListener("resize", syncIndicators);
  document.fonts?.ready?.then(() => requestAnimationFrame(syncIndicators));

  // Browser native Back/Forward & hash navigation support
  const syncFromLocation = () => {
    const parsed = parseHashRoute();
    const entry = getRouteEntry(parsed.route, parsed.id || state.caseStudyId);
    const existingIdx = state.history.lastIndexOf(entry);
    if (existingIdx >= 0) {
      state.historyIndex = existingIdx;
      navigate(parsed.route, { id: parsed.id, skipHistory: true, silent: true });
    } else {
      navigate(parsed.route, { id: parsed.id, silent: true });
    }
  };
  window.addEventListener("popstate", syncFromLocation);
  window.addEventListener("hashchange", syncFromLocation);

  // Boot initial route
  const initial = parseHashRoute();
  navigate(initial.route, { id: initial.id, silent: true, immediateDock: true });
  booted = true;
  requestAnimationFrame(() => {
    updateDockIndicator(true);
    updateNavPillIndicator(true);
  });
}

initGlobalShell();
