# TOO MUCH! race server

A tiny relay for live races: rooms of up to 4 players with a 4-letter code. It passes
positions between players in the same room and saves nothing.

## Put it online for free (Deno Deploy, about 3 minutes)
1. Go to Deno Deploy and sign in with your GitHub account (sinjithms).
2. Create a new project/app from the GitHub repo sinjithms/chrome-extensions.
3. Set the entry point to `too-much-server/main.ts` (no build step, no environment variables).
4. Deploy. Copy the address it gives you (something like `https://too-much-race....deno.dev` or `.deno.net`).
5. Send that address to Claude. It goes into `too-much/race.json` on the game's site as
   `{"url": "wss://<address>/ws"}` and live races switch on, with no app update needed.

Run locally: `deno run --allow-net main.ts`
