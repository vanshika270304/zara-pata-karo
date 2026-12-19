# Asli call chalu karne ke steps

Laptop par step 1 ho chuka hai: **asli calls chalu hain**. Vercel par abhi demo hai, step 2 dekho.
Bina `.env.local` ke app demo mode mein chalti hai: koi phone nahi bajta, jawab banawati hote hain.
Key, PIN aur password sirf aap daaloge. Chat mein kabhi mat bhejna.

## 1. Laptop se pehli asli call (deploy ki zaroorat nahi)

1. Halloo team se poochho: account mein credits hain, aur hackathon project mein call karne ki permission hai?
2. converse.tryhalloo.in > API Keys: **nayi key banao, purani delete karo**.
3. `.env.example` ko copy karke naam `.env.local` rakho, aur ye bharo:
   - `CALL_PROVIDER=halloo`
   - `HALLOO_API_KEY=` nayi key
   - `APP_PIN=` 6 ya zyada digit ka apna PIN
   - `HALLOO_TRIGGER_PATH` aur `HALLOO_WORKFLOW_ID` pehle se bhare hain
4. App band karke `npm run dev` phir chalao.
5. Pehli call **apne hi phone** par. Prakash ji ko test call nahi.

Jab tak laptop on hai aur app chal rahi hai, schedule wali calls bhi jayengi.

## 2. Vercel par daalna

Link ban chuka hai: https://zara-pata-karo.vercel.app. Abhi **demo mode** mein hai: koi phone nahi bajta, aur har phone ki apni private list hai. Naya Supabase database (`zara-pata-karo-db`) bhi juda hua hai.

Asli calls chalu karne ke liye project folder mein ye chalao:

```powershell
npm run go-live
```

Ye naya PIN poochega (type karte waqt dikhega nahi), phir poochega ki link wale sab log bina PIN call kar sakte hain ya nahi. Baaki khud karta hai: `.env.local` ki calling key Vercel mein daalna, deploy, aur har minute wala timer (Supabase `pg_cron`). Uske baad apni list `LINK/#/pin` par kholo.

## Sabke liye kholna (bina PIN, bina sign-up)

`npm run go-live` mein "y" bolo (`OPEN_ACCESS=1`). Phir link kholne wala koi bhi 10 second mein call kar sakta hai. Call **aapke** Halloo credits se jayegi.

- Har phone ki apni private list. Ek phone doosre ke log ya jawab nahi dekh sakta.
- Ek phone se din mein 5 call, ek number par sab guests milakar 3, sab guests ki total 25. Time ki koi limit nahi.
- Guest ki har ghante wali call bhi inhi 5 mein gini jayegi.
- Aap apni list ke liye `APNA-LINK/#/pin` par PIN daalo. Aapki calls par guest limit nahi lagti, sirf `MAX_CALLS_PER_DAY`.
- Guest browser ka data saaf kare to uski list chali jayegi, kyunki login nahi hai.

## 3. Phone par

- **Android Chrome:** "Contacts se chuno" aur notification dono chalte hain (Vercel link par).
- **iPhone:** contacts se chunna Safari nahi karne deta, number likhna ya paste karna hoga. Notification ke liye Share > Add to Home Screen, phir wahan se kholo.

## Halloo na chale to: Bolna

1. Bolna par account banao. Trial account sirf verified number par call karta hai, to apna number verify karo.
2. `.env.local` mein `BOLNA_API_KEY=` daalo, phir `npm run setup:bolna` chalao. Ye agent bana kar `BOLNA_AGENT_ID` dega, usse `.env.local` mein daalo.
3. `CALL_PROVIDER=bolna` karke app dobara chalao.

Ye script abhi asli Bolna account par chala kar nahi dekhi gayi.

## Check karne ke liye

- `npm test`: schedule, retry, double call aur jawab ke rules
- `npm run test:agent`: caller AI ke saath likh kar 27 baat-cheet. Koi phone nahi bajta.
- `npm run test:live`: asli call wala mode, laptop par nakli Halloo ke saath. Koi phone nahi bajta.
