// ProofFit site actions. These run on the site's own origin, in the visitor's
// browser, and are the only way an agent can read or change anything here.
// Every write stays in this browser's localStorage.

const SKILLS = [
  { label: "React", aliases: ["react", "react.js", "reactjs"] },
  { label: "Next.js", aliases: ["next.js", "nextjs", "next js"] },
  { label: "TypeScript", aliases: ["typescript", "ts "] },
  { label: "JavaScript", aliases: ["javascript", "js ", "es6"] },
  { label: "Node.js", aliases: ["node.js", "nodejs", "node "] },
  { label: "Express", aliases: ["express.js", "expressjs", "express "] },
  { label: "Python", aliases: ["python", "django", "flask", "fastapi"] },
  { label: "Java", aliases: ["java ", "spring boot", "spring"] },
  { label: "C++", aliases: ["c++", "cpp"] },
  { label: ".NET", aliases: [".net", "c#", "dotnet", "asp.net"] },
  { label: "Go", aliases: ["golang", " go "] },
  { label: "PHP", aliases: ["php", "laravel"] },
  { label: "SQL", aliases: ["sql", "mysql", "postgres", "postgresql", "oracle db"] },
  { label: "MongoDB", aliases: ["mongodb", "mongo"] },
  { label: "Redis", aliases: ["redis"] },
  { label: "Firebase", aliases: ["firebase"] },
  { label: "Supabase", aliases: ["supabase"] },
  { label: "REST APIs", aliases: ["rest api", "restful", "rest apis", "api integration"] },
  { label: "GraphQL", aliases: ["graphql", "apollo"] },
  { label: "HTML/CSS", aliases: ["html", "css", "scss", "sass"] },
  { label: "Tailwind", aliases: ["tailwind"] },
  { label: "Git", aliases: ["git ", "github", "gitlab", "version control"] },
  { label: "Docker", aliases: ["docker", "container"] },
  { label: "Kubernetes", aliases: ["kubernetes", "k8s"] },
  { label: "AWS", aliases: ["aws", "amazon web services", "ec2", "s3"] },
  { label: "GCP", aliases: ["gcp", "google cloud"] },
  { label: "Azure", aliases: ["azure"] },
  { label: "Linux", aliases: ["linux", "unix", "bash", "shell"] },
  { label: "CI/CD", aliases: ["ci/cd", "cicd", "jenkins", "github actions"] },
  { label: "Testing", aliases: ["jest", "cypress", "playwright", "unit test", "vitest"] },
  { label: "Figma", aliases: ["figma", "wireframe", "prototyp"] },
  { label: "Redux", aliases: ["redux", "zustand", "state management"] },
  { label: "Vue", aliases: ["vue", "nuxt"] },
  { label: "Angular", aliases: ["angular"] },
  { label: "React Native", aliases: ["react native"] },
  { label: "Flutter", aliases: ["flutter", "dart"] },
  { label: "Kotlin", aliases: ["kotlin", "android"] },
  { label: "Swift", aliases: ["swift", "ios "] },
  { label: "Machine Learning", aliases: ["machine learning", "ml model", "scikit", "tensorflow", "pytorch"] },
  { label: "Data Analysis", aliases: ["pandas", "numpy", "data analysis", "power bi", "tableau", "excel"] },
  { label: "Agile", aliases: ["agile", "scrum", "jira", "kanban"] },
  { label: "Communication", aliases: ["communication", "stakeholder", "written and verbal"] }
];

const HEADINGS = [
  ["education", /^(education|academic|qualification)/i],
  ["experience", /^(experience|work experience|employment|internship|professional experience)/i],
  ["projects", /^(projects?|personal projects?|key projects?|academic projects?)/i],
  ["skills", /^(skills?|technical skills?|tech stack|technologies|tools)/i],
  ["achievements", /^(achievements?|awards?|certifications?|extra[- ]?curricular)/i],
  ["summary", /^(summary|objective|profile|about)/i]
];

