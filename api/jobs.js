// Job search proxy. Four public, key-less sources, normalised into one shape.
// Jobicy, Remotive, Remote OK and Himalayas all ask to be credited and to send
// the visitor to the original listing; every row keeps its source name and URL.
//
// The browser cannot call these directly (CORS), so this function does it and
// does the first pass of filtering: a role family from the query is expanded
// into the tags these boards actually index, adjacent titles are kept, and the
// writers / recruiters / sales rows that come back from fuzzy search are
// dropped here so the shortlist slots go to real engineering roles.

const JOBICY = "https://jobicy.com/api/v2/remote-jobs";
const REMOTIVE = "https://remotive.com/api/remote-jobs";
const REMOTEOK = "https://remoteok.com/api";
const HIMALAYAS = "https://himalayas.app/jobs/api";

const UA = "ProofFit/0.1 (+https://prooffit-seven.vercel.app)";

// These boards rate-limit, and a demo should not go thin because one of them
// said no this minute. Keep the last good rows per source in memory (a warm
// function instance serves the next search from here) and fall back to them
// when a fetch fails or comes back empty.
const MEMO = new Map();
const MEMO_TTL = 10 * 60 * 1000;
async function remembered(key, load) {
  const hit = MEMO.get(key);
  if (hit && Date.now() - hit.at < MEMO_TTL) return hit.rows;
  try {
    const rows = await load();
    if (rows && rows.length) { MEMO.set(key, { at: Date.now(), rows }); return rows; }
  } catch (err) {
    if (hit) return hit.rows;
    throw err;
  }
  return hit ? hit.rows : [];
}

