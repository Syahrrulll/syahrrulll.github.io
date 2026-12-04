import { DEFAULT_CONTENT } from "./data.js";

const DB_NAME = "syahrul_spatial_cms_v1";
const DB_VERSION = 1;
const STORE_NAME = "kv";
const OVERRIDE_KEY = "cms_content_override_v7";
const GITHUB_CFG_KEY = "syahrul_cms_gh_cfg_v1";
const ADMIN_SESSION_KEY = "syahrul_cms_session_v1";
const SYNC_CHANNEL_NAME = "syahrul_cms_sync_v1";
const SYNC_PING_KEY = "syahrul_cms_sync_ping";

let liveContent = structuredClone(DEFAULT_CONTENT);
let baseRemoteContent = structuredClone(DEFAULT_CONTENT);
let hasLocalOverride = false;
const listeners = new Set();
const syncChannel = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel(SYNC_CHANNEL_NAME) : null;

function broadcastCrossTabUpdate() {
  try {
    syncChannel?.postMessage({ type: "cms-updated", ts: Date.now() });
  } catch {
    /* ignore */
  }
  try {
    localStorage.setItem(SYNC_PING_KEY, String(Date.now()));
  } catch {
    /* ignore */
  }
}

export async function reloadLocalState() {
  const localOverride = await idbGet(OVERRIDE_KEY);
  if (localOverride && typeof localOverride === "object") {
    liveContent = mergeWithDefaults(localOverride);
    hasLocalOverride = true;
  } else {
    liveContent = deepClone(baseRemoteContent);
    hasLocalOverride = false;
  }
  notifyListeners();
  return liveContent;
}

if (syncChannel) {
  syncChannel.onmessage = (ev) => {
    if (ev.data?.type === "cms-updated") {
      reloadLocalState();
    }
  };
}
if (typeof window !== "undefined") {
  window.addEventListener("storage", (ev) => {
    if (ev.key === SYNC_PING_KEY) {
      reloadLocalState();
    }
  });
}

function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function mergeWithDefaults(incoming) {
  const base = deepClone(DEFAULT_CONTENT);
  if (!incoming || typeof incoming !== "object") return base;
  return {
    ...base,
    ...incoming,
    site: { ...base.site, ...(incoming.site || {}) },
    profile: { ...base.profile, ...(incoming.profile || {}) },
    admin: { ...base.admin, ...(incoming.admin || {}) },
    resume: {
      en: { ...base.resume.en, ...(incoming.resume?.en || {}) },
      id: { ...base.resume.id, ...(incoming.resume?.id || {}) },
    },
    projects: Array.isArray(incoming.projects) && incoming.projects.length ? incoming.projects : base.projects,
    experience: Array.isArray(incoming.experience) ? incoming.experience : base.experience,
    skills: Array.isArray(incoming.skills) ? incoming.skills : base.skills,
    skillMeters: Array.isArray(incoming.skillMeters) && incoming.skillMeters.length ? incoming.skillMeters : base.skillMeters,
    certificates: Array.isArray(incoming.certificates) && incoming.certificates.length ? incoming.certificates : base.certificates,
    modules: Array.isArray(incoming.modules) && incoming.modules.length ? incoming.modules : base.modules,
    articles: Array.isArray(incoming.articles) ? incoming.articles : base.articles,
    media: Array.isArray(incoming.media) && incoming.media.length ? incoming.media : base.media,
  };
}

function openDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbGet(key) {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).get(key);
      req.onsuccess = () => resolve(req.result ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }
}

async function idbSet(key, value) {
  try {
    const db = await openDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    localStorage.setItem(key, JSON.stringify(value));
  }
}

async function idbDelete(key) {
  try {
    const db = await openDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    localStorage.removeItem(key);
  }
}

function notifyListeners() {
  listeners.forEach((fn) => {
    try {
      fn(liveContent);
    } catch {
      /* ignore listener errors */
    }
  });
}

