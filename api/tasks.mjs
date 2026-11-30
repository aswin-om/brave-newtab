// Tasks API: tasks.csv lives in the GitHub repo; this reads and commits it, so edits need no git pull/push.
//   GET  /api/tasks  -> the CSV (public, CORS open)
//   PUT  /api/tasks  -> replace the whole CSV; needs "Authorization: Bearer $TASKS_SECRET"
// Env: GITHUB_TOKEN (fine-grained, Contents read/write on aswin-om/brave-newtab), TASKS_SECRET.
const FILE = "https://api.github.com/repos/aswin-om/brave-newtab/contents/tasks.csv";
const MAX = 32 * 1024;
const cors = { "Access-Control-Allow-Origin": "*", "Cache-Control": "no-store" };
const gh = (init = {}, accept = "application/vnd.github+json") =>
  fetch(FILE, { ...init, headers: { Authorization: `Bearer ${process.env.GITHUB_TOKEN?.trim().replace(/^"|"$/g, "")}`, Accept: accept, "User-Agent": "brave-newtab", ...init.headers } });

export async function GET() {
  const r = await gh({}, "application/vnd.github.raw");
  if (!r.ok) return new Response(`GitHub read failed (${r.status}${process.env.GITHUB_TOKEN ? "" : ", GITHUB_TOKEN not set"})`, { status: 502, headers: cors });
  return new Response(await r.text(), { headers: { ...cors, "Content-Type": "text/csv; charset=utf-8" } });
}

export async function PUT(req) {
  const secret = process.env.TASKS_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Unauthorized", { status: 401 });
  const csv = await req.text();
  if (csv.length > MAX || !csv.startsWith("Time,Task\n")) return new Response('Body must be CSV starting with "Time,Task"', { status: 400 });

  const cur = await gh();
  if (!cur.ok) return new Response("GitHub read failed", { status: 502 });
  const { sha } = await cur.json();
  const r = await gh({
    method: "PUT",
    body: JSON.stringify({ message: "tasks: update via /api/tasks", sha, content: Buffer.from(csv).toString("base64") }),
  });
  return new Response(r.ok ? "saved\n" : `GitHub write failed (${r.status})\n`, { status: r.ok ? 200 : 502 });
}
