# Post Queue v1 (tracker) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** A tracker for what to post and what is already up, across several channels, on PC and phone.

**Architecture:** Plain JavaScript single page. Pure rules in `public/logic.js`. One JSON document in private Vercel Blob behind one login, same pattern as Sahod. The phone and PC keep a local copy and merge by each record's `u` (last change time).

**Tech Stack:** Vercel (free plan), @vercel/blob, node:test. No framework, no build step.

**Spec:** https://claude.ai/artifact/Natc5JrvfxqTq7cBxmxxdB

## Global Constraints
- No auto-posting in v1. Nothing is called automatic if the user does it.
- Video files are not uploaded.
- English UI, made-up data in tests and demos.
- Branch `v1-tracker`. Ask before pushing, deploying or going live.

## Review Focus
1. Overdue unposted video: stays on Today.
2. Two devices edit different videos: both survive. A delete is not undone by an older copy.
3. Channel without TikTok: a video counts as posted without it.
4. Caption with quotes or HTML: shown as text, never run.
5. Time zone: "today" is the Philippine date.

The reminder is a calendar file (.ics) you add to your phone. Free-plan cron runs only once a day, so this avoids a paid plan or a beta service.

---
### Task 1: Rules (`public/logic.js`, `test/logic.test.js`)
Produces: `PLATFORMS`, `emptyDoc()`, `todayIn(tz, now)`, `addDays(date, n)`, `alive(list)`, `mergeDocs(a, b)`, `textFor(video, platform)`, `isPosted(video, channel)`, `todayList(doc, today)`, `stats(doc, today)`, `icsFor(video, channel)`.
- [ ] Failing tests for the Review Focus cases 1, 2, 3, 5 plus `textFor`, `stats`, `icsFor`
- [ ] Implement, run `node --test`, commit

### Task 2: Server (`lib/store.js`, `lib/app.js`, `api/[action].js`, `dev/local.js`, `test/api.test.js`)
Produces: `status`, `setup`, `login`, `logout`, `data` GET/PUT.
- [ ] Failing test: blocked when signed out, setup then save then read, bad data refused, wrong password refused
- [ ] Implement, run tests, commit

### Task 3: Screens (`public/index.html`, `app.js`, `style.css`, manifest)
- [ ] Today, Queue, Calendar, Setup (channels, hashtag sets); video editor; copy buttons; per-platform ticks; calendar reminder
- [ ] Click through in Chromium at phone and PC sizes, check case 4, commit

### Task 4: Trial (`dev/onefile.js`)
- [ ] One HTML file with sample data and no server, saved in this browser only
