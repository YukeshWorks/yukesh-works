/*
 * Telegram lets a web page show its files but not read them. The vault's gallery needs to read
 * the photo list and join split videos, so this passes one Telegram file through.
 * The caller sends their own bot token; nothing is stored or logged here.
 */
const SITES = ["https://yukeshworks.github.io"];

export async function POST(request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin && new URL(origin).host !== request.headers.get("host") && !SITES.includes(origin)) return new Response("Not allowed", { status: 403 });
  const headers = { "Cache-Control": "no-store", Vary: "Origin", ...(origin && { "Access-Control-Allow-Origin": origin }) };
  let body;
  try { body = JSON.parse((await request.text()).slice(0, 2000)); } catch { /* answered below */ }
  const { token, path } = body ?? {};
  // Strict shapes, so this can only ever reach Telegram's file store.
  if (!/^\d+:[\w-]{30,100}$/.test(token) || !/^[\w-]+(\/[\w-][\w.-]*)+$/.test(path)) return new Response("Bad request", { status: 400, headers });
  try {
    const file = await fetch(`https://api.telegram.org/file/bot${token}/${path}`, { redirect: "error" });
    if (!file.ok) return new Response("Telegram refused", { status: file.status, headers });
    return new Response(file.body, { headers: { ...headers, "Content-Type": "application/octet-stream" } });
  } catch {
    return new Response("Telegram can't be reached", { status: 502, headers }); // no details: an error text could hold the token
  }
}
