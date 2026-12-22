import { createRuntime, createScriptedInference, createOpenAICompatibleInference } from "./runtime/agent-runtime.js";
import { parseProfile, createSiteActions, extractPdfText } from "./runtime/site-actions.js";

const $ = (sel) => document.querySelector(sel);
const site = createSiteActions({});
const K = site.keys;
const readLS = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || "null") ?? d; } catch { return d; } };
const writeLS = (k, v) => localStorage.setItem(k, JSON.stringify(v));
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

let profile = readLS(K.profile, null);
let settings = readLS(K.settings, { baseUrl: "https://api.openai.com/v1", model: "gpt-4o-mini", key: "" });
let running = false;

const SAMPLE_CV = `Sohail Siraj Mulla
sohailmulla901@gmail.com · Mumbra, Thane, Maharashtra, India
linkedin.com/in/sohail-mulla-013733239 · github.com/SohailMulla · sohailmulla-portfolio.vercel.app

SUMMARY
Computer Science and Engineering student (B.E. in IoT, Cybersecurity and Blockchain, expected June 2027) building web applications in React.js, Next.js, MongoDB and Supabase, a Flutter and Firebase mobile app, and ESP32/RFID IoT systems. Brings customer-facing experience from IDFC FIRST Bank, strong communication and problem-solving skills. Looking for a software developer or web developer role.

PROJECTS
QRGrow (qrgrow.in) — AI-powered Google review platform for shop owners, built with React.js, Next.js, MongoDB and Supabase; customers scan a QR code and get multi-language review suggestions, and owners add social links to lift their Google Search and Maps presence.
FoneZone — ERP and repair tracking system in React.js, Next.js, MongoDB and Supabase, with role-based dashboards for customers tracking live repair status, admin managing repairs and technicians posting job updates.
Raise Your Issue — campus issue reporting app with a React and Vite front end and a Node.js and Express API on MongoDB; students upload a photo and tag the faculty or staff member responsible.
RFID Attendance Management System — ESP32 and RFID campus attendance: students tap a card and attendance is recorded automatically.
Expense Tracker — Flutter and Firebase mobile app that records and reviews daily expenses.
Portfolio — personal site in Next.js, TypeScript and Three.js at sohailmulla-portfolio.vercel.app.

TECHNICAL SKILLS
Languages: Python, JavaScript, C, Java, HTML5, CSS3
Web and databases: React.js, Next.js, Node.js, Express, MongoDB, Supabase, Firebase, REST APIs, responsive design
Tools: Git, GitHub, Docker, VS Code, Android Studio
IoT and embedded: ESP32, RFID, SPI/UART, PCB design (KiCad)
Cloud and mobile: NumPy, Pandas, Scikit-learn, AWS and Google Cloud fundamentals, Flutter, Kotlin basics
Security: network security fundamentals, blockchain technology

EXPERIENCE
Mobile Loan Sales Officer (FOS), IDFC FIRST Bank — Sep 2026 to Dec 2026
Sold mobile loan products, explained loan terms and documents, guided customers through the application process, and kept accurate sales records while coordinating with internal bank teams.
Web Development Intern, Ihaan Technologies — Jun 2023 to Jul 2023
Built and maintained web pages with HTML, CSS and JavaScript, implemented responsive UI with the team and worked with Git version control.

EDUCATION
B.E. in Computer Science and Engineering (IoT, Cybersecurity and Blockchain), Lokmanya Tilak College of Engineering, University of Mumbai — 2024 to 2027 (expected)
Diploma in Computer Engineering, A.R. Kalsekar Polytechnic (Anjuman-I-Islam), Panvel, MSBTE — 2021 to 2023`;

function inferenceBadge() {
  const el = $("#inference-badge");
  el.textContent = settings.key ? `BYOK · ${settings.model}` : "scripted planner";
}

function renderCvStats() {
  const box = $("#cv-stats");
  if (!profile) { box.innerHTML = ""; return; }
  const s = profile.stats || {};
  box.innerHTML = `<b>${esc(profile.name || "CV parsed")}</b> · ${s.skills || 0} skills · ${s.projects || 0} project lines`;
}

function setNode(agent, state) {
  const node = document.querySelector(`.node[data-agent="${agent}"]`);
  if (node) node.dataset.state = state;
}

function setEdge(from, to, active) {
  const edge = document.querySelector(`.link[data-edge="${from}-${to}"]`);
  if (edge) edge.dataset.active = active ? "true" : "false";
}

function log(html) {
  const box = $("#log");
  const line = document.createElement("div");
  line.className = "line";
  line.innerHTML = html;
  box.appendChild(line);
  box.scrollTop = box.scrollHeight;
  const status = $("#trace-status");
  if (status) status.textContent = line.textContent.replace(/\s+/g, " ").trim().slice(0, 96);
}

