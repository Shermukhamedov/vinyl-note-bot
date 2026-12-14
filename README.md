# 💿 Vinyl Note Bot

Turn any audio file or voice message into a spinning vinyl turntable **Telegram Video Note** — with custom cover photos, **static Telegram stickers**, a **0%–100% Center Label size slider**, and **any custom disk color** inside the Telegram Mini App (**Open** button).

## Architecture

- **`worker/` (Cloudflare Worker + KV + Telegram Mini App)**
  - Handles Telegram webhooks (`/webhook`) and stores user preferences in Cloudflare KV (`USER_STATE`).
  - Accepts photos, image documents, and **static Telegram stickers** (animated/video stickers are blocked with a clear notice).
  - Serves the interactive **Vinyl Studio** Telegram Mini App at `/app` via the **"Open"** Menu Button and inline keyboard button.
  - Exposes Telegram `initData`-authenticated endpoints (`/api/prefs`, `/api/cover`) and an authenticated internal Telegram relay (`/internal/file/*`, `/internal/tg/*`) for the renderer.
- **`renderer/` (Python FastAPI + Pillow + FFmpeg on Railway)**
  - Renders anti-aliased 384×384 spinning vinyl Video Notes with:
    - Resizable Center Label (`0%` Pure Disc → `100%` Full Cover)
    - Any custom hex vinyl disk color (`#RRGGBB`) with luminance-aware grooves & sheen
    - Transparent static `.webp` sticker compositing
    - Optional metallic tonearm overlay, selectable RPM (`8`, `12`, `20`, `33⅓`), and >60s Trim / Split modes

## Setup & Deployment

### Cloudflare Worker (`worker/`)
Secrets configured on Cloudflare (`wrangler secret put`):
- `TELEGRAM_BOT_TOKEN`
- `RENDER_SHARED_SECRET`
- `WEBHOOK_SECRET_TOKEN`

Variables:
- `RENDER_SERVICE_URL` — URL of the deployed `renderer/` service.

### Renderer Service (`renderer/`)
Deployed via Docker (`renderer/Dockerfile`, configured in `railway.json`):
- `RENDER_SHARED_SECRET` — must match the Worker's `RENDER_SHARED_SECRET`.
- `TELEGRAM_BOT_TOKEN` *(optional)* — if omitted, the renderer securely relays Telegram downloads/uploads through the Worker's authenticated `/internal/*` endpoints.