const strip = (html) =>
  String(html || "")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<li[^>]*>/gi, " • ")
    .replace(/<\/(p|div|li|h[1-6])>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#39;|&rsquo;|&apos;/g, "'")
    .replace(/&quot;|&ldquo;|&rdquo;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

const indiaish = (loc) => /india|worldwide|anywhere|apac|asia|global/i.test(String(loc || ""));

// The visitor is in India. A posting locked to a country he cannot work from is
// not a lead, it is noise: it wastes a shortlist slot and makes the list look
// like it was scraped without reading it. Keep India, APAC, Asia, worldwide and
// unqualified remote; drop anything pinned to a country or region elsewhere.
const REGION_LOCK = /(united states|u\.s\.|usa\b|canada|united kingdom|\buk\b|england|london|germany|france|spain|netherlands|poland|portugal|ireland|brazil|mexico|argentina|colombia|chile|australia|new zealand|singapore|japan|korea|philippines|vietnam|thailand|indonesia|malaysia|pakistan|bangladesh|sri lanka|uae|dubai|israel|south africa|nigeria|kenya|egypt|turkey|emea|europe|latam|americas|nearshore|timezone|time zone)/i;
const bareRemote = (s) => !s || /^(remote|anywhere|worldwide|global|remote,? ?(worldwide|anywhere))$/i.test(s);
function indiaEligible(location, title) {
  const s = String(location || "").trim();
  if (REGION_LOCK.test(String(title || ""))) return false;
  if (indiaish(s)) return true;
  return bareRemote(s);
}

// Engineering roles only. Adjacent titles are deliberately kept: a search for
// "frontend developer" should still surface a web engineer or a full-stack role.
const ROLE_ALLOW = /(developer|engineer|frontend|front[- ]end|backend|back[- ]end|full[- ]?stack|software|react|next\.?js|node\.?js|typescript|javascript|python|golang|java\b|devops|sre|mobile|android|ios|flutter|web|ui\b|programmer|sde\b|mern|mean\b)/i;
const ROLE_BLOCK = /(compliance|mechanical|hardware|civil engineer|electrical|chemical|manufacturing|industrial|office assistant|sales|customer engineer|solutions engineer|solutions architect|support engineer|service desk|help ?desk|copywriter|writer|recruiter|support|accountant|marketing|seo|content|customer service|admin|product manager|manager|nurse|teacher|driver|data entry|virtual assistant|video editor|creative|executive assistant|paralegal|bookkeep|social media|business analyst|success manager|talent|sourcer|translator|interpreter|desarrollador|ingeniero)/i;
const LANG_BLOCK = /(german|deutsch|fran[cç]ais|french|espa[nñ]ol|spanish|dutch|portugu[eê]s|portuguese|italiano|italian|japanese|korean|mandarin|polish|russian|arabic|turkish|vietnamese|thai|indonesian|swedish|danish|norwegian|hebrew|greek|czech|romanian|hungarian|finnish)/i;

// What "the work this visitor asked for" looks like in a title, per role family.
// Ordering uses it so a backend search does not float React roles to the top.
const SIGNALS = {
  frontend: { strong: /(react|next\.?js|full[- ]?stack|mern|mean\b|front[- ]?end)/i, adjacent: /(web|javascript|typescript|ui|node\.?js)/i },
  fullstack: { strong: /(full[- ]?stack|react|next\.?js|mern|mean\b)/i, adjacent: /(front[- ]?end|back[- ]?end|node\.?js|web)/i },
  backend: { strong: /(back[- ]?end|node\.?js|python|java\b|golang|go\b|api|django|spring|rails|php)/i, adjacent: /(software|engineer|developer|systems|platform)/i },
  data: { strong: /(data|analyst|analytics|machine learning|ml\b|scientist|sql)/i, adjacent: /(python|engineer|developer|platform)/i },
  mobile: { strong: /(android|ios|flutter|react native|mobile)/i, adjacent: /(engineer|developer)/i },
  general: { strong: /(software|engineer|developer|react|full[- ]?stack)/i, adjacent: /./ }
};

async function getJson(url, ms = 6500) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), ms);
  try {
    const res = await fetch(url, {
      signal: ctl.signal,
      headers: { accept: "application/json", "user-agent": UA }
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

// Turn the visitor's query into the tags these four boards index. A role word
// ("frontend") plus its real-world siblings, so adjacent titles survive.
function planFor(query) {
  const q = String(query || "").toLowerCase();
  const family = /front|react|next|ui\b|web\b/.test(q)
    ? "frontend"
    : /full|stack|mern|mean/.test(q)
      ? "fullstack"
      : /back|node|api|python|java|django|go\b|php/.test(q)
        ? "backend"
        : /data|analyst|machine|ml\b/.test(q)
          ? "data"
          : /mobile|android|ios|flutter/.test(q)
            ? "mobile"
            : "general";
  const tags = {
    frontend: ["react", "frontend", "javascript", "typescript", "nextjs", "full-stack"],
    fullstack: ["full-stack", "react", "node", "javascript", "typescript"],
    backend: ["node", "backend", "python", "java", "api"],
    data: ["data", "python", "sql", "analyst"],
    mobile: ["android", "ios", "flutter", "react-native"],
    general: ["developer", "engineer", "software", "javascript"]
  }[family];
  const searches = {
    frontend: ["frontend", "react", "javascript", "full stack"],
    fullstack: ["full stack", "react", "node"],
    backend: ["backend", "node", "python"],
    data: ["data", "python", "analyst"],
    mobile: ["android", "ios", "flutter"],
    general: ["software developer", "developer", "engineer"]
  }[family];
  return { family, tags, searches };
}

function keep(job) {
  const title = String(job.title || "");
  const blob = `${title} ${String(job.description || "").slice(0, 600)}`;
  if (!title) return false;
  if (/job template|template:|test job|sample job|placeholder|dummy/i.test(title)) return false;
  if (ROLE_BLOCK.test(title)) return false;
  if (!ROLE_ALLOW.test(title)) return false;
  if (LANG_BLOCK.test(blob)) return false;
  if (String(job.description || "").length < 120) return false;
  if (!indiaEligible(job.location, title)) return false;
  return true;
}

async function fromJobicy(tags) {
  const urls = tags.slice(0, 5).map((tag) => {
    const url = new URL(JOBICY);
    url.searchParams.set("count", "50");
    url.searchParams.set("tag", tag);
    return url.toString();
  });
  // Jobicy also filters by region, which is how its India/APAC slice is reached.
  for (const geo of ["india", "apac"]) {
    const url = new URL(JOBICY);
    url.searchParams.set("count", "50");
    url.searchParams.set("geo", geo);
    urls.push(url.toString());
  }
  const pages = await Promise.allSettled(urls.map((u) => getJson(u)));
  const out = [];
  for (const page of pages) {
    if (page.status !== "fulfilled") continue;
    const jobs = page.value.jobs || page.value.data || [];
    for (const j of jobs) {
      out.push({
        id: `jobicy:${j.id}`,
        title: j.jobTitle || j.title || "Untitled role",
        company: j.companyName || j.company || "Unknown company",
        location: j.jobGeo || j.candidate_required_location || "Remote",
        remote: true,
        type: j.jobType || j.job_type || "",
        salary: j.annualSalaryMin ? `${j.annualSalaryMin}-${j.annualSalaryMax || ""} ${j.salaryCurrency || ""}`.trim() : "",
        tags: (j.jobIndustry || []).concat(j.jobLevel || []).slice(0, 8),
        description: strip(j.jobDescription || j.description || "").slice(0, 4000),
        url: j.url || j.jobUrl || "",
        published: j.pubDate || "",
        source: "Jobicy"
      });
    }
  }
  return out;
}

async function fromRemotive(searches) {
  const urls = [
    `${REMOTIVE}?category=software-dev&limit=50`,
    ...searches.slice(0, 4).map((s) => `${REMOTIVE}?search=${encodeURIComponent(s)}&limit=30`)
  ];
  const pages = await Promise.allSettled(urls.map((u) => getJson(u)));
  const out = [];
  for (const page of pages) {
    if (page.status !== "fulfilled") continue;
    for (const j of page.value.jobs || []) {
      out.push({
        id: `remotive:${j.id}`,
        title: j.title || "Untitled role",
        company: j.company_name || "Unknown company",
        location: j.candidate_required_location || "Remote",
        remote: true,
        type: j.job_type || "",
        salary: j.salary || "",
        tags: (j.tags || []).slice(0, 8),
        description: strip(j.description || "").slice(0, 4000),
        url: j.url || "",
        published: j.publication_date || "",
        source: "Remotive"
      });
    }
  }
  return out;
}

// Remote OK indexes by tag, so ask it for the tags rather than taking the raw
// recent feed (which is mostly whatever was posted last, in any discipline).
async function fromRemoteOK(tags) {
  const wanted = tags.slice(0, 4);
  const pages = await Promise.allSettled(wanted.map((t) => getJson(`${REMOTEOK}?tag=${encodeURIComponent(t)}`, 7000)));
  const out = [];
  for (const page of pages) {
    if (page.status !== "fulfilled") continue;
    const rows = Array.isArray(page.value) ? page.value : [];
    for (const j of rows) {
      if (!j || !j.position) continue;
      out.push({
        id: `remoteok:${j.id || j.slug || j.position}`,
        title: j.position,
        company: j.company || "Unknown company",
        location: j.location || "Remote",
        remote: true,
        type: "",
        salary: j.salary_min ? `$${Math.round(j.salary_min / 1000)}k-$${Math.round((j.salary_max || j.salary_min) / 1000)}k` : "",
        tags: (j.tags || []).slice(0, 8),
        description: strip(j.description || "").slice(0, 4000),
        url: j.url || j.apply_url || "",
        published: j.date || "",
        source: "RemoteOK"
      });
    }
  }
  return out;
}

// Himalayas returns twenty a page. The cursor is sequential, the offset is not,
// so read many pages in parallel rather than only the newest twenty. That is
// what surfaces the India-located postings buried past the first few pages.
async function fromHimalayas(pages = 30) {
  const urls = Array.from({ length: pages }, (_, i) => `${HIMALAYAS}?limit=20&offset=${i * 20}`);
  const responses = await Promise.allSettled(urls.map((u) => getJson(u, 8000)));
  const out = [];
  for (const response of responses) {
    if (response.status !== "fulfilled") continue;
    const data = response.value;
    for (const j of data.jobs || []) {
      out.push({
        id: `himalayas:${j.guid || j.id || j.title}`,
        title: j.title || "Untitled role",
        company: j.companyName || j.company || "Unknown company",
        location: (j.locationRestrictions || []).join(", ") || "Remote",
        remote: true,
        type: j.employmentType || "",
        salary: j.minSalary ? `${j.minSalary}-${j.maxSalary || ""} ${j.currency || ""}`.trim() : "",
        tags: (j.categories || []).slice(0, 8),
        description: strip(j.description || j.excerpt || "").slice(0, 4000),
        url: j.applicationLink || j.guid || "",
        published: j.pubDate || "",
        source: "Himalayas"
      });
    }
  }
  return out;
}

module.exports = async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Cache-Control", "s-maxage=600, stale-while-revalidate=3600");
  const params = new URL(req.url, "http://localhost").searchParams;
  const q = (params.get("q") || "").slice(0, 80).trim();
  const geo = (params.get("geo") || "india").slice(0, 24).trim();
  const limit = Math.min(Math.max(parseInt(params.get("limit") || "16", 10) || 16, 1), 40);
  const plan = planFor(q);

  const errors = [];
  const batches = await Promise.allSettled([
    remembered(`jobicy:${plan.tags.join(",")}`, () => fromJobicy(plan.tags)),
    remembered(`remotive:${plan.searches.join(",")}`, () => fromRemotive(plan.searches)),
    remembered(`remoteok:${plan.tags.join(",")}`, () => fromRemoteOK(plan.tags)),
    remembered("himalayas:30", () => fromHimalayas(30))
  ]);
  const names = ["jobicy", "remotive", "remoteok", "himalayas"];
  let jobs = [];
  const perSource = {};
  for (const [i, b] of batches.entries()) {
    if (b.status === "fulfilled") {
      const rows = b.value.filter(keep);
      perSource[names[i]] = rows.length;
      jobs = jobs.concat(rows);
    } else {
      perSource[names[i]] = 0;
      errors.push(`${names[i]}: ${b.reason && b.reason.message}`);
    }
  }

  // Same opening syndicated on two boards: keep the first, prefer the row that
  // carries a description (that is what the Matcher scores against).
  const seen = new Map();
  for (const job of jobs) {
    const key = `${job.title}|${job.company}`.toLowerCase().replace(/[^a-z0-9|]/g, "").replace(/\s+/g, "");
    const prev = seen.get(key);
    if (!prev || (prev.description || "").length < (job.description || "").length) seen.set(key, job);
  }
  jobs = [...seen.values()];

  // India-eligible first, then the work this visitor wants, then roles that do
  // not ask for a decade of seniority. Nothing is dropped for being senior; it
  // just sorts below the roles a final-year student can actually apply to.
  const signal = SIGNALS[plan.family] || SIGNALS.general;
  const rank = (j) => {
    const title = String(j.title || "");
    const loc = indiaish(j.location) ? 2 : 0;
    const disc = signal.strong.test(title) ? 3 : signal.adjacent.test(title) ? 2 : 1;
    const senior = /(senior|staff|lead|principal|head of|director|manager|sr\.)/i.test(title) ? -2 : 0;
    return loc + disc + senior;
  };
  jobs.sort((a, b) => {
    const d = rank(b) - rank(a);
    if (d) return d;
    return String(b.published || "").localeCompare(String(a.published || ""));
  });

  const india = jobs.filter((j) => indiaish(j.location));
  const ordered = india.concat(jobs.filter((j) => !indiaish(j.location)));

  res.status(200).json({
    query: q,
    geo,
    family: plan.family,
    count: Math.min(ordered.length, limit),
    totalFound: ordered.length,
    indiaAvailable: india.length,
    perSource,
    live: ordered.length > 0,
    sources: [...new Set(ordered.map((j) => j.source))],
    errors,
    jobs: ordered.slice(0, limit)
  });
};
