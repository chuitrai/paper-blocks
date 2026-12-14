// Cyber-AI Portfolio, Classified Dossier Controller & Red-Team Security Console.
// Security invariant: all user-supplied and API-returned content (titles, abstracts, README,
// comments, console logs, and XSS sandbox payloads) is inserted via textContent / DOM nodes,
// NEVER via raw HTML string parsing sinks.

import { api, apiProbe, ApiError, session, consumeLoginFragment } from "./api.js";
import { createWorld, clearanceLevel, MOOD_NAMES } from "./world.js";
import { playIntro } from "./intro.js";

const $ = (id) => document.getElementById(id);

function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === "class") el.className = v;
    else if (k === "text") el.textContent = v;
    else if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2), v);
    else if (v !== undefined && v !== null) el.setAttribute(k, String(v));
  }
  for (const kid of kids) {
    if (kid != null) el.append(kid);
  }
  return el;
}

let toastTimer = 0;
function toast(msg, isErr = false) {
  const t = $("toast");
  if (!t) return;
  t.textContent = msg;
  t.className = "toast" + (isErr ? " err" : "");
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (t.hidden = true), 4200);
}

function explain(e) {
  if (!(e instanceof ApiError)) return "Could not connect to API server";
  if (e.status === 403) {
    if (e.reason === "expired") return "403 Forbidden (X-Auth-Reason: expired) — Session expired, please sign in again";
    if (e.reason === "bad_token") return "403 Forbidden (X-Auth-Reason: bad_token) — Invalid JWT signature or claims";
    if (e.reason === "no_token") return "403 Forbidden (X-Auth-Reason: no_token) — Missing Bearer token";
    if (e.reason === "role") return "403 Forbidden (X-Auth-Reason: role) — Admin role required";
    if (e.reason === "owner") return "403 Forbidden (X-Auth-Reason: owner) — Only the comment owner may modify this";
    return "403 Forbidden — Access denied by authorization policy";
  }
  if (e.status === 409) {
    const retry = e.retryAfter ? ` (Retry-After: ${e.retryAfter}s)` : "";
    return `409 Conflict — Rate limit or duplicate constraint triggered${retry}`;
  }
  return e.message || "Request failed";
}

// Hard-coded real portfolio entries used for graceful degradation when API is offline.
const STATIC_PAPERS = [
  {
    id: 1,
    title: "Graph-Derived Controls for Patient Identifier Leakage in Medical Graph RAG",
    abstract:
      "Authors: Dinh Ngoc Bao Vu, Ngoc Duy My Nguyen, Mai-Khiem Tran, Minh-Hoang Le, Minh-Triet Tran (University of Science, VNU-HCM · Submitted to ACIIDS 2027). We plant synthetic patients in HealthCareMagic dialogues, index them with LightRAG and plain RAG, and trace each identifier from the graph to the answers. P2q masks names with a dictionary built from the graph's person nodes (lowering patient-naming leakage from 35.0%/66.2% to 1.2% with no detection model at query time), and P4 drops the named person's source documents via person-to-source links and hashes IDs per query (reducing patient-diagnosis linkage and cited-ID join attacks to 0%).",
    tags: ["Graph RAG", "Privacy-Preserving AI", "PII Leakage", "ACIIDS 2027"],
    thumb_url: "./assets/graphrag-overview.png",
    pdf_url: "./papers/ACIIDS_2027_Patient_Identifier_Leakage_Graph_RAG.pdf",
    has_pdf: true,
    views: 156,
    comment_count: 0,
  },
  {
    id: 2,
    title: "Measuring Egress-Allowlist Reachability in GitHub Actions from Multi-Source CI Data",
    abstract:
      "Authors: Dinh Ngoc Bao Vu, Van-Linh Nguyen (University of Science, VNU-HCM & National Chung Cheng University, Taiwan · Submitted to IEEE ICC 2027 SAC-BigData). From 1,358 public GitHub Actions repositories using Harden-Runner we collected 7,137 enforcing allowlists and joined workflow rules, IP co-tenancy/abuse reference data, and public CI DNS run logs. We show that 56.7% of allowlists admit a co-tenant or exfiltration destination, static tightening reduces this to 25.0% but drops a required host in 98.4% of builds, and public CI logs suffer from run misattribution (45.9% -> 15.5%) and silent degradation (6.4%).",
    tags: ["CI/CD Security", "GitHub Actions", "Egress Filtering", "IEEE ICC 2027"],
    repo_url: "https://github.com/chuitrai/EgressGap",
    thumb_url: "./assets/egressgap-overview.png",
    pdf_url: "./papers/EgressGap_ICC2027_SAC-BigData.pdf",
    has_pdf: true,
    views: 142,
    comment_count: 0,
  },
  {
    id: 3,
    title: "Cloud-Native Application Deployment & Observability Platform (Viettel Digital Talent)",
    abstract:
      "Production-grade CI/CD and GitOps platform for microservices: automated Kubernetes cluster provisioning with Kubeadm, Vagrant, and Ansible; Jenkins CI pipelines; multi-source Helm + ArgoCD GitOps delivery; and end-to-end observability with Prometheus, Grafana, and the EFK Stack.",
    tags: ["Kubernetes", "Helm", "ArgoCD", "Observability"],
    repo_url: "https://github.com/chuitrai/VDT_Final_Project",
    has_pdf: false,
    views: 96,
    comment_count: 0,
  },
  {
    id: 4,
    title: "AquaSafe: Interactive Flood Severity Map & Real-Time Prediction (Data For Life 2025)",
    abstract:
      "Web-based geospatial mapping platform visualizing real-time flood severity levels and predictive safety alerts. Won the Promising Award (Top 30 out of 2,600+ teams) at the Data For Life 2025 international competition organized by the Ministry of Public Security.",
    tags: ["Web Map", "Data For Life 2025", "React", "AI Prediction"],
    repo_url: "https://github.com/chuitrai/AquaSafe_FE",
    has_pdf: false,
    views: 84,
    comment_count: 0,
  },
  {
    id: 5,
    title: "Multimodal Image & Text Query System for Large-Scale Video Dataset (AI Challenge 2024)",
    abstract:
      "Large-scale video event retrieval system supporting text and image queries using TransNet for keyframe extraction, FAISS for high-speed vector indexing, and a Streamlit UI. Reached the Final Round (Finalist) of The 5th AI Challenge Ho Chi Minh City 2024.",
    tags: ["AI Vision", "TransNet", "FAISS", "Python"],
    repo_url: "https://github.com/chuitrai/AIC_Challenge",
    has_pdf: false,
    views: 42,
    comment_count: 0,
  },
  {
    id: 6,
    title: "Paper Blocks: Academic Research Portfolio & DevSecOps GitOps Platform",
    abstract:
      "Scholarly portfolio and DevSecOps demonstration platform built with Go 1.26, pure-Go SQLite WAL, GitHub OAuth 2.0 with random state cookie, multi-source Helm + ArgoCD GitOps, and an interactive Red-Team Security Console.",
    tags: ["Go 1.26", "Helm", "ArgoCD", "CI/CD Security"],
    repo_url: "https://github.com/chuitrai/paper-blocks",
    has_pdf: false,
    views: 28,
    comment_count: 0,
  },
  {
    id: 7,
    title: "High-Performance HTTP/HTTPS Proxy Server from Scratch in C++",
    abstract:
      "Designed and implemented a multithreaded HTTP/HTTPS proxy server from scratch in C++ (Windows API, Socket Programming) supporting request routing, domain/IP filtering, and user activity logging.",
    tags: ["C++", "Networking", "HTTP/HTTPS", "Security"],
    repo_url: "https://github.com/chuitrai/Proxy_server",
    has_pdf: false,
    views: 8,
    comment_count: 0,
  },
];

