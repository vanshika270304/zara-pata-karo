// The voice mispronounces Hindi written in English letters, so whatever it speaks word for word
// (names, the first question) is turned into Devanagari here.

export const NAMES: Record<string, string> = {
  prakash: "प्रकाश", vanshika: "वंशिका", bhaiya: "भैया", bhaiyya: "भैया", didi: "दीदी", papa: "पापा", mummy: "मम्मी",
  ramesh: "रमेश", suresh: "सुरेश", rajesh: "राजेश", mahesh: "महेश", mukesh: "मुकेश", dinesh: "दिनेश", ganesh: "गणेश",
  rakesh: "राकेश", naresh: "नरेश", raju: "राजू", sonu: "सोनू", monu: "मोनू", pappu: "पप्पू", chotu: "छोटू", ravi: "रवि",
  amit: "अमित", sumit: "सुमित", rohit: "रोहित", mohit: "मोहित", rahul: "राहुल", aman: "अमन", ankit: "अंकित", ajay: "अजय",
  vijay: "विजय", sanjay: "संजय", manoj: "मनोज", vinod: "विनोद", pramod: "प्रमोद", anil: "अनिल", sunil: "सुनील", arjun: "अर्जुन",
  karan: "करण", varun: "वरुण", arun: "अरुण", tarun: "तरुण", deepak: "दीपक", vikas: "विकास", vikram: "विक्रम", ashok: "अशोक",
  alok: "आलोक", aarav: "आरव", aditya: "आदित्य", abhishek: "अभिषेक", akash: "आकाश", harsh: "हर्ष", yash: "यश", nikhil: "निखिल",
  priya: "प्रिया", pooja: "पूजा", puja: "पूजा", neha: "नेहा", anjali: "अंजलि", kavita: "कविता", sunita: "सुनीता", anita: "अनीता",
  geeta: "गीता", seema: "सीमा", rekha: "रेखा", shreya: "श्रेया", ananya: "अनन्या", riya: "रिया", simran: "सिमरन", sneha: "स्नेहा",
  sharma: "शर्मा", verma: "वर्मा", gupta: "गुप्ता", agarwal: "अग्रवाल", aggarwal: "अग्रवाल", singh: "सिंह", kumar: "कुमार",
  yadav: "यादव", jain: "जैन", mishra: "मिश्रा", pandey: "पांडे", tiwari: "तिवारी", khan: "ख़ान", das: "दास", ghosh: "घोष",
  kiran: "किरण", lal: "लाल", ram: "राम", shyam: "श्याम", mohan: "मोहन", sohan: "सोहन", gopal: "गोपाल", krishna: "कृष्णा",
  ji: "जी", sir: "सर", madam: "मैडम", uncle: "अंकल", aunty: "आंटी", bhai: "भाई", seth: "सेठ", master: "मास्टर",
  bread: "ब्रेड", doodh: "दूध", milk: "मिल्क", dairy: "डेयरी", supplier: "सप्लायर", electrician: "इलेक्ट्रीशियन", plumber: "प्लंबर",
  driver: "ड्राइवर", mill: "मिल", bakery: "बेकरी", store: "स्टोर", traders: "ट्रेडर्स", agency: "एजेंसी", wala: "वाला", wale: "वाले",
};
const CONS: [string, string][] = [
  ["ksh", "क्ष"], ["chh", "छ"], ["gny", "ज्ञ"], ["kh", "ख"], ["gh", "घ"], ["ch", "च"], ["jh", "झ"], ["th", "थ"], ["dh", "ध"],
  ["ph", "फ"], ["bh", "भ"], ["sh", "श"], ["k", "क"], ["c", "क"], ["q", "क"], ["g", "ग"], ["j", "ज"], ["t", "त"], ["d", "द"],
  ["n", "न"], ["p", "प"], ["f", "फ़"], ["b", "ब"], ["m", "म"], ["y", "य"], ["r", "र"], ["l", "ल"], ["v", "व"], ["w", "व"],
  ["s", "स"], ["h", "ह"], ["z", "ज़"], ["x", "क्स"],
];
const VOW: [string, string, string][] = [
  ["aa", "आ", "ा"], ["ai", "ऐ", "ै"], ["au", "औ", "ौ"], ["ee", "ई", "ी"], ["oo", "ऊ", "ू"], ["ii", "ई", "ी"], ["uu", "ऊ", "ू"],
  ["a", "अ", ""], ["i", "इ", "ि"], ["u", "उ", "ु"], ["e", "ए", "े"], ["o", "ओ", "ो"],
];

