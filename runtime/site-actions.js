// ProofFit site actions. These run on the site's own origin, in the visitor's
// browser, and are the only way an agent can read or change anything here.
// Every write stays in this browser's localStorage.

const SKILLS = [
  { label: "React", aliases: ["react", "react.js", "reactjs"] },
  { label: "Next.js", aliases: ["next.js", "nextjs", "next js"] },
  { label: "TypeScript", aliases: ["typescript", "ts"] },
  { label: "JavaScript", aliases: ["javascript", "js", "es6"] },
  { label: "Node.js", aliases: ["node.js", "nodejs", "node "] },
  { label: "Express", aliases: ["express.js", "expressjs", "express "] },
  { label: "Python", aliases: ["python", "django", "flask", "fastapi"] },
  { label: "Java", aliases: ["java ", "spring boot", "spring"] },
  { label: "C++", aliases: ["c++", "cpp"] },
  { label: ".NET", aliases: [".net", "c#", "dotnet", "asp.net"] },
  { label: "Go", aliases: ["golang", "go lang", "go developer"] },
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
  { label: "AWS", aliases: ["aws", "amazon web services", "aws lambda", "ec2"] },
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
  { label: "Three.js", aliases: ["three.js", "threejs", "three js"] },
  { label: "Flutter", aliases: ["flutter", "dart"] },
  { label: "Kotlin", aliases: ["kotlin"] },
  { label: "Swift", aliases: ["swift", "ios "] },
  { label: "Machine Learning", aliases: ["machine learning", "ml model", "scikit", "tensorflow", "pytorch"] },
  { label: "Data Analysis", aliases: ["pandas", "numpy", "data analysis", "power bi", "tableau", "ms excel", "excel "] },
  { label: "Agile", aliases: ["agile", "scrum", "jira", "kanban"] },
  { label: "Communication", aliases: ["communication", "stakeholder", "written and verbal"] }
];

// Adjacent engineering titles are welcome here: a "frontend developer" search
// should keep web engineers, full-stack engineers, React and JavaScript roles.
const ROLE_ALLOW = /(developer|engineer|frontend|front[- ]end|backend|back[- ]end|full[- ]?stack|software|react|next\.?js|node\.?js|typescript|javascript|python|devops|sre|mobile|android|ios|flutter|web|ui\b|programmer|sde\b|mern|mean\b)/i;
const ROLE_BLOCK = /(office assistant|sales|customer engineer|solutions engineer|solutions architect|support engineer|service desk|help ?desk|copywriter|writer|recruiter|support|accountant|marketing|seo specialist|content|customer service|admin|product manager|nurse|teacher|driver|data entry|virtual assistant|video editor|translator)/i;
const LANG_BLOCK = /(german|deutsch|french|fran\u00e7ais|spanish|espa\u00f1ol|dutch|portuguese|italian|japanese|korean|mandarin|polish|russian|arabic|turkish|vietnamese|thai|indonesian|swedish|danish|norwegian|hebrew|greek|czech|romanian|hungarian|finnish)/i;

// The visitor is in India. A posting locked to a country he cannot work from is
// not a lead: keep India, APAC, Asia, worldwide and unqualified remote.
const REGION_LOCK = /(united states|u\.s\.|usa\b|canada|united kingdom|\buk\b|england|london|germany|france|spain|netherlands|poland|portugal|ireland|brazil|mexico|argentina|colombia|chile|australia|new zealand|singapore|japan|korea|philippines|vietnam|thailand|indonesia|malaysia|pakistan|bangladesh|sri lanka|uae|dubai|israel|south africa|nigeria|kenya|egypt|turkey|emea|europe|latam|americas|nearshore|timezone|time zone)/i;
const INDIA_OK = /(india|worldwide|anywhere|apac|asia|global)/i;
export function indiaEligible(location, title) {
  const loc = String(location || "").trim();
  if (REGION_LOCK.test(String(title || ""))) return false;
  if (INDIA_OK.test(loc)) return true;
  return !loc || /^(remote|anywhere|worldwide|global|remote,? ?(worldwide|anywhere))$/i.test(loc);
}

const HEADINGS = [
  ["education", /^(education|academic|qualification)/i],
  ["experience", /^(experience|work experience|employment|internship|professional experience)/i],
  ["projects", /^(projects?|personal projects?|key projects?|academic projects?)/i],
  ["skills", /^(skills?|technical skills?|tech stack|technologies|tools)/i],
  ["achievements", /^(achievements?|awards?|certifications?|extra[- ]?curricular)/i],
  ["summary", /^(summary|objective|profile|about)/i]
];

const clean = (s) => String(s || "").replace(/\s+/g, " ").trim();