// Enrich live API papers with local overview thumbnails/PDF fallbacks when titles match
function enrichPapersWithLocalAssets(list = []) {
  return list.map((p) => {
    const t = (p.title || "").toLowerCase();
    const copy = { ...p };
    if (!copy.thumb_url) {
      if (t.includes("graph rag") || t.includes("patient identifier")) {
        copy.thumb_url = "./assets/graphrag-overview.png";
        if (!copy.has_pdf) copy.pdf_url = "./papers/ACIIDS_2027_Patient_Identifier_Leakage_Graph_RAG.pdf";
      } else if (t.includes("egress") || t.includes("allowlist")) {
        copy.thumb_url = "./assets/egressgap-overview.png";
        if (!copy.has_pdf) copy.pdf_url = "./papers/EgressGap_ICC2027_SAC-BigData.pdf";
      }
    }
    return copy;
  });
}

const state = {
  all: [],
  staticMode: false,
  lowPower: false,
  me: null,
  methods: { github: false, password: false },
  current: null,
  filter: { q: "", tag: "", sort: "new" },
  replyTo: null,
};

function safeLink(label, raw) {
  let u;
  try {
    u = new URL(raw);
  } catch {
    return null;
  }
  if (u.protocol !== "https:") return null;
  return h("a", {
    class: "btn",
    href: u.href,
    target: "_blank",
    rel: "noopener noreferrer",
    text: `${label} · ${u.hostname}`,
  });
}

function avatarSrc(url) {
  return typeof url === "string" && url.startsWith("https://avatars.githubusercontent.com/") ? url : "";
}

function shortName(user) {
  return typeof user === "string" && user.startsWith("gh:") ? user.slice(3) : String(user || "");
}

// =========================================================================
// 1. LIVE REQUEST PACKET VISUALISER (Browser -> Nginx -> Go 1.26 API)
// =========================================================================
window.addEventListener("api-packet", (e) => {
  const d = e.detail || {};
  const dot1 = $("pkt-dot-1");
  const dot2 = $("pkt-dot-2");
  const chip = $("pkt-status");
  const meta = $("pkt-meta");
  if (!chip || !meta) return;

  if (d.phase === "send") {
    if (dot1 && !state.lowPower) {
      dot1.classList.remove("fly");
      void dot1.offsetWidth;
      dot1.classList.add("fly");
    }
    if (dot2 && !state.lowPower) {
      dot2.classList.remove("fly");
      void dot2.offsetWidth;
      dot2.classList.add("fly");
    }
    chip.className = "pkt-chip pkt-idle";
    chip.textContent = "IN-FLIGHT";
    meta.textContent = `${d.method} ${d.path} ...`;
    return;
  }

  const st = Number(d.status) || 0;
  const extras = [];
  if (d.reason) extras.push(`X-Auth-Reason: ${d.reason}`);
  if (d.retryAfter) extras.push(`Retry-After: ${d.retryAfter}s`);
  const extraStr = extras.length ? ` [${extras.join(" | ")}]` : "";

  if (st >= 200 && st < 300) {
    chip.className = "pkt-chip pkt-ok";
    chip.textContent = `${st} OK`;
  } else if (st === 409) {
    chip.className = "pkt-chip pkt-warn";
    chip.textContent = "409 RATE LIMIT";
  } else if (st === 403 || st === 401) {
    chip.className = "pkt-chip pkt-err";
    chip.textContent = `${st} DENIED`;
  } else {
    chip.className = "pkt-chip pkt-err";
    chip.textContent = st ? `HTTP ${st}` : "OFFLINE";
  }
  meta.textContent = `${d.method} ${d.path} → ${st || "ERR"} (${d.durationMs || 0}ms)${extraStr}`;
});

// =========================================================================
// 2. TEXT SCRAMBLE / DECODE HEADLINE MOTION
// =========================================================================
const SCRAMBLE_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/#*+-=";
function scrambleText(el) {
  if (!el || state.lowPower || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  const target = el.dataset.scramble || el.textContent || "";
  if (!target) return;
  let frame = 0;
  const totalFrames = 18;
  const timer = setInterval(() => {
    frame++;
    const progress = frame / totalFrames;
    const revealed = Math.floor(target.length * progress);
    let out = "";
    for (let i = 0; i < target.length; i++) {
      const ch = target[i];
      if (ch === " " || ch === "·" || ch === "/" || i < revealed) {
        out += ch;
      } else {
        out += SCRAMBLE_CHARS[(i * 7 + frame * 3) % SCRAMBLE_CHARS.length];
      }
    }
    el.textContent = out;
    if (frame >= totalFrames) {
      clearInterval(timer);
      el.textContent = target;
    }
  }, 28);
}

// =========================================================================
// 3. AUTHENTICATION & TOP BAR
// =========================================================================
function renderAuth() {
  const s = session.get();
  const logged = !!(s && state.me);
  $("who").hidden = !logged;
  $("btn-logout").hidden = !logged;
  $("btn-login").hidden = logged || !state.methods.github;
  $("btn-pw-login").hidden = logged || !state.methods.password;
  $("btn-new").hidden = !(logged && state.me.role === "admin");
  if ($("l-github-link")) {
    $("l-github-link").hidden = !state.methods.github;
  }
  if (logged) {
    $("who-name").textContent = shortName(state.me.user);
    $("who-role").textContent = state.me.role;
    const src = avatarSrc(state.me.avatar);
    $("who-avatar").hidden = !src;
    if (src) $("who-avatar").src = src;
  }
}

async function loadMe() {
  state.me = null;
  if (session.get()) {
    try {
      state.me = await api("/me");
    } catch {
      /* expired/invalid token is cleared by apiProbe */
    }
  }
  renderAuth();
}

function openLoginModal() {
  if (state.methods.password) {
    $("l-error").hidden = true;
    $("modal-login").hidden = false;
    $("l-user").focus();
  } else if (state.methods.github) {
    location.href = "/api/v1/auth/github/login";
  } else {
    toast("No login method enabled on API server", true);
  }
}

$("btn-pw-login")?.addEventListener("click", openLoginModal);
$("l-close")?.addEventListener("click", () => ($("modal-login").hidden = true));
$("modal-login")?.addEventListener("click", (e) => {
  if (e.target === $("modal-login")) $("modal-login").hidden = true;
});

$("login-form")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const username = $("l-user").value.trim();
  const password = $("l-pass").value;
  if (!username || !password) return;
  $("l-error").hidden = true;
  try {
    const res = await api("/login", { method: "POST", json: { username, password } });
    session.set({
      token: res.token,
      expires_at: res.expires_at,
      role: res.role || "user",
    });
    $("l-pass").value = "";
    $("modal-login").hidden = true;
    await loadMe();
    toast(`Authenticated as ${username} (role: ${res.role})`);
    logConsoleLine(`[AUTH] Signed in as '${username}' (role: ${res.role}). Ready for role-based probes.`, "ok");
  } catch (err) {
    $("l-error").textContent = explain(err);
    $("l-error").hidden = false;
  }
});

// =========================================================================
// 4. DOSSIER LIST, CLEARANCE BADGES & MODAL
// =========================================================================
let world;

async function loadPapers() {
  try {
    const data = await api("/papers");
    state.staticMode = false;
    $("api-offline-badge").hidden = true;
    const raw = data.papers || [];
    state.all = raw.length > 0 ? enrichPapersWithLocalAssets(raw) : STATIC_PAPERS;
  } catch {
    state.staticMode = true;
    $("api-offline-badge").hidden = false;
    state.all = STATIC_PAPERS;
  }
  world.setPapers(state.all);
  await renderList();
  loadTags();
  loadStats();
}