export const isDevanagari = (s: string) => /[\u0900-\u097F]/.test(s) && !/[A-Za-z]{2,}/.test(s);

function word(w: string): string {
  const lw = w.toLowerCase();
  if (NAMES[lw]) return NAMES[lw];
  let out = "", i = 0, afterCons = false;
  while (i < lw.length) {
    const c = CONS.find(([r]) => lw.startsWith(r, i));
    if (c) {
      if (afterCons) out += "्";
      out += c[1];
      i += c[0].length;
      afterCons = true;
      continue;
    }
    const v = VOW.find(([r]) => lw.startsWith(r, i));
    if (v) {
      const end = i + v[0].length === lw.length;
      if (afterCons) out += end && v[0] === "a" ? "ा" : end && v[0] === "i" ? "ी" : end && v[0] === "u" ? "ू" : v[2];
      else out += v[1];
      i += v[0].length;
      afterCons = false;
      continue;
    }
    out += lw[i++];
    afterCons = false;
  }
  return out;
}
export const toHindi = (s: string) => s.replace(/[A-Za-z]+/g, word).trim();

const bare = (s: string) => toHindi(s).replace(/\s*जी\s*$/u, "").trim();

/** "प्रकाश जी" for the person, however the name was typed. */
export const spokenName = (name: string) => `${bare(name)} जी`.trim();
export const spokenAsker = (asker: string) => (asker.trim() ? toHindi(asker) : "");

/** The exact first line of the call. It always says this is an AI, and who it is from. */
export function openingLine(name: string, asker: string, firstQuestion: string): string {
  const who = spokenAsker(asker);
  const intro = `नमस्ते ${spokenName(name)}, ये ${who ? `${who} की तरफ़ से ` : ""}AI असिस्टेंट का कॉल है।`;
  const q = firstQuestion.trim();
  return isDevanagari(q) ? `${intro} ${q}` : `${intro} एक छोटी सी बात पूछनी थी।`;
}

const VAGUE = [
  /ho ?ja(y|)e?ga/, /हो जा(ये|ए|य)गा/, /dekh(te|ta|ti|enge)\b/, /देख(ते|ता|ती|ेंगे)/, /aa rah[aei]/, /आ रह[ाीे]/,
  /thod[iao]\b/, /थोड़[ीाे]/, /jald[i]?\b/, /जल्दी/, /baad mein/, /बाद में/, /nikal (gay|rah|chuk)/, /निकल (गय|रह|चुक)/,
  /raste (mein|me)/, /रास्ते में/, /koshish/, /कोशिश/, /pata nah/, /पता नहीं/, /shayad/, /शायद/, /bas (abhi|ab|do minute)/, /बस अभी/,
  /soon|will see|on the way|not sure|maybe/,
];
const DEFINITE =
  /\d|\b(ek|do|teen|char|chaar|paanch|panch|chhe|saat|aath|nau|das|bees|tees|chalis|pachas|sau|aadh[ae]|dedh|dhai|sawa|paune|sadhe|kal|parso|subah|shaam|dopahar|raat|aaj (shaam|raat|dopahar))\b|एक|दो |तीन|चार|पाँच|पांच|छह|सात|आठ|नौ|दस|बीस|तीस|चालीस|पचास|सौ|आध[ाे]|डेढ़|ढाई|सवा|पौने|साढ़े|कल|परसों|सुबह|शाम|दोपहर|रात/i;
