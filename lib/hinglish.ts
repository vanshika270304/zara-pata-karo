// The screen is always Hinglish in English letters. Hindi script stays behind the scenes, for the voice.
import { NAMES } from "./hindi.ts";

const WORDS: Record<string, string> = {};
for (const pair of `
में mein|मैं main|हैं hain|है hai|हूँ hoon|हूं hoon|हाँ haan|हां haan|हो ho|हुआ hua|हुई hui|हुए hue|था tha|थी thi|थे the|नहीं nahi|नही nahi|ना na|न na|जी ji|क्या kya|क्यों kyun|कौन kaun|कैसे kaise|कैसी kaisi|कैसा kaisa
ये ye|यह ye|वो wo|वह wo|और aur|का ka|की ki|के ke|को ko|से se|पर par|तक tak|तो to|भी bhi|ही hi|कि ki|या ya|यहाँ yahan|वहाँ wahan|आप aap|आपका aapka|आपके aapke|आपकी aapki|मेरा mera|मेरी meri|मेरे mere|हम hum|हमारा hamara|तुम tum|तुम्हारी tumhari|तू tu|मुझे mujhe|कोई koi|कुछ kuch|सब sab|बहुत bahut|थोड़ा thoda|थोड़ी thodi|थोड़े thode
आएगा aayega|आएगी aayegi|आएँगे aayenge|आएंगे aayenge|आऊँगा aaunga|आऊंगा aaunga|आऊँगी aaungi|जाएगा jayega|जाएगी jayegi|जाएँगे jayenge|होगा hoga|होगी hogi|होंगे honge|गया gaya|गयी gayi|गई gayi|गए gaye|आया aaya|आई aayi|आए aaye|रहा raha|रही rahi|रहे rahe|दूँगी doongi|दूंगी doongi|दूँगा doonga|दूंगा doonga|दीजिए dijiye|कीजिए kijiye|बताइए bataiye|बताइये bataiye|बोलिए boliye|रखिए rakhiye|जाइए jaiye|लीजिए lijiye|पहुँच pahunch|पहुँचेगा pahunchega|चाहिए chahiye
एक ek|दो do|तीन teen|चार chaar|पाँच paanch|पांच paanch|छह chhe|सात saat|आठ aath|नौ nau|दस das|पंद्रह pandrah|बीस bees|पच्चीस pachees|तीस tees|चालीस chalis|पचास pachas|सौ sau|हज़ार hazaar|हजार hazaar|आधा aadha|आधे aadhe|डेढ़ dedh|ढाई dhai|सवा sawa|पौने paune|साढ़े sadhe
ठीक theek|सेल sale|दवाई dawai|ली li|खुली khuli|पहुँचेंगे pahunchenge|पहुँचे pahunche|मेरा mera|हुई hui|आओगे aaoge|दूध doodh|पूछनी poochni|पूछना poochna|टोटल total|पीस piece|प्रॉब्लम problem|प्रॉब्लम्स problems|टाइम time|मिल mill|असिस्टेंट assistant|एआई AI|कॉल call|फ़ोन phone|फोन phone|बिज़ी busy|बिजी busy|मीटिंग meeting|ऑफिस office|डॉक्टर doctor|नंबर number|नम्बर number|मिनट minute|घंटे ghante|घंटा ghanta|घंटों ghanton|नींद neend|पैसे paise|पैसा paisa|धन्यवाद dhanyavaad|नमस्ते namaste|माफ़ maaf|माफ maaf|ग़लत galat|गलत galat|शादी shaadi|खाना khaana|खाया khaya|चाय chai|बाद baad|शाम shaam|सुबह subah|दोपहर dopahar|रात raat|कल kal|आज aaj|अभी abhi|कब kab|कितने kitne|कितना kitna|कितनी kitni|बजे baje|काम kaam|माल maal|लगभग lagbhag|अंदाज़न andaazan|अंदाज़ा andaaza|तरफ़ taraf|छोटी chhoti|बात baat|अच्छा achha|अच्छी achhi|समझ samajh|पता pata|लोग log|दुकान dukaan|गाड़ी gaadi|गाना gaana|रोल roll|टूट toot|बंद band|पार्सल parcel|स्टॉक stock|ऑर्डर order|पेमेंट payment|डिलीवरी delivery|मैडम madam|सर sir|हेलो hello|हैलो hello|ओके okay|बाय bye|प्लीज़ please
सुरक्षित surakshit|तुरंत turant|चोट chot|हाथ haath|लड़के ladke|लड़का ladka|वापस wapas|ज़रूर zaroor|जल्दी jaldi|रास्ते raaste|वाला wala|वाले wale|वाली wali|क्योंकि kyunki|इतना itna|इतनी itni|तैयार taiyaar|करना karna|कर kar|दे de|ले le|आ aa|जा ja|बता bata|बस bas|अब ab|फिर phir|वंशिका Vanshika
`.trim().split(/[|\n]/)) { const i = pair.indexOf(" "); WORDS[pair.slice(0, i).normalize("NFC")] = pair.slice(i + 1); }
for (const [en, hi] of Object.entries(NAMES)) WORDS[hi.normalize("NFC")] ??= /^(ji|sir|madam|uncle|aunty|bhai|seth|bread|doodh|milk|driver|mill|store|wala|wale)$/.test(en) ? en : en[0].toUpperCase() + en.slice(1);

