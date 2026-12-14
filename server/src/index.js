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

function pcmToWav(pcm, sampleRate = 24000, channels = 1) {
  const header = Buffer.alloc(44);
  const byteRate = sampleRate * channels * 2;
  const blockAlign = channels * 2;
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    service: "TON AI Creative Studio",
    integrations: {
      claude: Boolean(anthropic),
      openai: Boolean(openai),
      geminiTts: Boolean(process.env.GEMINI_API_KEY),
      elevenlabs: Boolean(process.env.ELEVENLABS_API_KEY)
    }
  });
});

app.get("/api/voice/status", (_req, res) => {
  res.json({
    providers: {
      google: {
        configured: Boolean(process.env.GEMINI_API_KEY),
        defaultModel: process.env.GEMINI_TTS_MODEL || "gemini-3.8-flash-tts"
      },
      elevenlabs: {
        configured: Boolean(process.env.ELEVENLABS_API_KEY)
      }
    }
  });
});

app.post("/api/projects/plan", async (req, res) => {
  const parsed = ProjectRequest.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "ข้อมูลโปรเจกต์ไม่ถูกต้อง", details: parsed.error.flatten() });
  if (!anthropic) return res.status(503).json({ error: "ยังไม่ได้ตั้งค่า ANTHROPIC_API_KEY" });

  const { idea, language, aspectRatio, voiceEnabled } = parsed.data;
  const prompt = [
    "You are the creative director for TON AI CREATIVE STUDIO.",
    "Create a production-ready visual story plan from the user's idea.",
    "Return ONLY valid JSON, no markdown, with this schema:",
    "{",
    ' "title": string, "logline": string, "target_language": string,',
    ' "aspect_ratio": "' + aspectRatio + '", "style": string,',
    ' "characters": [{"id": string,"name": string,"appearance_lock": string,"voice_profile": string}],',
    ' "scenes": [{"scene_number": number,"duration_seconds": number,"visual_description": string,',
    ' "image_prompt": string,"character_lock": string,',
    ' "dialogue": [{"character_id": string,"text": string,"emotion": string,"voice_direction": string}],',
    ' "narration": string,"subtitle_text": string,"sound_design": string}]',
    "}",
    "Requirements: include complete character consistency instructions inside EVERY image_prompt and character_lock.",
    "Use the language preference: " + language + ". Voice generation enabled: " + voiceEnabled + ".",
    "Create enough scenes to cover the requested duration. Do not claim assets have been generated."
  ].join("\n");

  try {
    const result = await anthropic.messages.create({
      model: process.env.CLAUDE_MODEL || "claude-sonnet-5",
      max_tokens: 12000,
      messages: [{ role: "user", content: prompt + "\n\nUSER IDEA:\n" + idea }]
    });
    const raw = result.content.filter(x => x.type === "text").map(x => x.text).join("");
    const fence = String.fromCharCode(96).repeat(3);
    const jsonText = raw
      .replace(new RegExp("^" + fence + "(?:json)?\\s*", "i"), "")
      .replace(new RegExp("\\s*" + fence + "$"), "");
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
  const {
    provider = "google",
    text,
    voice = "Charon",
    style = "Speak in Thai as a warm, clear, mature male documentary narrator. Use calm, natural pacing and accurate pronunciation.",
    model,
    voiceId,
    modelId = "eleven_multilingual_v2"
  } = req.body || {};

  if (typeof text !== "string" || !text.trim()) {
    return res.status(400).json({ error: "กรุณาระบุบทพากย์" });
  }
  if (text.length > 12000) {
    return res.status(400).json({ error: "บทพากย์ยาวเกินไป (สูงสุด 12,000 ตัวอักษร)" });
  }

  if (provider === "google") {
    const key = process.env.GEMINI_API_KEY;
    if (!key) return res.status(503).json({ error: "ยังไม่ได้ตั้งค่า GEMINI_API_KEY ใน Backend" });

    const modelName = model || process.env.GEMINI_TTS_MODEL || "gemini-3.8-flash-tts";
    const allowedVoices = new Set([
      "Zephyr", "Puck", "Charon", "Kore", "Fenrir", "Leda", "Orus", "Aoede",
      "Callirrhoe", "Autonoe", "Enceladus", "Iapetus", "Umbriel", "Algieba",
      "Despina", "Erinome", "Algenib", "Rasalgethi", "Laomedeia", "Achernar",
      "Alnilam", "Schedar", "Gacrux", "Pulcherrima", "Achird", "Zubenelgenubi",
      "Vindemiatrix", "Sadachbia", "Sadaltager", "Sulafat"
    ]);
    const voiceName = allowedVoices.has(voice) ? voice : "Charon";

    try {
      const input = style.trim() + "\n\nRead the following script exactly as written. Detect and speak the language naturally:\n" + text.trim();
      const googleResponse = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
        method: "POST",
        headers: {
          "x-goog-api-key": key,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: modelName,
          input,
          response_format: { type: "audio" },
          generation_config: {
            speech_config: [{ voice: voiceName }]
          }
        })
      });

      const payload = await googleResponse.json().catch(() => ({}));
      if (!googleResponse.ok) {
        const detail = payload?.error?.message || "Google Gemini TTS rejected the request";
        console.error("Gemini TTS error:", googleResponse.status, detail);
        return res.status(502).json({
          error: "Google Gemini สร้างเสียงไม่สำเร็จ",
          detail,
          upstreamStatus: googleResponse.status
        });
      }

      const audioBase64 = payload?.output_audio?.data;
      if (!audioBase64) {
        console.error("Gemini TTS returned no audio. Response fields:", Object.keys(payload || {}));
        return res.status(502).json({ error: "Google Gemini ไม่ได้ส่งไฟล์เสียงกลับมา กรุณาลองอีกครั้ง" });
      }

      const pcm = Buffer.from(audioBase64, "base64");
      const wav = pcmToWav(pcm, 24000, 1);
      return res.json({
        provider: "google",
        model: modelName,
        voice: voiceName,
        audio_base64: wav.toString("base64"),
        mime_type: "audio/wav",
        duration_seconds: Number((pcm.length / (24000 * 2)).toFixed(2))
      });
    } catch (error) {
      console.error("Gemini TTS request failed:", error);
      return res.status(502).json({ error: "เชื่อมต่อ Google Gemini TTS ไม่สำเร็จ", message: error.message });
    }
  }

  if (provider === "elevenlabs") {
    const key = process.env.ELEVENLABS_API_KEY;
    if (!key) return res.status(503).json({ error: "ยังไม่ได้ตั้งค่า ELEVENLABS_API_KEY" });
    if (!voiceId) return res.status(400).json({ error: "กรุณาระบุ ElevenLabs voiceId" });

    try {
      const response = await fetch("https://api.elevenlabs.io/v1/text-to-speech/" + encodeURIComponent(voiceId), {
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
      return res.json({ provider: "elevenlabs", audio_base64: bytes.toString("base64"), mime_type: "audio/mpeg" });
    } catch (error) {
      console.error("ElevenLabs error:", error);
      return res.status(502).json({ error: "เชื่อมต่อ ElevenLabs ไม่สำเร็จ", message: error.message });
    }
  }

  return res.status(400).json({ error: "ผู้ให้บริการเสียงไม่ถูกต้อง" });
});

const port = Number(process.env.PORT || 4000);
app.listen(port, () => console.log("TON AI API listening on " + port));
