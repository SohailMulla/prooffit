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
  { label: "Data Analysis", aliases: ["pandas", "numpy", "data analysis", "power bi", "tableau", "ms excel", "excel "] },
  { label: "Agile", aliases: ["agile", "scrum", "jira", "kanban"] },
  { label: "Communication", aliases: ["communication", "stakeholder", "written and verbal"] }
];

// Adjacent engineering titles are welcome here: a "frontend developer" search
// should keep web engineers, full-stack engineers, React and JavaScript roles.
const ROLE_ALLOW = /(developer|engineer|frontend|front[- ]end|backend|back[- ]end|full[- ]?stack|software|react|next\.?js|node\.?js|typescript|javascript|python|devops|sre|mobile|android|ios|flutter|web|ui\b|programmer|sde\b|mern|mean\b)/i;
const ROLE_BLOCK = /(office assistant|sales|customer engineer|solutions engineer|solutions architect|support engineer|service desk|help ?desk|copywriter|writer|recruiter|support|accountant|marketing|seo specialist|content|customer service|admin|product manager|nurse|teacher|driver|data entry|virtual assistant|video editor|translator)/i;
const LANG_BLOCK = /(german|deutsch|french|fran\u00e7ais|spanish|espa\u00f1ol|dutch|portuguese|italian|japanese|korean|mandarin|polish|russian|arabic|turkish|vietnamese|thai|indonesian|swedish|danish|norwegian|hebrew|greek|czech|romanian|hungarian|finnish)/i;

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
  const found = new Map();
  for (const skill of SKILLS) {
    const inTitle = skill.aliases.some((a) => title.includes(a));
    const inBody = skill.aliases.some((a) => body.includes(a));
    const inTags = skill.aliases.some((a) => tags.includes(a));
    if (inTitle || inBody) found.set(skill.label, { label: skill.label, weight: inTitle ? 3 : inTags ? 2 : 1 });
  }
  // Requirement-shaped lines: bullets under requirements/qualifications headings,
  // years-of-experience lines, degree lines. Each one counts as a requirement.
  const lines = String(job.description || "").split(/[\n•·]|\.\s+/).map((l) => l.trim()).filter((l) => l.length > 8);
  for (const line of lines) {
    const l = line.toLowerCase();
    const years = l.match(/(\d+)\s*\+?\s*years?/);
    if (years && /experience|industry|professional/.test(l)) {
      found.set(`${years[1]}+ years experience`, { label: `${years[1]}+ years experience`, weight: 2, kind: "years" });
    }
    if (/bachelor|b\.tech|b\.e\.|degree in|computer science degree|bs\/ms|master/.test(l) && l.length < 160) {
      found.set("Degree requirement", { label: "Degree requirement", weight: 1, kind: "degree" });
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
      if (label.length > 12 && !heading && !already) found.set(`line:${bare}`, { label, weight: 1, kind: "line" });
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
      matched.push({ requirement: req.label, evidence: hit.evidence, weight: req.weight });
    } else {
      missing.push({ requirement: req.label, note: "no line in your CV backs this" });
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
  return { score, raw, enoughDetail, matched, missing, extra, total: reqs.length, evidenced: matched.length };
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
  "id": "jobicy:163230",
  "title": "Full Stack Software Engineer - AI Finance Agent",
  "company": "BJAK",
  "location": "Netherlands",
  "remote": true,
  "salary": "",
  "tags": [
   "Software Engineering",
   "Any"
  ],
  "description": "About BJAK The original mission of BJAK is we believe people deserve smarter ways to plan, save and grow their money. This is the origin of our name. Started in 2019, we built the first mobile-first, insurance platform, enabling insurance to be accessible online by millions in the region. Today, its the leading insurance platform in Southeast Asia. Today, we are expanding ways to help people in the region — this includes spending, saving, investing, exchanging, travelling, and more. Our mission is help people get more from their money every day. We have teams working around the world, with over 20 nationalities from our offices and remotely, who truly enjoys their work. We are looking for the most talented and driven people we can find. We are looking for people who work for their passion, not counting hours. Who loves building great next-generation products, not status quo. Who cares about redefining how everyone around us can get the best financial applications, not for an exclusive few. If you're this person, we'd love to talk to you. The Role We are looking for full stack engineers to build fast across BJAK's AI Finance Agent. This role is for product-minded engineers who can move across frontend, backend, internal tools and customer journeys to turn ideas into working products quickly. What You'll Own • Build customer-facing and internal product features end to end. • Develop web flows, backend APIs, admin tools, dashboards and operational systems. • Support products across insurance, payments, savings, investing, travel and financial services. • Work with product,…",
  "url": "https://jobicy.com/jobs/163230-full-stack-software-engineer-ai-finance-agent",
  "published": "2026-12-20T02:47:46+00:00",
  "source": "Jobicy"
 },
 {
  "id": "jobicy:155840",
  "title": "Full Stack Developer (Frontend-Focused) - Canada",
  "company": "Brafton",
  "location": "Canada",
  "remote": true,
  "salary": "",
  "tags": [
   "Software Engineering",
   "Senior"
  ],
  "description": "Brafton is one of the world's leading content marketing firms, with offices in Boston, London, Toronto and Sydney. We aspire to continually raise the bar on what people consider \"marketing content.\" We create result-focused strategies and content to drive SEO, social engagement and leads for our clients. Our teams continuously build expertise across new media formats, including video, blogs, infographics and web design. We're looking for a Full Stack Developer who loves building clean, performant interfaces and knows their way around a CMS well enough to make the backend work for the frontend, not against it. You'll spend most of your time in HTML, CSS/SASS, and JavaScript — building custom Gutenberg blocks, theming, and pixel-perfect implementations from design mockups — while staying comfortable enough in PHP and WordPress/Drupal internals to troubleshoot, extend, and integrate when needed. You'll work directly with our design and consulting teams to turn mockups into fast, accessible, well-crafted websites for clients across a range of industries. What You'll Do • Build custom WordPress themes, Gutenberg blocks (ACF or React-based), and plugins from provided designs • Translate mockups into responsive, accessible frontend code using HTML, CSS/SASS, and modern JavaScript • Work within Drupal for client sites that require it — theming, content types, and module-level troubleshooting • Diagnose and fix frontend and backend issues across a variety of CMS platforms • Collaborate directly with designers, consultants, and occasionally clients to solve problems and refine…",
  "url": "https://jobicy.com/jobs/155840-full-stack-developer-frontend-focused-canada",
  "published": "2026-12-20T02:46:48+00:00",
  "source": "Jobicy"
 },
 {
  "id": "jobicy:163157",
  "title": "Full Stack Engineer",
  "company": "Vantage",
  "location": "Canada",
  "remote": true,
  "salary": "",
  "tags": [
   "Software Engineering",
   "Any"
  ],
  "description": "About the Role Vantage is looking for its next Full Stack Engineer to join our Product Development Team. As a Full Stack Engineer, you’ll work across the stack to build and maintain performant, scalable systems that power a key area of our platform. You’ll collaborate closely with other like minded engineers and product managers to deliver features that are technically robust and deeply user-focused. We’re looking for someone who shares our passion and is motivated by the impact great software can have on the user journey. This posting is for a new position (newly created role). Minimum Requirements • 3+ years of experience working across both the back and front end of SaaS (Software as a Service) products. • Experience with Javascript and its common frameworks such as React. • Experience designing and executing both unit and integration tests, with tools such as pytest, jest, react testing framework, etc. • Experience working with large data sets. • Experience monitoring application performance, debugging, and reviewing logs. • Familiarity working with Continuous Integrations and Continuous Delivery (CI/CD). • Familiarity working with cloud platforms such as Azure, GCP, and/or AWS. • Track record of successful collaboration with other engineering and product teams. Preferred Experience • BA in Computer Science, or Computer Engineering or similarly relevant degree and/or experience in the AdTech industry. • Proficiency with Python and Django (DRF and classic). • Proficiency with Typescript, React and Redux. Role Responsibilities • Write maintainable, performant code to…",
  "url": "https://jobicy.com/jobs/163157-full-stack-engineer-11",
  "published": "2026-12-19T02:50:24+00:00",
  "source": "Jobicy"
 },
 {
  "id": "jobicy:163116",
  "title": "Full Stack Engineer",
  "company": "BJAK",
  "location": "Spain",
  "remote": true,
  "salary": "",
  "tags": [
   "Software Engineering",
   "Any"
  ],
  "description": "About BJAK The original mission of BJAK is we believe people deserve smarter ways to plan, save and grow their money. This is the origin of our name. Started in 2019, we built the first mobile-first, insurance platform, enabling insurance to be accessible online by millions in the region. Today, its the leading insurance platform in Southeast Asia. Today, we are expanding ways to help people in the region — this includes spending, saving, investing, exchanging, travelling, and more. Our mission is help people get more from their money every day. We have teams working around the world, with over 20 nationalities from our offices and remotely, who truly enjoys their work. We are looking for the most talented and driven people we can find. We are looking for people who work for their passion, not counting hours. Who loves building great next-generation products, not status quo. Who cares about redefining how everyone around us can get the best financial applications, not for an exclusive few. If you're this person, we'd love to talk to you. The Role We are looking for full stack engineers to build fast across BJAK's AI Neobank app. This role is for product-minded engineers who can move across frontend, backend, internal tools and customer journeys to turn ideas into working products quickly. What You'll Own • Build and ship full product features across frontend, backend, APIs and databases. • Create customer and internal workflows for onboarding, accounts, payments, rewards, travel, FX, support automation, KYC and risk. • Turn ambiguous product problems into working systems…",
  "url": "https://jobicy.com/jobs/163116-full-stack-engineer-10",
  "published": "2026-12-19T02:49:47+00:00",
  "source": "Jobicy"
 },
 {
  "id": "remoteok:1135269",
  "title": "Front End Developer",
  "company": "Acro Commerce",
  "location": "Kelowna, Kelowna, British Columbia, Canada",
  "remote": true,
  "salary": "",
  "tags": [
   "education",
   "customer support",
   "exec",
   "content writing",
   "excel",
   "golang"
  ],
  "description": "Career Opportunity Here's the corporate dribble HR made us put at the top: Acro Commerce is looking for a Front End Developer to build and maintain high-quality e-commerce experiences for our clients. That's done. Now here's what we really want. Someone who codes in React like it's their native tongue, but still talks to our crew comfortably and sometimes even the odd client. You can turn a Figma file into a fast, componentized, pixel-perfect build, and you notice when something's a few pixels off before anyone has to tell you. You're driven to do good work but don't take yourself too seriously while doing it. You also know your own code. You can walk us through a build that didn't go the way you planned, what you'd do differently, and you don't need your hand held to get there. That kind of honesty and low ego is how you got good in the first place. You must be able to provide example work. What You'll Do Build & Ship • Build and maintain front ends primarily in React, Next.js, and TypeScript, turning Figma designs into clean, componentized, well-tested code • Implement updates and revisions to existing websites and web applications • Work independently across multiple smaller tasks or larger builds with shifting priorities to meet deadlines Quality & Estimation • Produce high-quality work adhering to Acro Media standards and the Acro Media production process • Provide accurate estimates for the time required to fix a defect, complete a build, or add functionality to an existing application • Find and fix problems in code; this might not be your code, and your only hint…",
  "url": "https://remoteOK.com/remote-jobs/remote-front-end-developer-acro-commerce-1135269",
  "published": "2026-07-20T00:00:00+00:00",
  "source": "RemoteOK"
 },
 {
  "id": "himalayas:https://himalayas.app/companies/sofueled/jobs/front-end-developer-remote",
  "title": "Front End Developer | Remote",
  "company": "Sofueled",
  "location": "Remote",
  "remote": true,
  "salary": "",
  "tags": [
   "Front-End-Developer",
   "Frontend-Engineer",
   "Web-Developer",
   "UI-Engineer"
  ],
  "description": "This is a remote position. We’re building cool tech that actually makes an impact, and we need a front end dev like you on board. Let’s talk How to apply: Email your Resume along with your short intro to Requirements We’re Looking For: • 3+ years hands-on React.js experience • Solid with Redux/state management • Comfortable with API integrations • Experience deploying apps on AWS • Basic working experience with Svelte+ Storyblok • Can work solo or jam with the team. • Genuinely enjoys solving tech puzzles across the entire stack What You’ll Be Doing: • Building beautiful, responsive UIs for web and mobile • Debugging like a pro • Deploying and managing sites on AWS • Writing smart logic, optimizing performance, and thinking ahead • Sharing ideas, contributing to architecture, and helping us grow. Benefits Perks: • Fully remote: work from literally anywhere • Real projects that’ll level up your dev skills. Originally posted on Himalayas",
  "url": "https://himalayas.app/companies/sofueled/jobs/front-end-developer-remote?utm_source=api",
  "published": 1797942416,
  "source": "Himalayas"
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
        const detailOk = (j, fit) => Math.min(12, Math.max(0, (fit.total - 4) * 2));
        const scored = jobs
          .map((job) => {
            const fit = scoreFit(profile, job);
            return { ...job, fit, stack: stackTier(job), rank: fit.score + geoOk(job) + discOk(job) + detailOk(job, fit) };
          })
          .sort((a, b) => (b.stack - a.stack) || (b.fit.score - a.fit.score) || (b.rank - a.rank));
        state.scored = scored;
        state.chosen = scored[0] || null;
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