// "js" and "ts" are real aliases, but as plain substrings they match "students"
// and "Node.js". Short alphanumeric aliases match on a word boundary instead.
const ALIAS_RE = new Map();
function matchesAlias(text, alias) {
  const a = String(alias || "").trim();
  if (!a) return false;
  const hay = String(text || "").toLowerCase();
  // Short whole words ("java", "ts", "css") match on a boundary so "java" stops
  // matching "JavaScript"; longer or punctuated aliases ("node.js", "c++",
  // "rest api", "prototyp") stay substrings.
  if (a.length <= 5 && /^[a-z0-9]+$/i.test(a)) {
    if (!ALIAS_RE.has(a)) ALIAS_RE.set(a, new RegExp(`\\b${a}\\b`, "i"));
    return ALIAS_RE.get(a).test(hay);
  }
  return hay.includes(a.toLowerCase());
}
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
  // The receipt has to be the strongest line that names the skill: a project or
  // a role, not the summary sentence and not the skills list. Prefer a line that
  // carries the skill's own name over one that only carries a loose alias.
  const worked = new Set([...buckets.projects, ...buckets.experience]);
  for (const skill of SKILLS) {
    const hit = skill.aliases.find((alias) => matchesAlias(lower, alias));
    if (!hit) continue;
    const primary = skill.aliases[0];
    const named = lines.filter((l) => l && matchesAlias(l, primary));
    const loose = lines.filter((l) => l && skill.aliases.some((a) => matchesAlias(l, a)));
    const evidenceLine = named.find((l) => worked.has(l)) || named[0] || loose.find((l) => worked.has(l)) || loose[0] || "";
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

// The sentence in the posting that states a requirement, so a matched row can
// show both receipts: what the posting asked for and what the CV answers.
function sentenceAround(text, needle) {
  const hay = String(text || "");
  const i = hay.toLowerCase().indexOf(String(needle || "").toLowerCase());
  if (i === -1) return "";
  let start = i;
  while (start > 0 && !/[.!?\n\u2022]/.test(hay[start - 1])) start -= 1;
  let end = i + String(needle).length;
  while (end < hay.length && !/[.!?\n\u2022]/.test(hay[end])) end += 1;
  let out = hay.slice(start, end).replace(/^[^A-Za-z0-9]+/, "").replace(/\s+/g, " ").trim();
  if (out.length > 240) out = `${out.slice(0, 240).replace(/\s\S*$/, "")}…`;
  return out.length > 14 ? out : "";
}

// One concrete next move per skill. Kept short and buildable, because the point
// is a thing to do this month, not advice.
const NEXT_ACTIONS = {
  docker: "Containerise FoneZone or QRGrow, add a Dockerfile and a compose file, and deploy the image.",
  aws: "Deploy the Raise Your Issue API on Lambda or a small EC2 box and link the deployment in the README.",
  gcp: "Put one project's database on Cloud SQL or Firestore and deploy the API to Cloud Run.",
  azure: "Deploy the same API to Azure App Service once and write down the steps.",
  kubernetes: "Run that container on a local kind or minikube cluster and commit the manifests.",
  "ci/cd": "Add a GitHub Actions workflow that lints, tests and deploys on push to main.",
  linux: "Move one project onto a Linux VPS or WSL, and document the setup commands.",
  sql: "Move one project's Mongo collections to Postgres and ship a small SQL-backed feature.",
  testing: "Add a Vitest or Jest suite to QRGrow with a handful of integration tests and run it in CI.",
  redux: "Add Redux Toolkit state to one dashboard screen in FoneZone, replacing the local state.",
  graphql: "Add a small GraphQL endpoint to Raise Your Issue and query it from the React app.",
  typescript: "Convert the Raise Your Issue front end from JavaScript to TypeScript, strict mode on.",
  vue: "Rebuild one QRGrow screen in Vue 3 so you can speak to the difference.",
  angular: "Build one CRUD screen in Angular and compare it to the React version.",
  php: "Add a small Laravel endpoint that serves the QRGrow review data.",
  go: "Write a small Go service that proxies the job APIs and deploy it.",
  java: "Write the same proxy service in Spring Boot to cover the Java line.",
  python: "Add a Python service that scores postings, and call it from the site.",
  mongodb: "Model one new collection with indexes and query patterns, and document why.",
  "rest apis": "Publish the Raise Your Issue API with an OpenAPI file and a documented auth flow.",
  figma: "Redraw one QRGrow screen in Figma before rebuilding it.",
  agile: "Run a two-week board on one project with issues, estimates and a retro note.",
  communication: "Write a short case study for QRGrow and publish it on the portfolio.",
  "machine learning": "Ship one small model behind an endpoint, even a scikit-learn classifier.",
  "data analysis": "Add a small analytics page to FoneZone with pandas or SQL aggregates.",
  flutter: "Extend the Expense Tracker with a second screen and a real backend.",
  firebase: "Move the Expense Tracker to Firestore with auth and rules.",
  supabase: "Add row-level security and a second table to the FoneZone Supabase project.",
  express: "Split the Raise Your Issue API into routers with validation and error middleware.",
  git: "Open a pull request with review notes on your own repo, so the workflow is visible."
};

function nextAction(label) {
  const key = String(label || "").toLowerCase().trim();
  if (NEXT_ACTIONS[key]) return NEXT_ACTIONS[key];
  const hit = Object.keys(NEXT_ACTIONS).find((k) => key.includes(k));
  if (hit) return NEXT_ACTIONS[hit];
  return `Build one small feature that uses ${label} and put the line on your CV with a link.`;
}

// Only requirements a project or a course can actually add. A "3+ years
// experience" line is not closable by building something, and saying so is part
// of the honesty of this panel.
function isLearnable(label) {
  const t = String(label || "");
  if (t.length > 48) return false;
  return !/\b(years?|degree|bachelor|master|b\.?tech|b\.?e\.)\b/i.test(t);
}

// Which missing requirements would move this posting's coverage furthest, in
// the smallest number of additions. Computed from the posting's own weights.
function stepsToTarget(fit, target = 90) {
  const cap = fit.cap || 0;
  const goal = Math.min(target, cap);
  const total = fit.totalWeight || 0;
  let earned = fit.earnedWeight || 0;
  const pct = () => Math.min(Math.round((earned / Math.max(total, 1)) * 100), cap);
  const candidates = fit.missing.filter((m) => isLearnable(m.requirement)).sort((a, b) => b.weight - a.weight);
  const blocked = fit.missing.length - candidates.length;
  const steps = [];
  for (const miss of candidates) {
    if (pct() >= goal) break;
    earned += miss.weight;
    steps.push({ requirement: miss.requirement, weight: miss.weight, after: pct(), action: nextAction(miss.requirement) });
  }
  return { target, cap, goal, current: fit.score, reachable: pct() >= goal, best: pct(), blocked, steps };
}

function requirementsFor(job) {
  const title = String(job.title || "").toLowerCase();
  const body = String(job.description || "").toLowerCase();
  const tags = (job.tags || []).join(" ").toLowerCase();
  const found = new Map();
  for (const skill of SKILLS) {
    const inTitle = skill.aliases.some((a) => matchesAlias(title, a));
    const inBody = skill.aliases.some((a) => matchesAlias(body, a));
    const inTags = skill.aliases.some((a) => matchesAlias(tags, a));
    if (inTitle || inBody) {
      const bodyAlias = skill.aliases.find((a) => matchesAlias(body, a));
      const posting = bodyAlias ? sentenceAround(job.description, bodyAlias) : "";
      found.set(skill.label, { label: skill.label, weight: inTitle ? 3 : inTags ? 2 : 1, posting });
    }
  }
  // Requirement-shaped lines: bullets under requirements/qualifications headings,
  // years-of-experience lines, degree lines. Each one counts as a requirement.
  const lines = String(job.description || "").split(/[\n•·]|\.\s+/).map((l) => l.trim()).filter((l) => l.length > 8);
  for (const line of lines) {
    const l = line.toLowerCase();
    const years = l.match(/(\d+)\s*\+?\s*years?/);
    if (years && /experience|industry|professional/.test(l)) {
      found.set(`${years[1]}+ years experience`, { label: `${years[1]}+ years experience`, weight: 2, kind: "years", posting: sentenceAround(job.description, years[0]) });
    }
    if (/bachelor|b\.tech|b\.e\.|degree in|computer science degree|bs\/ms|master/.test(l) && l.length < 160) {
      found.set("Degree requirement", { label: "Degree requirement", weight: 1, kind: "degree", posting: sentenceAround(job.description, "degree") });
    }
    const isHeading = /^(what you.?ll do|what you will do|responsibilities|key responsibilities|about (the|us|you|this role)|the role|the team|benefits|perks|what we offer|why join|who we are|who you are|how to apply|nice to have|bonus points|equal opportunit|compensation|salary|location|apply now|job description|overview|requirements|qualifications|must have|skills|about you|our stack|tech stack)[:.]?$/.test(l);
    const looksLikeRequirement = /^(must have|you have|you will need|requirements?[:.]|qualifications?[:.]|we require|proficien|experience with|strong |solid |hands.on|knowledge of|familiar|at least \d|\d+\+? years)/.test(l);
    // A gap chip has to name something real. Section headings, and lines that
    // are only a heading plus a colon, are not requirements.
    const namesAThing = /(react|next|node|javascript|typescript|css|html|api|sql|database|git|docker|aws|cloud|python|java|figma|redux|testing|graphql|tailwind|rest|design|accessib|performance|communicat|collaborat|degree|years|experience|knowledge|familiar|proficien|understanding|ability|comfortable|shipped|built|written|verbal|team)/.test(l);
    if (!isHeading && looksLikeRequirement && namesAThing && l.length < 140) {
      const trimmed = line.replace(/^[^a-z0-9]+/i, "").trim();
      const label = trimmed.length > 78 ? `${trimmed.slice(0, 78).replace(/\s\S*$/, "")}…` : trimmed;
      const bare = label.toLowerCase().replace(/[:.\s]+$/, "").replace(/…$/, "");
      const heading = /^(what you.?ll do|what you will do|responsibilities|about (the|us|you)|the role|benefits|perks|why join|who we are|how to apply|nice to have|overview|requirements|qualifications)$/.test(bare);
      // A line that only restates a skill already counted ("Strong proficiency in
      // React") is the same requirement twice, and it could never be matched.
      const already = SKILLS.some((sk) => sk.aliases.some((a) => bare.includes(a)) && found.has(sk.label));
      if (label.length > 12 && !heading && !already) found.set(`line:${bare}`, { label, weight: 1, kind: "line", posting: label });
    }
  }
  return [...found.values()].sort((a, b) => b.weight - a.weight).slice(0, 14);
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
      matched.push({ requirement: req.label, evidence: hit.evidence, posting: req.posting || "", weight: req.weight });
    } else {
      missing.push({ requirement: req.label, weight: req.weight, posting: req.posting || "", note: "no line in your CV backs this" });
    }
  }
  const required = new Set(reqs.map((r) => r.label));
  const extra = profile.skills.filter((s) => !required.has(s.name)).map((s) => s.name).slice(0, 8);
  const raw = total ? Math.round((earned / total) * 100) : 0;
  const enoughDetail = reqs.length >= 4;
  // Never let a barely-parsed posting look perfect: cap coverage by how much the
  // posting actually stated, and withhold a score when there is too little to judge.
  // 100% is reserved for a posting that states ten or more requirements; a
  // shorter posting can be well matched without claiming a perfect fit.
  const cap = reqs.length >= 10 ? 100 : reqs.length >= 8 ? 90 : reqs.length >= 6 ? 80 : reqs.length >= 4 ? 62 : 0;
  const score = enoughDetail ? Math.min(raw, cap) : 0;
  const totalWeight = reqs.reduce((sum, r) => sum + r.weight, 0);
  const earnedWeight = matched.reduce((sum, m) => sum + m.weight, 0);
  return { score, raw, cap, enoughDetail, matched, missing, extra, total: reqs.length, evidenced: matched.length, totalWeight, earnedWeight };
}

