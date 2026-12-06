# Unmask

Paste a suspicious message. Unmask shows how the con works, stage by stage, checks every link and UPI ID in it, and writes the complaint for you. Built for the "AI Scam Shield" problem in Promptwars x Sphoorthy.

Live: https://unmask-shield.pages.dev/

## What it does
1. **Unmask a message**: finds scam tactics (28 of them) across 5 stages (hook, trust, pressure, isolation, the ask), names the scam family (11 families), gives a 0-100 risk score, and shows the evidence sentence by sentence.
2. **Fix-it kit**: auto-fills a cybercrime.gov.in complaint, a 1930 helpline call script, a bank dispute letter and a warning to send family. Missing details stay as [brackets].
3. **UPI trap decoder**: paste a upi:// link, a UPI ID, or upload a QR photo (decoded in the browser). It says in plain words whether entering your PIN sends money out. 12 rule checks.
4. **Report and recover**: direct links to cybercrime.gov.in, Sanchar Saathi, the NPCI UPI complaint form, the RBI Ombudsman, RBI Sachet and SEBI SCORES, picked to fit the message; tap-to-call 1930; an 11-step recovery checklist (first hour, today, this week). Opening a report site copies the generated complaint text. Every link is checked by a unit test (https, government or regulator hosts only).
5. **Toolbox**: link checker with look-alike domain detection; phone number and SMS sender checker; "I am on a scam call right now" live checklist; QR photo scanner; scan up to 25 messages at once with similar-message grouping; save a result as an image card.
6. **Under every result**: why this score (points per tactic), reply safely (what to say, what never to do), redacted copy for forwarding, evidence summary download, save as PDF, read aloud.
7. **Help triage**: pick what you already did (sent money, shared an OTP, installed an app...) and get only the steps that matter; wallet card and family kit to print or copy.
8. **Scam library**: how each scam type works, tip of the day, a spot-the-scam quiz, glossary.
9. **Settings and shortcuts**: large-text mode, install as app, offline badge, export, import and wipe local data, trends from opt-in history, Ctrl+K jump to any tool.
10. **Proof tab**: runs the labelled test sets live in your browser and shows the numbers, including the mistakes.

## Privacy
Analysis is rule-based and runs on your device. Nothing is stored by default. Optional "remember recent scans" keeps only a score, scam type and a 40-character preview in local storage, with a clear-all button. The only network call is the optional "explain in simple words (AI)" button, which sends the pasted text to Google Gemini through a Cloudflare Pages Function (`functions/api/explain.js`) and returns an explanation in English, Hindi, Hinglish or other languages.

## Gen AI services used
- Google Gemini API (gemini flash-lite family, with fallback models) for the optional plain-language explanation only. The API key is a server-side secret, never in the client.
- The detection, scoring, UPI decoding and document generation are deterministic rules, so every verdict can be explained and it works offline.

## Honest evaluation
- Dev set, 60 messages: 100% scams caught, 100% precision, 100% family accuracy. Rules were tuned on this set, so it proves little.
- Holdout set, 31 messages, written after the rules and never used to tune: 100% scams caught, 94.7% precision, 88.9% family accuracy. One false alarm (an anti-scam advisory) and two wrong family labels are left in and shown in the app.
- UPI decoder: 12/12 cases.
- Limits: small hand-written sets based on public RBI and police advisories; it reads text only, not phone calls; link and UPI checks are heuristics.

## Run, test, deploy
```
npm install
npm test                       # 64 tests
npx serve .                    # or any static server; open index.html
```
Deploy (Cloudflare Pages, free): copy `index.html styles.css _headers src vendor` into `dist/`, then `npx wrangler pages deploy dist --project-name unmask-shield`. Set the secret `GEMINI_API_KEY` on the project to enable the AI button.

## Structure
- `src/lexicon.js, extract.js, analyze.js`: tactics, entity extraction, scoring
- `src/upi.js`: UPI link and QR logic
- `src/templates.js`: complaint, script, letter, warning
- `src/toolbox.js, history.js, share.js, ui-tools.js`: link and number checkers, bulk scan, history, image card
- `src/extras.js, ui-extras.js`: score breakdown, safe replies, redaction, look-alike domains, quiz, local data tools
- `sw.js, manifest.webmanifest`: installable offline app
- `src/resources.js, ui-help.js`: official reporting links, recovery steps, scam library
- `src/benchmark*.js`: labelled sets and metrics
- `src/ui-*.js, app.js, dom.js`: terminal-style UI
- `functions/api/explain.js`: optional Gemini explainer
- `tests/`: node:test suites

MIT licensed. Unmask gives guidance, not legal advice. If money has left your account, call 1930 and report at cybercrime.gov.in.
