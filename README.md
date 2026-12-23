# cloneX — Website Template Extractor

**Turn a website you own or administer into a clean, editable project template.**

cloneX crawls an authorized website, downloads its pages and assets, removes tracking
and proprietary branding, rewrites every reference to local paths, and exports a
ready-to-edit ZIP — with a side-by-side preview before you download.

![cloneX landing page](docs/screenshots/landing.png)

## Screenshots

| Landing page | Workspace dashboard |
| ------------ | ------------------- |
| ![Landing](docs/screenshots/landing.png) | ![Dashboard](docs/screenshots/dashboard.png) |

---

## What cloneX does

1. **Crawl** — follows internal links and sitemaps, respecting `robots.txt` by default
2. **Download** — saves HTML, CSS, JavaScript, images, fonts, icons and media
3. **Rewrite** — converts absolute URLs to local paths and repairs broken references
4. **Clean** — removes analytics/tracking scripts, credentials and tokens, and turns branding into editable placeholders (`{{COMPANY_NAME}}`, `{{EMAIL}}`, `{{PHONE}}`, `{{ADDRESS}}`, `{{COPYRIGHT}}`)
5. **Export** — generates a project with `pages/`, `assets/`, a `README.md` and a `package.json` starter

## Features

- **Guided project creation** — Quick / Standard / Deep crawl presets, robots.txt toggle, optional branding placeholders, and a required authorization confirmation
- **Live job control** — progress, pause / resume / cancel, automatic refresh while a crawl runs
- **Preview & compare** — original site beside the generated template, desktop or mobile width, with reload
- **One-click downloads** — full project ZIP or the homepage as a single HTML file, straight from the UI
- **History, logs & notifications** — every job is recorded; errors are filterable and copyable; finished, failed and cancelled crawls surface as notifications
- **Workspace settings** — profile and password management (verified server-side) plus reusable crawl defaults
- **Keyboard-first shell** — `Ctrl+K` command palette across pages and projects, API health indicator, fully responsive layout

## Responsible use

cloneX is designed for **authorized use only**: websites you own, administer, or have
explicit permission to clone. Private-network and localhost targets are blocked by
default, `robots.txt` is respected by default, and exports never include credentials.
You are responsible for complying with applicable laws, terms of service and
`robots.txt` directives.

---

## Quick start (Docker)

### Requirements

- [Docker](https://docs.docker.com/get-docker/)
- [Docker Compose](https://docs.docker.com/compose/)

### 1. Clone and configure

```bash
git clone https://github.com/MERIESdatech/cloneX.git
cd cloneX
cp .env.example .env
```

The defaults work for local development. Change `SECRET_KEY` and the seed admin
credentials in `.env` before any real deployment.

### 2. Start the stack

```bash
docker compose up --build -d
```

Wait 60–90 seconds for the database, backend, worker and frontend to become healthy
(the first build also downloads the Playwright Chromium browser).

### 3. Open the app

| Service   | URL                           |
| --------- | ----------------------------- |
| Frontend  | http://localhost:3000         |
| API docs  | http://localhost:8000/api/docs |
| Health    | http://localhost:8000/health  |

### 4. Sign in

Default local admin (configurable via `FIRST_SUPERUSER_EMAIL` / `FIRST_SUPERUSER_PASSWORD`):

- **Email:** `admin@cloneforge.local`
- **Password:** `admin`

## Usage

1. Open the **Dashboard** and paste a URL into the quick-clone bar — or go to
   **Projects → New project**.
2. Review the suggested name, pick a crawl preset (Quick / Standard / Deep),
   confirm you own the site or have permission to clone it, and create the project.
   The crawl starts immediately.
3. Watch progress on the project page; pause, resume or cancel at any time.
4. When the crawl finishes, compare the **original** and **generated** previews
   side by side (switch between desktop and mobile widths as needed).
5. **Download** the project ZIP (or a single HTML file), unzip it, and replace the
   `{{PLACEHOLDERS}}` with your own branding.

## Configuration

Key variables in `.env`:

| Variable                      | Description                                   | Default                              |
| ----------------------------- | --------------------------------------------- | ------------------------------------ |
| `SECRET_KEY`                  | JWT signing key — change in production        | `change-me-in-production`            |
| `DATABASE_URL`                | PostgreSQL connection                         | local Docker                         |
| `REDIS_URL`                   | Redis connection (queue + broker)             | local Docker                         |
| `STORAGE_TYPE`                | `local` or `s3`                               | `local`                              |
| `MAX_CRAWL_DEPTH`             | Hard cap for crawl depth                      | `5`                                  |
| `ALLOW_PRIVATE_NETWORKS`      | Allow private/local targets                   | `false`                              |
| `FIRST_SUPERUSER_EMAIL`       | Seed admin email                              | `admin@cloneforge.local`             |
| `FIRST_SUPERUSER_PASSWORD`    | Seed admin password                           | `admin`                              |

## Local development

### Backend + worker

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate — otherwise: source .venv/bin/activate
pip install -r requirements.txt
playwright install chromium
alembic upgrade head
python -m app.initial_data
uvicorn app.main:app --reload --port 8000
```

In a second terminal:

```bash
celery -A app.workers.celery_app worker --loglevel=info
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

## Project structure

```text
cloneX/
├── backend/                 # FastAPI API, Celery worker, crawler
│   └── app/
│       ├── api/v1/          # auth, users, projects, crawl endpoints
│       ├── services/        # crawler, rewrite, export, storage
│       ├── workers/         # Celery tasks
│       └── models/          # SQLAlchemy models
├── frontend/                # Next.js 14 app (App Router)
│   ├── app/                 # landing, auth, dashboard, projects, history, logs, settings
│   ├── components/          # app shell, sidebar, dialogs, UI primitives
│   └── lib/                 # API client, formatting helpers
├── docs/screenshots/        # README screenshots
└── docker-compose.yml
```

## Tech stack

| Layer    | Technology                                             |
| -------- | ------------------------------------------------------ |
| Frontend | Next.js 14, React 18, TypeScript, Tailwind CSS, Framer Motion |
| Backend  | FastAPI, SQLAlchemy (async), Pydantic                 |
| Data     | PostgreSQL 15, Redis 7                                |
| Queue    | Celery                                                |
| Crawler  | Playwright, BeautifulSoup, requests                   |
| DevOps   | Docker Compose                                        |

## Troubleshooting

- **Database unhealthy** — `docker compose down -v && docker compose up --build -d`
- **Port already in use** — stop the conflicting service or change the port mapping
- **Crawl seems stuck** — check `docker compose logs worker -f`, or open the
  project's **Activity** tab; try the Quick preset with fewer pages
- **Preview of the original site is blank** — many sites send `X-Frame-Options`
  or a CSP that forbids embedding; use "Open" on the preview frame. The generated
  template preview is served from your own export and always works.

## API

Interactive docs: http://localhost:8000/api/docs (Swagger) and `/api/redoc`.

## License & disclaimer

cloneX is provided for legitimate website redesign and template extraction on sites
you own or are authorized to clone. Users are responsible for complying with
applicable laws, terms of service and `robots.txt` directives.
