# Docker + Cloudflare Tunnel

Run dango in a container that serves the catalog, the watchlists and the API, while
every stream is fetched by the viewer's own browser. Nothing watches an episode
_through_ the server, so the box only pays for metadata, images and SQLite.

## Proxy modes

`DANGO_PROXY_MODE` decides what the server is allowed to relay:

| mode     | video / dash / manga pages | subtitles, posters, embed html | use it when                                   |
| :------- | :------------------------- | :----------------------------- | :-------------------------------------------- |
| `full`   | through the server         | through the server             | default, LAN/server install                   |
| `assets` | direct from the device     | through the server             | you want subtitles + posters to keep working  |
| `none`   | direct from the device     | direct from the device         | only metadata + storage, zero media bandwidth |

The client learns the mode from `GET /api/auth/app-status` on boot, so a single
server can be switched between modes without rebuilding the frontend. Disabled
proxy routes still answer with a `302` to the upstream url, so provider links that
were stored while proxying was on keep working.

> **What breaks in `none`/`assets`**: providers whose CDN requires a `Referer`,
> a cookie, or no `Access-Control-Allow-Origin` header. The browser cannot set
> `Referer` for a `fetch`, so those sources will fail with a playback error and
> you have to pick another source or the embed. Subtitles also need CORS when
> they are not relayed (that is what `assets` keeps alive). This is a property of
> the upstream servers, not of dango.

## Build and run

```bash
docker compose build
docker compose up -d
docker compose logs -f dango
```

Open `http://127.0.0.1:3000` (or the tunnel hostname).

The compose file mounts `./data` at `/data`, and `XDG_DATA_HOME=/data` makes dango
store everything under `/data/dango`:

```
data/dango/anime.db  manga.db  tv.db  asmr.db
data/dango/remote-providers/      provider modules + registry cache
data/dango/.env                   settings written from the UI
data/dango/lan_sessions.json      LAN login sessions
data/dango/google_tokens.json     optional drive sync token
```

Back that folder up and you keep the library, the profiles and the settings.

## Cloudflare Tunnel

### Option A: cloudflared on the host

```bash
cloudflared tunnel login
cloudflared tunnel create dango
cloudflared tunnel route dns dango dango.example.com
```

`~/.cloudflared/config.yml`:

```yaml
tunnel: dango
credentials-file: /home/you/.cloudflared/<tunnel-id>.json
ingress:
  - hostname: dango.example.com
    service: http://127.0.0.1:3000
  - service: http_status:404
```

```bash
cloudflared tunnel run dango
```

### Option B: cloudflared in compose

Uncomment the `cloudflared` service, put the token in `.env` next to the compose
file, and point the tunnel's public hostname at `http://dango:3000`:

```dotenv
CLOUDFLARE_TUNNEL_TOKEN=eyJh...
DANGO_PROXY_MODE=none
```

Generate the tunnel token in the Zero Trust dashboard:
**Networks → Tunnels → Create a tunnel → Cloudflared → copy the token**.

## Authentication over the tunnel

The tunnel makes the app reachable from the internet, so set a password. The
container cannot use the "set password" flow from the UI (it only trusts
loopback), so generate the hash and pass it in:

```bash
docker compose run --rm --entrypoint node dango -e "
const c=require('node:crypto');
const salt=c.randomBytes(16).toString('hex');
const hash=c.scryptSync(process.env.PW,salt,32).toString('hex');
console.log('APP_PASSWORD_HASH=scrypt:'+salt+':'+hash)" PW='your-password'
```

Put the printed value in `.env`:

```dotenv
APP_PASSWORD_HASH=scrypt:...
```

Sessions are stored in `data/dango/lan_sessions.json` and survive restarts. The
cookie is `HttpOnly` + `SameSite=Lax`, which works behind Cloudflare's TLS.

`ALLOWED_ORIGINS` only matters if you call the API from another origin (a native
client, a second hostname). Set it to the public `https://` origin you use.

## Optional settings

| Variable                 | Default  | Meaning                                             |
| :----------------------- | :------- | :-------------------------------------------------- |
| `PORT`                   | `3000`   | listen port inside the container                    |
| `DANGO_PROXY_MODE`       | `full`   | `full` / `assets` / `none` (compose sets `none`)    |
| `APP_PASSWORD_HASH`      | –        | LAN/remote password, `scrypt:salt:hash`             |
| `ALLOWED_ORIGINS`        | –        | extra allowed API origins, comma separated          |
| `PROVIDER_ENABLED`       | all      | comma separated provider ids to load                |
| `PROVIDER_REPO_URL`      | upstream | registry.json url if you fork the provider registry |
| `SYNC_PROVIDER`          | –        | `github`, `google`, `rclone` or `none`              |
| `WATCH_ALONG_WORKER_URL` | shipped  | your own watch-along worker, if you run one         |

### Watch along

Rooms are coordinated through the shipped Cloudflare worker; no inbound port and
no media relay is used. Every viewer still plays their own stream, so
`DANGO_PROXY_MODE` does not change room behaviour.

### Docker on arm64 / small boards

The image is plain `node:24-alpine` and builds on `linux/arm64` (Raspberry Pi 4/5,
SBCs). On a 2 GB board cap the heap lower:

```yaml
command: ['node', '--max-old-space-size=192', 'server/dist/server.js']
```

## Troubleshooting

- **Playback error "Stream failed (…)"** — the CDN refused a direct request. Try
  another source, or switch to `DANGO_PROXY_MODE=assets` only if you accept the
  video going through the server (`full`).
- **Subtitles missing** — cross-origin `<track>` without CORS; use `assets`.
- **`/api/health` unhealthy** — check `docker compose logs dango`; the first boot
  also migrates a legacy data folder, which can take a few seconds.
- **Login loops behind the tunnel** — you are on `http://` somewhere in the chain.
  Terminate TLS at Cloudflare (default) and access the `https://` hostname.