const clean = (s) => String(s || "").replace(/\s+/g, " ").trim();
const wordish = (s) => clean(s).split(/\s+/).filter(Boolean).length;

export function parseProfile(rawText) {
  const raw = String(rawText || "");
  const lines = raw.split(/\r?\n/).map(clean);
  const profile = { name: "", email: "", phone: "", links: [], skills: [], projects: [], experience: [], education: [], achievements: [], summary: "", rawText: raw };

  const email = raw.match(/[\w.+-]+@[\w-]+\.[\w.]+/);
  if (email) profile.email = email[0];
  const phone = raw.match(/(?:\+91[\s-]?)?[6-9]\d{9}\b/);
  if (phone) profile.phone = phone[0];
  profile.links = [...raw.matchAll(/https?:\/\/[^\s)]+/g)].map((m) => m[0]).slice(0, 5);

  let section = "header";
  const buckets = { education: [], experience: [], projects: [], skills: [], achievements: [], summary: [] };
  for (const line of lines) {
    if (!line) continue;
    const head = HEADINGS.find(([, re]) => re.test(line) && wordish(line) <= 5);
    if (head) { section = head[0]; continue; }
    if (section === "header" && !profile.name && /^[A-Za-z][A-Za-z.'-]+(\s+[A-Za-z][A-Za-z.'-]+){1,3}$/.test(line) && line.length < 40) {
      profile.name = line;
      continue;
    }
    if (buckets[section]) buckets[section].push(line);
  }

  for (const [key, list] of Object.entries(buckets)) {
    if (key === "skills") continue;
    profile[key] = list.slice(0, 10);
  }

  const lower = raw.toLowerCase();
  for (const skill of SKILLS) {
    const hit = skill.aliases.find((alias) => lower.includes(alias));
    if (!hit) continue;
    const evidenceLine = lines.find((l) => l && skill.aliases.some((a) => l.toLowerCase().includes(a))) || "";
    profile.skills.push({ name: skill.label, evidence: evidenceLine || "(listed in skills section)", matchedOn: hit.trim() });
  }

  profile.summary = profile.summary[0] || profile.summary || "";
  profile.stats = {
    skills: profile.skills.length,
    projects: profile.projects.length,
    experience: profile.experience.length,
    education: profile.education.length,
    chars: raw.length
  };
  return profile;
}

function requirementsFor(job) {
  const title = String(job.title || "").toLowerCase();
  const body = String(job.description || "").toLowerCase();
  const tags = (job.tags || []).join(" ").toLowerCase();
  const found = [];
  for (const skill of SKILLS) {
    const inTitle = skill.aliases.some((a) => title.includes(a));
    const inBody = skill.aliases.some((a) => body.includes(a));
    const inTags = skill.aliases.some((a) => tags.includes(a));
    if (inTitle || inBody) found.push({ label: skill.label, weight: inTitle ? 3 : inTags ? 2 : 1 });
  }
  found.sort((a, b) => b.weight - a.weight);
  return found.slice(0, 12);
}

export function scoreFit(profile, job) {
  const reqs = requirementsFor(job);
  const byName = new Map(profile.skills.map((s) => [s.name, s]));
  const matched = [];
  const missing = [];
  let earned = 0;
  let total = 0;
  for (const req of reqs) {
    total += req.weight;
    const hit = byName.get(req.label);
    if (hit) {
      earned += req.weight;
      matched.push({ requirement: req.label, evidence: hit.evidence, weight: req.weight });
    } else {
      missing.push({ requirement: req.label, note: "no line in your CV backs this" });
    }
  }
  const required = new Set(reqs.map((r) => r.label));
  const extra = profile.skills.filter((s) => !required.has(s.name)).map((s) => s.name).slice(0, 8);
  const score = total ? Math.round((earned / total) * 100) : 0;
  return { score, matched, missing, extra, total: reqs.length, evidenced: matched.length };
}