const ASKS_AMOUNT = /\b(kab|kitn[aei]|kitne|when|how (many|much|long))\b|कब|कितन/i;

/** "Kaam ho gaya kya? Nahi to kab tak?" can be settled by a plain "haan, ho gaya". */
const ASKS_YES = /क्या\s*\?|ना\s*\?|\b(kya|na)\s*\?|हो गय[ाी]|\bho gay[ai]\b/i;
const DONE = /^(haan|han|ji|हाँ|हां|जी)(?=[\s,।.]|$)|ho ga(y|i)|हो ग[यई]|ho chuk|हो चुक|kar di|कर दि|aa gay|आ गय|khatam|ख़?त्म|complete|^done/i;

/**
 * "Ho jayega" is not an answer to "kab?". True when the question wants a time or a number
 * and the reply has neither.
 */
export function isVague(question: string, answer: string): boolean {
  const a = answer.trim().toLowerCase();
  if (!a) return true;
  if (!ASKS_AMOUNT.test(question)) return false;
  if (DEFINITE.test(a)) return false;
  if (VAGUE.some((r) => r.test(a))) return true;
  if (ASKS_YES.test(question) && DONE.test(a)) return false;
  return a.split(/\s+/).length <= 3;
}

const NUM: Record<string, number> = {
  aadha: 0.5, aadhe: 0.5, adha: 0.5, adhe: 0.5, "आधा": 0.5, "आधे": 0.5, dedh: 1.5, "डेढ़": 1.5, dhai: 2.5, "ढाई": 2.5,
  ek: 1, "एक": 1, do: 2, "दो": 2, teen: 3, tin: 3, "तीन": 3, char: 4, chaar: 4, "चार": 4, paanch: 5, panch: 5, "पाँच": 5, "पांच": 5,
  chhe: 6, che: 6, "छह": 6, "छः": 6, saat: 7, "सात": 7, aath: 8, "आठ": 8, nau: 9, "नौ": 9, das: 10, "दस": 10, pandrah: 15, "पंद्रह": 15, "पन्द्रह": 15,
  bees: 20, bis: 20, "बीस": 20, pachchis: 25, pachees: 25, "पच्चीस": 25, tees: 30, tis: 30, "तीस": 30, chalis: 40, "चालीस": 40,
  paintalis: 45, "पैंतालीस": 45, pachas: 50, "पचास": 50,
};
/**
 * "लगभग दो घंटे" is 120. Null unless it is plainly one wait from now, because a wrong time is worse than none:
 * ranges, "late hai", "pehle" and leaving times are left as they were said.
 */
export function waitMinutes(answer: string): number | null {
  const a = answer.normalize("NFC").toLowerCase().replace(/[०-९]/g, (c) => String(c.charCodeAt(0) - 0x966));
  if (/pehle|pahle|पहले|\blate\b|लेट|देर से|der se|nik[a]?l|निक[ल]|baje|बजे|nahi|नहीं|\bkal\b|कल|parso|परसों/.test(a)) return null;
  const words = a.split(/[\s,।.?!]+(?=\D|$)|\s+/).filter(Boolean);
  let total = 0, found = false, n: number | null = null, extra: "sadhe" | "sawa" | "paune" | null = null;
  for (const raw of words) {
    const w = raw.replace(/^[,।]+|[,।.]+$/g, "");
    if (/^(sadhe|saadhe|साढ़े)$/.test(w)) { extra = "sadhe"; continue; }
    if (/^(sawa|sava|सवा)$/.test(w)) { extra = "sawa"; continue; }
    if (/^(paune|पौने)$/.test(w)) { extra = "paune"; continue; }
    const v = /^\d+(\.\d+)?$/.test(w) ? Number(w) : NUM[w];
    if (v !== undefined) {
      if (n !== null) return null; // "do teen ghante" is a range
      n = v + (extra === "sadhe" ? 0.5 : extra === "sawa" ? 0.25 : extra === "paune" ? -0.25 : 0);
      extra = null;
      continue;
    }
    if (/^\d+\s*[-–]\s*\d+/.test(w)) return null;
    const unit = /^(ghant|घंट|घण्ट|hour|hr)/.test(w) ? 60 : /^(minute|min|मिनट|मिनिट)/.test(w) ? 1 : 0;
    if (!unit) continue;
    if (n === null) { if (extra !== "sawa") return null; n = 1.25; extra = null; } // "sawa ghanta"
    total += n * unit; n = null; found = true;
  }
  return found && n === null && total >= 1 && total <= 12 * 60 ? Math.round(total) : null;
}
/**
 * Did they plainly answer? The AI's own "clear" mark is sometimes wrong ("2 din" to "kab tak?" came back as unclear),
 * so the words decide: a time, day or number for "kab" and "kitne", a yes, no or done for "kya".
 */