const C: Record<string, string> = {
  क: "k", ख: "kh", ग: "g", घ: "gh", ङ: "n", च: "ch", छ: "chh", ज: "j", झ: "jh", ञ: "n", ट: "t", ठ: "th", ड: "d", ढ: "dh", ण: "n",
  त: "t", थ: "th", द: "d", ध: "dh", न: "n", प: "p", फ: "ph", ब: "b", भ: "bh", म: "m", य: "y", र: "r", ल: "l", व: "v", श: "sh", ष: "sh", स: "s", ह: "h", ळ: "l",
};
const NUKTA: Record<string, string> = { ज: "z", फ: "f", ड: "d", ढ: "dh" };
const V: Record<string, string> = { अ: "a", आ: "aa", इ: "i", ई: "i", उ: "u", ऊ: "u", ए: "e", ऐ: "ai", ओ: "o", औ: "au", ऋ: "ri", ऑ: "o", ऍ: "e" };
const M: Record<string, string> = { "ा": "aa", "ि": "i", "ी": "i", "ु": "u", "ू": "u", "े": "e", "ै": "ai", "ो": "o", "ौ": "au", "ृ": "ri", "ॉ": "o", "ॅ": "e" };

function word(w: string): string {
  if (WORDS[w]) return WORDS[w];
  // Units of consonant + vowel. "?" is the unwritten "a", dropped where Hindi does not say it.
  const u: { c: string; v: string; n: string }[] = [];
  for (const ch of w.normalize("NFD")) {
    const last = u[u.length - 1];
    if (C[ch]) u.push({ c: C[ch], v: "?", n: "" });
    else if (V[ch]) u.push({ c: "", v: V[ch], n: "" });
    else if (!last) continue;
    else if (ch === "़") { const k = Object.keys(NUKTA).find((x) => C[x] === last.c); if (k) last.c = NUKTA[k]; }
    else if (ch === "्") last.v = "";
    else if (M[ch]) last.v = M[ch];
    else if (ch === "ं" || ch === "ँ") last.n = "n";
    else if (ch === "ः") last.n = "h";
  }
  for (let i = u.length - 1; i > 0; i--) {
    if (u[i].v !== "?" || u[i].n) continue;
    const end = i === u.length - 1;
    if (end ? u[i - 1].v !== "" || u.length > 2 : u[i - 1].v !== "" && u[i + 1].v !== "" && u[i + 1].c) u[i].v = "";
  }
  return u.map((x, i) => x.c + (x.v === "?" ? "a" : x.v === "aa" && i === u.length - 1 && i > 0 && !x.n ? "a" : x.v) + x.n).join("");
}

/** People saved earlier may have "Kaam ho gaya kya? Nahi to kab tak hoga?". Only the first part is ever asked. */
const single = (q: string) => q.replace(/\?\s*(नहीं तो|nahi to|कोई प्रॉब्लम).*$/i, "?");
export const showQuestion = (q: string) => toHinglish(single(q));

/** "आज माल कितने बजे तक आएगा?" becomes "Aaj maal kitne baje tak aayega?". Text already in English letters is untouched. */
export function toHinglish(s: string): string {
  if (!/[\u0900-\u097F]/.test(s)) return s;
  const t = s.normalize("NFC").replace(/[०-९]/g, (c) => String(c.charCodeAt(0) - 0x966)).replace(/।/g, ".")
    .replace(/[\u0900-\u097F]+/g, (w) => word(w.normalize("NFC")));
  return t.replace(/(^["“]?|[.?!]\s+)([a-z])/g, (_, a, b) => a + b.toUpperCase());
}

// Common ways people type the same word.
const SPELT: Record<string, string> = {
  khana: "खाना", shadi: "शादी", thik: "ठीक", tik: "ठीक", me: "में", hu: "हूँ", hun: "हूँ", ha: "हाँ", han: "हाँ", nhi: "नहीं", nahin: "नहीं", kese: "कैसे", kaese: "कैसे", kitna: "कितना",
  aaoge: "आओगे", aayega: "आएगा", aaega: "आएगा", ayega: "आएगा", aayegi: "आएगी", ayegi: "आएगी", aayenge: "आएँगे", jaega: "जाएगा", hua: "हुआ", hogaya: "हो गया", karoge: "करोगे", kaha: "कहाँ", kahan: "कहाँ",
  khaya: "खाया", piya: "पिया", log: "लोग", tabiyat: "तबीयत", dudh: "दूध", gadi: "गाड़ी", dukan: "दुकान", khuli: "खुली", ready: "रेडी", saman: "सामान", samaan: "सामान", paisa: "पैसा", paise: "पैसे", mila: "मिला", mile: "मिले",
  bhej: "भेज", bheja: "भेजा", diya: "दिया", kiya: "किया", pahunche: "पहुँचे", pahuche: "पहुँचे", pohoche: "पहुँचे", ghar: "घर", school: "स्कूल", bacche: "बच्चे", bachche: "बच्चे", sabzi: "सब्ज़ी", delivery: "डिलीवरी", report: "रिपोर्ट", meeting: "मीटिंग",
};
const BACK = new Map<string, string>();
for (const [hi, en] of Object.entries(WORDS)) if (!BACK.has(en.toLowerCase())) BACK.set(en.toLowerCase(), hi);
for (const [en, hi] of Object.entries(SPELT)) BACK.set(en, hi);

/**
 * "Aur kaise ho?" becomes "और कैसे हो?" for the voice, but only when every word is known.
 * Otherwise it is left as typed and the AI says it in Hindi itself.
 */
export function speakable(asked: string): string {
  const q = single(asked);
  const words = q.match(/[A-Za-z]+/g);
  if (!words || !words.every((w) => BACK.has(w.toLowerCase()))) return q;
  return q.replace(/[A-Za-z]+/g, (w) => BACK.get(w.toLowerCase())!);
}
