import { Router, text } from "express";
import { randomUUID } from "crypto";

const router = Router();

const store = new Map<string, string>();

router.post("/subtitles", text({ type: "*/*", limit: "5mb" }), (req, res) => {
  const content = req.body;
  if (typeof content !== "string" || !content.trim()) {
    res.status(400).json({ error: "Invalid subtitle content" });
    return;
  }
  const id = randomUUID();
  store.set(id, content);
  setTimeout(() => store.delete(id), 2 * 60 * 60 * 1000);
  res.json({ id });
});

router.get("/subtitles/:filename", (req, res) => {
  const filename = req.params.filename;
  const id = filename.replace(/\.srt$/i, "");
  const content = store.get(id);
  if (!content) {
    res.status(404).send("Not found");
    return;
  }
  res.setHeader("Content-Type", "text/plain; charset=utf-8");
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Headers", "*");
  res.setHeader("Cache-Control", "no-cache");
  res.send(content);
});

export default router;