export function subscribeContent(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function getContent() {
  return liveContent;
}

export function getStoreMeta() {
  return {
    hasLocalOverride,
    updatedAt: liveContent.updatedAt,
    remoteUpdatedAt: baseRemoteContent.updatedAt,
  };
}

export async function initStore() {
  // 1. Load live repo JSON (data/content.json) if available via HTTP(S)
  try {
    const res = await fetch(`data/content.json?t=${Date.now()}`, { cache: "no-store" });
    if (res.ok) {
      const json = await res.json();
      baseRemoteContent = mergeWithDefaults(json);
    }
  } catch {
    baseRemoteContent = deepClone(DEFAULT_CONTENT);
  }

  // 2. Check IndexedDB for local Admin overrides
  const localOverride = await idbGet(OVERRIDE_KEY);
  if (localOverride && typeof localOverride === "object") {
    liveContent = mergeWithDefaults(localOverride);
    hasLocalOverride = true;
  } else {
    liveContent = deepClone(baseRemoteContent);
    hasLocalOverride = false;
  }

  notifyListeners();
  return liveContent;
}

export async function updateContent(mutator) {
  const draft = deepClone(liveContent);
  const next = typeof mutator === "function" ? mutator(draft) || draft : mutator;
  next.updatedAt = new Date().toISOString();
  liveContent = mergeWithDefaults(next);
  hasLocalOverride = true;
  await idbSet(OVERRIDE_KEY, liveContent);
  notifyListeners();
  broadcastCrossTabUpdate();
  return liveContent;
}

export async function resetLocalChanges() {
  await idbDelete(OVERRIDE_KEY);
  liveContent = deepClone(baseRemoteContent);
  hasLocalOverride = false;
  notifyListeners();
  broadcastCrossTabUpdate();
  return liveContent;
}

export async function resetFactoryDefaults() {
  await idbDelete(OVERRIDE_KEY);
  baseRemoteContent = deepClone(DEFAULT_CONTENT);
  liveContent = deepClone(DEFAULT_CONTENT);
  hasLocalOverride = false;
  notifyListeners();
  broadcastCrossTabUpdate();
  return liveContent;
}

export function serializeContentJson() {
  return JSON.stringify(liveContent, null, 2);
}

export async function importContentJson(rawText) {
  const parsed = JSON.parse(rawText);
  if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.projects)) {
    throw new Error("Format JSON tidak valid: array 'projects' tidak ditemukan.");
  }
  return await updateContent(() => mergeWithDefaults(parsed));
}

/* ============================================================
   IMAGE COMPRESSION & MEDIA UPLOAD HELPER
   ============================================================ */
export function compressImageFile(file, maxWidth = 1440, quality = 0.84) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith("image/")) {
      reject(new Error("File harus berupa gambar (JPG, PNG, WebP)."));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Gagal membaca file gambar."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Gambar rusak atau tidak didukung browser."));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, width, height);

        let dataUrl = canvas.toDataURL("image/webp", quality);
        if (!dataUrl.startsWith("data:image/webp")) {
          dataUrl = canvas.toDataURL("image/jpeg", quality);
        }
        resolve({
          dataUrl,
          width,
          height,
          approxKB: Math.round((dataUrl.length * 3) / 4 / 1024),
        });
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

/* ============================================================
   ADMIN PASSCODE GATE (Client-Side SHA-256)
   ============================================================ */
