import { randomBytes } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { loadEnvFile } from "node:process";

const envFile = new URL("../.env.local", import.meta.url);
loadEnvFile(envFile);
const { SPOTIFY_CLIENT_ID: id, SPOTIFY_CLIENT_SECRET: secret } = process.env;
const playlist = process.argv[2] ?? process.env.SPOTIFY_PLAYLIST_ID;
if (!id || !secret || !/^[a-zA-Z0-9]{22}$/.test(playlist ?? "")) {
  throw new Error("Set Spotify credentials in .env.local and pass the playlist ID.");
}

const origin = "http://127.0.0.1:3112";
const redirect = `${origin}/api/spotify/callback`;
const state = randomBytes(32).toString("hex");
const authorization = new URL("https://accounts.spotify.com/authorize");
authorization.search = new URLSearchParams({
  client_id: id,
  redirect_uri: redirect,
  response_type: "code",
  scope: "playlist-read-private playlist-read-collaborative",
  state,
});
let exchanging = false;

const server = createServer(async (request, response) => {
  response.setHeader("Cache-Control", "no-store");
  response.setHeader("Referrer-Policy", "no-referrer");
  response.setHeader("Content-Type", "text/plain; charset=utf-8");
  const url = new URL(request.url ?? "/", origin);
  if (request.method !== "GET") {
    response.writeHead(405).end("Method not allowed.");
    return;
  }
  if (url.pathname === "/connect") {
    response.writeHead(302, { Location: authorization.href }).end();
    return;
  }
  if (url.pathname !== "/api/spotify/callback" || url.searchParams.get("state") !== state) {
    response.writeHead(404).end("Connection link not found.");
    return;
  }
  const code = url.searchParams.get("code");
  if (!code || exchanging) {
    response.writeHead(400).end("Spotify authorization was not completed. Return to /connect to try again.");
    return;
  }

  exchanging = true;
  try {
    const token = await fetch("https://accounts.spotify.com/api/token", {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({ grant_type: "authorization_code", code, redirect_uri: redirect }),
      signal: AbortSignal.timeout(5000),
    });
    if (!token.ok) throw new Error(`Spotify declined the code (${token.status}).`);
    const { access_token, refresh_token } = await token.json();
    if (typeof refresh_token !== "string" || !/^[a-zA-Z0-9_.~-]+$/.test(refresh_token)) {
      throw new Error("Spotify did not return a valid refresh token.");
    }
    const items = await fetch(`https://api.spotify.com/v1/playlists/${playlist}/items?limit=1`, {
      headers: { Authorization: `Bearer ${access_token}` },
      signal: AbortSignal.timeout(5000),
    });
    if (!items.ok) throw new Error(`Spotify rejected playlist access (${items.status}). Use the account that owns or collaborates on the playlist.`);
    const existing = await readFile(envFile, "utf8");
    const cleaned = existing.replace(/^SPOTIFY_PLAYLIST_(?:ID|REFRESH_TOKEN)=.*\r?\n?/gm, "").trimEnd();
    await writeFile(envFile, `${cleaned}\nSPOTIFY_PLAYLIST_ID=${playlist}\nSPOTIFY_PLAYLIST_REFRESH_TOKEN=${refresh_token}\n`);
    response.end("Spotify playlist connected. You can close this tab.");
    console.log("Spotify playlist access verified and saved locally.");
    server.close();
  } catch (error) {
    exchanging = false;
    response.writeHead(502).end(error.message);
    console.error(error.message);
  }
});

server.listen(3112, "127.0.0.1", () => {
  console.log(`Connect the playlist at ${origin}/connect`);
});
