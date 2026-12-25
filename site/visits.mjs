const PATH = "/api/visits";
const FRESH = { "cache-control": "no-store" };
const told = (visits) => Response.json({ data: { visits } }, { headers: FRESH });
const refused = (status, code, message) => Response.json({ error: { code, message } }, { status, headers: FRESH });

export async function answerVisits(request, counter) {
  const { origin, pathname } = new URL(request.url);
  if (pathname !== PATH) return refused(404, "site.not_found", "There is nothing here");
  if (request.method === "GET") return told(await counter.read());
  if (request.method !== "POST") return refused(405, "visits.unknown_method", "Only GET and POST are answered");
  if (request.headers.get("origin") !== origin) return refused(403, "visits.foreign_origin", "Only this website counts its visits");
  return told(await counter.add());
}
