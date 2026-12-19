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

Asli calls chalu karne ke liye:

1. Vercel > zara-pata-karo > Settings > Environment Variables mein (Production) daalo: `CALL_PROVIDER=halloo`, `HALLOO_API_KEY`, `HALLOO_TRIGGER_PATH`, `HALLOO_WORKFLOW_ID`, `APP_PIN` (**naya PIN**, username wala nahi), aur `CRON_SECRET=` 16 se zyada akshar ka random secret.
2. Dobara deploy karo: `vercel deploy --prod`
3. Link phone par kholo, PIN daalo.
4. App band ho tab bhi schedule chale, iske liye har minute ek timer chahiye. Vercel ka free timer din mein ek hi baar chalta hai, isliye Supabase mein Database > Extensions se `pg_cron` aur `pg_net` on karo, phir SQL editor mein ye chalao (dono jagah apni value daalo):

```sql
select cron.schedule('zara-pata-karo', '* * * * *', $$
  select net.http_get(
    url := 'https://APNA-APP.vercel.app/api/cron',
    headers := '{"Authorization": "Bearer APNA_CRON_SECRET"}'::jsonb,
    timeout_milliseconds := 30000)
$$);
```

## Sabke liye kholna (bina PIN, bina sign-up)

`OPEN_ACCESS=1` daalo. Phir link kholne wala koi bhi 10 second mein call kar sakta hai. Call **aapke** Halloo credits se jayegi.

- Har phone ki apni private list. Ek phone doosre ke log ya jawab nahi dekh sakta.
- Ek phone se din mein 5 call, ek number par sab guests milakar 3, sab guests ki total 25. Subah 8 se raat 9 tak.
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