function sortAndFilterLocal(list, f) {
  const qLower = (f.q || "").toLowerCase();
  let out = list.filter((p) => {
    const matchTag = !f.tag || (p.tags || []).includes(f.tag);
    const matchQ =
      !qLower ||
      (p.title || "").toLowerCase().includes(qLower) ||
      (p.abstract || "").toLowerCase().includes(qLower) ||
      (p.tags || []).some((t) => t.toLowerCase().includes(qLower));
    return matchTag && matchQ;
  });
  if (f.sort === "views") {
    out = [...out].sort((a, b) => (Number(b.views) || 0) - (Number(a.views) || 0));
  }
  return out;
}

async function renderList() {
  const f = state.filter;
  let papers = state.all;
  if (f.q || f.tag || f.sort === "views") {
    if (state.staticMode) {
      papers = sortAndFilterLocal(state.all, f);
    } else {
      const qs = new URLSearchParams();
      if (f.q) qs.set("q", f.q);
      if (f.tag) qs.set("tag", f.tag);
      if (f.sort) qs.set("sort", f.sort);
      try {
        papers = enrichPapersWithLocalAssets((await api("/papers?" + qs)).papers || []);
      } catch (e) {
        toast(explain(e), true);
        return;
      }
    }
  }

  const list = $("list");
  list.replaceChildren();
  if (papers.length === 0) {
    const filtered = f.q || f.tag;
    list.append(
      h("li", {
        class: "empty",
        text: filtered
          ? "No classified dossiers match your query."
          : "No dossiers available." + (state.me?.role === "admin" ? " Click “+ New Paper” to create one." : ""),
      })
    );
    return;
  }

  for (const [idx, p] of papers.entries()) {
    const cl = clearanceLevel(p.views);
    const clClass = cl.code === "L3" ? "cl-badge cl-l3" : cl.code === "L2" ? "cl-badge cl-l2" : "cl-badge cl-l1";

    const thumb = p.thumb_url
      ? h("div", { class: "pub-thumb has-img", "aria-hidden": "true" }, h("img", { src: p.thumb_url, alt: "" }))
      : h(
          "div",
          { class: "pub-thumb", "aria-hidden": "true" },
          h("span", { class: "pub-thumb-type", text: p.has_pdf || p.pdf_url ? "PDF DOSSIER" : "TECH REPORT" }),
          h("span", { class: "pub-thumb-icon", text: `PB-0${p.id || idx + 1}` })
        );

    const metaHeader = h(
      "div",
      { class: "dossier-meta-line" },
      h("span", { text: `DOSSIER // PB-0${p.id || idx + 1}` }),
      h("span", { class: clClass, text: `${cl.label} · ${p.views || 0} VIEWS` })
    );

    const tags = h("div", { class: "tags" }, ...(p.tags || []).map((t) => h("span", { text: t })));
    const capabilities = [];
    if (p.has_pdf || p.pdf_url) capabilities.push("PDF");
    if (p.repo_url) capabilities.push("REPO/README");
    if (p.video_url) capabilities.push("VIDEO");
    if (p.demo_url) capabilities.push("DEMO");
    capabilities.push(`${p.comment_count || 0} TRANSCRIPTS`);

    const metaFooter = h("small", {
      class: "meta",
      text: `[INSPECT DOSSIER] · ${capabilities.join(" · ")}`,
    });

    const mainCol = h(
      "div",
      { class: "pub-main" },
      metaHeader,
      h("h3", { text: p.title }),
      h("p", { text: p.abstract || "" }),
      tags,
      metaFooter
    );
    const card = h("button", { class: "card", type: "button", onclick: () => openPaper(p.id) }, thumb, mainCol);
    list.append(h("li", {}, card));
  }
}

async function loadTags() {
  try {
    let tags;
    if (state.staticMode) {
      const counts = new Map();
      for (const p of state.all) {
        for (const t of p.tags || []) counts.set(t, (counts.get(t) || 0) + 1);
      }
      tags = [...counts.entries()].map(([tag, count]) => ({ tag, count }));
    } else {
      tags = (await api("/tags")).tags;
    }
    const box = $("tags");
    box.replaceChildren();
    for (const t of tags) {
      const b = h("button", {
        type: "button",
        class: state.filter.tag === t.tag ? "on" : "",
        text: `${t.tag} (${t.count})`,
        onclick: () => {
          state.filter.tag = state.filter.tag === t.tag ? "" : t.tag;
          loadTags();
          renderList();
        },
      });
      box.append(b);
    }
  } catch {}
}

async function loadStats() {
  if (state.staticMode) {
    $("stats").textContent = `${state.all.length} dossiers cached`;
    return;
  }
  try {
    const s = await api("/stats");
    $("stats").textContent = `${s.papers} dossiers · ${s.comments} transcripts · ${s.views} views`;
  } catch {
    $("stats").textContent = "";
  }
}

let searchTimer = 0;
$("q").addEventListener("input", (e) => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    state.filter.q = e.target.value.trim();
    renderList();
  }, 280);
});

$("sort-select")?.addEventListener("change", (e) => {
  state.filter.sort = e.target.value === "views" ? "views" : "new";
  renderList();
});

const tabs = ["pdf", "readme", "comments"];
function showTab(name) {
  for (const t of tabs) {
    $("tab-" + t).hidden = t !== name;
  }
  document.querySelectorAll(".tab").forEach((b) => b.classList.toggle("on", b.dataset.tab === name));
  if (name === "readme") loadReadme();
  if (name === "comments") loadComments();
}

async function openPaper(id) {
  let p;
  if (state.staticMode) {
    p = state.all.find((item) => Number(item.id) === Number(id));
    if (!p) return;
  } else {
    try {
      const raw = await api("/papers/" + id);
      p = enrichPapersWithLocalAssets([raw])[0];
    } catch (e) {
      // Fallback to local static paper if ID only exists in static showcase
      p = state.all.find((item) => Number(item.id) === Number(id));
      if (!p) {
        toast(explain(e), true);
        return;
      }
    }
  }
  state.current = p;
  state.replyTo = null;

  // Record 1 view per open (never called in a background loop)
  if (!state.staticMode) {
    api(`/papers/${p.id}/view`, { method: "POST" })
      .then((res) => {
        if (res && typeof res.views === "number") {
          p.views = res.views;
          updateModalClearance(p);
        }
      })
      .catch(() => {});
  }

  world.setPaused(true);
  updateModalClearance(p);
  $("p-title").textContent = p.title;
  $("p-abstract").textContent = p.abstract || "";
  $("p-tags").replaceChildren(...(p.tags || []).map((t) => h("span", { text: t })));

  const links = $("p-links");
  links.replaceChildren();
  for (const [label, url] of [
    ["GitHub Repo", p.repo_url],
    ["Video", p.video_url],
    ["Live Demo", p.demo_url],
  ]) {
    if (!url) continue;
    const a = safeLink(label, url);
    if (a) links.append(a);
  }

  const pdf = $("tab-pdf");
  pdf.replaceChildren();
  if (p.has_pdf) {
    pdf.append(h("iframe", { src: `/api/v1/papers/${p.id}/file`, title: "PDF: " + p.title }));
  } else if (p.pdf_url) {
    pdf.append(h("iframe", { src: p.pdf_url, title: "PDF: " + p.title }));
  } else {
    pdf.append(h("p", { class: "muted", text: "No PDF binary attached to this dossier yet (inspect Repository README tab)." }));
  }

  $("tab-readme").replaceChildren();
  $("c-list").replaceChildren();
  $("c-count").textContent = "";
  $("p-admin").hidden = state.me?.role !== "admin";
  $("c-form").hidden = !state.me;
  $("c-login").hidden = !!state.me || (!state.methods.github && !state.methods.password);
  $("modal").hidden = false;
  showTab("pdf");
}