// ---- The letter ---------------------------------------------------------
// A bullet in the letter has to read as a receipt: the requirement on the left,
// and on the right only the fragment of the CV that answers it. The raw CV line
// is still the receipt shown in the shortlist; it is not what goes into the
// letter. A pasted skills row ("Tools: Git, GitHub, Docker, VS Code, Android
// Studio") labels the wrong thing and repeats the tool it claims to prove.
const LETTER_LEAD = /^[•·*\-–—]\s*/;
const LETTER_LIST_SPLIT = /\s*[,;|·]\s*/;

function requirementAliases(label) {
  const key = clean(label).toLowerCase();
  const skill = SKILLS.find((s) => s.label.toLowerCase() === key);
  const aliases = skill ? [skill.label.toLowerCase(), ...skill.aliases.map((a) => clean(a).toLowerCase())] : [key];
  return aliases.filter(Boolean);
}

const mentionsRequirement = (text, aliases) => aliases.some((a) => a && matchesAlias(text, a));

// "Languages Python" is the row heading glued to its first item when the CV
// gives no colon; the bullet wants "Python", not the heading.
function trimToMatch(item, requirement, aliases) {
  const lower = String(item || "").toLowerCase();
  const needles = [String(requirement || "").toLowerCase(), ...aliases].filter((a) => a && a.length >= 3);
  let best = -1;
  for (const a of needles) {
    const i = lower.indexOf(a);
    if (i > 0 && lower[i - 1] === " " && (best === -1 || i < best)) best = i;
  }
  return best > 0 ? item.slice(best).trim() : item;
}

// Two shapes of CV line. A skills row is a heading and a run of short items; a
// project or role line is a sentence or a name plus its stack. They need
// different treatment.
function readEvidenceLine(line) {
  const text = clean(String(line || "").replace(LETTER_LEAD, ""));
  const heading = /^([A-Za-z][A-Za-z0-9 &/+.-]{1,30}):\s+(.+)$/.exec(text);
  const body = heading ? heading[2] : text;
  // A project row names the project, then its stack: "QRGrow | qrgrow.in
  // React.js · Next.js". The name is the head; the stack is the evidence.
  const named = /^(.{2,60}?)\s[—–|]\s(.+)$/.exec(body);
  const head = named ? named[1].trim() : "";
  const rest = named ? named[2] : body;
  const items = rest.split(LETTER_LIST_SPLIT).map((s) => s.trim()).filter(Boolean);
  // A skills row is a run of short items with no sentence punctuation; a project
  // or role line is prose, and a comma inside it does not make it a list. A dot
  // inside "React.js" is not a full stop.
  const sentencePunctuation = /;|\.(\s|$)/.test(rest);
  const isList = !sentencePunctuation && (items.length >= 3 || (Boolean(heading || head) && items.length >= 2));
  return { text, heading: heading ? heading[1].trim() : "", head, body, rest, items, isList };
}

// A URL in a stack list is not evidence.
const withoutLinks = (item) => String(item || "").replace(/^\S*\.(?:in|com|app|dev|io|me|net|org)\b\S*\s*/i, "").replace(/\bhttps?:\/\/\S+/gi, "").trim();