function resetRun() {
  document.querySelectorAll(".node").forEach((n) => { n.dataset.state = ""; });
  document.querySelectorAll(".link").forEach((l) => { l.dataset.active = "false"; });
  $("#log").innerHTML = "";
  $("#trace-status").textContent = "running…";
  $("#next-panel").hidden = true;
  $("#shortlist").innerHTML = `<p class="empty">Scoring runs once the Searcher brings openings back.</p>`;
  $("#draft").innerHTML = `<p class="empty">A draft appears once the Writer agent has a scored opening.</p>`;
  $("#openings").innerHTML = `<p class="empty">Searching…</p>`;
}

function renderOpenings(jobs, meta) {
  $("#openings-meta").textContent = meta;
  $("#openings").innerHTML = jobs.map((j) => `
    <div class="job">
      <div class="job-top"><h3>${esc(j.title)}</h3><span class="source">${esc(j.source || "")}</span></div>
      <div class="meta">${esc(j.company)} · ${esc(j.location || "location not given")}${j.salary ? " · " + esc(j.salary) : ""}${j.url ? ` · <a href="${esc(j.url)}" target="_blank" rel="noreferrer">open listing</a>` : ""}</div>
    </div>`).join("");
}

function planBlock(plan) {
  const steps = plan.steps.map((s) => `
    <li>
      <div class="plan-req"><b>${esc(s.requirement)}</b><span>${s.after}% after this</span></div>
      <p class="plan-action">${esc(s.action)}</p>
    </li>`).join("");
  const short = plan.reachable
    ? ""
    : ` Closing these takes you to ${plan.best}%; the rest are experience requirements a project cannot add.`;
  return `<div class="plan">
    <p class="plan-title">What would take you to ${plan.goal}%</p>
    <ol class="plan-list">${steps}</ol>
    <p class="plan-note">Computed from this posting's own requirements and weights, not a prediction of getting hired.${short}</p>
  </div>`;
}