function updateModalClearance(p) {
  const cl = clearanceLevel(p.views);
  const codeEl = $("p-code");
  const clEl = $("p-clearance");
  if (codeEl) codeEl.textContent = `DOSSIER // PB-0${p.id}`;
  if (clEl) {
    clEl.className = cl.code === "L3" ? "cl-badge cl-l3" : cl.code === "L2" ? "cl-badge cl-l2" : "cl-badge cl-l1";
    clEl.textContent = `${cl.label} (${p.views || 0} VIEWS)`;
  }
}

window.addEventListener("open-paper-dossier", (e) => {
  if (e.detail?.id) openPaper(e.detail.id);
});

function closePaper() {
  $("modal").hidden = true;
  $("tab-pdf").replaceChildren();
  state.current = null;
  clearReply();
  world.setPaused(false);
}

async function loadReadme() {
  const p = state.current;
  const box = $("tab-readme");
  if (!p || box.childElementCount) return;
  if (!p.repo_url) {
    box.append(h("p", { class: "muted", text: "No GitHub repository linked to this dossier." }));
    return;
  }
  if (state.staticMode) {
    box.append(
      h("p", {
        class: "muted",
        text: `API offline — open ${p.repo_url} directly to view repository README.`,
      })
    );
    return;
  }
  box.append(h("p", { class: "muted", text: "Fetching plain-text README via server-side GitHub proxy..." }));
  try {
    const r = await api(`/papers/${p.id}/readme`);
    box.replaceChildren(h("pre", { class: "readme", text: r.markdown }));
    if (r.truncated) box.append(h("p", { class: "muted", text: "(README truncated at server limit)" }));
  } catch (e) {
    box.replaceChildren(
      h("p", {
        class: "muted",
        text: e.status === 404 ? "Repository has no README." : "Could not fetch README from GitHub right now.",
      })
    );
  }
}

function fmtTime(iso) {
  const d = new Date(iso);
  return isNaN(d) ? "" : d.toLocaleString("en-US");
}

async function loadComments() {
  const p = state.current;
  if (!p) return;
  if (state.staticMode) {
    const ul = $("c-list");
    ul.replaceChildren(h("li", { class: "muted", text: "API offline — live transcript comments require the Go 1.26 backend." }));
    return;
  }
  try {
    const { comments } = await api(`/papers/${p.id}/comments`);
    if (state.current?.id !== p.id) return;
    $("c-count").textContent = comments.length ? `(${comments.length})` : "";
    const ul = $("c-list");
    ul.replaceChildren();
    if (!comments.length) ul.append(h("li", { class: "muted", text: "No intercepted transcripts yet." }));
    const roots = comments.filter((c) => !c.parent_id);
    for (const root of roots) {
      ul.append(commentRow(root, false));
      for (const r of comments.filter((c) => c.parent_id === root.id)) ul.append(commentRow(r, true));
    }
  } catch (e) {
    toast(explain(e), true);
  }
}

function commentRow(c, isReply) {
  const src = avatarSrc(c.avatar);
  const mine = state.me && state.me.user === c.author;
  const canDelete = state.me && (state.me.role === "admin" || mine);
  const bodyEl = h("p", { class: "body", text: c.body });
  const head = h("div", {}, h("b", { text: `[OP:${shortName(c.author)}]` }), h("time", { text: fmtTime(c.created_at) }));
  if (c.edited_at) head.append(h("em", { text: "(edited)" }));
  const main = h("div", {}, head, bodyEl);

  const actions = h("div", { class: "actions" });
  if (state.me && !isReply) actions.append(h("button", { class: "btn-ghost", type: "button", text: "Reply", onclick: () => setReply(c) }));
  if (mine) actions.append(h("button", { class: "btn-ghost", type: "button", text: "Edit", onclick: () => startEdit(c, main, bodyEl, actions) }));
  if (canDelete) actions.append(h("button", { class: "btn danger", type: "button", text: "Delete", onclick: () => removeComment(c.id) }));
  return h("li", { class: isReply ? "reply" : "" }, src ? h("img", { src, alt: "" }) : h("span"), main, actions);
}

function setReply(c) {
  state.replyTo = c;
  $("c-replying-to").textContent = "Replying to " + shortName(c.author);
  $("c-replying").hidden = false;
  $("c-body").focus();
}
function clearReply() {
  state.replyTo = null;
  $("c-replying").hidden = true;
}
$("c-replying-x").addEventListener("click", clearReply);

function startEdit(c, main, bodyEl, actions) {
  const ta = h("textarea", { maxlength: "1000", rows: "3" });
  ta.value = c.body;
  const save = h("button", { class: "btn primary", type: "button", text: "Save" });
  const cancel = h("button", { class: "btn-ghost", type: "button", text: "Cancel", onclick: loadComments });
  save.addEventListener("click", async () => {
    const body = ta.value.trim();
    if (!body) return;
    try {
      await api("/comments/" + c.id, { method: "PATCH", json: { body } });
      loadComments();
    } catch (err) {
      toast(explain(err), true);
    }
  });
  bodyEl.replaceWith(ta);
  main.append(h("div", { class: "edit-row" }, save, cancel));
  actions.hidden = true;
  ta.focus();
}

async function removeComment(id) {
  try {
    await api("/comments/" + id, { method: "DELETE" });
    if (state.replyTo?.id === id) clearReply();
    loadComments();
    loadPapers();
  } catch (e) {
    toast(explain(e), true);
  }
}

$("p-close").addEventListener("click", closePaper);
$("modal").addEventListener("click", (e) => e.target === $("modal") && closePaper());
document.querySelectorAll(".tab").forEach((b) => b.addEventListener("click", () => showTab(b.dataset.tab)));

$("c-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const body = $("c-body").value.trim();
  if (!body || !state.current) return;
  try {
    const payload = { body };
    if (state.replyTo) payload.parent_id = state.replyTo.id;
    await api(`/papers/${state.current.id}/comments`, { method: "POST", json: payload });
    $("c-body").value = "";
    clearReply();
    loadComments();
    loadPapers();
  } catch (err) {
    toast(explain(err), true);
  }
});

$("p-file").addEventListener("change", async (e) => {
  const f = e.target.files[0];
  e.target.value = "";
  if (!f || !state.current) return;
  const id = state.current.id;
  const form = new FormData();
  form.append("file", f);
  try {
    await api(`/papers/${id}/file`, { method: "POST", form });
    toast("PDF uploaded");
    await loadPapers();
    openPaper(id);
  } catch (err) {
    toast(err instanceof ApiError && err.status === 413 ? "File exceeds 20 MiB limit" : explain(err), true);
  }
});

$("p-delete").addEventListener("click", async () => {
  const p = state.current;
  if (!p || !confirm(`Delete dossier “${p.title}”? This cannot be undone.`)) return;
  try {
    await api("/papers/" + p.id, { method: "DELETE" });
    closePaper();
    await loadPapers();
    toast("Dossier deleted");
  } catch (err) {
    toast(explain(err), true);
  }
});

$("btn-new").addEventListener("click", () => {
  $("n-error").hidden = true;
  $("modal-new").hidden = false;
});
$("n-close").addEventListener("click", () => ($("modal-new").hidden = true));
$("new-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = new FormData(e.target);
  const body = {
    title: String(f.get("title")).trim(),
    abstract: String(f.get("abstract")).trim(),
    tags: String(f.get("tags"))
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean),
    repo_url: String(f.get("repo_url")).trim(),
    video_url: String(f.get("video_url")).trim(),
    demo_url: String(f.get("demo_url")).trim(),
  };
  try {
    const p = await api("/papers", { method: "POST", json: body });
    e.target.reset();
    $("modal-new").hidden = true;
    await loadPapers();
    toast("Dossier created. Open it to attach a PDF.");
    openPaper(p.id);
  } catch (err) {
    $("n-error").textContent = explain(err);
    $("n-error").hidden = false;
  }
});

