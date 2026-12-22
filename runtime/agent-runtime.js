// ProofFit runtime - runs a published agent network in the browser.
// Implements the browser-execution part of the Open Agentic Web MVP profile (0.3):
// validate the network, run the agent loop, dispatch site actions, delegate to
// internal agents, bound execution, keep the visitor's credential local.

export const RUNTIME_NAME = "prooffit-runtime";
export const RUNTIME_VERSION = "0.1.0";

const DEFAULTS = { maxDepth: 3, maxInvocations: 16, maxSteps: 8, maxMs: 90000, maxToolResultChars: 6000 };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function validateNetwork(network, actionNames = []) {
  const errors = [];
  if (!network || typeof network !== "object") return { ok: false, errors: ["network is not an object"], agents: new Map() };
  const list = Array.isArray(network.tools) ? network.tools : [];
  if (!list.length) return { ok: false, errors: ["network.tools must be a non-empty array of agent definitions"], agents: new Map() };

  const agents = new Map();
  for (const a of list) {
    if (!a || typeof a.name !== "string" || !a.name) { errors.push("an agent has no name"); continue; }
    if (agents.has(a.name)) errors.push(`duplicate agent name: ${a.name}`);
    agents.set(a.name, a);
  }
  for (const [name, a] of agents) {
    for (const ref of a.tools || []) {
      if (typeof ref !== "string") { errors.push(`${name}: tool references must be strings`); continue; }
      if (agents.has(ref)) continue;
      if (ref.startsWith("website_")) {
        if (!actionNames.includes(ref.slice("website_".length))) errors.push(`${name}: unknown site action ${ref}`);
        continue;
      }
      if (ref.startsWith("peer://") || /^https?:\/\//.test(ref)) continue;
      if (ref.startsWith("mcp:")) continue;
      errors.push(`${name}: unresolved tool reference ${ref}`);
    }
  }
  const front = network.front_man || (network.metadata && network.metadata.front_man);
  if (!front) errors.push("network.front_man is missing");
  else if (!agents.has(front)) errors.push(`front_man "${front}" is not a defined agent`);
  return { ok: errors.length === 0, errors, agents };
}

function validateArgs(schema, value) {
  const errors = [];
  const s = schema || {};
  if (s.type === "object" || s.properties) {
    if (value === null || typeof value !== "object" || Array.isArray(value)) return { ok: false, errors: ["arguments must be an object"] };
    for (const key of s.required || []) {
      if (value[key] === undefined || value[key] === null || value[key] === "") errors.push(`missing required argument "${key}"`);
    }
    for (const [key, prop] of Object.entries(s.properties || {})) {
      const v = value[key];
      if (v === undefined) continue;
      if (prop.type === "string" && typeof v !== "string") errors.push(`"${key}" must be a string`);
      if (prop.type === "number" && typeof v !== "number") errors.push(`"${key}" must be a number`);
      if (prop.type === "boolean" && typeof v !== "boolean") errors.push(`"${key}" must be a boolean`);
      if (prop.enum && !prop.enum.includes(v)) errors.push(`"${key}" must be one of ${prop.enum.join(", ")}`);
    }
  }
  return { ok: errors.length === 0, errors };
}

export function createRuntime({ network, manifest, actions = [], inference, limits = {}, state = {}, onEvent }) {
  const cfg = { ...DEFAULTS, ...limits };
  const actionMap = new Map(actions.map((a) => [a.name, a]));
  const check = validateNetwork(network, [...actionMap.keys()]);
  if (!check.ok) throw new Error(`invalid agent network: ${check.errors.join("; ")}`);
  const agents = check.agents;
  const front = network.front_man;
  const blackboard = state;
  const budget = { invocations: 0, startedAt: 0, toolCalls: 0 };

  function emit(event) { if (onEvent) onEvent(event); }

  function toolsFor(agentName) {
    const agent = agents.get(agentName);
    const out = [];
    for (const ref of agent.tools || []) {
      if (agents.has(ref)) {
        const target = agents.get(ref);
        out.push({
          name: ref,
          kind: "agent",
          description: target.function?.description || `Delegate to ${ref}`,
          parameters: target.function?.parameters || { type: "object", properties: {}, additionalProperties: true }
        });
      } else if (typeof ref === "string" && ref.startsWith("website_")) {
        const action = actionMap.get(ref.slice(8));
        if (!action) continue;
        out.push({ name: ref, kind: "action", description: action.purpose, parameters: action.parameters, effect: action.effect || "read", action });
      }
    }
    return out;
  }

  function systemPrompt(agent) {
    return [
      agent.instructions || "",
      "",
      `You are the "${agent.name}" agent inside the ProofFit network. Tools you can call: ${(agent.tools || []).join(", ") || "none"}.`,
      "Only state facts that appear in a tool result. If something is missing, say it is missing."
    ].join("\n");
  }

  async function* streamText(agentName, text) {
    const words = String(text).split(/(\s+)/);
    let buf = "";
    for (let i = 0; i < words.length; i += 1) {
      buf += words[i];
      if (i % 8 === 7 || i === words.length - 1) {
        yield { type: "text_delta", agent: agentName, text: buf };
        buf = "";
        await sleep(12);
      }
    }
  }

  async function* runAgent(name, input, depth) {
    if (depth > cfg.maxDepth) throw new Error(`composition depth exceeded at "${name}"`);
    budget.invocations += 1;
    if (budget.invocations > cfg.maxInvocations) throw new Error("agent invocation budget exceeded");
    const agent = agents.get(name);
    yield { type: "agent_start", agent: name, label: agent.label || name };
    emit({ type: "agent_start", agent: name, label: agent.label || name });

    const messages = [
      { role: "system", content: systemPrompt(agent) },
      { role: "user", content: typeof input === "string" ? input : JSON.stringify(input) }
    ];
    const tools = toolsFor(name);
    let text = "";
    let steps = 0;

    while (steps < cfg.maxSteps) {
      steps += 1;
      if (Date.now() - budget.startedAt > cfg.maxMs) throw new Error("execution time budget exceeded");
      const turn = (await inference.step({ agent: name, agentDef: agent, messages, tools, state: blackboard, depth })) || {};
      if (turn.text) {
        for await (const ev of streamText(name, turn.text)) { yield ev; emit(ev); }
        text += turn.text;
      }
      const calls = turn.toolCalls || [];
      if (!calls.length) break;

      for (const call of calls) {
        const tool = tools.find((t) => t.name === call.name);
        if (!tool) {
          const err = { error: `unknown tool ${call.name}` };
          yield { type: "tool_error", agent: name, tool: call.name, message: err.error };
          messages.push({ role: "tool", name: call.name, content: JSON.stringify(err) });
          continue;
        }
        const args = call.arguments && typeof call.arguments === "object" ? call.arguments : {};
        const valid = validateArgs(tool.parameters, args);
        if (!valid.ok) {
          const err = { error: valid.errors.join("; ") };
          yield { type: "tool_error", agent: name, tool: call.name, message: err.error };
          messages.push({ role: "tool", name: call.name, content: JSON.stringify(err) });
          continue;
        }

        budget.toolCalls += 1;
        const callEvent = { type: "tool_call", agent: name, tool: call.name, args, effect: tool.effect || "read", kind: tool.kind };
        yield callEvent;
        emit(callEvent);

        let result;
        if (tool.kind === "agent") {
          const delegateEvent = { type: "delegate", from: name, to: call.name, args };
          yield delegateEvent;
          emit(delegateEvent);
          const summary = yield* runAgent(call.name, args, depth + 1);
          result = { summary };
        } else {
          try {
            result = await tool.action.handler(args, { state: blackboard, manifest });
          } catch (err) {
            result = { error: String((err && err.message) || err) };
          }
        }

        const resultEvent = { type: "tool_result", agent: name, tool: call.name, result };
        yield resultEvent;
        emit(resultEvent);
        messages.push({ role: "assistant", content: turn.text || "", tool_calls: [{ id: call.id || call.name, type: "function", function: { name: call.name, arguments: JSON.stringify(args) } }] });
        messages.push({ role: "tool", name: call.name, content: JSON.stringify(result).slice(0, cfg.maxToolResultChars) });
      }
    }

    const endEvent = { type: "agent_end", agent: name, text };
    yield endEvent;
    emit(endEvent);
    return text;
  }

  async function* run(query) {
    budget.startedAt = Date.now();
    blackboard.query = typeof query === "string" ? query : blackboard.query;
    yield { type: "run_start", network: network.name, front, query: blackboard.query };
    try {
      const text = yield* runAgent(front, blackboard.query, 0);
      const done = { type: "run_end", text, invocations: budget.invocations, toolCalls: budget.toolCalls };
      yield done;
      emit(done);
    } catch (err) {
      const failure = { type: "error", message: String((err && err.message) || err) };
      yield failure;
      emit(failure);
    }
  }

  return { run, network, manifest, agents, limits: cfg };
}

// BYOK inference: any OpenAI-compatible /chat/completions router.
// The key lives in this browser and is sent only to the router the visitor chose.
export function createOpenAICompatibleInference({ baseUrl, apiKey, model, fetchImpl }) {
  const doFetch = fetchImpl || ((...args) => fetch(...args));
  const root = String(baseUrl || "").replace(/\/+$/, "");
  return {
    id: "openai-compatible",
    async step({ messages, tools }) {
      if (!apiKey) throw new Error("no router key configured");
      const body = {
        model,
        temperature: 0.2,
        messages: messages.map((m) => (m.role === "tool" ? { role: "tool", content: m.content, tool_call_id: m.name } : m.role === "assistant" && m.tool_calls ? { role: "assistant", content: m.content || "", tool_calls: m.tool_calls } : { role: m.role, content: m.content }))
      };
      if (tools.length) {
        body.tools = tools.map((t) => ({ type: "function", function: { name: t.name, description: t.description, parameters: t.parameters } }));
        body.tool_choice = "auto";
      }
      const res = await doFetch(`${root}/chat/completions`, {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${apiKey}` },
        body: JSON.stringify(body)
      });
      if (!res.ok) throw new Error(`router returned ${res.status}: ${(await res.text()).slice(0, 200)}`);
      const data = await res.json();
      const msg = data.choices?.[0]?.message || {};
      const toolCalls = (msg.tool_calls || []).map((c, i) => {
        let parsed = {};
        try { parsed = JSON.parse(c.function?.arguments || "{}"); } catch { parsed = {}; }
        return { id: c.id || `call_${i}`, name: c.function?.name, arguments: parsed };
      });
      return { text: msg.content || "", toolCalls };
    }
  };
}

// Scripted inference: the same agent loop with a deterministic planner, so the
// site works with no router key. It reads only what tool results actually said.
export function createScriptedInference() {
  const call = (name, args) => ({ text: "", toolCalls: [{ id: `${name}_${Math.random().toString(36).slice(2, 7)}`, name, arguments: args }] });
  const counters = {};
  const step = (agent) => (counters[agent] = (counters[agent] || 0) + 1);

  return {
    id: "scripted",
    async step({ agent, state }) {
      const n = step(agent);
      const jobs = state.jobs || [];
      const chosen = state.chosen || jobs[0];

      if (agent === "conductor") {
        if (n === 1) return call("searcher", { query: state.query, geo: state.geo || "india", limit: 24 });
        if (n === 2) return call("matcher", { top: 10 });
        if (n === 3 && chosen) return call("writer", { jobId: chosen.id, tone: "direct" });
        if (n === 4 && chosen) return call("tracker", { jobId: chosen.id, days: 7 });
        return { text: conductorLine(state) };
      }
      if (agent === "searcher") {
        if (n === 1) return call("website_search_jobs", { query: state.query, geo: state.geo || "india", limit: 24 });
        return { text: searchLine(state) };
      }
      if (agent === "matcher") {
        if (n === 1) return call("website_score_fit", { top: 10 });
        return { text: matchLine(state) };
      }
      if (agent === "writer") {
        if (n === 1) return call("website_draft_application", { jobId: chosen ? chosen.id : "", tone: "direct" });
        return { text: draftLine(state) };
      }
      if (agent === "tracker") {
        if (n === 1) return call("website_save_job", { jobId: chosen ? chosen.id : "" });
        if (n === 2) return call("website_set_followup", { jobId: chosen ? chosen.id : "", days: 7 });
        return { text: trackerLine(state) };
      }
      return { text: "" };
    }
  };
}

function conductorLine(state) {
  const top = (state.scored || [])[0];
  if (!state.jobs || !state.jobs.length) {
    return "I could not reach a job source, so there is nothing to score yet. Check the search line above and run it again.";
  }
  const parts = [`Found ${state.jobs.length} opening${state.jobs.length === 1 ? "" : "s"} for "${state.query}".`];
  if (top) {
    parts.push(`Best fit is ${top.title} at ${top.company} — ${top.fit.matched.length} of ${top.fit.total} requirements evidenced from your CV.`);
    parts.push(`Top gap: ${top.fit.missing.length ? top.fit.missing[0].requirement : "none found"}.`);
    parts.push(`A draft is ready for it, and it is saved in your tracker with a follow-up in 7 days.`);
  }
  return parts.join(" ");
}

function searchLine(state) {
  const jobs = state.jobs || [];
  if (!jobs.length) return "The job sources returned nothing usable for that query.";
  const lines = jobs.slice(0, 5).map((j) => `• ${j.title} — ${j.company} (${j.location}) [${j.source}]`);
  return `${jobs.length} openings, ${state.live ? "live from public job APIs" : "sample data because the live sources did not answer"}:\n${lines.join("\n")}`;
}

function matchLine(state) {
  const top = (state.scored || [])[0];
  if (!top) return "Nothing to score.";
  return `${top.title} at ${top.company}: ${top.fit.matched.length} of ${top.fit.total} requirements have a CV line behind them. ${top.fit.missing.length} gap${top.fit.missing.length === 1 ? "" : "s"}: ${top.fit.missing.map((m) => m.requirement).join(", ") || "none"}.`;
}

function draftLine(state) {
  return state.draft ? "Draft written from your CV evidence only. It is in the Draft panel — copy it or edit it there." : "No opening selected, so nothing to draft.";
}

function trackerLine(state) {
  const n = (state.tracker || []).length;
  return `Saved. Your pipeline now holds ${n} opening${n === 1 ? "" : "s"}, stored only in this browser.`;
}