function renderShortlist(ranked) {
  if (!ranked || !ranked.length) { $("#shortlist").innerHTML = `<p class="empty">No scored openings.</p>`; return; }
  $("#shortlist").innerHTML = ranked.map((j) => {
    const evidence = j.matched.slice(0, 4).map((m) => `<li>
      <span class="k">${esc(m.requirement)}</span>
      <span class="q">
        <span class="receipt"><span class="side">CV</span>${esc(String(m.evidence).slice(0, 130))}</span>
        ${m.posting ? `<span class="receipt posting"><span class="side">Posting</span>${esc(String(m.posting).slice(0, 160))}</span>` : ""}
      </span>
    </li>`).join("");
    const gaps = j.missing.length ? j.missing.map((m) => `<span class="chip">${esc(m)}</span>`).join("") : `<span class="chip ok">no gaps found</span>`;
    const stack = (j.stack || []).length ? `<span class="stack">${j.stack.map(esc).join(" · ")}</span>` : "";
    const enough = j.enoughDetail !== false;
    const coverage = enough
      ? `<div class="cov"><span class="cov-rule"><i style="width:${Math.max(4, Math.min(100, j.score))}%"></i></span><span class="cov-num">${j.score}%</span></div>`
      : `<div class="cov"><span class="cov-num">—</span></div>`;
    const meta = enough
      ? `<div class="fit-meta"><b>${j.evidenced} of ${j.total}</b> requirements evidenced from your CV · ${j.total - j.evidenced} named gap${j.total - j.evidenced === 1 ? "" : "s"}${stack}</div>`
      : `<div class="fit-meta">This posting states only ${j.total} requirement${j.total === 1 ? "" : "s"}, so no coverage is claimed. Read it yourself.${stack}</div>`;
    return `<div class="fit">
      <div class="fit-top"><h3>${esc(j.title)} <span class="company">${esc(j.company)}</span></h3>${coverage}</div>
      ${meta}
      <ul class="evidence">${evidence || `<li><span class="q">no matching CV line found</span></li>`}</ul>
      <div class="gaps">${gaps}</div>
      ${j.plan ? planBlock(j.plan) : ""}
      ${!j.plan && j.missing && j.missing.length && j.learnableGaps === 0
        ? `<p class="plan-note alone">None of this posting's remaining gaps can be closed by building something: they are experience requirements.</p>`
        : ""}
    </div>`;
  }).join("");
}

function renderNextSkills(rollup) {
  const panel = $("#next-panel");
  const list = $("#next-skills");
  const note = $("#next-note");
  const items = (rollup && rollup.nextSkills) || [];
  if (!items.length) { panel.hidden = true; return; }
  panel.hidden = false;
  list.innerHTML = items.map((s) => `<li><b>${esc(s.label)}</b><span>in ${s.count} of ${rollup.nextOf} postings</span></li>`).join("");
  note.textContent = `Counted across the ${rollup.nextOf} postings this run matched. Experience and degree lines are left out because they are not learnable; this is a frequency count, not a learning plan.`;
}

function renderDraft(draft) {
  if (!draft) { $("#draft").innerHTML = `<p class="empty">No draft yet.</p>`; return; }
  $("#copy-draft").hidden = false;
  $("#draft").innerHTML = `<pre class="draft">${esc(draft.body)}</pre>`;
}

function renderTracker() {
  const items = readLS(K.tracker, []);
  $("#tracker-meta").textContent = `${items.length} saved`;
  if (!items.length) { $("#tracker").innerHTML = `<p class="empty">Nothing saved yet.</p>`; return; }
  const statuses = ["saved", "applied", "interview", "offer", "rejected"];
  $("#tracker").innerHTML = items.map((i) => {
    const due = i.followUpAt ? new Date(i.followUpAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "no follow-up";
    return `<div class="tracker-row">
      <div>
        <div><b>${esc(i.title)}</b> <span class="meta">· ${esc(i.company)}</span></div>
        <div class="due">score ${i.score ?? "–"} · ${i.evidenced ?? 0}/${i.total ?? 0} evidenced · follow-up ${esc(due)}</div>
      </div>
      <select data-id="${esc(i.id)}">${statuses.map((s) => `<option ${s === i.status ? "selected" : ""}>${s}</option>`).join("")}</select>
    </div>`;
  }).join("");
  $("#tracker").querySelectorAll("select").forEach((sel) => {
    sel.addEventListener("change", () => {
      const items2 = readLS(K.tracker, []).map((i) => (i.id === sel.dataset.id ? { ...i, status: sel.value } : i));
      writeLS(K.tracker, items2);
      renderTracker();
    });
  });
}

async function runPipeline() {
  if (running) return;
  const query = $("#query").value.trim() || "frontend developer, Mumbai";
  if (!profile) {
    log(`<span class="who">conductor</span> — load your CV first, otherwise there is nothing to score against.`);
    return;
  }
  running = true;
  $("#run-btn").disabled = true;
  resetRun();
  log(`<span class="who">conductor</span> — running: ${esc(query)}`);

  let network, manifest;
  try {
    [network, manifest] = await Promise.all([
      fetch("./prooffit.network.json").then((r) => r.json()),
      fetch("./agent-manifest.json").then((r) => r.json())
    ]);
  } catch (err) {
    log(`<span class="tool">error</span> — could not load the network definition: ${esc(err.message)}`);
    running = false; $("#run-btn").disabled = false; return;
  }

  const inference = settings.key
    ? createOpenAICompatibleInference({ baseUrl: settings.baseUrl, apiKey: settings.key, model: settings.model })
    : createScriptedInference();

  const state = { profile, query, geo: "india" };
  const runtime = createRuntime({ network, manifest, actions: site.actions, inference, state });

  let currentAgent = "";
  try {
    for await (const ev of runtime.run(query)) {
      if (ev.type === "agent_start") {
        currentAgent = ev.agent;
        setNode(ev.agent, "running");
        if (ev.agent !== "conductor") log(`<span class="who">${esc(ev.agent)}</span> — started`);
      } else if (ev.type === "text_delta") {
        const box = $("#log");
        let last = box.querySelector(`[data-stream="${ev.agent}"]`);
        if (!last) {
          last = document.createElement("div");
          last.className = "line";
          last.dataset.stream = ev.agent;
          box.appendChild(last);
        }
        last.textContent += ev.text;
        box.scrollTop = box.scrollHeight;
      } else if (ev.type === "delegate") {
        setEdge(ev.from === "conductor" ? "searcher-matcher" : "", "", false);
        log(`<span class="who">${esc(ev.from)}</span> → <span class="tool">${esc(ev.to)}</span>`);
      } else if (ev.type === "tool_call") {
        log(`<span class="tool">${esc(ev.tool)}</span>(${esc(JSON.stringify(ev.args).slice(0, 120))})`);
        if (ev.tool === "website_search_jobs") setEdge("searcher-matcher", "matcher", true);
      } else if (ev.type === "tool_result") {
        const r = ev.result || {};
        if (ev.tool === "website_search_jobs") {
          const names = { jobicy: "Jobicy", remotive: "Remotive", remoteok: "Remote OK", himalayas: "Himalayas" };
          const per = Object.entries(r.perSource || {}).map(([k, v]) => `${names[k] || k} ${v}`).join(" · ");
          const label = r.live
            ? `${r.usedSnapshot ? "live + cached" : "live"} · ${(r.jobs || []).length} rows${per ? ` · ${per}` : ""}`
            : "cached snapshot";
          renderOpenings(r.jobs || [], label);
          setNode("searcher", "done");
          setEdge("searcher-matcher", "matcher", true);
        }
        if (ev.tool === "website_score_fit") {
          renderShortlist(r.ranked || []);
          renderNextSkills(r);
          setNode("matcher", "done");
          setEdge("matcher-writer", "writer", true);
        }
        if (ev.tool === "website_draft_application") {
          renderDraft({ body: r.body, subject: r.subject });
          setNode("writer", "done");
          setEdge("writer-tracker", "tracker", true);
        }
        if (ev.tool === "website_save_job" || ev.tool === "website_set_followup") {
          renderTracker();
          setNode("tracker", "done");
        }
        if (r.error) log(`<span class="tool">${esc(ev.tool)}</span> failed: ${esc(r.error)}`);
      } else if (ev.type === "agent_end") {
        setNode(ev.agent, "done");
      } else if (ev.type === "error") {
        setNode(currentAgent || "conductor", "error");
        log(`<span class="tool">error</span> — ${esc(ev.message)}`);
      } else if (ev.type === "run_end") {
        log(`<span class="who">done</span> — ${ev.invocations} agent runs, ${ev.toolCalls} tool calls`);
      }
    }
  } catch (err) {
    log(`<span class="tool">error</span> — ${esc(err.message)}`);
  } finally {
    running = false;
    $("#run-btn").disabled = false;
    renderTracker();
  }
}

// --- wiring ---
$("#parse-cv").addEventListener("click", () => {
  const text = $("#cv-text").value.trim();
  if (!text) { log("Paste your CV text first, or use the sample."); return; }
  profile = parseProfile(text);
  writeLS(K.profile, profile);
  renderCvStats();
  log(`<span class="who">cv</span> — parsed: ${profile.stats.skills} skills, ${profile.stats.projects} project lines`);
});

$("#cv-file").addEventListener("change", async (e) => {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  const note = $("#cv-file-note");
  note.textContent = `reading ${file.name}…`;
  try {
    const buf = await file.arrayBuffer();
    const text = /pdf$/i.test(file.name) ? await extractPdfText(buf) : new TextDecoder().decode(buf);
    if (!text || text.trim().length < 40) {
      note.textContent = "could not read text from that file — it may be a scan. Paste the text instead.";
      return;
    }
    $("#cv-text").value = text;
    note.textContent = `${file.name}: ${text.length} characters read`;
    $("#parse-cv").click();
  } catch (err) {
    note.textContent = `could not read that file: ${err.message}. Paste the text instead.`;
  }
});

$("#sample-cv").addEventListener("click", () => {
  $("#cv-text").value = SAMPLE_CV;
  $("#parse-cv").click();
});

$("#run-form").addEventListener("submit", (e) => { e.preventDefault(); runPipeline(); });

$("#trace-toggle").addEventListener("click", () => {
  const btn = $("#trace-toggle");
  const box = $("#log");
  const open = btn.getAttribute("aria-expanded") === "true";
  btn.setAttribute("aria-expanded", String(!open));
  box.hidden = open;
});

$("#copy-draft").addEventListener("click", async () => {
  const text = $("#draft").querySelector("pre")?.textContent || "";
  try { await navigator.clipboard.writeText(text); $("#copy-draft").textContent = "Copied"; setTimeout(() => ($("#copy-draft").textContent = "Copy"), 1500); } catch { /* clipboard blocked */ }
});

$("#settings-btn").addEventListener("click", () => {
  $("#set-base").value = settings.baseUrl || "";
  $("#set-model").value = settings.model || "";
  $("#set-key").value = settings.key || "";
  $("#settings").hidden = false;
});
$("#close-settings").addEventListener("click", () => { $("#settings").hidden = true; });
$("#save-settings").addEventListener("click", () => {
  settings = { baseUrl: $("#set-base").value.trim() || "https://api.openai.com/v1", model: $("#set-model").value.trim() || "gpt-4o-mini", key: $("#set-key").value.trim() };
  writeLS(K.settings, settings);
  inferenceBadge();
  $("#settings").hidden = true;
});
$("#clear-key").addEventListener("click", () => {
  settings = { ...settings, key: "" };
  writeLS(K.settings, settings);
  $("#set-key").value = "";
  inferenceBadge();
});

if (window.matchMedia("(max-width: 560px)").matches) $("#cv-panel").open = false;
if (profile) { $("#cv-text").value = profile.rawText || ""; }
renderCvStats();
renderTracker();
inferenceBadge();