// The fragment of the CV line that actually answers the requirement.
function evidencePhrase(requirement, line) {
  const ev = readEvidenceLine(line);
  if (!ev.text || /^\(listed in skills section\)$/i.test(ev.text)) return "";
  const aliases = requirementAliases(requirement);

  if (ev.isList) {
    const matching = ev.items.filter((it) => mentionsRequirement(it, aliases));
    if (ev.head) {
      // The project name is what makes a stack row checkable, so quote the row
      // with its name rather than a stray stack item.
      const stack = ev.items.map(withoutLinks).filter(Boolean);
      return stack.length ? `${ev.head} — ${stack.join(", ")}` : ev.head;
    }
    // A row that only names the requirement itself ("Tools: Git, GitHub, Docker"
    // for Docker) proves nothing on its own, so point at where the CV says it
    // rather than repeating the word back at the reader.
    const trimmed = matching.map((it) => trimToMatch(it, requirement, aliases));
    const onlyTheWord = trimmed.length === 1 && trimmed[0].toLowerCase() === String(requirement || "").toLowerCase();
    if (onlyTheWord) return ev.heading ? `listed in my CV's ${ev.heading} row` : "listed in my CV's skills section";
    if (trimmed.length) return trimmed.slice(0, 2).join(", ");
    return ev.heading || ev.items.slice(0, 3).map(withoutLinks).join(", ");
  }

  // A sentence: keep the project or role name, then the clause that carries the
  // requirement. The name is what makes the line checkable, the clause is the
  // evidence, and the rest of the sentence stays out of the letter.
  const dash = ev.rest.search(/\s[—–]\s/);
  const head = ev.head || (dash > 0 ? ev.rest.slice(0, dash).trim() : "");
  const rest = ev.head ? ev.rest : dash > 0 ? ev.rest.slice(dash + 3) : ev.rest;
  const sentences = rest.split(/\.\s+(?=[A-Z])/).map((s) => s.trim()).filter(Boolean);
  const sentence = sentences.find((s) => mentionsRequirement(s, aliases)) || sentences[0] || rest;
  const clauses = sentence
    .split(head ? /\s*;\s*/ : /\s*;\s*|\s*,\s*/)
    .map((s) => s.trim())
    .filter(Boolean);
  const built = clauses.find((c) => /^(built|written|made|developed|deployed|shipped)\b/i.test(c) && mentionsRequirement(c, aliases));
  const at = clauses.findIndex((c) => mentionsRequirement(c, aliases));
  let pick = built || clauses[at] || clauses[0] || rest;
  // Without a project name in front, the lead-in is what makes the clause read
  // as a sentence ("Built and maintained web pages with HTML, CSS and
  // JavaScript"), so keep it when it fits and drop it when it does not.
  if (!head && !built && at > 0) {
    const lead = clauses.slice(0, at + 1).join(", ");
    pick = lead.length <= 120 ? lead : pick;
  }
  if (!head && !built && pick === clauses[at]) pick = pick.charAt(0).toUpperCase() + pick.slice(1);
  const sentenceText = pick.replace(/[.;]+$/, "");
  const phrase = sentenceText.length > 140 ? `${sentenceText.slice(0, 140).replace(/\s\S*$/, "")}…` : sentenceText;
  return head ? `${head} — ${phrase}` : phrase;
}

// One bullet per piece of evidence: two requirements the same CV line answers
// share a bullet instead of repeating it.
function letterBullets(fit) {
  const bullets = [];
  for (const m of fit.matched.slice(0, 6)) {
    const phrase = evidencePhrase(m.requirement, m.evidence);
    if (!phrase) continue;
    const same = bullets.find((b) => b.phrase === phrase);
    if (same) { if (!same.labels.includes(m.requirement)) same.labels.push(m.requirement); continue; }
    bullets.push({ labels: [m.requirement], phrase });
  }
  return bullets.slice(0, 4).map((b) => `- ${b.labels.join(" and ")}: ${b.phrase}`);
}

// The graduation date comes from the CV and nowhere else: a month is quoted only
// when the CV states one, and a year only when it does. Nothing is assumed.
const MONTH_PATTERN = "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
const MONTH_NAMES = { jan: "January", feb: "February", mar: "March", apr: "April", may: "May", jun: "June", jul: "July", aug: "August", sep: "September", oct: "October", nov: "November", dec: "December" };
const monthName = (m) => MONTH_NAMES[String(m || "").slice(0, 3).toLowerCase()] || "";

export function graduationFrom(rawText) {
  const flat = String(rawText || "").replace(/\s+/g, " ");
  const named = [
    new RegExp(`(?:expected|expecting|graduat\\w*|completion)[^.;]{0,30}?\\b${MONTH_PATTERN}\\.?\\s+(20\\d\\d)\\b`, "i"),
    new RegExp(`\\b${MONTH_PATTERN}\\.?\\s+(20\\d\\d)\\s*\\(?\\s*(?:expected|anticipated|graduating)\\b`, "i")
  ];
  for (const re of named) {
    const m = re.exec(flat);
    if (m && monthName(m[1])) return { month: monthName(m[1]), year: m[2], text: `${monthName(m[1])} ${m[2]}` };
  }
  const yearOnly = [
    /\b(20\d\d)\s*\(\s*(?:expected|anticipated|graduating)\s*\)/i,
    /(?:expected|expecting|graduating|graduation|completion)[^.;]{0,30}?\b(20\d\d)\b/i
  ];
  for (const re of yearOnly) {
    const m = re.exec(flat);
    if (m) return { month: "", year: m[1], text: m[1] };
  }
  return null;
}