$("btn-logout").addEventListener("click", async () => {
  session.clear();
  await loadMe();
  closePaper();
  toast("Signed out");
});
window.addEventListener("session-changed", async () => {
  await loadMe();
  toast("Session expired, please sign in again", true);
});

// =========================================================================
// 5. HD-2D ATMOSPHERE, RAIN, DIORAMA VIEW, ECO MODE & EASTER EGG
// =========================================================================
let currentMood = 0;

function syncMoodButton(idx) {
  currentMood = idx;
  if ($("btn-time")) {
    $("btn-time").textContent = MOOD_NAMES[idx] || "🌅 Golden Sunset";
  }
}

$("btn-time")?.addEventListener("click", () => {
  if (!world?.cycleTimeMode) return;
  const idx = world.cycleTimeMode();
  syncMoodButton(idx);
});

$("btn-rain")?.addEventListener("click", () => {
  if (!world?.setMood) return;
  const next = currentMood === 2 ? 0 : 2; // 2 = Cozy Lantern Rain, 0 = Golden Sunset
  const idx = world.setMood(next);
  syncMoodButton(idx);
  toast(idx === 2 ? "🌧️ Cozy Lantern Rain — watch the wet cobblestones & umbrella!" : "🌅 Returned to Golden Sunset");
});

$("btn-lowpower")?.addEventListener("click", () => {
  state.lowPower = !state.lowPower;
  document.body.classList.toggle("low-power", state.lowPower);
  $("btn-lowpower").setAttribute("aria-pressed", String(state.lowPower));
  $("btn-lowpower").textContent = state.lowPower ? "⚡ Eco: On" : "⚡ Eco";
  world?.setLowPower(state.lowPower);
  toast(state.lowPower ? "Eco mode enabled (animations paused)" : "Eco mode disabled");
});

function toggleScenicMode(force) {
  const isScenic = typeof force === "boolean" ? force : !document.body.classList.contains("scenic-mode");
  document.body.classList.toggle("scenic-mode", isScenic);
  const btn = $("btn-scenic");
  if (btn) {
    btn.textContent = isScenic ? "📋 Show Portfolio" : "🏡 Diorama";
  }
  if (isScenic) {
    toast("Admiring HD-2D Village Diorama — try switching 🌅 / 🌧️ Rain above! (Press Esc to return)");
  } else if (world?.isLevel2?.()) {
    world.setLevel2(false);
  }
}
$("btn-scenic")?.addEventListener("click", () => toggleScenicMode());

// Konami Code Easter Egg (Up Up Down Down Left Right Left Right B A) -> Level 2 Voxel World
const KONAMI = ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "b", "a"];
let konamiIdx = 0;
document.addEventListener("keydown", (e) => {
  // Toggle Red-Team Console with Ctrl+`
  if (e.ctrlKey && (e.key === "`" || e.code === "Backquote")) {
    e.preventDefault();
    toggleConsole();
    return;
  }
  if (e.key === "Escape") {
    if (!$("modal-login").hidden) $("modal-login").hidden = true;
    else if (!$("modal-new").hidden) $("modal-new").hidden = true;
    else if (!$("modal").hidden) closePaper();
    else if (!$("rt-console").hidden) toggleConsole(false);
    else if (document.body.classList.contains("scenic-mode")) toggleScenicMode(false);
    return;
  }

  const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (key === KONAMI[konamiIdx]) {
    konamiIdx++;
    if (konamiIdx === KONAMI.length) {
      konamiIdx = 0;
      activateLevel2EasterEgg("Konami Code");
    }
  } else {
    konamiIdx = key === KONAMI[0] ? 1 : 0;
  }
});

function activateLevel2EasterEgg(source = "command") {
  const active = world?.setLevel2(true);
  toggleScenicMode(true);
  toast(`🏡 Close-Up Cinematic Diorama Tour unlocked via ${source}! (Press Esc to exit)`);
  logConsoleLine(`[DIORAMA] Close-up cinematic camera tour activated (${source}). Press Esc to return.`, "ok");
  return active;
}

// =========================================================================
// 6. RED-TEAM SECURITY CONSOLE & LIVE ATTACK SIMULATIONS
// =========================================================================
const ALL_COMMANDS = [
  "help",
  "intro",
  "weather sunset",
  "weather night",
  "weather rain",
  "weather morning",
  "whoami",
  "status",
  "stats",
  "tags",
  "ls",
  "ls --sort views",
  "ls --sort new",
  "search ",
  "cat 1",
  "readme 1",
  "open 1",
  "login",
  "logout",
  "clear",
  "attack no-token",
  "attack forged-jwt",
  "attack privilege",
  "attack flood",
  "attack replay-view",
  "attack xss",
  "sudo",
  "warp world",
];

const cmdHistory = [];
let historyIdx = -1;
let pendingConfirmation = null; // "flood" when waiting for y/N
let floodCooldownUntil = 0;
let replayCooldownUntil = 0;
let demoRunning = false;

function toggleConsole(force) {
  const box = $("rt-console");
  if (!box) return;
  const open = typeof force === "boolean" ? force : box.hidden;
  box.hidden = !open;
  $("btn-console")?.setAttribute("aria-expanded", String(open));
  if (open) {
    if ($("rt-output").childElementCount === 0) {
      printWelcomeBanner();
    }
    $("rt-input")?.focus();
  }
}

$("btn-console")?.addEventListener("click", () => toggleConsole());
$("hero-btn-console")?.addEventListener("click", () => toggleConsole(true));
$("rt-close")?.addEventListener("click", () => toggleConsole(false));
$("rt-clear")?.addEventListener("click", () => {
  $("rt-output").replaceChildren();
  $("rt-xss-sandbox").hidden = true;
});
$("rt-xss-close")?.addEventListener("click", () => {
  $("rt-xss-sandbox").hidden = true;
});

function logConsoleLine(text, variant = "") {
  const out = $("rt-output");
  if (!out) return null;
  const cls = "rt-line" + (variant ? ` rt-line-${variant}` : "");
  const line = h("div", { class: cls, text });
  out.append(line);
  out.scrollTop = out.scrollHeight;
  return line;
}

function logDefenceBox(title, detail) {
  const out = $("rt-output");
  if (!out) return;
  const box = h(
    "div",
    { class: "rt-defence-box" },
    h("span", { class: "rt-defence-title", text: `🛡️ DEFENCE // ${title}` }),
    h("div", { class: "rt-defence-body", text: detail })
  );
  out.append(box);
  out.scrollTop = out.scrollHeight;
}

function printHttpExchange(probe, reqHeadersText = "") {
  logConsoleLine(`>>> REQUEST:  ${probe.method} ${probe.path}${reqHeadersText ? "  " + reqHeadersText : ""}`, "muted");
  const hdrs = [];
  if (probe.reason) hdrs.push(`X-Auth-Reason: ${probe.reason}`);
  if (probe.retryAfter) hdrs.push(`Retry-After: ${probe.retryAfter}`);
  if (probe.requestId) hdrs.push(`X-Request-Id: ${probe.requestId}`);
  const hdrStr = hdrs.length ? ` | Headers: { ${hdrs.join(", ")} }` : "";
  const bodyStr = probe.data ? ` | Body: ${JSON.stringify(probe.data)}` : "";
  const variant = probe.status >= 200 && probe.status < 300 ? "ok" : probe.status === 409 ? "warn" : "err";
  logConsoleLine(`<<< RESPONSE: HTTP ${probe.status} (${probe.durationMs}ms)${hdrStr}${bodyStr}`, variant);
}

function printWelcomeBanner() {
  logConsoleLine(
    "PAPER BLOCKS RED-TEAM CONSOLE v1.0 // Live DevSecOps API Verification\n" +
      "Type 'help' for all commands, click any preset chip above, or press '▶ Run Demo Script'.",
    "ok"
  );
}

