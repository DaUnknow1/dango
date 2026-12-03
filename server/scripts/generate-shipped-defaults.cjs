const fs = require('fs')
const path = require('path')

const localPath = path.join(__dirname, '..', 'shipped-defaults.local.json')
const currentPath = path.join(__dirname, '..', 'src', 'shipped-defaults.ts')
let local = {}
if (fs.existsSync(localPath)) {
  local = JSON.parse(fs.readFileSync(localPath, 'utf8').replace(/^\uFEFF/, ''))
}

// a clean checkout has no shipped-defaults.local.json: keep the values that are
// already committed so `pnpm build` (and the docker image) work without them
function readCommittedDefaults() {
  try {
    const raw = fs.readFileSync(currentPath, 'utf8')
    const match = raw.match(/SHIPPED_DEFAULTS\s*=\s*(\{[\s\S]*\})\s*as const/)
    if (!match) return {}
    return JSON.parse(match[1])
  } catch {
    return {}
  }
}
const committed = readCommittedDefaults()

const defaults = {
  GITHUB_CLIENT_ID:
    process.env.G_CLIENT_ID || local.GITHUB_CLIENT_ID || committed.GITHUB_CLIENT_ID || '',
  GOOGLE_AUTH_WORKER_URL:
    process.env.GOOGLE_AUTH_WORKER_URL ||
    local.GOOGLE_AUTH_WORKER_URL ||
    committed.GOOGLE_AUTH_WORKER_URL ||
    '',
  DISCORD_CLIENT_ID:
    process.env.DISCORD_CLIENT_ID || local.DISCORD_CLIENT_ID || committed.DISCORD_CLIENT_ID || '',
  ANILIST_CLIENT_ID:
    process.env.ANILIST_CLIENT_ID || local.ANILIST_CLIENT_ID || committed.ANILIST_CLIENT_ID || '',
  MAL_AUTH_WORKER_URL:
    process.env.MAL_AUTH_WORKER_URL ||
    local.MAL_AUTH_WORKER_URL ||
    committed.MAL_AUTH_WORKER_URL ||
    '',
  WATCH_ALONG_WORKER_URL:
    process.env.WATCH_ALONG_WORKER_URL ||
    local.WATCH_ALONG_WORKER_URL ||
    committed.WATCH_ALONG_WORKER_URL ||
    '',
  PROVIDER_REPO_URL:
    process.env.PROVIDER_REPO_URL || local.PROVIDER_REPO_URL || committed.PROVIDER_REPO_URL || '',
}

const missing = Object.entries(defaults)
  .filter(([, v]) => !v)
  .map(([k]) => k)
if (missing.length) {
  throw new Error(
    `Missing shipped defaults: ${missing.join(', ')}. Set env vars or create ${localPath}`
  )
}

const out = `export const SHIPPED_DEFAULTS = ${JSON.stringify(defaults, null, 2)} as const\n`
fs.writeFileSync(path.join(__dirname, '..', 'src', 'shipped-defaults.ts'), out)
console.log('Wrote server/src/shipped-defaults.ts')
