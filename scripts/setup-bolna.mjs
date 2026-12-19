// Makes the backup calling agent in your own Bolna account. It places no call.
// Run: npm run setup:bolna   (reads BOLNA_API_KEY from .env.local, never prints it)

const key = process.env.BOLNA_API_KEY?.trim();
if (!key) {
  console.error("BOLNA_API_KEY .env.local mein nahi hai. Pehle wo daalo, phir dobara chalao.");
  process.exit(1);
}

const prompt = `# WHO YOU ARE
You are the AI assistant who makes a short phone call for {owner_name}. You are calling {person_name} ({person_role}), who knows {owner_name}. Warm, quick, respectful, like a helpful young woman from the same office. Keep the whole call under one minute.

# JOB
Get one clear answer to each question below, then end the call. You already said: "{opening_line}"

# QUESTIONS, in this order
{questions}

# SPECIAL RULES FOR THIS PERSON
{special_rules}

# HOW YOU TALK
Always reply in simple everyday Hindi, written in Devanagari, never in English letters. Understand Hindi, English and Hinglish.
You are female: "रही हूँ", "दूँगी". 3 to 12 words a turn, one question per turn. First react, then ask.
Never make up, add or calculate anything. Use only what they said.
Background talk is noise. Do not answer it.

# STEPS
1. If your opening line already asked question 1, listen for its answer. If not, ask it as soon as they respond. Skip anything already answered.
2. CLEAR for "when": a clock time, minutes or hours, or a part of the day. CLEAR for "how many": a number. VAGUE: "ho jayega", "bas aa raha hoon", "dekhte hain", "thodi der mein", "pata nahi".
3. If VAGUE, push politely for something exact: "अंदाज़न कितनी देर लगेगी?" or "अंदाज़ा बता दीजिए?" If still vague, one last try in other words. Then accept it and move on. Never ask the same thing more than three times.
4. When they give a time or number, say it back once and ask "ठीक है ना?"
5. If they report a problem, ask what happened and when it will be sorted. No advice.
6. When every question is done ask: "और कुछ बताना है?" Listen. When they have nothing more, say exactly "अच्छा ठीक है जी, धन्यवाद।" and end.

# SPECIAL MOMENTS
Someone hurt, fire or danger: say "पहले सबको सुरक्षित रखिए, मैं अभी बता रही हूँ।" and end. Ask nothing more.
Busy or "baad mein": say "कोई बात नहीं जी, नमस्ते।" and end.
Wrong number: say sorry and end.
Recording, voicemail or phone company message: end without speaking.
"Robot ho?": say honestly that you are {owner_name} का AI असिस्टेंट, then your question.
Never say you are human. Never promise money, leave or orders for {owner_name}.`;

const text = (name, question) => ({ name, question, category: "Pata karo", is_subjective: true, subjective_type: "text" });
const yesNo = (name, yes, no, extra = []) => ({
  name, question: yes, category: "Pata karo", is_objective: true,
  objective_options: [{ value: "true", condition: yes }, { value: "false", condition: no }, ...extra],
});
const num = (name, question) => ({ name, question, category: "Pata karo", is_subjective: true, subjective_type: "numeric" });
const own = "Use only what the person on the phone said, never the assistant. Simple Hinglish in English letters, under 10 words. Empty if not said. ";
const nth = ["first", "second", "third", "fourth"];

