import { connect, callTool, listTools, sleep } from "../todaytix-mcp.mjs";
await connect();
const tools = await listTools();
console.log("TOOLS", tools.map((t) => t.name + ": " + (t.description || "").slice(0, 160)).join("\n"));
const cp = tools.find((t) => t.name === "compare_prices"); console.log("CP_SCHEMA", JSON.stringify(cp && cp.inputSchema));
for (const [id, a, b] of [[384, "2026-12-26", "2026-12-31"]]) for (const q of [1, 2]) {
  await sleep(800);
  const r = await callTool("compare_prices", { showId: id, location: "nyc", startDate: a, endDate: b, quantity: q });
  console.log("Q", q, JSON.stringify({ keys: Object.keys(r), ns: r.performancesNotSearched, res: (r.results || []).map((p) => [p.date, p.time, p.cheapest, p.availability ?? p.status ?? null]) }));
}
