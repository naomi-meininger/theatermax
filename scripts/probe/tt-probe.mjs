import { connect, callTool, listTools, sleep } from "../todaytix-mcp.mjs";
await connect();
const tools = await listTools();
for (const n of ["list_performances","find_seats","compare_prices"]) { const t = tools.find((x) => x.name === n); console.log("DESC", n, t.description); }
for (const q of [2]) {
  const r = await callTool("list_performances", { showId: 384, location: "nyc", startDate: "2026-12-26", endDate: "2026-12-31", quantity: q });
  console.log("LP", q, JSON.stringify(r).slice(0, 2500));
  await sleep(800);
  const f = await callTool("find_seats", { showId: 384, location: "nyc", startDate: "2026-12-26", endDate: "2026-12-31", quantity: q });
  console.log("FS", q, JSON.stringify(f).slice(0, 2500));
}