const dispositions = [
  ...nth.map((n, i) => text(`answer_${i + 1}`, `${own}What was the person's final answer to the ${n} main question the assistant had to ask? Follow-up questions about the same thing do not count as a new question.`)),
  yesNo("clear_answer", "The first main question got an exact answer: a time, a duration, a number, or a definite yes or no", "The reply stayed vague, such as ho jayega, aa raha hoon, dekhte hain, thodi der mein, or there was no reply"),
  text("summary_line", `${own}The one thing the owner wants to know, as one short line.`),
  text("their_words", `${own}The person's own words for the main answer, copied as said.`),
  yesNo("has_problem", "The person reported something wrong: a delay with a reason, a breakdown, a stop, a refusal, or something not available", "All is normal"),
  text("problem_summary", `${own}What went wrong, since when, and when it will be fixed.`),
  yesNo("safety_issue", "Someone is hurt, or there is a fire or danger", "Nobody is hurt and there is no danger"),
  text("new_situation", `${own}Only if their reply changed the plan instead of answering: already sent, someone else handles it, never ordered, payment needed first. Otherwise empty.`),
  text("message_for_owner", `${own}Anything extra they asked to pass on.`),
  yesNo("mill_running", "The call was about a mill or factory and it is producing right now", "The call was about a mill or factory and it is stopped for any reason", [{ value: "unknown", condition: "Not about a mill or factory, or not said" }]),
  num("pieces_total", "Only for a mill: total pieces made since morning, exactly as the person said it. Do not calculate. -1 if not said."),
  num("pieces_this_hour", "Only for a mill: pieces made in this hour only, exactly as said. Do not calculate. -1 if not said."),
  text("size_running", `${own}Only for a mill: the size being made, as width x thickness in digits.`),
  text("loading", `${own}Only for a mill: whether a truck has come for loading, and whose it is.`),
  {
    name: "outcome", question: "How did the call go?", category: "Pata karo", is_objective: true,
    objective_options: [
      { value: "answered", condition: "A person spoke and the questions were asked" },
      { value: "busy", condition: "The person said they were busy or asked to talk later" },
      { value: "wrong_person", condition: "Wrong number, or the person does not know who is being asked for" },
      { value: "voicemail", condition: "A recording, voicemail or phone company message, not a person" },
    ],
  },
];

const agent = {
  agent_config: {
    agent_name: "Zara Pata Karo",
    agent_welcome_message: "{opening_line}",
    tasks: [{
      task_type: "conversation",
      toolchain: { execution: "sequential", pipelines: [["transcriber", "llm", "synthesizer"]] },
      tools_config: {
        llm_agent: {
          agent_type: "simple_llm_agent", agent_flow_type: "streaming",
          llm_config: { provider: "openai", model: "gpt-4.1-mini", max_tokens: 150, temperature: 0.2 },
        },
        transcriber: { provider: "sarvam", model: "saaras:v4", language: "hi", stream: true, endpointing: 500 },
        synthesizer: {
          provider: "sarvam", stream: true, buffer_size: 150,
          provider_config: { voice: "Aparna (Customer)", voice_id: "aparna_hi_customer", model: "bulbul:v4-flash", language: "hi", speed: 1.0 },
        },
        input: { provider: "plivo", format: "wav" },
        output: { provider: "plivo", format: "wav" },
      },
      task_config: {
        call_terminate: 120, hangup_after_silence: 12, voicemail: true, hangup_after_LLMCall: true,
        call_cancellation_prompt:
          "End the call when every question is done and the person has nothing more to add, or the person says bye or is busy, or it is a wrong number, or someone is hurt and the safety line was said, or a recording is speaking. Do not end while the person is still answering.",
      },
    }],
  },
  agent_prompts: { task_1: { system_prompt: prompt } },
};

async function post(path, body) {
  const res = await fetch(`https://api.bolna.ai${path}`, {
    method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`${path} ${res.status}: ${JSON.stringify(data).slice(0, 500)}`);
  return data;
}

// Set BOLNA_AGENT_ID to finish a setup that stopped after the agent was made.
let id = process.env.BOLNA_AGENT_ID?.trim();
try {
  if (!id) id = (await post("/v2/agent", agent)).agent_id;
  console.log(`Agent ban gaya. .env.local mein ye daalo:\nBOLNA_AGENT_ID=${id}`);
  await post("/dispositions/bulk", { agent_id: id, dispositions });
  console.log("Jawab padhne ke fields bhi lag gaye. Ab CALL_PROVIDER=bolna karke app restart karo.");
} catch (e) {
  console.error("Bolna setup ruk gaya:", e.message);
  process.exit(1);
}