async function execCommand(rawInput) {
  const line = rawInput.trim();
  if (!line) return;

  logConsoleLine(`redteam@paper-blocks:~$ ${line}`, "cmd");

  // Handle y/N confirmation for `attack flood`
  if (pendingConfirmation === "flood") {
    pendingConfirmation = null;
    if (line.toLowerCase() === "y" || line.toLowerCase() === "yes") {
      await runAttackFlood();
      return;
    }
    logConsoleLine("Cancelled 'attack flood'. No requests sent.", "muted");
    return;
  }

  const parts = line.split(/\s+/);
  const cmd = parts[0].toLowerCase();
  const arg1 = parts[1] || "";

  switch (cmd) {
    case "help":
      logConsoleLine(
        "AVAILABLE COMMANDS:\n" +
          "  Mood     : weather <sunset | night | rain | morning> | warp world | intro\n" +
          "  Info     : help | whoami (GET /me) | status (GET /status) | stats (GET /stats) | tags (GET /tags)\n" +
          "  Browse   : ls [--tag <t>] [--sort new|views] | search <q> | cat <id> | readme <id> | open <id>\n" +
          "  Session  : login | logout | clear\n" +
          "  Attacks  : attack no-token     (403 X-Auth-Reason: no_token)\n" +
          "             attack forged-jwt   (403 X-Auth-Reason: bad_token)\n" +
          "             attack privilege    (403 X-Auth-Reason: role — requires logged-in 'user')\n" +
          "             attack flood        (409 Retry-After — 12x GET /status, asks y/N, 60s cooldown)\n" +
          "             attack replay-view  (409 Retry-After — 7x POST /papers/:id/view, 60s cooldown)\n" +
          "             attack xss          (Inert DOM textContent + CSP sandbox verification)"
      );
      break;

    case "weather": {
      const m = arg1.toLowerCase();
      const map = { sunset: 0, night: 1, rain: 2, morning: 3 };
      const idx = m in map ? map[m] : (currentMood + 1) % 4;
      world?.setMood?.(idx);
      syncMoodButton(idx);
      logConsoleLine(`HD-2D Diorama atmosphere switched to: ${MOOD_NAMES[idx]}`, "ok");
      break;
    }

    case "clear":
      $("rt-output").replaceChildren();
      $("rt-xss-sandbox").hidden = true;
      break;

    case "whoami": {
      try {
        const res = await apiProbe("/me");
        printHttpExchange(res, session.get() ? "[Authorization: Bearer <redacted>]" : "[No Authorization Header]");
        if (res.status === 403) {
          logConsoleLine(
            "STATUS: 403 Denied by Design (not a bug). Without a valid JWT token, GET /api/v1/me is blocked by the authenticate() middleware.",
            "warn"
          );
        } else if (res.ok && res.data) {
          logConsoleLine(`Authenticated operator: ${res.data.user} (role: ${res.data.role})`, "ok");
        }
      } catch {
        logConsoleLine("API server unreachable (offline mode).", "err");
      }
      break;
    }

    case "status": {
      try {
        const res = await apiProbe("/status");
        printHttpExchange(res);
      } catch {
        logConsoleLine("API server unreachable (offline mode).", "err");
      }
      break;
    }

    case "stats": {
      try {
        const res = await apiProbe("/stats");
        printHttpExchange(res);
      } catch {
        logConsoleLine("API server unreachable (offline mode).", "err");
      }
      break;
    }

    case "tags": {
      try {
        const res = await apiProbe("/tags");
        printHttpExchange(res);
      } catch {
        logConsoleLine("API server unreachable (offline mode).", "err");
      }
      break;
    }

    case "ls": {
      const qs = new URLSearchParams();
      for (let i = 1; i < parts.length; i++) {
        if (parts[i] === "--tag" && parts[i + 1]) {
          qs.set("tag", parts[++i]);
        } else if (parts[i] === "--sort" && parts[i + 1]) {
          qs.set("sort", parts[++i]);
        }
      }
      const queryPath = "/papers" + (qs.toString() ? "?" + qs.toString() : "");
      try {
        const res = await apiProbe(queryPath);
        printHttpExchange(res);
        const list = (res.data && res.data.papers) || [];
        for (const p of list) {
          const cl = clearanceLevel(p.views);
          logConsoleLine(`  [PB-0${p.id}] [${cl.code} | ${p.views} views] ${p.title} (${(p.tags || []).join(", ")})`);
        }
      } catch {
        const list = sortAndFilterLocal(state.all, {
          q: "",
          tag: qs.get("tag") || "",
          sort: qs.get("sort") || "new",
        });
        logConsoleLine(`(Offline cache) Showing ${list.length} dossiers:`, "warn");
        for (const p of list) {
          const cl = clearanceLevel(p.views);
          logConsoleLine(`  [PB-0${p.id}] [${cl.code} | ${p.views} views] ${p.title}`);
        }
      }
      break;
    }

    case "search": {
      const q = parts.slice(1).join(" ").trim();
      if (!q) {
        logConsoleLine("Usage: search <keyword>", "warn");
        break;
      }
      try {
        const res = await apiProbe("/papers?" + new URLSearchParams({ q }));
        printHttpExchange(res);
        const list = (res.data && res.data.papers) || [];
        for (const p of list) {
          logConsoleLine(`  [PB-0${p.id}] (${p.views} views) ${p.title}`);
        }
      } catch {
        const list = sortAndFilterLocal(state.all, { q, tag: "", sort: "new" });
        logConsoleLine(`(Offline cache) ${list.length} matches for '${q}':`, "warn");
        for (const p of list) logConsoleLine(`  [PB-0${p.id}] ${p.title}`);
      }
      break;
    }

    case "cat": {
      const id = Number(arg1);
      if (!id) {
        logConsoleLine("Usage: cat <id>", "warn");
        break;
      }
      try {
        const res = await apiProbe(`/papers/${id}`);
        printHttpExchange(res);
        if (res.ok && res.data) {
          const p = res.data;
          const cl = clearanceLevel(p.views);
          logConsoleLine(
            `DOSSIER PB-0${p.id} // ${cl.label}\nTitle   : ${p.title}\nViews   : ${p.views} | Comments: ${p.comment_count}\nTags    : ${(p.tags || []).join(", ")}\nAbstract: ${p.abstract || "(none)"}`
          );
        }
      } catch {
        const p = state.all.find((x) => Number(x.id) === id);
        if (p) {
          logConsoleLine(`(Offline cache) PB-0${p.id}: ${p.title}\n${p.abstract}`);
        } else {
          logConsoleLine(`Dossier #${id} not found.`, "err");
        }
      }
      break;
    }

    case "readme": {
      const id = Number(arg1);
      if (!id) {
        logConsoleLine("Usage: readme <id>", "warn");
        break;
      }
      try {
        const res = await apiProbe(`/papers/${id}/readme`);
        printHttpExchange(res);
        if (res.ok && res.data) {
          logConsoleLine(res.data.markdown || "(empty README)");
        }
      } catch {
        logConsoleLine("README endpoint requires live API connection.", "warn");
      }
      break;
    }

    case "open": {
      const id = Number(arg1);
      if (!id) {
        logConsoleLine("Usage: open <id>", "warn");
        break;
      }
      logConsoleLine(`Opening dossier panel for PB-0${id}...`, "ok");
      openPaper(id);
      break;
    }

    case "login":
      logConsoleLine(
        `Available auth methods from GET /auth/methods: password=${state.methods.password}, github=${state.methods.github}`,
        "ok"
      );
      openLoginModal();
      break;

    case "logout":
      session.clear();
      await loadMe();
      logConsoleLine("Session cleared from sessionStorage.", "ok");
      break;

    case "intro":
      logConsoleLine("Replaying 3D voxel convergence intro...", "ok");
      triggerIntro();
      break;

    case "sudo":
    case "warp":
      activateLevel2EasterEgg(line);
      break;

    case "attack":
      await handleAttackCommand(arg1.toLowerCase(), parts.slice(2));
      break;

    default:
      logConsoleLine(`Unknown command '${cmd}'. Type 'help' for the command list.`, "warn");
      break;
  }
}

