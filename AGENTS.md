# Portfolio — Project Notes

Full-stack personal portfolio + CMS.

- **Backend:** `backend/` — Node/Express (ESM), Mongoose 9 / MongoDB, JWT in httpOnly cookie (`auth_token`), zod, multer (memory) → Cloudinary, pino logging, helmet, rate limits.
- **Frontend:** `frontend/` — React 18 + Vite 8 (`@vitejs/plugin-react` 6), Redux Toolkit, React Router 7, Tailwind 3, marked + DOMPurify, highlight.js.
- **Deploy:** frontend on Netlify (`frontend/public/_redirects` proxies `/api/*` and `/uploads/*` to Render backend `portfolio-backend-0g6g.onrender.com`); backend on Render. Same-origin via proxy in prod.

## Commands

```bash
# Backend (needs MongoDB on localhost:27017)
cd backend && npm install && npm start
npm run seed:admin -- you@example.com "strong-password"   # create/update admin (no default login)
npm run seed:complete -- <email> <password> --force
npm run backup

# Frontend
cd frontend && npm install && npm run dev      # http://localhost:5173
npm run build
```

## Verify before calling anything done

```bash
cd backend && for f in $(find src -name "*.js"); do node --check "$f" || echo "FAIL $f"; done
cd frontend && npm run build
# live smoke: node src/server.js, then curl http://localhost:4000/api/health
```

## Env (`backend/.env`, gitignored)

Required: `MONGO_URI`, `JWT_SECRET` (≥32 chars random hex; boot rejects weak/placeholder), `FRONTEND_URL`.
Optional: `CLOUDINARY_*` (images + resume uploads fail without it — no local fallback), `GOOGLE_CLIENT_*` + `GOOGLE_CALLBACK_URL`, `SMTP_*`, `ERROR_EMAIL_*`, `LOG_LEVEL`.
`NODE_ENV=production` enables `secure` cookies (`sameSite: "none"`), HSTS, and requires `FRONTEND_URL` for CORS/CSRF.

## Conventions / Traps

- **Resume uploads:** PDF only (mimetype + `%PDF-` magic check, 5 MB). Stored on Cloudinary as `raw`; `public_id` MUST end in `.pdf` (`portfolio/resumes/<slug>-<ts>.pdf`) or downloads lose the `.pdf` extension. Deleting a resume removes the DB row only (file stays in Cloudinary). Existing old resumes need re-upload.
- **Errors:** backend returns `{ error }` (zod errors also `details`); frontend reads them via `getApiError(err)` from `src/lib/api.js`.
- **CSRF:** state-changing `/api` calls need `X-Requested-With: XMLHttpRequest`; the single axios instance in `src/lib/api.js` sends it + `withCredentials`.
- **Auth:** admin only (`requireAdmin` checks admin exists in DB and JWT `tv` === `tokenVersion`). Password reset bumps `tokenVersion`, invalidating old tokens. Google OAuth only logs in existing admins (never creates).
- **Markdown:** always sanitize at render: `DOMPurify.sanitize(marked.parse(md))`. Do not re-add global `xss()` body sanitization (corrupts markdown/passwords).
- **Uploads dir:** local static files live in `backend/storage/uploads` (gitignored); `src/storage/uploads` is legacy.
- **Secrets:** never commit `backend/.env`, `cookies.txt` (old JWT dump, removed from tracking), or session exports.
- **Dead code:** frontend was pruned to files reachable from `src/main.jsx` — check reachability before adding new modules.
- **Windows/MSYS:** kill backend with PowerShell filtering `Name='node.exe'` and CommandLine like `*src/server.js*` (a broad CommandLine match kills the shell itself). `mongod` is at `/c/Program Files/MongoDB/Server/8.3/bin/mongod.exe`; no Windows service registered.
- **SEO/AIO:** `frontend/index.html` meta/JSON-LD, `frontend/public/{robots.txt,llms.txt,sitemap.xml}` — keep sitemap paths in sync with routes in `App.jsx`.
