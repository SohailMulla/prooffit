# ProofFit

An India-first job hunt that runs entirely in your browser. Four specialist agents sit behind one conductor: a **Searcher** that pulls live openings, a **Matcher** that scores each opening against your CV, a **Writer** that drafts the application, and a **Tracker** that keeps the pipeline.

The point is the score. ProofFit never shows a fit percentage without evidence. Every requirement it counts as matched comes with the exact CV line behind it, and every requirement it cannot match is named as a gap. You can argue with it.

Built for the Open Agentic Web Challenge (Cognizant + MIT NANDA + Mozilla Otari + AWS) against the [minimum viable specification](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md), MVP Profile 0.3.

## What is in this repo

| File | What it is |
| --- | --- |
| `agent-manifest.json` | The site manifest: network name, `front_man`, path to the network definition, router policy, peer policy, registered actions. |
| `prooffit.network.json` | The agent network as data: five agents, their instructions, JSON Schema inputs and the tools each may call. |
| `links.json` | Peer-network link map. Empty today: no peer network is published yet. |
| `agent-runtime.js` | The runtime. Validates the network, runs the agent loop, dispatches site actions, delegates between agents, bounds execution. Plain ES module, no framework. |
| `site-actions.js` | The site's own capabilities: CV parsing, fit scoring, drafting, and the local tracker. Every write stays in `localStorage`. |
| `app.js`, `index.html`, `styles.css` | The interface: paste a CV, watch the pipeline, read the evidence. |
| `api/jobs.js` | A small server-side proxy for four public, key-less job APIs (Jobicy, Remotive, Remote OK, Himalayas), so the browser is not blocked by CORS. It expands the role into the tags those boards index, keeps adjacent engineering titles, and drops the writers and recruiters that fuzzy search returns. |

`runtime/` holds the source of the two published modules; `scripts/sync-public.mjs` copies them to the site root. They are byte-identical.

## Running it

Any static host works. For the job proxy you need a Node server, which Vercel provides automatically for `api/`.

```bash
npx serve .          # static preview; /api/jobs is unavailable, so search falls back to sample openings
```

On Vercel, `/api/jobs` runs as a function and live listings work.

## How the pipeline runs

1. **CV in.** `parseProfile()` turns pasted CV text into skills, projects, education and experience, keeping the source line for every skill.
2. **Search.** The Searcher calls `website_search_jobs`, which hits `/api/jobs`: Jobicy by tag, Remotive by category and search, Remote OK by tag, and Himalayas across a few cursor pages. India-eligible openings sort first, then the React / Next.js / full-stack titles. If a source rate-limits or fails, the list is topped up from a cached snapshot of real listings bundled with the site instead of showing an empty page.
3. **Score.** The Matcher calls `website_score_fit`. Requirements are extracted from the posting; each one is looked up in the CV. A match shows both receipts: the sentence in the posting that asks for it and the CV line that answers it. Unmatched requirements are listed as gaps, and the score is the weighted share of requirements that have evidence.
   For the best-matched posting it also works out the smallest set of closable gaps that would move the score furthest, with one buildable next step each, and says plainly that this is computed from the posting's own weights, not a prediction of getting hired.
4. **Write.** The Writer calls `website_draft_application`, which builds the letter from matched evidence only and names the top gap in the letter itself.
5. **Track.** The Tracker calls `website_save_job` and `website_set_followup`.

Each handoff is a tool call in the runtime, so the graph in the UI is the actual execution, not an animation.

## Inference

Two paths, both through the same agent loop:

- **BYOK.** Any OpenAI-compatible `/chat/completions` router. The base URL, model and key are entered in the UI and stored in this browser only; the key is sent to that router and nowhere else.
- **Scripted planner.** With no key, a deterministic planner drives the same agents and tools, so the site is fully usable and demoable without anyone paying for tokens.

The manifest declares `llm_router.mode: "byok"` and ships no publisher key.

## Conformance notes (honest)

Implemented: published manifest with `name` / `front_man` / `hocon`; resolved data-only network JSON; browser runtime; validated JSON Schema arguments; internal agent delegation; site actions with read/write effects; bounded execution (depth, invocations, steps, wall clock); CORS headers on the public artifacts (`vercel.json`); no credential in any URL, manifest or prompt.

Not implemented yet: peer-network composition with a consent card (`allowed_peers` is empty and the loader is not written), MCP tool descriptors, coded-tool bundles, and a user-facing approval step before write actions. Those are the next four things, in that order.

## Credits

Openings come from the [Jobicy](https://jobicy.com), [Remotive](https://remotive.com), [Remote OK](https://remoteok.com) and [Himalayas](https://himalayas.app) public APIs. Every listing names its source and links back to the original posting, as all four ask.

MIT.
