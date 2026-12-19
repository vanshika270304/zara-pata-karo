// The caller AI lives on Halloo. This keeps a copy of it in agent/, so it can be read, changed and put back from here.
//   npm run agent:pull      copy the live agent into agent/
//   npm run agent:push      save agent/ to Halloo as a draft (live calls do not change), then try it with: npm run test:agent
//   npm run agent:publish   make the draft live. The goodbye lines in agent/tools.json change at push, they have no draft.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const NAME = "Zara Pata Karo"; // never touches any other agent on the account
const ID = process.env.HALLOO_WORKFLOW_ID;
const API = `${process.env.HALLOO_BASE_URL || "https://converse.tryhalloo.in"}/api/v1`;
const headers = { "X-API-Key": (process.env.HALLOO_API_KEY || "").trim(), "Content-Type": "application/json" };
const call = async (path, method = "GET", body) => {
  const r = await fetch(API + path, { method, headers, body: body && JSON.stringify(body) });
  if (!r.ok) throw new Error(`${method} ${path}: ${r.status} ${(await r.text()).slice(0, 300)}`);
  return r.json();
};
const save = (f, v) => writeFileSync(`agent/${f}`, typeof v === "string" ? v : JSON.stringify(v, null, 2) + "\n");
const load = (f) => readFileSync(`agent/${f}`, "utf8");
const toolIds = (def) => [...new Set(def.nodes.flatMap((n) => n.data.tool_uuids ?? []))];

const w = await call(`/workflow/fetch/${ID}`);
if (w.name !== NAME) throw new Error(`Workflow ${ID} is "${w.name}", not "${NAME}". Nothing was changed.`);
const part = (def, type) => def.nodes.find((n) => n.type === type).data;
const cmd = process.argv[2];

if (cmd === "pull") {
  mkdirSync("agent", { recursive: true });
  const def = structuredClone(w.workflow_definition);
  save("call.md", part(def, "startCall").prompt);
  save("persona.md", part(def, "globalNode").prompt);
  part(def, "startCall").prompt = "see call.md";
  part(def, "globalNode").prompt = "see persona.md";
  save("workflow.json", { workflow_definition: def, workflow_configurations: w.workflow_configurations });
  const tools = await Promise.all(toolIds(def).map(async (id) => {
    const t = await call(`/tools/${id}`);
    return { id, name: t.name, description: t.description, definition: t.definition };
  }));
  save("tools.json", tools);
  console.log(`Copied version ${w.version_number} (${w.version_status}) and ${tools.length} goodbye steps into agent/`);
} else if (cmd === "push") {
  const { workflow_definition: def, workflow_configurations } = JSON.parse(load("workflow.json"));
  part(def, "startCall").prompt = load("call.md");
  part(def, "globalNode").prompt = load("persona.md");
  for (const t of JSON.parse(load("tools.json"))) {
    const now = await call(`/tools/${t.id}`);
    if (now.name !== t.name) throw new Error(`Step ${t.id} is "${now.name}", not "${t.name}"`);
    if (now.description !== t.description || JSON.stringify(now.definition) !== JSON.stringify(t.definition)) {
      await call(`/tools/${t.id}`, "PUT", { description: t.description, definition: t.definition });
      console.log(`Changed: ${t.name}`);
    }
  }
  await call(`/workflow/${ID}`, "PUT", { workflow_definition: def, workflow_configurations });
  console.log("Saved as a draft. Try it: npm run test:agent. Then: npm run agent:publish");
} else if (cmd === "publish") {
  await call(`/workflow/${ID}/publish`, "POST");
  const now = await call(`/workflow/fetch/${ID}`);
  console.log(`Live: version ${now.version_number} (${now.version_status})`);
} else console.log("Use: pull, push or publish");