export function plainlyAnswers(question: string, answer: string): boolean {
  const a = answer.normalize("NFC").trim().toLowerCase();
  if (!a || /dekh|shayad|maybe|koshish|pata nah|nah[io]n? pata|देख|शायद|कोशिश|पता नह|नहीं पता/.test(a)) return false;
  const no = /nahi|नहीं/.test(a);
  if (ASKS_AMOUNT.test(question) && !ASKS_YES.test(question)) {
    if (no) return false;
    if (/[\d०-९]|\b(kal|parso|subah|shaam|dopahar|raat)\b|कल|परसों|सुबह|शाम|दोपहर|रात/.test(a)) return true;
    const w = a.split(/[\s,।.]+/);
    return w.some((x, i) => NUM[x] !== undefined && /^(din|दिन|haft|हफ़?्त|mahin|महीन|ghant|घंट|minute|मिनट|baje|बजे|sau|सौ|hazaa?r|हज़?ार|piece|पीस|log|लोग)/.test(w[i + 1] ?? ""));
  }
  return ASKS_YES.test(question) && (no || (DONE.test(a) && !VAGUE.some((r) => r.test(a))));
}
/** "2 din" is 2, "ek hafta" is 7. Null for ranges and anything unsure, like waitMinutes. */
export function waitDays(answer: string): number | null {
  const a = answer.normalize("NFC").toLowerCase().replace(/[०-९]/g, (c) => String(c.charCodeAt(0) - 0x966));
  if (/pehle|पहले|late|लेट|nahi|नहीं|baje|बजे|ghant|घंट|[-–]/.test(a)) return null;
  const w = a.split(/[\s,।.]+/).filter(Boolean);
  const i = w.findIndex((x) => /^(din|दिन|haft|हफ़?्त)/.test(x));
  const num = (x?: string) => (x === undefined ? undefined : /^\d+$/.test(x) ? Number(x) : NUM[x]);
  const n = num(w[i - 1]);
  if (i < 1 || n === undefined || num(w[i - 2]) !== undefined || !Number.isInteger(n)) return null;
  const days = n * (/^(haft|ह)/.test(w[i]) ? 7 : 1);
  return days >= 1 && days <= 60 ? days : null;
}
export const asksWhen = (q: string) => /कब|कितने बजे|कितनी देर|\bkab\b|kitne baje|kitni der|\bwhen\b/i.test(q);

const DANGER =
  /haath jal|jal gay[aei]|chot lag|khoon|behosh|gir gay[aei]|aag lag|ambulance|accident|हाथ जल|जल गय|चोट लग|ख़ून|खून|बेहोश|आग लग|एम्बुलेंस|एक्सीडेंट|दब गय/i;
const NOT_DANGER = /(chot|aag|चोट|आग)\s*(nahi|nahin|नहीं)|(koi|kisi ko|किसी को|कोई)\s*(chot|चोट)\s*(nahi|नहीं)|(motor|bulb|fuse|मोटर|बल्ब|फ्यूज़?)\s*(jal|जल)/gi;
/** Second check on the AI: if the person's own words mention an injury or fire, never miss it. */
export const soundsDangerous = (text: string) => DANGER.test(text.replace(NOT_DANGER, " "));
