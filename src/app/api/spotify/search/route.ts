import { searchSpotify, SpotifyError } from "@/lib/spotify";

export async function GET(request: Request) {
  const query = new URL(request.url).searchParams.get("q")?.trim() ?? "";
  if (query.length < 2 || query.length > 100) {
    return Response.json({ error: "Enter between 2 and 100 characters." }, { status: 400 });
  }
  try {
    return Response.json({ tracks: await searchSpotify(query) });
  } catch (error) {
    if (error instanceof SpotifyError && error.status === 429) {
      return Response.json({ error: "Spotify search is busy. Try again in a moment." }, {
        status: 429,
        headers: error.retryAfter ? { "Retry-After": error.retryAfter } : undefined,
      });
    }
    return Response.json({ error: "Spotify search is unavailable. Try again in a moment." }, { status: 503 });
  }
}
