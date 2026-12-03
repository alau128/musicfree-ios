const http = require("http");
const fs = require("fs");
const path = require("path");
const core = require("./license-core");

const HOST = "127.0.0.1";
const PORT = 41300;
const KEY = core.DEFAULT_KEY;
const PUB = core.DEFAULT_PUB;
const HTML = fs.readFileSync(path.join(__dirname, "tool.html"), "utf8");

function json(res, status, obj) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff"
  });
  res.end(JSON.stringify(obj));
}

function readBody(req, limit = 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let data = "";
    req.on("data", chunk => {
      data += chunk;
      if (data.length > limit) {
        reject(new Error("请求体过大"));
        req.destroy();
      }
    });
    req.on("end", () => {
      try { resolve(JSON.parse(data || "{}")); }
      catch (e) { reject(new Error("JSON 解析失败")); }
    });
    req.on("error", reject);
  });
}

function sameOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  return origin === `http://${HOST}:${PORT}` || origin === `http://localhost:${PORT}`;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://" + HOST);
  if (req.method === "GET" && (url.pathname === "/" || url.pathname === "/index.html")) {
    res.writeHead(200, {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff"
    });
    res.end(HTML);
    return;
  }

  if (url.pathname === "/api/health") {
    return json(res, 200, { ok: true, key: fs.existsSync(KEY) });
  }

  if (url.pathname === "/api/issue" || url.pathname === "/api/inspect") {
    if (req.method !== "POST") return json(res, 405, { error: "POST required" });
    if (!sameOrigin(req)) return json(res, 403, { error: "forbidden origin" });
    try {
      const body = await readBody(req);
      if (url.pathname === "/api/issue") {
        const license = core.issueLicense({
          device: body.device,
          days: body.days,
          plan: body.plan,
          note: body.note,
          keyPath: KEY
        });
        return json(res, 200, { license });
      }
      const license = typeof body.license === "string" ? JSON.parse(body.license) : body.license;
      return json(res, 200, core.inspectLicense(license, PUB));
    } catch (e) {
      return json(res, 400, { error: e.message });
    }
  }

  return json(res, 404, { error: "not found" });
});

server.listen(PORT, HOST, () => {
  console.log("AL Records License Desk listening on http://" + HOST + ":" + PORT);
  console.log("Private key:", KEY, fs.existsSync(KEY) ? "(loaded)" : "(missing)");
});