// The runtime and the site actions are published files: they are copied to the
// site root so any browser (including another origin) can load them directly.
import { copyFileSync } from "node:fs";
const pairs = [["runtime/agent-runtime.js", "agent-runtime.js"], ["runtime/site-actions.js", "site-actions.js"]];
for (const [from, to] of pairs) { copyFileSync(new URL(`../${from}`, import.meta.url), new URL(`../${to}`, import.meta.url)); console.log(`${from} -> ${to}`); }
