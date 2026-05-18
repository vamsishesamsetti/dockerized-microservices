import express from "express";
import Redis from "ioredis";

const PORT = Number(process.env.PORT) || 3003;
const REDIS_URL = process.env.REDIS_URL || "redis://cache:6379";

const subscriber = new Redis(REDIS_URL);
const recent = []; // in-memory ring of latest events for /events endpoint

subscriber.subscribe("job.created", "job.updated", (err, count) => {
  if (err) console.error("[notif] subscribe error", err);
  else console.log(`[notif] subscribed to ${count} channels`);
});

subscriber.on("message", (channel, message) => {
  const evt = { channel, payload: JSON.parse(message), at: new Date().toISOString() };
  recent.unshift(evt);
  if (recent.length > 100) recent.pop();
  console.log(`[notif] event ${channel}:`, evt.payload.id);
  // TODO: deliver to email / push / Slack
});

const app = express();
app.get("/health", (_req, res) => res.json({ ok: true, service: "notifications" }));
app.get("/events", (_req, res) => res.json({ events: recent }));

app.listen(PORT, () => console.log(`[notif] listening on :${PORT}`));
