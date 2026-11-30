import "server-only";

export type SpotifyRecord = {
  id: string;
  spotifyId: string;
  title: string;
  artist: string;
  cover?: string;
};

type SpotifyTrack = {
  id?: string;
  name?: string;
  type?: string;
  is_local?: boolean;
  artists?: { name: string }[];
  album?: { images?: { url: string }[] };
};

type Token = { value: string; expiresAt: number };

export class SpotifyError extends Error {
  constructor(public readonly status: number, public readonly retryAfter?: string) {
    super(`Spotify request failed (${status})`);
  }
}

function requestHeaders(response: Response) {
  const retryAfter = response.headers.get("retry-after");
  return retryAfter && /^\d+$/.test(retryAfter) ? retryAfter : undefined;
}

function createTokenProvider(params: () => Record<string, string>) {
  let token: Token | undefined;
  let pending: Promise<Token> | undefined;

  return async function getToken(rejectedToken?: string) {
    if (token && token.value !== rejectedToken && token.expiresAt > Date.now()) return token.value;
    pending ??= (async () => {
      const { SPOTIFY_CLIENT_ID: id, SPOTIFY_CLIENT_SECRET: secret } = process.env;
      if (!id || !secret) throw new SpotifyError(503);
      const response = await fetch("https://accounts.spotify.com/api/token", {
        method: "POST",
        headers: {
          Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams(params()),
        cache: "no-store",
        signal: AbortSignal.timeout(5000),
      });
      if (!response.ok) throw new SpotifyError(response.status, requestHeaders(response));
      const { access_token, expires_in } = await response.json();
      if (typeof access_token !== "string" || typeof expires_in !== "number") throw new SpotifyError(502);
      return { value: access_token, expiresAt: Date.now() + Math.max(0, expires_in - 30) * 1000 };
    })().finally(() => { pending = undefined; });
    token = await pending;
    return token.value;
  };
}

const appToken = createTokenProvider(() => ({ grant_type: "client_credentials" }));
const playlistToken = createTokenProvider(() => ({
  grant_type: "refresh_token",
  refresh_token: process.env.SPOTIFY_PLAYLIST_REFRESH_TOKEN ?? "",
}));

function toRecord(track?: SpotifyTrack | null): SpotifyRecord[] {
  if (!track?.id || !/^[a-zA-Z0-9]{22}$/.test(track.id) || !track.name || track.is_local ||
      (track.type && track.type !== "track")) return [];
  const cover = track.album?.images?.find(image =>
    /^https:\/\/(?:i\.scdn\.co|image-cdn-(?:ak|fa)\.spotifycdn\.com)\/image\//.test(image.url)
  )?.url;
  return [{
    id: track.id,
    spotifyId: track.id,
    title: track.name,
    artist: track.artists?.map(artist => artist.name).join(", ") ?? "",
    cover,
  }];
}

async function getSpotify<T>(path: string, getToken = appToken, revalidate = 0): Promise<T> {
  const token = await getToken();
  function request(accessToken: string) {
    return fetch(`https://api.spotify.com/v1/${path}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      next: { revalidate },
      signal: AbortSignal.timeout(5000),
    });
  }
  let response = await request(token);
  if (response.status === 401) response = await request(await getToken(token));
  if (!response.ok) throw new SpotifyError(response.status, requestHeaders(response));
  return response.json();
}

export async function searchSpotify(query: string) {
  const params = new URLSearchParams({ q: query, type: "track", limit: "8", market: "IN" });
  const data = await getSpotify<{ tracks?: { items: SpotifyTrack[] } }>(`search?${params}`, appToken, 300);
  return data.tracks?.items.flatMap(toRecord) ?? [];
}

export async function getSpotifyShelf() {
  const id = process.env.SPOTIFY_PLAYLIST_ID;
  if (!id || !/^[a-zA-Z0-9]{22}$/.test(id) || !process.env.SPOTIFY_PLAYLIST_REFRESH_TOKEN) return [];
  try {
    const data = await getSpotify<{ items?: { item?: SpotifyTrack; track?: SpotifyTrack }[] }>(
      `playlists/${id}/items?limit=20`, playlistToken, 900,
    );
    const records = data.items?.flatMap(entry => toRecord(entry.item ?? entry.track)) ?? [];
    return [...new Map(records.map(record => [record.id, record])).values()];
  } catch {
    return [];
  }
}
