import express from "express";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";

const PORT = Number(process.env.PORT) || 3001;
const JWT_SECRET = process.env.JWT_SECRET || "dev-secret";

// In-memory user store — replace with Postgres in the TODO list
const users = new Map();

const app = express();
app.use(express.json());

app.get("/health", (_req, res) => res.json({ ok: true, service: "auth" }));

app.post("/signup", async (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) return res.status(400).json({ error: "email & password required" });
  if (users.has(email)) return res.status(409).json({ error: "Email exists" });
  const hash = await bcrypt.hash(password, 10);
  users.set(email, { email, password: hash, createdAt: new Date().toISOString() });
  const token = jwt.sign({ sub: email }, JWT_SECRET, { expiresIn: "1h" });
  res.status(201).json({ token, user: { email } });
});

app.post("/login", async (req, res) => {
  const { email, password } = req.body || {};
  const user = users.get(email);
  if (!user) return res.status(401).json({ error: "Invalid credentials" });
  const ok = await bcrypt.compare(password, user.password);
  if (!ok) return res.status(401).json({ error: "Invalid credentials" });
  const token = jwt.sign({ sub: email }, JWT_SECRET, { expiresIn: "1h" });
  res.json({ token, user: { email } });
});

app.get("/verify", (req, res) => {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) return res.status(401).json({ error: "missing token" });
  try {
    const payload = jwt.verify(header.slice(7), JWT_SECRET);
    res.json({ user: { email: payload.sub } });
  } catch {
    res.status(401).json({ error: "invalid token" });
  }
});

app.listen(PORT, () => console.log(`[auth] listening on :${PORT}`));