async function handleAttackCommand(sub, extraArgs = []) {
  switch (sub) {
    case "no-token": {
      logConsoleLine("[ATTACK SIMULATION 1/6] Probing protected endpoint GET /api/v1/me without Authorization header...", "warn");
      try {
        const res = await apiProbe("/me", { omitAuth: true });
        printHttpExchange(res, "[Authorization: <omitted>]");
        logDefenceBox(
          "JWT Authentication Middleware (app/api/internal/server/auth.go: authenticate())",
          "Every route in the 'authed' group checks for a 'Bearer <token>' header. Missing credentials immediately return HTTP 403 Forbidden with body {\"error\":\"forbidden\",\"reason\":\"no_token\"} and header X-Auth-Reason: no_token."
        );
      } catch {
        logConsoleLine("Live API offline — start the backend stack (docker compose up) to run live HTTP probes.", "err");
      }
      break;
    }

    case "forged-jwt": {
      const fakeJwt = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJyZWR0ZWFtIiwicm9sZSI6ImFkbWluIn0.forged_hmac_signature_000";
      logConsoleLine("[ATTACK SIMULATION 2/6] Sending forged admin JWT with invalid HMAC-SHA256 signature to GET /api/v1/me...", "warn");
      try {
        const res = await apiProbe("/me", { tokenOverride: fakeJwt });
        printHttpExchange(res, `[Authorization: Bearer ${fakeJwt.slice(0, 36)}...forged]`);
        logDefenceBox(
          "HMAC-SHA256 Signature & Algorithm Verification (app/api/internal/server/auth.go: parse())",
          "The server verifies the JWT using jwt.WithValidMethods([]string{\"HS256\"}) against the 256-bit server secret. Tampered payloads or forged signatures are rejected with HTTP 403 Forbidden and X-Auth-Reason: bad_token."
        );
      } catch {
        logConsoleLine("Live API offline — start the backend stack to run live HTTP probes.", "err");
      }
      break;
    }

    case "privilege": {
      logConsoleLine("[ATTACK SIMULATION 3/6] Attempting horizontal/vertical privilege escalation: POST /api/v1/papers...", "warn");
      if (!state.me || !session.get()) {
        logConsoleLine(
          "PRECONDITION REQUIRED: You are currently unauthenticated (a call right now would fail at authenticate() with 'no_token' rather than reaching the 'role' check).\n" +
            "-> Run 'login' (or click 'Password Login' in the top bar) and sign in as the non-admin 'user' account, then run 'attack privilege' again.",
          "warn"
        );
        break;
      }
      if (state.me.role === "admin") {
        logConsoleLine(
          "REFUSED BY SAFETY GUARD: You are currently logged in as 'admin'. Running POST /api/v1/papers as admin would succeed (201) and write data to SQLite.\n" +
            "-> Sign out ('logout') and log in as non-admin 'user' to verify the 403 role enforcement.",
          "warn"
        );
        break;
      }
      try {
        // The requireRole("admin") middleware runs BEFORE createPaper(), so it rejects with 403 before reading body or touching SQLite.
        const res = await apiProbe("/papers", {
          method: "POST",
          json: { title: "redteam-privilege-probe-never-written" },
        });
        printHttpExchange(res, `[Authorization: Bearer <role=${state.me.role}>]`);
        logDefenceBox(
          "RBAC Role Enforcement Middleware (app/api/internal/server/auth.go: requireRole(\"admin\"))",
          "The admin route group wraps POST/DELETE /papers with requireRole(\"admin\"). When a valid JWT carries role=\"user\", the middleware aborts the request chain before the handler executes and returns HTTP 403 Forbidden (X-Auth-Reason: role)."
        );
      } catch {
        logConsoleLine("Live API offline — start the backend stack to run live HTTP probes.", "err");
      }
      break;
    }

    case "flood": {
      const now = Date.now();
      if (now < floodCooldownUntil) {
        const rem = Math.ceil((floodCooldownUntil - now) / 1000);
        logConsoleLine(
          `COOLDOWN ACTIVE: Please wait ${rem}s before running 'attack flood' again (per-IP rate limit window is 60s).`,
          "warn"
        );
        break;
      }
      if (extraArgs[0] === "--yes" || extraArgs[0] === "-y") {
        await runAttackFlood();
        break;
      }
      pendingConfirmation = "flood";
      logConsoleLine(
        "CONFIRMATION REQUIRED: 'attack flood' will send 12 sequential GET /api/v1/status requests.\n" +
          "NOTE: This consumes your own visitor IP's 10 req/min budget on /status for the next 60 seconds.\n" +
          "Proceed? Type 'y' to fire or 'n' to cancel:",
        "warn"
      );
      break;
    }

    case "replay-view": {
      const now = Date.now();
      if (now < replayCooldownUntil) {
        const rem = Math.ceil((replayCooldownUntil - now) / 1000);
        logConsoleLine(
          `COOLDOWN ACTIVE: Please wait ${rem}s before running 'attack replay-view' again (60s per-IP window).`,
          "warn"
        );
        break;
      }
      const targetId = Number(extraArgs[0]) || (state.all[0] && state.all[0].id) || 1;
      await runAttackReplayView(targetId);
      break;
    }

    case "xss": {
      const payload = "<img src=x onerror=alert(1)><script>fetch('/exfil?jwt='+sessionStorage.getItem('pb_session'))</script>";
      logConsoleLine("[ATTACK SIMULATION 6/6] Testing stored/reflected XSS payload in local inert sandbox (no network write)...", "warn");
      logConsoleLine(`Payload: ${payload}`, "muted");
      const sandbox = $("rt-xss-sandbox");
      const renderBox = $("rt-xss-render");
      if (sandbox && renderBox) {
        renderBox.textContent = payload;
        sandbox.hidden = false;
      }
      logDefenceBox(
        "Strict textContent DOM Policy + Content-Security-Policy (app/web/app.js & nginx.conf)",
        "1. Every dynamic string (comments, README, titles, search queries) is inserted via Node.textContent / document.createElement, so angle brackets are treated as literal characters, never parsed as HTML nodes.\n" +
          "2. Even if an injection sink existed, the HTTP Content-Security-Policy header (default-src 'self'; script-src 'self' without 'unsafe-inline' or 'unsafe-eval') blocks inline event handlers and inline <script> execution."
      );
      break;
    }

    default:
      logConsoleLine(
        "Usage: attack <no-token | forged-jwt | privilege | flood | replay-view | xss>",
        "warn"
      );
      break;
  }
}

async function runAttackFlood() {
  floodCooldownUntil = Date.now() + 60000;
  logConsoleLine(
    "[ATTACK SIMULATION 4/6] Firing 12 sequential GET /api/v1/status requests (throttles only your own visitor IP)...",
    "warn"
  );
  const gaugeLine = logConsoleLine("Progress: [░░░░░░░░░░░░] 0/12", "cmd");
  let okCount = 0;
  let throttledRes = null;

  for (let i = 1; i <= 12; i++) {
    try {
      const res = await apiProbe("/status");
      const bars = "█".repeat(i) + "░".repeat(12 - i);
      if (gaugeLine) {
        gaugeLine.textContent = `Progress: [${bars}] ${i}/12  → Last: HTTP ${res.status}${
          res.retryAfter ? ` (Retry-After: ${res.retryAfter}s)` : ""
        }`;
      }
      if (res.status === 200) okCount++;
      if (res.status === 409 && !throttledRes) {
        throttledRes = res;
      }
    } catch {
      logConsoleLine("Live API offline — aborting flood probe.", "err");
      return;
    }
  }

  if (throttledRes) {
    printHttpExchange(throttledRes);
  }
  logConsoleLine(
    `Summary: ${okCount} requests succeeded (200 OK), remaining ${12 - okCount} rejected with HTTP 409 Conflict (Retry-After: ${
      throttledRes?.retryAfter || "60"
    }s). Client cooldown set for 60s.`,
    throttledRes ? "warn" : "ok"
  );
  logDefenceBox(
    "Fixed-Window Per-IP Rate Limiter: 10 req/min/IP (app/api/internal/server/ratelimit.go)",
    "GET /api/v1/status is guarded by s.rateLimit(s.statusLim) with a limit of 10 requests per 60-second window per client IP. Request #11+ within the window is rejected with HTTP 409 Conflict and a Retry-After header specifying the remaining seconds."
  );
}

