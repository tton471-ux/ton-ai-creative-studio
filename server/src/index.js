import "dotenv/config";
import express from "express";
import cors from "cors";
import Anthropic from "@anthropic-ai/sdk";
import OpenAI from "openai";
import { z } from "zod";

const app = express();
app.use(cors({ origin: process.env.CLIENT_ORIGIN?.split(",") || true }));
app.use(express.json({ limit: "2mb" }));

const anthropic = process.env.ANTHROPIC_API_KEY
  ? new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY }) : null;
const openai = process.env.OPENAI_API_KEY
  ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY }) : null;

const ProjectRequest = z.object({
  idea: z.string().min(5).max(5000),
  language: z.enum(["auto", "th", "lo", "en", "multi"]).default("auto"),
  aspectRatio: z.enum(["16:9", "9:16", "1:1"]).default("16:9"),
  imageModel: z.string().optional(),
  voiceEnabled: z.boolean().default(true)
});

app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    service: "TON AI Creative Studio",
    integrations: {
      claude: Boolean(anthropic),
      openai: Boolean(openai),
      elevenlabs: Boolean(process.env.ELEVENLABS_API_KEY)
    }
  });
});

app.post("/api/projects/plan", async (req, res) => {
  const parsed = ProjectRequest.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "ข้อมูลโปรเจกต์ไม่ถูกต้อง", details: parsed.error.flatten() });
  if (!anthropic) return res.status(503).json({ error: "ยังไม่ได้ตั้งค่า ANTHROPIC_API_KEY" });

  const { idea, language, aspectRatio, voiceEnabled } = parsed.data;
  const prompt = `You are the creative director for TON AI CREATIVE STUDIO.
Create a production-ready visual story plan from the user's idea.
Return ONLY valid JSON, no markdown, with this schema:
{
 "title": string, "logline": string, "target_language": string,
 "aspect_ratio": "${aspectRatio}", "style": string,
 "characters": [{"id": string,"name": string,"appearance_lock": string,"voice_profile": string}],
 "scenes": [{"scene_number": number,"duration_seconds": number,"visual_description": string,
 "image_prompt": string,"character_lock": string,
 "dialogue": [{"character_id": string,"text": string,"emotion": string,"voice_direction": string}],
 "narration": string,"subtitle_text": string,"sound_design": string}]
}
Requirements: include complete character consistency instructions inside EVERY image_prompt and character_lock.
Use the language preference: ${language}. Voice generation enabled: ${voiceEnabled}.
Create enough scenes to cover the requested duration. Do not claim assets have been generated.`;

  try {
    const result = await anthropic.messages.create({
      model: process.env.CLAUDE_MODEL || "claude-sonnet-5-5",
      max_tokens: 12000,
      messages: [{ role: "user", content: `${prompt}\n\nUSER IDEA:\n${idea}` }]
    });
    const raw = result.content.filter(x => x.type === "text").map(x => x.text).join("");
    const jsonText = raw.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
    const plan = JSON.parse(jsonText);
    res.json({ plan });
  } catch (error) {
    console.error("Plan error:", error);
    res.status(502).json({ error: "Claude สร้างแผนไม่สำเร็จ", message: error.message });
  }
});

app.post("/api/images/generate", async (req, res) => {
  if (!openai) return res.status(503).json({ error: "ยังไม่ได้ตั้งค่า OPENAI_API_KEY" });
  const { prompt, size = "1536x1024", quality = "high" } = req.body || {};
  if (typeof prompt !== "string" || prompt.length < 10) return res.status(400).json({ error: "ต้องระบุ image prompt" });
  try {
    const result = await openai.images.generate({
      model: process.env.OPENAI_IMAGE_MODEL || "gpt-image-2.6-flare",
      prompt, size, quality, n: 1
    });
    const item = result.data?.[0];
    res.json({ image_base64: item?.b64_json || null, revised_prompt: item?.revised_prompt || null });
  } catch (error) {
    console.error("Image error:", error);
    res.status(502).json({ error: "สร้างภาพไม่สำเร็จ", message: error.message });
  }
});

app.post("/api/voice/generate", async (req, res) => {
  const key = process.env.ELEVENLABS_API_KEY;
  if (!key) return res.status(503).json({ error: "ยังไม่ได้ตั้งค่า ELEVENLABS_API_KEY" });
  const { text, voiceId, modelId = "eleven_multilingual_v2" } = req.body || {};
  if (!text || !voiceId) return res.status(400).json({ error: "ต้องระบุ text และ voiceId" });
  try {
    const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}`, {
      method: "POST",
      headers: { "xi-api-key": key, "Content-Type": "application/json", "Accept": "audio/mpeg" },
      body: JSON.stringify({
        text, model_id: modelId,
        voice_settings: { stability: 0.45, similarity_boost: 0.8, style: 0.35, use_speaker_boost: true }
      })
    });
    if (!response.ok) {
      const detail = await response.text();
      return res.status(response.status).json({ error: "ElevenLabs สร้างเสียงไม่สำเร็จ", detail });
    }
    const bytes = Buffer.from(await response.arrayBuffer());
    res.json({ audio_base64: bytes.toString("base64"), mime_type: "audio/mpeg" });
  } catch (error) {
    console.error("Voice error:", error);
    res.status(502).json({ error: "เชื่อมต่อ ElevenLabs ไม่สำเร็จ", message: error.message });
  }
});

const port = Number(process.env.PORT || 4000);
app.listen(port, () => console.log(`TON AI API listening on ${port}`));
