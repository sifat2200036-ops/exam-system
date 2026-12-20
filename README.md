# শাহজাদির অগ্নি পরীক্ষা — Exam System

Zero-dependency Node.js app. Student: `/`  |  Admin: `/admin`

## Features
- Name + roll login, **one attempt per roll** (enforced on the server)
- Server-side timer (30 min, change with `EXAM_MINUTES`) and server-side grading; answers are never sent to the browser before submit
- Auto-submit on timeout, resume after refresh (same device)
- Admin: results table, average, CSV download, per-student reset

## Run locally
    ADMIN_PASSWORD=yourpass node server.js     # open http://localhost:3000

## Deploy (Render.com, free)
1. Put this folder on GitHub  2. Render → New → Web Service → connect repo
3. Build command: (empty)  Start command: `node server.js`
4. Environment: `ADMIN_PASSWORD=yourpass`, and for permanent storage add a Disk mounted at `/data` + `DB_FILE=/data/data.json`
