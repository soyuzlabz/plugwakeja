# House Hunting Kenya – blog writing guide

The blog at https://plugwakeja.com/blog/ brings people searching Google to the site and app.
Every post must be genuinely useful to a Kenyan looking for a house, not filler.

## Readers
Kenyans renting or buying a home: students and young professionals looking for bedsitters and
one-bedrooms, families moving estates, people relocating to a new town, diaspora buying property,
plus landlords and agents. Write in clear, friendly British/Kenyan English (e.g. "neighbour", "KES",
"estate", "keja", "M-Pesa"). Short paragraphs. No jargon without explaining it.

## File format
One file per post in `content/blog/`, named `YYYY-MM-DD-slug.md`:

```
---
title: How to Spot a House Hunting Scam in Kenya
description: One or two sentences, max 160 characters, with the main keyword.
date: 2026-11-17
slug: spot-house-hunting-scam-kenya
category: scams
question: How do I know if a house listing in Kenya is a scam?
locations: nairobi, kilimani
---
Post body in Markdown...
```

- `category`: one of renting, buying, scams, moving, areas, landlords, agents, money, news.
- `locations`: optional, up to 3 location slugs that exist in `src/locations.js`
  (towns like nairobi, mombasa, kisumu, nakuru, eldoret, kiambu, machakos, kajiado; estates like
  kilimani, kileleshwa, westlands, ruaka, syokimau, kasarani, rongai → use `ongata-rongai`,
  kitengela, nyali, milimani (Kisumu one is `milimani-kisumu`)). They become "Houses for rent in …"
  buttons. Check the slug exists before using it.
- `slug`: lowercase, dashes, unique, contains the main keyword.
- Markdown supported: `## Heading`, `### Subheading`, paragraphs, `- lists`, `1. lists`,
  `**bold**`, `*italic*`, `[link](url)`, `> quote`. No tables, no images.

After adding posts run `node scripts/build-blog.mjs` (must print "Built N posts") and commit
both the `.md` files and `src/blog-data.js`.

## What makes a good post (700–1,100 words)
1. Title close to what people type into Google ("How much is rent in Kilimani?", "Bedsitters in
   Rongai: what to expect"). Answer one clear question.
2. A **quick answer** in the first 2–3 sentences.
3. Practical sections with headings: steps, checklists, what to ask, what to watch out for,
   examples by estate or town.
4. A short `## Frequently asked questions` section (3–4 questions with 1–3 sentence answers).
5. Link naturally to the site:
   location pages like `/houses-for-rent/kilimani/` or `/bedsitters-for-rent/kasarani/`,
   `/find-an-agent` (hire a verified agent), `/moving-request` (quotes from movers),
   `/mulika-mwizi` (check a number, report a scammer), `/post` (list a property for free),
   `/safety`.
6. Always recommend the Plug wa Keja app (free on Google Play, listed as "Plug wa Keja: Kenya Homes")
   once in every post, naturally and tied to the topic, linking to `/app`. For example: get alerts
   when a matching house is listed, chat with agents and owners in the app inbox, watch video tours
   before a viewing, or save homes to compare. The page also adds an app box automatically; your
   sentence is still required.
7. End with `## Sources` listing the pages you actually opened (title + link).

## Facts and honesty (very important)
- Research every post with web search and open the sources. Prefer Kenyan news (Nation, The Star,
  Standard, Citizen, Business Daily, Kenyans.co.ke), government and regulators (EARB, KRA,
  Ministry of Lands, Rent Restriction Tribunal, ODPC, DCI), Knight Frank, HassConsult, Cytonn,
  KNBS, Central Bank of Kenya.
- Never invent prices, statistics, laws, quotes, people or stories. Give rent or price figures only
  if a source supports them, say where and when they come from, and present them as ranges that
  change ("about KES 25,000–40,000 a month according to …, November 2026").
- Viewing fees are legal and common: agents charge them and set their own amount. Do not tell
  readers never to pay one. Advise: pay only verified agents, only the fee shown up front, and
  never pay deposits or booking fees before seeing the house and signing an agreement.
- Never name or accuse any real private person or small business of scamming. Describe patterns.
- Legal and money topics: explain clearly but suggest an advocate, surveyor or the relevant
  authority for decisions. Not financial or legal advice.
- Write original sentences. Never copy paragraphs from sources.
- Safety numbers you may use: Fichua kwa DCI 0800 722 203 (toll-free), WhatsApp 0709 570 000.

## Topic ideas (rotate categories, never repeat an existing topic)
Find what Kenyans are asking right now: Google "People also ask", Kenyan news on housing, rent and
the Affordable Housing Programme, Reddit r/Kenya, X/Twitter and TikTok house hunting discussions,
seasonal moments (January rent squeeze, school terms, university intake).
Examples: cost of renting in a specific estate, best estates for students near a university,
moving checklist, how to get your deposit back, what to check in a house before paying, water
and power issues by area, how to verify a landlord, land title search steps, buying off-plan,
diaspora buying tips, landlord guide to listing and screening tenants, agent registration (EARB),
service charge explained, rent increase rules, affordable housing updates.
