// Job search proxy. Two public, key-less sources, normalised into one shape.
// Remotive asks that its listings link back to remotive.com and credit it as the source.
const JOBICY = "https://jobicy.com/api/v2/remote-jobs";
const REMOTIVE = "https://remotive.com/api/remote-jobs";

const strip = (html) =>
  String(html || "")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#39;|&rsquo;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim();

const indiaish = (loc) => /india|worldwide|anywhere|apac|asia/i.test(String(loc || ""));

async function getJson(url, ms = 8000) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), ms);
  try {
    const res = await fetch(url, { signal: ctl.signal, headers: { accept: "application/json", "user-agent": "ProofFit/0.1 (+https://prooffit.vercel.app)" } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function fromJobicy(q, geo) {
  const url = new URL(JOBICY);
  url.searchParams.set("count", "20");
  if (q) url.searchParams.set("tag", q.split(/\s+/)[0]);
  if (geo) url.searchParams.set("geo", geo);
  const data = await getJson(url.toString());
  const jobs = data.jobs || data.data || [];
  return jobs.map((j) => ({
    id: `jobicy:${j.id}`,
    title: j.jobTitle || j.title || "Untitled role",
    company: j.companyName || j.company || "Unknown company",
    location: j.jobGeo || j.candidate_required_location || geo || "India",
    remote: true,
    type: j.jobType || j.job_type || "",
    salary: j.annualSalaryMin ? `${j.annualSalaryMin}-${j.annualSalaryMax || ""} ${j.salaryCurrency || ""}`.trim() : "",
    tags: (j.jobIndustry || []).concat(j.jobLevel || []).slice(0, 8),
    description: strip(j.jobDescription || j.description || "").slice(0, 4000),
    url: j.url || j.jobUrl || "",
    published: j.pubDate || "",
    source: "Jobicy"
  }));
}

async function fromRemotive(q) {
  const url = new URL(REMOTIVE);
  if (q) url.searchParams.set("search", q);
  url.searchParams.set("limit", "20");
  const data = await getJson(url.toString());
  return (data.jobs || []).map((j) => ({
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
  }));
}


async function fromRemoteOK(q) {
  const data = await getJson("https://remoteok.com/api", 9000);
  const first = String(q || "").toLowerCase().split(/\s+/)[0];
  return (Array.isArray(data) ? data : [])
    .filter((j) => j && j.position)
    .slice(0, 25)
    .map((j) => ({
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
    }));
}

async function fromHimalayas(q) {
  const data = await getJson("https://himalayas.app/jobs/api?limit=50", 9000);
  const list = data.jobs || data.data || [];
  const first = String(q || "").toLowerCase().split(/\s+/)[0];
  return list
    .slice(0, 25)
    .map((j) => ({
      id: `himalayas:${j.guid || j.id || j.title}`,
      title: j.title || "Untitled role",
      company: j.companyName || j.company || "Unknown company",
      location: (j.locationRestrictions || []).join(", ") || "Remote",
      remote: true,
      type: j.employmentType || "",
      salary: j.minSalary ? `${j.minSalary}-${j.maxSalary || ""} ${j.currency || ""}`.trim() : "",
      tags: (j.categories || []).slice(0, 8),
      description: strip(j.description || "").slice(0, 4000),
      url: j.applicationLink || j.url || "",
      published: j.pubDate || "",
      source: "Himalayas"
    }));
}

module.exports = async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Cache-Control", "s-maxage=600, stale-while-revalidate=3600");
  const params = new URL(req.url, "http://localhost").searchParams;
  const q = (params.get("q") || "").slice(0, 80).trim();
  const geo = (params.get("geo") || "india").slice(0, 24).trim();
  const limit = Math.min(Math.max(parseInt(params.get("limit") || "12", 10) || 12, 1), 24);

  const errors = [];
  const batches = await Promise.allSettled([fromJobicy(q, geo), fromRemotive(q), fromRemoteOK(q), fromHimalayas(q)]);
  let jobs = [];
  for (const [i, b] of batches.entries()) {
    if (b.status === "fulfilled") jobs = jobs.concat(b.value);
    else errors.push(`${["jobicy", "remotive", "remoteok", "himalayas"][i]}: ${b.reason && b.reason.message}`);
  }

  const seen = new Set();
  jobs = jobs.filter((j) => {
    const key = `${j.title}|${j.company}`.toLowerCase().replace(/\s+/g, " ");
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  const india = jobs.filter((j) => indiaish(j.location));
  const ordered = india.concat(jobs.filter((j) => !indiaish(j.location)));

  res.status(200).json({
    query: q,
    geo,
    count: Math.min(ordered.length, limit),
    totalFound: ordered.length,
    live: ordered.length > 0,
    sources: [...new Set(ordered.map((j) => j.source))],
    errors,
    jobs: ordered.slice(0, limit)
  });
};
