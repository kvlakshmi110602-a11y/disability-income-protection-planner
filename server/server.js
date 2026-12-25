// Zero-dependency Node.js REST API. Sample data only, in-memory (resets on restart).
const http = require("http");
const fs = require("fs");
const path = require("path");
const { createStore, validateProfile, analyze, comparePolicies, DEFAULT_PROFILE } = require("../lib/protection");

const store = createStore();
const PORT = process.env.PORT || 3025;

function sendJson(res, status, body) {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(body, null, 2));
}
function readBody(req) {
  return new Promise((resolve) => {
    let data = "";
    req.on("data", (c) => { data += c; });
    req.on("end", () => { try { resolve(data ? JSON.parse(data) : {}); } catch { resolve(null); } });
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  const { pathname } = url;
  if (req.method === "GET" && pathname === "/") {
    res.writeHead(200, { "Content-Type": "text/html" });
    return res.end(fs.readFileSync(path.join(__dirname, "..", "public", "index.html"), "utf8"));
  }
  if (req.method === "GET" && pathname === "/api/health") return sendJson(res, 200, { ok: true, sampleDataOnly: true });
  if (req.method === "GET" && pathname === "/api/policies") return sendJson(res, 200, { policies: store.policies(), defaultProfile: DEFAULT_PROFILE });
  if (req.method === "POST" && pathname === "/api/compare") {
    const body = await readBody(req);
    const errors = validateProfile(body);
    if (Object.keys(errors).length) return sendJson(res, 400, { errors });
    return sendJson(res, 200, { analysis: analyze(body), comparison: comparePolicies(body) });
  }
  if (req.method === "GET" && pathname === "/api/scenarios") return sendJson(res, 200, { scenarios: store.listScenarios() });
  if (req.method === "POST" && pathname === "/api/scenarios") {
    const result = store.addScenario(await readBody(req));
    return result.errors ? sendJson(res, 400, { errors: result.errors }) : sendJson(res, 201, result);
  }
  const idMatch = pathname.match(/^\/api\/scenarios\/([\w-]+)$/);
  if (req.method === "DELETE" && idMatch)
    return store.deleteScenario(idMatch[1]) ? sendJson(res, 200, { deleted: idMatch[1] }) : sendJson(res, 404, { error: "Scenario not found" });
  return sendJson(res, 404, { error: "Not found" });
});

if (require.main === module) server.listen(PORT, () => console.log(`Disability Income Protection Planner at http://localhost:${PORT}`));
module.exports = server;