function draftFor(profile, job, fit) {
  const name = profile.name || "Your name";
  const contact = [profile.email, profile.phone].filter(Boolean).join(" · ");
  const bullets = letterBullets(fit);
  const grad = graduationFrom(profile.rawText);
  const student = grad
    ? `I'm a Computer Science and Engineering student graduating in ${grad.text}`
    : "I'm a Computer Science and Engineering student";
  // A gap label truncated from the posting can end in a half-open bracket; the
  // sentence has to read as one sentence, so drop the dangling fragment.
  const gap = clean(fit.missing[0]?.requirement || "")
    .replace(/\s*\([^)]*[…\.]{0,3}$/, "")
    .replace(/[…\s]+$/, "");
  const lines = [
    `Subject: Application — ${job.title} at ${job.company}`,
    "",
    `Hi ${job.company} team,`,
    "",
    `I'm applying for ${job.title}. ${student}, and I build web products end to end. Below is what lines up with your posting, with the receipt from my CV.`,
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


// PDF text extraction, in the browser: inflate each content stream with the
// platform DecompressionStream and pull the text-showing operators out of it.
export async function extractPdfText(buffer) {
  const bytes = new Uint8Array(buffer);
  const latin = new TextDecoder("latin1").decode(bytes);
  const chunks = [];
  const re = /stream\r?\n/g;
  let m;
  while ((m = re.exec(latin))) {
    const start = m.index + m[0].length;
    const end = latin.indexOf("endstream", start);
    if (end === -1) continue;
    const raw = bytes.subarray(start, end);
    try {
      const stream = new Blob([raw]).stream().pipeThrough(new DecompressionStream("deflate"));
      const data = new Uint8Array(await new Response(stream).arrayBuffer());
      const text = new TextDecoder("latin1").decode(data);
      if (/Tj|TJ/.test(text)) chunks.push(text);
    } catch { /* not a deflate stream; skip */ }
  }
  const source = chunks.length ? chunks.join("\n") : latin;
  return pdfOperatorsToText(source);
}

function pdfOperatorsToText(source) {
  const out = [];
  const tokenRe = /\((?:\\.|[^\\()])*\)|\bT[dD]\b|\bT\*\b|\bET\b/g;
  let line = "";
  let m;
  while ((m = tokenRe.exec(source))) {
    const token = m[0];
    if (token.startsWith("(")) {
      line += token.slice(1, -1).replace(/\\([()\\])/g, "$1").replace(/\\[0-9]{3}/g, " ");
    } else if (line.trim()) {
      out.push(line.trim());
      line = "";
    }
  }
  if (line.trim()) out.push(line.trim());
  return out.filter((l) => /[A-Za-z]/.test(l)).join("\n");
}

export const SAMPLE_JOBS = [
  { id: "sample:1", title: "Frontend Developer (React)", company: "Zeta Suite", location: "Mumbai, India (Hybrid)", remote: false, salary: "8-14 LPA", tags: ["react", "typescript", "tailwind"], description: "Build dashboards in React and TypeScript. Must have experience with REST APIs, Git, and modern CSS. Exposure to Next.js and testing with Jest is a plus. 1+ years experience preferred, freshers with strong projects considered.", url: "", published: "", source: "Sample" },
  { id: "sample:2", title: "Full Stack Engineer", company: "Nimbus Labs", location: "Bengaluru, India (Remote)", remote: true, salary: "10-18 LPA", tags: ["node", "react", "mongodb"], description: "Own features across a Node.js and React stack. You should be comfortable with MongoDB, REST APIs, authentication and deployment on AWS. Docker and CI/CD experience is a bonus.", url: "", published: "", source: "Sample" },
  { id: "sample:3", title: "Junior Software Engineer", company: "Tidewater Systems", location: "Pune, India (On-site)", remote: false, salary: "6-9 LPA", tags: ["java", "sql", "git"], description: "Work on Java services backed by SQL databases. Requires strong fundamentals in data structures, Git based workflows, and clear written communication. Linux familiarity expected.", url: "", published: "", source: "Sample" },
  { id: "sample:4", title: "React Native Developer", company: "Loop Mobility", location: "Remote, India", remote: true, salary: "9-15 LPA", tags: ["react native", "javascript", "firebase"], description: "Ship a consumer app in React Native with Firebase. JavaScript fundamentals, REST API integration, and Play Store release experience needed. TypeScript a plus.", url: "", published: "", source: "Sample" },
  { id: "sample:5", title: "Data Analyst", company: "Meridian Retail", location: "Mumbai, India (Hybrid)", remote: false, salary: "6-10 LPA", tags: ["sql", "python", "power bi"], description: "Turn retail data into decisions using SQL, Python and Power BI. Excel modelling, dashboards and stakeholder communication are core to the role. Experience with pandas and NumPy preferred.", url: "", published: "", source: "Sample" },
  { id: "sample:6", title: "Associate Product Engineer", company: "Kite Health", location: "Hyderabad, India (Remote)", remote: true, salary: "7-12 LPA", tags: ["next.js", "typescript", "supabase"], description: "Join a small team building patient-facing products in Next.js and TypeScript on Supabase. You should have shipped something real, be comfortable with Git, and care about accessibility and CSS detail.", url: "", published: "", source: "Sample" }
];


export const SNAPSHOT_JOBS = [
 {
  "id": "remotive:2091165",
  "title": "Full-Stack Developer",
  "company": "Fluence International, Inc.",
  "location": "Worldwide",
  "remote": true,
  "salary": "$3.5k–$5k/month",
  "tags": [
   "admin",
   "api",
   "AWS",
   "backend",
   "cloud",
   "docker"
  ],
  "description": "We’re looking for a pragmatic, security-minded Full-Stack Developer to help build and scale Fluence’s B2B products used by clinicians, researchers, and organizations in psychedelic-assisted therapy and mental health. You’ll work closely with and report to our Senior AI & Design Lead to turn product requirements into robust, secure, and well-documented applications, as well as maintain existing ones. What you’ll do • Build and maintain full-stack web applications using React and Next.js . • Architect reliable, performant backends and APIs; familiarity with AWS (Lambda, ECS/Fargate, API Gateway, RDS/DynamoDB, S3, CloudFront, Cognito, etc.) is important. AWS Bedrock and AWS CloudTrail experience is a plus. • Implement secure authentication, authorization, and role-based access for clinician, admin, and other user workflows. • Design data models and flows with privacy, auditability, and regulatory considerations in mind. • Integrate with internal and external APIs and third-party services used in our B2B stack. • Experience with LLM/AI features in production (guardrails, logging, security considerations). • Implement logging, monitor performance, and ship production-quality code. Datadog and Sentry experience is a plus. • Collaborate directly with the Senior AI & Design Lead for clear ownership, feedback, and iteration. • Maintain clear documentation of architecture, decisions, and interfaces for internal teams. • (Bonus) Use Convex or similar BaaS / serverless data platforms for rapid product delivery. • (Bonus) Build and maintain n8n workflows (webhooks, scheduled jobs,…",
  "url": "https://remotive.com/remote-jobs/software-development/full-stack-developer-2091165",
  "published": "2026-11-29T18:56:57",
  "source": "Remotive"
 },
 {
  "id": "jobicy:150994",
  "title": "Software Engineer - Secure Container Images",
  "company": "Canonical",
  "location": "Anywhere",
  "remote": true,
  "salary": "",
  "tags": [
   "Software Engineering",
   "Senior"
  ],
  "description": "With more than 10 billion pulls , Canonical's container images are trusted by developers worldwide to build and run software securely and at scale. That trust rests on our commitment to hardened, production-ready images. We are advancing the state of the art with a new generation of Ubuntu-based container images we call \"rocks\": minimal images engineered for performance and usability and backed by long-term security commitments. As a member of the team, you will own the path from upstream source to published image, turning open source software into tested, signed, and continuously maintained artifacts that developers can deploy with confidence. This is fast-paced, multi-disciplinary software engineering. Because most of the software we package originates from third-party upstreams, you will work across a broad range of container technologies and hundreds of open source projects, often in several programming languages, integrating and maintaining them so they are easy to consume on Ubuntu. Automation is central to the role: you will build the pipelines that package, build, test, and publish images at scale. Your seniority in this role will reflect your software engineering experience and your ability to mentor and guide more junior colleagues. Location: This role is based in the EMEA region This role entails • Build and maintain a growing portfolio of high-quality, hardened container images • Design and operate automated CI/CD pipelines that build, test, scan, sign, publish, promote, and retire images across environments and architectures • Write tooling and tests to assess…",
  "url": "https://jobicy.com/jobs/150994-software-engineer-secure-container-images",
  "published": "2026-12-22T02:36:45+00:00",
  "source": "Jobicy"
 },
 {
  "id": "jobicy:151013",
  "title": "Distributed Systems Testing Software Engineer, Python / Go",
  "company": "Canonical",
  "location": "Anywhere",
  "remote": true,
  "salary": "",
  "tags": [
   "QA & Testing",
   "Any"
  ],
  "description": "Canonical is a leading provider of open source software and operating systems to the global enterprise and technology markets. Our platform, Ubuntu, is very widely used in breakthrough enterprise initiatives such as public cloud, data science, AI, engineering innovation, and IoT. Our customers include the world's leading public cloud and silicon providers, and industry leaders in many sectors. The company is a pioneer of global distributed collaboration, with 1200+ colleagues in 75+ countries and very few office-based roles. Teams meet two to four times yearly in person, in interesting locations around the world, to align on strategy and execution. The company is founder-led, profitable, and growing. We are hiring a Software Engineer for Distributed Systems Testing with a passion for building and validating resilient distributed systems. You drive the success of those leveraging Canonical’s Ubuntu and Juju to build multi-cloud deployable applications. We see quality engineering as a first class engineering practice and are looking for people who can bring deep engineering insights and a data driven approach to testing, test automation, reporting and data analytics. The Distributed Systems testing team at Canonical is responsible for the high quality of Canonical’s Cloud solutions based on for example Juju, Terraform, OpenStack, or Kubernetes. Systems are tested and deployed under highly diverse conditions, from bare metal in customer data centers to public clouds such as AWS, GCE, Azure. As a software engineer you will have the opportunity to develop CI pipelines which…",
  "url": "https://jobicy.com/jobs/151013-distributed-systems-testing-software-engineer-python-go",
  "published": "2026-12-22T02:36:07+00:00",
  "source": "Jobicy"
 },
 {
  "id": "jobicy:153449",
  "title": "Software Engineer - Auth",
  "company": "Supabase",
  "location": "Anywhere",
  "remote": true,
  "salary": "",
  "tags": [
   "Software Engineering",
   "Any"
  ],
  "description": "About Supabase Supabase is the Postgres development platform, built by developers for developers. We provide a complete backend solution including Database, Auth, Storage, Edge Functions, Realtime, and Vector Search. All services are deeply integrated and designed for growth. About the role Auth , written in Go (server) and with client libraries for TypeScript , SSR and for other frameworks and technologies, is one of the most popular products in the Supabase stack. We are seeking someone to help us build new and maintain existing Auth features. What you’ll be responsible for • Designing and implementing secure, scalable authentication features in Go and TypeScript. • Working across the stack: from server-side protocols to client-side libraries for frameworks like Next.js. • Owning the performance, reliability, and scalability of the Auth server across Supabase's infrastructure. • Contributing to the evolution of our Auth architecture, including support for OAuth, OIDC, SAML, and other protocols. • Planning and executing safe database migrations across a large fleet of Postgres instances. • Building and improving observability: metrics, tracing, alerting, and dashboards to keep the system healthy at scale. • Writing and reviewing RFCs as part of our product development process. • Collaborating with engineers across Supabase to ensure a seamless experience for developers using our tools. • Supporting the community and responding to developer feedback on GitHub, Discord, and other channels. You might be a good fit if you • (Required) Have 4+ years of professional experience…",
  "url": "https://jobicy.com/jobs/153449-software-engineer-auth",
  "published": "2026-12-19T02:46:56+00:00",
  "source": "Jobicy"
 },
 {
  "id": "remotive:2091138",
  "title": "Senior React Full-stack Developer",
  "company": "Lemon.io",
  "location": "USA, Canada, South Africa, Morocco, Europe, APAC, Latin America (LATAM), Western Asia (Middle East)",
  "remote": true,
  "salary": "",
  "tags": [
   ".Net",
   "android",
   "AWS",
   "C++",
   "fullstack",
   "golang"
  ],
  "description": "Lemon.io helps companies in the US and Europe hire experienced engineers, from funded startups to teams like Klarna, Retool, and Pinterest. We’ve been doing this since 2015, and more than 1,500 companies have hired engineers through us. What you get • Competitive rate, based on your seniority and skills • We find the projects. No client hunting or rate negotiations. We match you manually based on your skills and preferences. • Flexible schedule. Work async or with a small overlap with the team’s hours. • No micromanagement, no screen trackers • Direct work with clients, most of them with technical backgrounds • Ongoing support from your application through every project, plus a community of engineers from 75+ countries Who we’re looking for Senior Node & React Developers with: • 5+ years of software development experience • Relevant commercial experience, meeting one of these combinations: React.js: 3+ years, Node.js: 5+ years React.js: 5+ years, Node.js: 3+ years • 2+ years of commercial experience with Next.js • Expertise in TypeScript, AWS and AI-assisted coding is a must. Other requirements: • You own problems end-to-end: you identify the issue, design and build the solution, and ship it to production. • You can demonstrate business impact with concrete results (e.g., faster processing, lower costs, more users, fewer incidents). • You have advanced English: you discuss business topics, explain your decisions, raise issues early, and present yourself and your results confidently on client calls. • You work remotely on a full-time basis and deliver independently, without…",
  "url": "https://remotive.com/remote-jobs/software-development/senior-react-full-stack-developer-2091138",
  "published": "2026-12-18T17:17:18",
  "source": "Remotive"
 },
 {
  "id": "himalayas:https://himalayas.app/companies/dripworks-inc/jobs/zoho-developer-position",
  "title": "Zoho Developer Position",
  "company": "DripWorks, Inc",
  "location": "India",
  "remote": true,
  "salary": "",
  "tags": [
   "Software-Engineer",
   "Software-Developer",
   "Zoho-Developer",
   "Integration-Developer",
   "Technical-Support-Engineer"
  ],
  "description": "This is a remote position. ****Work-from-Home India**** DripWorks Inc. is looking for a Software Engineer. We are currently expanding our support operations for our Zoho One Apps, and we are seeking technology enthusiasts to join our support team. Our team is comprised of people from various professional backgrounds, with our most successful team members having prior experience using, configuring, and troubleshooting modern business software. This role requires a deep understanding of cloud software architecture, strong technical expertise, and excellent leadership skills. Duties Team member for development on company projects around Zoho Inventory, integration with Veeqo, BigCommerce, MaxMind, ShipperHQ and CRM implementations and improvements Manage Dripworks staff expectations and goal setting throughout engagement Deliver tested and optimized code/automation workflows Escalate software bugs to Dripworks team admins Confidently share ideas and build solutions for process improvement while understanding that change takes time Ability to explain what an API is and talk about the different ways that applications \"speak\" to each other Provide technical leadership to guide and build a team of software engineers / contractors Develop and implement software architecture to align with product and business goals Foster a collaborative and innovative team culture to promote learning and improvement Project Management Collaborate with product managers, designers, and other stakeholders to define project requirements and priorities Coding and Development Participate in hands-on…",
  "url": "https://himalayas.app/companies/dripworks-inc/jobs/zoho-developer-position?utm_source=api",
  "published": 1797942082,
  "source": "Himalayas"
 },
 {
  "id": "himalayas:https://himalayas.app/companies/jumpcloud/jobs/software-engineer-developer-experience-india",
  "title": "Software Engineer, Developer Experience - India",
  "company": "JumpCloud",
  "location": "India",
  "remote": true,
  "salary": "",
  "tags": [
   "Software-Engineer",
   "Developer-Experience-Engineer",
   "DevOps-Engineer",
   "Platform-Engineer",
   "Build-Engineer"
  ],
  "description": "All roles at JumpCloud ® are Remote unless otherwise specified in the Job Description. About JumpCloud ® JumpCloud ® is the AI-powered unified IT management platform designed to secure the modern workforce. By consolidating identity, device, and access management, JumpCloud provides intelligent, secure IT that scales from human users to autonomous AI agents. We help organizations around the globe eliminate complexity and turn AI risk into an optimized advantage, ensuring the right people and agents have secure access to the right resources at all times. JumpCloud is Intelligent, Secure IT. About the Role We're hiring a Software Engineer III to join the Developer Experience (DevEx) team within JumpCloud 's Cloud Platform organization. DevEx exists to make every JumpCloud engineer faster and safer. We own the paths code takes from a laptop to production: build systems, CI/CD pipelines, test infrastructure, developer tooling, and the internal developer platform. This is a hands-on engineering role. You'll write code most days, treat our engineers as your customers, and measure your success by how much friction you remove for them. What You'll Be Doing • Design, build, and maintain CI/CD pipelines (GitHub Actions, Argo CD) that are fast, reliable, and secure by default. • Write production-quality Go, Python, or TypeScript for internal tools, CLIs, platform APIs, and automation that teams use every day. • Build self-service golden paths so engineers can create a new service, environment, or pipeline in minutes, without filing tickets. • Improve build and test performance with…",
  "url": "https://himalayas.app/companies/jumpcloud/jobs/software-engineer-developer-experience-india?utm_source=api",
  "published": 1797931064,
  "source": "Himalayas"
 },
 {
  "id": "himalayas:https://himalayas.app/companies/makerble/jobs/ruby-on-rails-developer",
  "title": "Ruby on Rails Developer",
  "company": "Makerble",
  "location": "India",
  "remote": true,
  "salary": "",
  "tags": [
   "Ruby-On-Rails-Developer",
   "Backend-Engineer",
   "Software-Engineer",
   "Web-Developer",
   "Full-Stack-Developer"
  ],
  "description": "1. Design, develop, and maintain efficient and reliable Ruby on Rails applications 2. Write clean, maintainable, and reusable code following coding standards and best practices. Implement and integrate RESTful APIs and third-party services to support frontend functionality 3. Perform thorough testing and debugging to identify and fix any issues or bugs 4. Collaborate with the frontend team to ensure seamless integration between frontend and backend components 5. Develop and optimize database schemas and queries for performance and scalability 6. Collaborate with cross-functional teams, including frontend developers, designers, and product managers, to understand project requirements and translate them into backend solutions 7. Optimize application performance and scalability, ensuring smooth and efficient operations 8. Stay up to date with the latest trends, tools, and advancements in Ruby on Rails and backend development 9. Collaborate with the DevOps team to deploy and maintain backend applications in production environments Makerble ® is a digital platform, built for nonprofits, that combines case management , surveys and outcomes reporting . We handle your admin so you can focus on impact. Originally posted on Himalayas",
  "url": "https://himalayas.app/companies/makerble/jobs/ruby-on-rails-developer?utm_source=api",
  "published": 1797928110,
  "source": "Himalayas"
 },
 {
  "id": "remoteok:1137793",
  "title": "Software Engineer AI Tooling",
  "company": "Supabase",
  "location": "Remote",
  "remote": true,
  "salary": "",
  "tags": [
   "dev",
   "design",
   "front end",
   "customer support",
   "testing",
   "marketing"
  ],
  "description": "About Supabase Supabase is the Postgres development platform, built by developers for developers. We provide a complete backend solution including Database, Auth, Storage, Edge Functions, Realtime, and Vector Search. All services are deeply integrated and designed for growth. About the Role Weâre looking for a Software Engineer to join our AI Tooling team and help shape how developers and agents build with Supabase. You'll build and own our AI tooling, including agents, the MCP server, agent skills and the dashboard assistant, and as the space moves you'll build the tooling for new technologies too. You'll build it all eval-first: every tool ships with evals and metrics, so we know, with evidence, that it makes agents better rather than worse. You'll work closely with the Docs, CLI, Frontend and SDK teams, and with the AI Tooling Infrastructure engineers who run these services in production. Other teams contribute to AI Tooling to improve Supabase's agentic capabilities, and you'll help them do that while keeping the quality bar high. This role is ideal for someone who thrives in async, fast-paced environments and is excited about building developer tools that scale to millions. What Youâll Be Responsible For • Build and improve the AI tooling we run today, including the MCP server, agent skills, agents and the Assistant. • Make new Supabase products usable by agents from day one: tools, skills and evals for new product surfaces. Also build tooling for new AI technologies as they emerge: prototype quickly, evaluate honestly, and decide with the team what is worth…",
  "url": "https://remoteOK.com/remote-jobs/remote-software-engineer-ai-tooling-supabase-1137793",
  "published": "2026-11-13T00:00:15+00:00",
  "source": "RemoteOK"
 },
 {
  "id": "remoteok:1137527",
  "title": "Senior Software Engineer II Applied AI",
  "company": "Wrapbook",
  "location": "Remote",
  "remote": true,
  "salary": "",
  "tags": [
   "dev",
   "design",
   "amazon",
   "sys admin",
   "backend",
   "infosec"
  ],
  "description": "About Us: Wrapbook is the AI platform for production finance. Weâre building a system of action that puts finance teams in control of their whole production, from payroll, to spend, to accounting. Built for feature films, TV, and commercials, Wrapbook is trusted by teams at Netflix, Paramount, Anonymous Content, and more. With backing from Andreessen Horowitz, Bessemer Venture Partners, and Jeffrey Katzenberg's WndrCo, our team of 350+ is using AI to transform how finance teams work and empower them to do more with less. The Opportunity: Senior Software Engineer II, Applied AI (Remote - USA / Canada) We are looking for a Senior Software Engineer II, Applied AI to join our Agentic Systems team, where you'll build AI agents that automate workflows for teams across Wrapbook. You'll partner directly with internal teams like Marketing, Sales, Support, Operations and Finance to find high-leverage processes, then design, ship and iterate on agents that take real work off their plates. This is a chance to define how a 400+ person company runs on AI. You'll see the impact of your work every day, while shaping the patterns, tools and standards for how we build agents at Wrapbook. What Youâll Do: • Design and build production-grade AI agents with LangGraph that automate multi-step workflows for internal teams across Wrapbook • Deploy, run and scale agents on Amazon Bedrock AgentCore, using its runtime, memory, identity and gateway capabilities to make them secure and reliable, while tracking what they cost to run and keeping it efficient as usage grows • Partner with internal…",
  "url": "https://remoteOK.com/remote-jobs/remote-senior-software-engineer-ii-applied-ai-wrapbook-1137527",
  "published": "2026-10-15T16:00:03+00:00",
  "source": "RemoteOK"
 }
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
        const limit = Math.min(Math.max(Number(args.limit) || 16, 1), 30);
        let payload = null;
        try {
          const res = await doFetch(`${endpoint}?q=${encodeURIComponent(q)}&geo=${encodeURIComponent(geo)}&limit=${limit}`);
          if (res.ok) payload = await res.json();
        } catch { payload = null; }
        const live = Boolean(payload && payload.live && payload.jobs && payload.jobs.length);
        const roleWords = (q || "").toLowerCase().split(/\s+/).filter((w) => w.length > 2);
        const titleOk = (j) => {
          const title = String(j.title || "").toLowerCase();
          const blob = `${title} ${String(j.description || "").slice(0, 400)}`;
          if (ROLE_BLOCK.test(title)) return false;
          if (!ROLE_ALLOW.test(title)) return false;
          if (LANG_BLOCK.test(blob)) return false;
          if (!indiaEligible(j.location, j.title)) return false;
          return true;
        };

        // With no live answer, the bundled snapshot of real listings is a better
        // base than the sample openings: same shape, real postings, real links.
        let jobs = (live ? payload.jobs : SNAPSHOT_JOBS).filter(titleOk);
        let usedSnapshot = !live;
        // A source can rate-limit or fail. Whatever is missing is topped up from
        // the cache instead of leaving a thin or empty shortlist.
        if (jobs.length < 8) {
          const have = new Set(jobs.map((j) => `${j.title}|${j.company}`.toLowerCase()));
          const fallback = (live ? SNAPSHOT_JOBS : SAMPLE_JOBS).filter(titleOk)
            .filter((j) => !have.has(`${j.title}|${j.company}`.toLowerCase()));
          if (fallback.length) { jobs = jobs.concat(fallback).slice(0, 30); usedSnapshot = true; }
        }
        state.jobs = jobs;
        state.live = live && !usedSnapshot;
        state.snapshot = usedSnapshot;
        state.sources = live ? payload.sources || [] : ["cached snapshot"];
        state.query = q;
        state.geo = geo;
        state.family = (payload && payload.family) || "general";
        return {
          count: jobs.length,
          live,
          usedSnapshot,
          perSource: (payload && payload.perSource) || {},
          sources: state.sources,
          note: usedSnapshot
            ? `Live sources came back thin, so ${jobs.length} rows are topped up with a cached snapshot of real listings bundled with the site.`
            : live
              ? "Live listings from public job APIs, filtered to roles in your discipline."
              : "Live sources did not answer, so these are sample openings bundled with the site.",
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
        const geoOk = (j) => (/india|worldwide|anywhere|apac|asia/i.test(String(j.location || "")) ? 10 : 0);
        // How close the opening is to the work this visitor wants. The posting
        // body counts: a "Frontend Software Engineer" that says React / Next.js
        // in its first lines is React work, whatever the title calls it.
        const STACK = {
          frontend: [/react|next\.?js|full.?stack|mern|front.?end/, /react|next\.?js|full.?stack/],
          fullstack: [/full.?stack|react|next\.?js|mern/, /full.?stack|react|next\.?js/],
          backend: [/back.?end|node\.?js|python|java\b|golang|go\b|api|django|rails|php/, /back.?end|node|python|api/],
          data: [/data|analyst|analytics|machine learning|ml\b|scientist|sql/, /data|analyst|python|sql/],
          mobile: [/android|ios|flutter|react native|mobile/, /android|ios|flutter|mobile/],
          general: [/software|engineer|developer|react|full.?stack/, /react|next\.?js|full.?stack/]
        }[state.family] || [/(software|engineer|developer)/, /(react|full.?stack)/];
        const stackTier = (j) => {
          const t = String(j.title || "").toLowerCase();
          const d = String(j.description || "").slice(0, 900).toLowerCase();
          if (STACK[0].test(t)) return 2;
          if (STACK[1].test(d)) return 2;
          if (/front.?end|web (developer|engineer)|javascript|typescript|node\.?js|engineer|developer/.test(t)) return 1;
          return 0;
        };
        const asked = (state.query || "").toLowerCase().split(/\s+/).filter((w) => w.length > 3);
        const discOk = (j) => {
          const t = String(j.title || "").toLowerCase();
          let s = 0;
          if (asked.some((w) => t.includes(w))) s += 6;
          if (/senior|staff|lead|principal|director|manager|sr\./.test(t)) s -= 14;
          return s;
        };
        const detailOk = (j, fit) => Math.min(10, Math.max(0, (fit.total - 4) * 2));
        // Ordered by relevance to the search first (the stack that was asked for),
        // then by coverage, then India-eligible and detailed postings. The card
        // says so, because that order can put 60% above 75%.
        const scored = jobs
          .map((job) => {
            const fit = scoreFit(profile, job);
            const stack = stackTier(job);
            const rank = fit.score + geoOk(job) + discOk(job) + detailOk(job, fit);
            return { ...job, fit, stack, rank };
          })
          .sort((a, b) => (b.stack - a.stack) || (b.fit.score - a.fit.score) || (b.rank - a.rank));
        state.scored = scored;
        state.chosen = scored[0] || null;
        // What to close next: a plain frequency count of the named gaps across
        // every posting this run matched. Long sentence-shaped gaps are skipped
        // so the list stays on named skills.
        const gapCounts = new Map();
        for (const job of scored) {
          for (const miss of job.fit.missing) {
            const label = String(miss.requirement || "");
            if (!label || label.length > 48) continue;
            // Years-of-experience and degree lines are not learnable skills, so
            // they stay out of the "what to close next" list.
            if (/\b(years?|degree|bachelor|master|b\.?tech|b\.?e\.)\b/i.test(label)) continue;
            const key = label.toLowerCase();
            const prev = gapCounts.get(key);
            gapCounts.set(key, { label, count: (prev ? prev.count : 0) + 1 });
          }
        }
        const nextSkills = [...gapCounts.values()]
          .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
          .slice(0, 3);
        // The plan belongs to one posting: the best match if anything in it can
        // be closed by building, otherwise the best match that can.
        let planJob = null;
        for (const j of scored.slice(0, 5)) {
          const plan = stepsToTarget(j.fit);
          if (plan.steps.length) { planJob = { id: j.id, title: j.title, company: j.company, ...plan }; break; }
        }
        const top = Math.min(Math.max(Number(args.top) || 5, 1), scored.length || 1);
        return {
          ranked: scored.slice(0, top).map((j) => ({
            id: j.id,
            title: j.title,
            company: j.company,
            score: j.fit.score,
            enoughDetail: j.fit.enoughDetail,
            evidenced: j.fit.evidenced,
            total: j.fit.total,
            stack: j.fit.matched
              .map((m) => m.requirement)
              .filter((r) => /^(react|next\.js|typescript|javascript|node\.js|vue|angular|react native)$/i.test(r))
              .slice(0, 3),
            matched: j.fit.matched.map((m) => ({ requirement: m.requirement, evidence: m.evidence, posting: m.posting || "" })),
            missing: j.fit.missing.map((m) => m.requirement),
            learnableGaps: j.fit.missing.filter((m) => isLearnable(m.requirement)).length,
            plan: planJob && planJob.id === j.id ? planJob : null,
            extra: j.fit.extra
          })),
          chosen: state.chosen ? { id: state.chosen.id, title: state.chosen.title, company: state.chosen.company } : null,
          to90: state.chosen && state.chosen.fit && state.chosen.fit.enoughDetail
            ? { id: state.chosen.id, title: state.chosen.title, company: state.chosen.company, ...stepsToTarget(state.chosen.fit) }
            : null,
          nextSkills,
          nextOf: scored.length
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
