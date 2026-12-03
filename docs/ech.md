# Encrypted Client Hello (ECH)

ECH is a TLS extension that encrypts the SNI field of the handshake. With plain
TLS, anyone on the path (ISP, campus wifi, hotel router) sees which hostname you
connect to even though the content itself is encrypted. With ECH, that hostname
travels inside an encrypted blob published in the DNS **HTTPS record** of the
zone (`ech=` SvcParam, record type 65).

dango cannot turn ECH on. It is negotiated by the browser, and only when:

1. the host publishes an `ech=` value in its HTTPS dns record,
2. the browser resolves that record over **DoH** (Chrome/Edge with the secure DNS
   setting, Firefox with DoH enabled, Safari 17+), and
3. the browser supports ECH (Chrome 117+, Firefox 119+, Safari 17+).

What dango can do is tell you which sources would benefit from it, and put them
first.

## What the app does with it

- `GET /api/ech?hosts=a.example,b.example` resolves the HTTPS record of each host
  through Cloudflare DoH (falling back to Google DoH) and answers
  `{ "hosts": { "a.example": true, "b.example": false } }`.
  Hostnames only — no urls, no bytes, results cached for 6 h (30 min for a "no").
- The player asks for the hosts behind the current source list and sorts the
  **Source** buttons so ECH-capable hosts come first, with an `ECH` badge.
  The order inside each group is still the provider's own order. Nothing about
  which quality is picked changes.
- With `DANGO_PROXY_MODE=none`/`assets` the browser loads the stream itself, so
  the handshake (and therefore ECH) happens on the viewer's device. In `full`
  mode the server makes the connection, and ECH only applies to the server → CDN
  hop, so the badge is far less useful.

The lookup is one small authenticated request per page of sources; it does not
touch the media path.

## What the registry looks like (checked 2026-12)

Hosts referenced by the provider registry, queried over Cloudflare DoH:

**Publishes ECH (28)**
`animepahe.pw`, `animepahe.ru`, `animeya.cc`, `aniwatchtv.site`,
`fetch.nexabloom.top`, `gzip.rousav.tech`, `hikari.streamrip.fun`,
`hls.krussdomi.com`, `img.rousav.tech`, `japaneseasmr.com`, `jasmr.net`,
`krussdomi.com`, `kwik.cx`, `moviesapi.to`, `nekostream.site`,
`nukitashith.top`, `player.vidzee.wtf`, `rousav.tech`, `settlar.io`,
`st1.advancedairesearchlab.xyz`, `st1.babybayw.xyz`, `st1.habibikun.xyz`,
`st1.narutokun.xyz`, `streamrip.fun`, `subst.krussdomi.com`, `vidfast.pro`,
`vidlink.pro`, `vidnest.fun`, `www.jasmr.net`

**No HTTPS/ECH record (or no answer)**
`bright67.online`, `ferb.st`, `hiddenvertex.top`, `ironhorizon.top`, `kwik.pro`,
`kwik.si`, `lightspeed.st` (h2 only), `nexabloom.top`, `owocdn.top`,
`player.videasy.to`, `quavex.top`, `shegu.net`, `solarhaven.top`,
`streamzone1.site`, `subtitles.vidy.st`, `uwucdn.top`, `vidrock.ru`, `vidy.st`,
`weeab0o.xyz`, `weeabo0.xyz`

Re-run the check any time with:

```bash
curl -s -H 'accept: application/dns-json' \
  'https://cloudflare-dns.com/dns-query?name=vidlink.pro&type=HTTPS' | jq -r '.Answer[].data'
```

(or ask the running server: `curl 'http://localhost:3000/api/ech?hosts=vidlink.pro'`).

## Limitations

- A `true` answer means the zone **publishes** a config, not that your browser
  used it. Check `chrome://net-internals/#dns` / `about:networking#dns` for
  `HTTPS` records, and the DevTools security panel for "ECH accepted".
- ECH does not hide the CDN's IP address, the traffic pattern, or the fact that
  you are streaming; it hides the hostname.
- The TV source list is provider **names**, not urls, so it is not sorted by ECH.
  The anime source list is sorted because every entry carries its own url.
- The embed (iframe) players work as usual; their page host determines whether
  the embed handshake itself was ECH-protected.