function draftFor(profile, job, fit) {
  const name = profile.name || "Your name";
  const contact = [profile.email, profile.phone].filter(Boolean).join(" · ");
  const bullets = fit.matched.slice(0, 4).map((m) => `- ${m.requirement}: ${m.evidence}`);
  const gap = fit.missing[0]?.requirement;
  const lines = [
    `Subject: Application — ${job.title} at ${job.company}`,
    "",
    `Hi ${job.company} team,`,
    "",
    `I'm applying for ${job.title}. I'm a final-year Computer Science student and I build web products end to end. Below is what lines up with your posting, with the receipt from my CV.`,
    "",
    "What lines up:",
    ...(bullets.length ? bullets : ["- (no direct keyword match found — see the gaps below)"]),
    ""
  ];
  if (gap) {
    lines.push(`Where I'm short: ${gap}. I haven't shipped that in production yet, so I'd rather say it up front than let you find it in the interview.`);
    lines.push("");
  }
  lines.push(`The opening is ${job.url ? `here (${job.url})` : "the one you posted"}, and I can start immediately.`);
  lines.push("", `${name}`, contact);
  return { subject: `Application — ${job.title} at ${job.company}`, body: lines.join("\n"), evidenceUsed: fit.matched.map((m) => m.requirement) };
}

export const SAMPLE_JOBS = [
  { id: "sample:1", title: "Frontend Developer (React)", company: "Zeta Suite", location: "Mumbai, India (Hybrid)", remote: false, salary: "8-14 LPA", tags: ["react", "typescript", "tailwind"], description: "Build dashboards in React and TypeScript. Must have experience with REST APIs, Git, and modern CSS. Exposure to Next.js and testing with Jest is a plus. 1+ years experience preferred, freshers with strong projects considered.", url: "", published: "", source: "Sample" },
  { id: "sample:2", title: "Full Stack Engineer", company: "Nimbus Labs", location: "Bengaluru, India (Remote)", remote: true, salary: "10-18 LPA", tags: ["node", "react", "mongodb"], description: "Own features across a Node.js and React stack. You should be comfortable with MongoDB, REST APIs, authentication and deployment on AWS. Docker and CI/CD experience is a bonus.", url: "", published: "", source: "Sample" },
  { id: "sample:3", title: "Junior Software Engineer", company: "Tidewater Systems", location: "Pune, India (On-site)", remote: false, salary: "6-9 LPA", tags: ["java", "sql", "git"], description: "Work on Java services backed by SQL databases. Requires strong fundamentals in data structures, Git based workflows, and clear written communication. Linux familiarity expected.", url: "", published: "", source: "Sample" },
  { id: "sample:4", title: "React Native Developer", company: "Loop Mobility", location: "Remote, India", remote: true, salary: "9-15 LPA", tags: ["react native", "javascript", "firebase"], description: "Ship a consumer app in React Native with Firebase. JavaScript fundamentals, REST API integration, and Play Store release experience needed. TypeScript a plus.", url: "", published: "", source: "Sample" },
  { id: "sample:5", title: "Data Analyst", company: "Meridian Retail", location: "Mumbai, India (Hybrid)", remote: false, salary: "6-10 LPA", tags: ["sql", "python", "power bi"], description: "Turn retail data into decisions using SQL, Python and Power BI. Excel modelling, dashboards and stakeholder communication are core to the role. Experience with pandas and NumPy preferred.", url: "", published: "", source: "Sample" },
  { id: "sample:6", title: "Associate Product Engineer", company: "Kite Health", location: "Hyderabad, India (Remote)", remote: true, salary: "7-12 LPA", tags: ["next.js", "typescript", "supabase"], description: "Join a small team building patient-facing products in Next.js and TypeScript on Supabase. You should have shipped something real, be comfortable with Git, and care about accessibility and CSS detail.", url: "", published: "", source: "Sample" }
];