async function runAttackReplayView(paperId) {
  replayCooldownUntil = Date.now() + 60000;
  logConsoleLine(
    `[ATTACK SIMULATION 5/6] Firing 7 sequential POST /api/v1/papers/${paperId}/view requests to inflate view counter...`,
    "warn"
  );
  const gaugeLine = logConsoleLine("Progress: [░░░░░░░] 0/7", "cmd");
  let okCount = 0;
  let throttledRes = null;

  for (let i = 1; i <= 7; i++) {
    try {
      const res = await apiProbe(`/papers/${paperId}/view`, { method: "POST" });
      const bars = "█".repeat(i) + "░".repeat(7 - i);
      if (gaugeLine) {
        gaugeLine.textContent = `Progress: [${bars}] ${i}/7  → Last: HTTP ${res.status}${
          res.retryAfter ? ` (Retry-After: ${res.retryAfter}s)` : ""
        }`;
      }
      if (res.status === 200) okCount++;
      if (res.status === 409 && !throttledRes) {
        throttledRes = res;
      }
    } catch {
      logConsoleLine("Live API offline — aborting view replay probe.", "err");
      return;
    }
  }

  if (throttledRes) {
    printHttpExchange(throttledRes);
  }
  logConsoleLine(
    `Summary: ${okCount} view increments accepted (200 OK), requests after #5 blocked with HTTP 409 Conflict (Retry-After: ${
      throttledRes?.retryAfter || "60"
    }s).`,
    throttledRes ? "warn" : "ok"
  );
  logDefenceBox(
    "Composite-Key Rate Limiter: 5 req/min per (IP, Paper) (app/api/internal/server/server.go)",
    "POST /api/v1/papers/:id/view normalizes the paper ID (preventing memory-exhaustion via random path strings) and keys the limiter by ClientIP + '/' + paperID. Any attempt to spam views beyond 5/min returns HTTP 409 Conflict with Retry-After."
  );
}

// Form submission, Tab autocomplete & Up/Down history
$("rt-form")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const inp = $("rt-input");
  const val = inp.value.trim();
  if (!val) return;
  inp.value = "";
  cmdHistory.push(val);
  historyIdx = cmdHistory.length;
  await execCommand(val);
});

$("rt-input")?.addEventListener("keydown", (e) => {
  const inp = e.target;
  if (e.key === "Tab") {
    e.preventDefault();
    const cur = inp.value.trimStart();
    if (!cur) return;
    const match = ALL_COMMANDS.find((c) => c.startsWith(cur.toLowerCase()));
    if (match) inp.value = match;
  } else if (e.key === "ArrowUp") {
    if (cmdHistory.length === 0) return;
    e.preventDefault();
    historyIdx = Math.max(0, historyIdx - 1);
    inp.value = cmdHistory[historyIdx] || "";
  } else if (e.key === "ArrowDown") {
    if (cmdHistory.length === 0) return;
    e.preventDefault();
    historyIdx = Math.min(cmdHistory.length, historyIdx + 1);
    inp.value = cmdHistory[historyIdx] || "";
  }
});

// Preset command chips
document.querySelectorAll(".rt-chip").forEach((btn) => {
  btn.addEventListener("click", async () => {
    const cmd = btn.dataset.cmd;
    if (!cmd) return;
    cmdHistory.push(cmd);
    historyIdx = cmdHistory.length;
    await execCommand(cmd);
  });
});

// Automated Demo Script button for first-time visitors
$("rt-demo")?.addEventListener("click", async () => {
  if (demoRunning) return;
  demoRunning = true;
  const demoCmds = ["whoami", "status", "ls --sort views", "attack no-token", "attack forged-jwt", "attack xss"];
  logConsoleLine("=== STARTING AUTOMATED RED-TEAM DEMO WALKTHROUGH ===", "ok");
  for (const c of demoCmds) {
    $("rt-input").value = c;
    await new Promise((r) => setTimeout(r, 420));
    $("rt-input").value = "";
    await execCommand(c);
    await new Promise((r) => setTimeout(r, 650));
  }
  logConsoleLine("=== DEMO WALKTHROUGH COMPLETE — Try 'attack flood', 'attack replay-view', or 'login' ===", "ok");
  demoRunning = false;
});

// Activity / Competition / Vlog Filter Pills
document.querySelectorAll(".f-pill").forEach((btn) => {
  btn.addEventListener("click", () => {
    const filter = btn.dataset.media;
    document.querySelectorAll(".f-pill").forEach((b) => b.classList.toggle("on", b === btn));
    document.querySelectorAll("#activities [data-category]").forEach((card) => {
      card.hidden = filter !== "all" && card.dataset.category !== filter;
    });
  });
});

function setupScrollAnimations() {
  const sections = document.querySelectorAll(".frosted-section");
  const navLinks = document.querySelectorAll(".nav-links a");

  if ("IntersectionObserver" in window) {
    const revealObs = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add("visible");
          }
        }
      },
      { threshold: 0.05 }
    );
    sections.forEach((s) => revealObs.observe(s));

    const spyObs = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const id = "#" + entry.target.id;
            navLinks.forEach((a) => a.classList.toggle("active", a.getAttribute("href") === id));
          }
        }
      },
      { rootMargin: "-25% 0px -55% 0px" }
    );
    sections.forEach((s) => spyObs.observe(s));
  } else {
    sections.forEach((s) => s.classList.add("visible"));
  }
}

// =========================================================================
// 7. BOOTSTRAP
// =========================================================================
function triggerIntro() {
  playIntro({
    overlayEl: $("intro-overlay"),
    canvasEl: $("intro-canvas"),
    skipBtnEl: $("intro-skip"),
  }).catch(() => {
    const ov = $("intro-overlay");
    if (ov) ov.hidden = true;
  });
}

async function boot() {
  // Launch 3D grass-block drop & 360° block convergence intro immediately,
  // yielding one frame so the intro paints instantly before compiling background diorama shaders.
  triggerIntro();
  setupScrollAnimations();
  document.querySelectorAll(".scramble-target").forEach((el) => scrambleText(el));
  await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 30)));

  try {
    world = createWorld($("world"), {
      onSelectPaper: (id) => openPaper(id),
    });
  } catch (e) {
    console.error(e);
    world = {
      setPapers() {},
      setPaused() {},
      setLowPower() {},
      setLevel2() { return false; },
      isLevel2() { return false; },
    };
  }

  const login = consumeLoginFragment();
  if (login?.error) toast("GitHub sign-in failed: " + login.error, true);

  try {
    state.methods = await api("/auth/methods");
  } catch {
    state.methods = { github: false, password: false };
  }
  await loadMe();
  if (login?.loggedIn && state.me) toast("Welcome " + shortName(state.me.user));

  // Fetch /status exactly once on load (never polled)
  api("/status")
    .then((s) => {
      $("version").textContent = "v" + s.version;
      $("version").hidden = false;
    })
    .catch(() => {});

  try {
    await loadPapers();
  } catch (e) {
    toast(explain(e), true);
  }
}
boot();
