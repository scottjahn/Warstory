# Warstory game server

One container that serves the game and runs online battles. Players open its address and tap **Play online**. Playing against
the computer still works without it.

## How a game goes

- One player taps **Make a game** and sends the invite link, or reads out the six-character code. The other opens the link.
  **Quick match** instead plays whoever else is waiting; strangers see no names.
- The battle begins when both are connected. Each turn has 90 seconds. When they run out the turn ends, and whoever lets
  two turns in a row run out loses.
- A dropped connection comes back by itself. A page that was closed goes on with **Back to your online game** on the main
  menu. The clock keeps running meanwhile.

There are no accounts. Each browser holds a private key to its seat; if its storage is cleared, that seat is gone.

## Run it behind Caddy

`.github/workflows/server-image.yml` publishes `ghcr.io/<owner>/warstory:latest` on every push to `main` that changes the
game. The package is public, so the host needs no login. In a copy of this repository of your own it may start out private:
make it public on GitHub (Packages > warstory > Package settings), or `docker login ghcr.io` on the host with a token that
has `read:packages`.

Add a service to the compose file that runs Caddy:

```yaml
services:
  warstory:
    image: ghcr.io/<owner>/warstory:latest
    container_name: warstory
    restart: unless-stopped
    environment:
      - CREATE_KEY=choose-something
    volumes:
      - warstory-data:/data

volumes:
  warstory-data:
```

and to the Caddyfile:

```caddy
warstory.example.com {
    reverse_proxy warstory:8080
}
```

Then:

```sh
docker compose pull warstory && docker compose up -d warstory
docker compose exec caddy caddy reload --config /etc/caddy/Caddyfile
```

`https://warstory.example.com/api/hello` should now answer with the version and how many games are being played. The address
needs a certificate browsers trust, which Caddy arranges: installing the game works only over https.

Keep the server behind the proxy. It limits how fast one address can guess codes, and takes that address from the
`X-Forwarded-For` header the proxy sets; without a proxy anyone could write that header themselves.

## Updating

Pull and restart as above. Every command is saved to the volume before anyone hears of it, so battles carry on, and whoever
is to move gets their whole turn again. Open pages offer the new version and then go back to their battle. If a new version
no longer has a card that a battle uses, that battle ends as a draw.

A page and a server only play together when they have the same rules and cards. Pages opened from the server always match. The
copy on GitHub Pages can be used too, by typing in the server's address, but it updates by itself on every push, so it
stops matching until the server is updated as well.

## Settings

| Variable | Default | |
| --- | --- | --- |
| `PORT` | 8080 | |
| `DATA_DIR` | `/data` in the image, `data` without | Battles, one file each in `matches/` |
| `CREATE_KEY` | none | If set, making a game or a quick match takes this key; joining with a link does not. The browser remembers it |
| `MAX_ROOMS` | 50 | Games at once. When full, rooms that everyone has left make place |
| `TURN_SECONDS` | 90 | The clock for each turn |
| `PAGES_DIR` | `/app/dist` in the image, `dist` without | The built game |

## Without Docker

```sh
npm install
npm run build
npm run build:server
npm run serve
```

For development, run `npm run server` beside `npm run dev`. `npm run crowd -- --server localhost:8080 --games 50` plays 50 games
at once against a running server and reports how fast it answers.
