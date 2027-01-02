// Only return the fields used by the public wall. Cache the snapshot at the edge.
export async function onRequestGet({ request, waitUntil }) {
  const key = new Request(new URL("/tracks", request.url));
  const cache = caches.default;
  const cached = await cache.match(key);
  if (cached) return cached;
  try {
    const response = await fetch("https://api.adsb.lol/v2/mil", {
      signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) throw Error();
    const { ac, now, msg } = await response.json();
    if (
      !Array.isArray(ac) ||
      !Number.isFinite(now) ||
      (msg && msg !== "No error")
    )
      throw Error();
    const types = new Set(["E4", "E6", "B1", "B2", "B52"]);
    const matches = ac
      .filter((a) => types.has(a.t))
      .map(({ hex, t, type, lat, lon, track, alt_baro, seen_pos }) => ({
        hex,
        t,
        type,
        lat,
        lon,
        track,
        alt_baro,
        seen_pos,
      }));
    const result = Response.json(
      { now, ac: matches },
      {
        headers: { "Cache-Control": "public, max-age=100" },
      },
    );
    waitUntil(cache.put(key, result.clone()));
    return result;
  } catch {
    return new Response("Feed unavailable", { status: 503 });
  }
}
