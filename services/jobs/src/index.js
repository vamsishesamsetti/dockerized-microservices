import express from "express";
import Redis from "ioredis";

const PORT = Number(process.env.PORT) || 3002;
const AUTH_URL = process.env.AUTH_URL || "http://auth:3001";
const redis = new Redis(process.env.REDIS_URL || "redis://cache:6379");

const app = express();
app.use(express.json());

// In-memory job store — swap for Postgres in the TODO list
const jobs = new Map();
let nextId = 1;

async function authMiddleware(req, res, next) {
  const header = req.headers.authorization;
  if (!header) return res.status(401).json({ error: "missing token" });
  try {
    const r = await fetch(`${AUTH_URL}/verify`, { headers: { authorization: header } });
    if (!r.ok) return res.status(401).json({ error: "invalid token" });
    const { user } = await r.json();
    req.user = user;
    next();
  } catch (err) {
    console.error("[jobs] auth call failed", err);
    res.status(502).json({ error: "auth service unavailable" });
  }
}

app.get("/health", async (_req, res) => {
  const pong = await redis.ping().catch(() => null);
  res.json({ ok: true, service: "jobs", redis: pong === "PONG" });
});

app.get("/", authMiddleware, (req, res) => {
  const mine = [...jobs.values()].filter((j) => j.owner === req.user.email);
  res.json({ jobs: mine });
});

app.post("/", authMiddleware, async (req, res) => {
  const { title, status = "OPEN" } = req.body || {};
  if (!title) return res.status(400).json({ error: "title required" });
  const id = nextId++;
  const job = {
    id,
    title,
    status,
    owner: req.user.email,
    createdAt: new Date().toISOString(),
  };
  jobs.set(id, job);
  // Publish event for the notifications service
  await redis.publish("job.created", JSON.stringify(job));
  res.status(201).json(job);
});

app.put("/:id", authMiddleware, async (req, res) => {
  const id = Number(req.params.id);
  const job = jobs.get(id);
  if (!job || job.owner !== req.user.email) return res.status(404).json({ error: "not found" });
  Object.assign(job, req.body || {});
  job.updatedAt = new Date().toISOString();
  await redis.publish("job.updated", JSON.stringify(job));
  res.json(job);
});

app.delete("/:id", authMiddleware, (req, res) => {
  const id = Number(req.params.id);
  const job = jobs.get(id);
  if (!job || job.owner !== req.user.email) return res.status(404).json({ error: "not found" });
  jobs.delete(id);
  res.status(204).end();
});

app.listen(PORT, () => console.log(`[jobs] listening on :${PORT}`));
