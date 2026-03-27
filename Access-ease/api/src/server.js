import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_PATH = path.join(__dirname, "..", "data", "settings.json");
const PORT = Number(process.env.PORT) || 3847;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, PUT, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

async function readStore() {
  try {
    const raw = await fs.readFile(DATA_PATH, "utf8");
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

async function writeStore(obj) {
  await fs.mkdir(path.dirname(DATA_PATH), { recursive: true });
  await fs.writeFile(DATA_PATH, JSON.stringify(obj, null, 2), "utf8");
}

function json(res, status, body) {
  const data = JSON.stringify(body);
  res.writeHead(status, {
    ...corsHeaders,
    "Content-Type": "application/json",
    "Content-Length": Buffer.byteLength(data),
  });
  res.end(data);
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let buf = "";
    req.on("data", (c) => {
      buf += c;
      if (buf.length > 1e6) {
        reject(new Error("payload_too_large"));
      }
    });
    req.on("end", () => {
      if (!buf) return resolve({});
      try {
        resolve(JSON.parse(buf));
      } catch {
        reject(new Error("invalid_json"));
      }
    });
    req.on("error", reject);
  });
}

const server = http.createServer(async (req, res) => {
  if (req.method === "OPTIONS") {
    res.writeHead(204, corsHeaders);
    res.end();
    return;
  }

  const url = new URL(req.url || "/", `http://127.0.0.1:${PORT}`);

  if (req.method === "GET" && url.pathname === "/health") {
    json(res, 200, { ok: true, service: "access-ease-api" });
    return;
  }

  const m = url.pathname.match(/^\/api\/v1\/settings\/([^/]+)$/);
  if (m && req.method === "GET") {
    const deviceId = decodeURIComponent(m[1]);
    const store = await readStore();
    const row = store[deviceId] || { maxVisibleTabs: 4, updatedAt: null };
    json(res, 200, row);
    return;
  }

  if (m && req.method === "PUT") {
    const deviceId = decodeURIComponent(m[1]);
    try {
      const body = await parseBody(req);
      const maxVisibleTabs = Math.min(
        20,
        Math.max(1, Math.round(Number(body.maxVisibleTabs)) || 4),
      );
      const updatedAt = Number(body.updatedAt) || Date.now();
      const store = await readStore();
      store[deviceId] = { maxVisibleTabs, updatedAt };
      await writeStore(store);
      json(res, 200, { ok: true, maxVisibleTabs, updatedAt });
    } catch (e) {
      if (e.message === "invalid_json") {
        json(res, 400, { ok: false, error: "invalid_json" });
      } else {
        json(res, 500, { ok: false, error: "write_failed" });
      }
    }
    return;
  }

  json(res, 404, { ok: false, error: "not_found" });
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Access-Ease API listening on http://127.0.0.1:${PORT}`);
});