function makeStorage() {
  try {
    if (typeof localStorage !== "undefined") return localStorage;
  } catch { /* private mode */ }
  const mem = new Map();
  return { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
}

export function createSiteActions({ storage = makeStorage(), fetchImpl, endpoint = "/api/jobs" } = {}) {
  const doFetch = fetchImpl || ((...args) => fetch(...args));
  const readJson = (key, fallback) => {
    try { return JSON.parse(storage.getItem(key) || "null") ?? fallback; } catch { return fallback; }
  };
  const writeJson = (key, value) => storage.setItem(key, JSON.stringify(value));

  const tracker = () => readJson("prooffit.tracker.v1", []);
  const saveTracker = (items) => writeJson("prooffit.tracker.v1", items);

  const actions = [
    {
      name: "search_jobs",
      purpose: "Search live public job APIs for openings that match a role, filtered for India-eligible roles.",
      effect: "read",
      parameters: {
        type: "object",
        properties: { query: { type: "string" }, geo: { type: "string" }, limit: { type: "number" } },
        required: ["query"]
      },
      async handler(args, { state }) {
        const raw = clean(args.query || state.query || "software developer");
        // Search on the role only: "frontend developer, Mumbai, 6 LPA+" -> "frontend developer".
        const role = raw.split(/[,;|·]/)[0].replace(/\b(in|at|near)\b.*$/i, "").replace(/\d+\s*(lpa|lakhs?|k\b).*/i, "").trim();
        const q = role.split(/\s+/).slice(0, 4).join(" ") || raw;
        const geo = args.geo || "india";
        const limit = Math.min(Math.max(Number(args.limit) || 12, 1), 24);
        let payload = null;
        try {
          const res = await doFetch(`${endpoint}?q=${encodeURIComponent(q)}&geo=${encodeURIComponent(geo)}&limit=${limit}`);
          if (res.ok) payload = await res.json();
        } catch { payload = null; }
        const live = Boolean(payload && payload.live && payload.jobs && payload.jobs.length);
        let jobs = live ? payload.jobs : SAMPLE_JOBS;
        // Keep the board relevant: a listing must mention one of the role words.
        const roleWords = (q || "").toLowerCase().split(/\s+/).filter((w) => w.length > 2);
        if (live && roleWords.length) {
          const titleHits = jobs.filter((j) => roleWords.some((w) => j.title.toLowerCase().includes(w)));
          const bodyHits = jobs.filter((j) => roleWords.some((w) => `${j.description} ${(j.tags || []).join(" ")}`.toLowerCase().includes(w)));
          if (titleHits.length >= 3) jobs = titleHits;
          else if (titleHits.length + bodyHits.length >= 4) jobs = titleHits.concat(bodyHits.filter((j) => !titleHits.includes(j)));
        }
        state.jobs = jobs;
        state.live = live;
        state.sources = live ? payload.sources || [] : ["Sample data"];
        state.query = q;
        state.geo = geo;
        return {
          count: jobs.length,
          live,
          sources: state.sources,
          note: live ? "Live listings from public job APIs." : "Live sources did not answer, so these are sample openings bundled with the site.",
          jobs: jobs.map((j) => ({ id: j.id, title: j.title, company: j.company, location: j.location, salary: j.salary, source: j.source, url: j.url }))
        };
      }
    },
    {
      name: "score_fit",
      purpose: "Score every found opening against the visitor's CV and return evidence both ways: the CV line matching each requirement, and the requirement with no evidence.",
      effect: "read",
      parameters: { type: "object", properties: { top: { type: "number" } } },
      async handler(args, { state }) {
        const profile = state.profile;
        if (!profile) throw new Error("no CV parsed yet — the visitor needs to load a CV first");
        const jobs = state.jobs || [];
        const scored = jobs.map((job) => ({ ...job, fit: scoreFit(profile, job) })).sort((a, b) => b.fit.score - a.fit.score);
        state.scored = scored;
        state.chosen = scored[0] || null;
        const top = Math.min(Math.max(Number(args.top) || 5, 1), scored.length || 1);
        return {
          ranked: scored.slice(0, top).map((j) => ({
            id: j.id,
            title: j.title,
            company: j.company,
            score: j.fit.score,
            evidenced: j.fit.evidenced,
            total: j.fit.total,
            matched: j.fit.matched.map((m) => ({ requirement: m.requirement, evidence: m.evidence })),
            missing: j.fit.missing.map((m) => m.requirement),
            extra: j.fit.extra
          })),
          chosen: state.chosen ? { id: state.chosen.id, title: state.chosen.title, company: state.chosen.company } : null
        };
      }
    },
    {
      name: "draft_application",
      purpose: "Draft a short application for one opening using only CV evidence, naming the top gap honestly.",
      effect: "read",
      parameters: { type: "object", properties: { jobId: { type: "string" }, tone: { type: "string", enum: ["direct", "warm"] } } },
      async handler(args, { state }) {
        const profile = state.profile;
        const scored = state.scored || [];
        const job = scored.find((j) => j.id === args.jobId) || state.chosen;
        if (!profile || !job) throw new Error("no scored opening to write for");
        const draft = draftFor(profile, job, job.fit);
        state.draft = { ...draft, jobId: job.id, title: job.title, company: job.company };
        return { subject: draft.subject, body: draft.body, evidenceUsed: draft.evidenceUsed, job: { id: job.id, title: job.title, company: job.company } };
      }
    },
    {
      name: "save_job",
      purpose: "Save an opening to the local pipeline, with its fit score and evidence.",
      effect: "write",
      parameters: { type: "object", properties: { jobId: { type: "string" } }, required: ["jobId"] },
      async handler(args, { state }) {
        const scored = state.scored || [];
        const job = scored.find((j) => j.id === args.jobId) || state.chosen;
        if (!job) throw new Error("unknown opening");
        const items = tracker();
        const existing = items.find((i) => i.id === job.id);
        const entry = {
          id: job.id,
          title: job.title,
          company: job.company,
          location: job.location,
          url: job.url,
          source: job.source,
          score: job.fit ? job.fit.score : null,
          evidenced: job.fit ? job.fit.evidenced : null,
          total: job.fit ? job.fit.total : null,
          missing: job.fit ? job.fit.missing.map((m) => m.requirement).slice(0, 4) : [],
          status: existing ? existing.status : "saved",
          savedAt: existing ? existing.savedAt : new Date().toISOString(),
          followUpAt: existing ? existing.followUpAt : null,
          draft: state.draft && state.draft.jobId === job.id ? state.draft.body : existing ? existing.draft : null
        };
        const next = existing ? items.map((i) => (i.id === job.id ? entry : i)) : [entry, ...items];
        saveTracker(next);
        state.tracker = next;
        return { saved: true, replaced: Boolean(existing), trackerCount: next.length, item: { id: entry.id, title: entry.title, status: entry.status } };
      }
    },
    {
      name: "set_followup",
      purpose: "Set the follow-up date on a tracked opening.",
      effect: "write",
      parameters: { type: "object", properties: { jobId: { type: "string" }, days: { type: "number" } }, required: ["jobId"] },
      async handler(args, { state }) {
        const days = Math.min(Math.max(Number(args.days) || 7, 1), 60);
        const due = new Date(Date.now() + days * 86400000).toISOString();
        const items = tracker();
        const idx = items.findIndex((i) => i.id === args.jobId);
        if (idx === -1) throw new Error("that opening is not in the tracker yet");
        items[idx] = { ...items[idx], followUpAt: due };
        saveTracker(items);
        state.tracker = items;
        return { jobId: args.jobId, followUpAt: due, days };
      }
    },
    {
      name: "list_tracker",
      purpose: "Read the local pipeline back: statuses, scores and follow-up dates.",
      effect: "read",
      parameters: { type: "object", properties: {} },
      async handler(_args, { state }) {
        const items = tracker();
        state.tracker = items;
        return { count: items.length, items };
      }
    }
  ];

  return { actions, storage, keys: { profile: "prooffit.profile.v1", tracker: "prooffit.tracker.v1", settings: "prooffit.settings.v1" } };
}