export async function hashPasscode(plain) {
  const salted = `syahrul-spatial-cms::${String(plain || "")}`;
  try {
    if (crypto?.subtle) {
      const data = new TextEncoder().encode(salted);
      const buf = await crypto.subtle.digest("SHA-256", data);
      return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
    }
  } catch {
    /* fallback below */
  }
  // Deterministic fallback hash when subtle crypto is unavailable (non-HTTPS LAN)
  let h = 2166136261;
  for (let i = 0; i < salted.length; i++) {
    h ^= salted.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `fnv1a_${(h >>> 0).toString(16)}`;
}

export async function verifyAdminPasscode(input) {
  const cfg = liveContent.admin || {};
  const hashed = await hashPasscode(input);
  if (cfg.passHash) {
    return hashed === cfg.passHash;
  }
  // Default initial passcode if no custom hash stored yet
  const defaultHash = await hashPasscode("syahrul2026");
  return hashed === defaultHash || input === "syahrul2026";
}

export function isAdminAuthenticated() {
  try {
    return sessionStorage.getItem(ADMIN_SESSION_KEY) === "1" || localStorage.getItem(ADMIN_SESSION_KEY) === "1";
  } catch {
    return false;
  }
}

export function setAdminAuthenticated(remember = false) {
  try {
    sessionStorage.setItem(ADMIN_SESSION_KEY, "1");
    if (remember) localStorage.setItem(ADMIN_SESSION_KEY, "1");
  } catch {
    /* ignore */
  }
}

export function clearAdminAuthentication() {
  try {
    sessionStorage.removeItem(ADMIN_SESSION_KEY);
    localStorage.removeItem(ADMIN_SESSION_KEY);
  } catch {
    /* ignore */
  }
}

/* ============================================================
   GITHUB PAGES DIRECT PUBLISH (GitHub REST Contents API)
   ============================================================ */
export function loadGithubConfig() {
  try {
    const raw = localStorage.getItem(GITHUB_CFG_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return {
      owner: parsed.owner || "Syahrrulll",
      repo: parsed.repo || "syahrrulll.github.io",
      branch: parsed.branch || "main",
      path: parsed.path || "data/content.json",
      token: parsed.token || "",
    };
  } catch {
    return {
      owner: "Syahrrulll",
      repo: "syahrrulll.github.io",
      branch: "main",
      path: "data/content.json",
      token: "",
    };
  }
}

export function saveGithubConfig(cfg) {
  try {
    localStorage.setItem(GITHUB_CFG_KEY, JSON.stringify(cfg));
  } catch {
    /* ignore */
  }
}

function utf8ToBase64(str) {
  const bytes = new TextEncoder().encode(str);
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export async function publishContentToGitHub({ owner, repo, branch = "main", path = "data/content.json", token, message }) {
  if (!token || !owner || !repo) {
    throw new Error("Isi Owner, Repo, dan GitHub Personal Access Token terlebih dahulu.");
  }

  const endpoint = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${path}`;
  const headers = {
    Accept: "application/vnd.github+json",
    Authorization: `Bearer ${token.trim()}`,
    "X-GitHub-Api-Version": "2022-11-28",
  };

  // 1. Fetch existing SHA if file already exists
  let sha = undefined;
  const checkRes = await fetch(`${endpoint}?ref=${encodeURIComponent(branch)}`, { headers });
  if (checkRes.ok) {
    const existing = await checkRes.json();
    sha = existing.sha;
  } else if (checkRes.status !== 404) {
    const errBody = await checkRes.json().catch(() => ({}));
    throw new Error(errBody.message || `Gagal membaca repo GitHub (HTTP ${checkRes.status})`);
  }

  // 2. Commit updated data/content.json directly to GitHub Pages branch
  const payload = {
    message: message || `chore(cms): update portfolio content via Admin Panel (${new Date().toLocaleDateString("id-ID")})`,
    content: utf8ToBase64(serializeContentJson()),
    branch,
    ...(sha ? { sha } : {}),
  };

  const putRes = await fetch(endpoint, {
    method: "PUT",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  const result = await putRes.json().catch(() => ({}));
  if (!putRes.ok) {
    throw new Error(result.message || `Publish ke GitHub gagal (HTTP ${putRes.status})`);
  }

  // Sync base remote snapshot & clear dirty flag
  baseRemoteContent = deepClone(liveContent);
  await idbDelete(OVERRIDE_KEY);
  hasLocalOverride = false;
  notifyListeners();

  return {
    commitUrl: result.commit?.html_url || `https://github.com/${owner}/${repo}/commits/${branch}`,
    sha: result.commit?.sha?.slice(0, 7) || "ok",
  };
}
