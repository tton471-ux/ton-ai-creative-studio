import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { Sparkles, Brain, Image as ImageIcon, AudioLines, Subtitles, FolderOpen, Settings, WandSparkles, LoaderCircle, CheckCircle2, AlertCircle, Mic, Download, Volume2 } from "lucide-react";
import "./style.css";

const API = import.meta.env.VITE_API_URL || "http://localhost:4000";

function App() {
  const [idea, setIdea] = useState("สร้างการ์ตูน TON STICKMAN เรื่องเด็กชายช่วยชีวิตสุนัข ความยาว 3 นาที");
  const [language, setLanguage] = useState("auto");
  const [ratio, setRatio] = useState("16:9");
  const [plan, setPlan] = useState(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  const [voiceText, setVoiceText] = useState("สวัสดีครับ ยินดีต้อนรับสู่ TON AI Creative Studio วันนี้เราจะพาคุณไปพบกับเรื่องราวที่น่าสนใจ");
  const [voiceName, setVoiceName] = useState("Charon");
  const [voiceStyle, setVoiceStyle] = useState("Warm, clear, mature male Thai documentary narrator. Calm, natural pacing with clean pronunciation.");
  const [voiceBusy, setVoiceBusy] = useState(false);
  const [voiceMessage, setVoiceMessage] = useState("");
  const [voiceError, setVoiceError] = useState("");
  const [voiceConfigured, setVoiceConfigured] = useState(null);
  const [audioUrl, setAudioUrl] = useState("");
  const [audioType, setAudioType] = useState("audio/wav");
  const [audioVoice, setAudioVoice] = useState("");

  useEffect(() => {
    let active = true;
    fetch(API + "/api/voice/status")
      .then(r => r.json())
      .then(data => {
        if (active) setVoiceConfigured(Boolean(data?.providers?.google?.configured));
      })
      .catch(() => {
        if (active) setVoiceConfigured(false);
      });
    return () => { active = false; };
  }, []);

  async function createPlan() {
    setBusy(true); setError(""); setStatus("กำลังส่งไอเดียให้ Claude...");
    try {
      const r = await fetch(API + "/api/projects/plan", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idea, language, aspectRatio: ratio, voiceEnabled: true })
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || "เกิดข้อผิดพลาด");
      setPlan(data.plan); setStatus("Claude วางแผนโปรเจกต์สำเร็จ");
    } catch (e) { setError(e.message); setStatus(""); }
    finally { setBusy(false); }
  }

  async function generateVoice() {
    setVoiceBusy(true);
    setVoiceError("");
    setVoiceMessage("กำลังส่งบทพากย์ไปยัง Google Gemini TTS...");
    try {
      const r = await fetch(API + "/api/voice/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: "google",
          text: voiceText,
          voice: voiceName,
          style: voiceStyle
        })
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(data.detail || data.error || "สร้างเสียงไม่สำเร็จ");
      if (!data.audio_base64) throw new Error("ไม่ได้รับข้อมูลเสียงจาก Google");
      const binary = atob(data.audio_base64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      const mime = data.mime_type || "audio/wav";
      const url = URL.createObjectURL(new Blob([bytes], { type: mime }));
      setAudioUrl(oldUrl => {
        if (oldUrl) URL.revokeObjectURL(oldUrl);
        return url;
      });
      setAudioType(mime);
      setAudioVoice(data.voice || voiceName);
      setVoiceMessage("สร้างเสียงสำเร็จด้วย Google Gemini TTS");
    } catch (e) {
      setVoiceError(e.message);
      setVoiceMessage("");
    } finally {
      setVoiceBusy(false);
    }
  }

  const audioExtension = audioType.includes("mpeg") ? "mp3" : "wav";

  return <div className="app">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark">TON</div><div><b>TON AI</b><small>CREATIVE STUDIO</small></div></div>
      <div className="nav active"><Sparkles size={18}/> สร้างโปรเจกต์</div>
      <div className="nav"><FolderOpen size={18}/> โปรเจกต์ของฉัน</div>
      <div className="nav"><ImageIcon size={18}/> คลังรูปภาพ</div>
      <button type="button" className="nav nav-button" onClick={() => document.getElementById("voice-studio")?.scrollIntoView({ behavior: "smooth", block: "start" })}><AudioLines size={18}/> Voice Studio</button>
      <div className="nav"><Subtitles size={18}/> Subtitle Studio</div>
      <div className="nav"><Settings size={18}/> ตั้งค่าระบบ</div>
      <div className="sidebar-foot">AUTO PRODUCTION<br/><span>Claude · OpenAI · Google Gemini TTS</span></div>
    </aside>
    <main>
      <header><div><span className="eyebrow">AI PRODUCTION WORKSPACE</span><h1>Creative Studio</h1><p>คุณคิดไอเดีย ที่เหลือให้ AI ช่วยวางแผนและผลิต</p></div><div className="header-actions"><button type="button" className="voice-shortcut" onClick={() => document.getElementById("voice-studio")?.scrollIntoView({ behavior: "smooth", block: "start" })}><Mic size={15}/> เปิด Voice Studio</button><div className="auto-pill"><i/> AUTO MODE</div></div></header>
      <section className="agents">
        <div className="agent"><div className="agent-icon claude"><Brain/></div><div><b>Claude Brain</b><small>คิดเรื่อง · เขียนบท · Storyboard</small></div><span className="role">THINK</span></div>
        <div className="agent"><div className="agent-icon openai"><ImageIcon/></div><div><b>OpenAI Image</b><small>สร้างภาพทุกฉาก</small></div><span className="role">CREATE</span></div>
        <div className="agent"><div className="agent-icon eleven"><AudioLines/></div><div><b>Google Gemini TTS</b><small>เสียงพากย์ไทยและหลายภาษา</small></div><span className="role">VOICE</span></div>
      </section>
      <section className="workspace">
        <div className="section-title"><div><span className="eyebrow">START SOMETHING GREAT</span><h2>สร้างโปรเจกต์ใหม่</h2></div><span className="step">01 / IDEA</span></div>
        <label>ไอเดียหรือคำสั่งของคุณ</label>
        <textarea value={idea} onChange={e=>setIdea(e.target.value)} rows="4"/>
        <div className="controls">
          <div><label>ภาษาเสียง / บท</label><select value={language} onChange={e=>setLanguage(e.target.value)}><option value="auto">ให้ Claude เลือกอัตโนมัติ</option><option value="th">ไทย</option><option value="lo">ลาว</option><option value="en">อังกฤษ</option><option value="multi">หลายภาษา</option></select></div>
          <div><label>อัตราส่วนภาพ</label><select value={ratio} onChange={e=>setRatio(e.target.value)}><option>16:9</option><option>9:16</option><option>1:1</option></select></div>
        </div>
        <button className="primary" onClick={createPlan} disabled={busy || idea.trim().length<5}>{busy?<LoaderCircle className="spin"/>:<WandSparkles/>}{busy?"กำลังคิดและวางแผน...":"ให้ Claude เริ่มวางแผน"}</button>
        {status && <div className="notice success"><CheckCircle2 size={17}/>{status}</div>}
        {error && <div className="notice error"><AlertCircle size={17}/>{error}</div>}
      </section>

      <section id="voice-studio" className="workspace voice-workspace">
        <div className="section-title">
          <div><span className="eyebrow">VOICE STUDIO</span><h2><Mic size={20} style={{display:"inline",verticalAlign:"-4px",marginRight:8}}/>สร้างเสียงพากย์ด้วย Google</h2></div>
          <span className={voiceConfigured ? "ready" : "voice-unavailable"}>{voiceConfigured === null ? "CHECKING" : voiceConfigured ? "API KEY CONNECTED" : "KEY NOT DETECTED"}</span>
        </div>
        <p className="voice-help">สร้างไฟล์เสียง WAV จากบทพูดโดยตรง ผ่าน Google Gemini TTS คีย์จะถูกเก็บไว้ใน Backend และไม่ถูกส่งไปยังเบราว์เซอร์</p>
        <label>บทพูดที่ต้องการให้พากย์</label>
        <textarea value={voiceText} onChange={e=>setVoiceText(e.target.value)} rows="5" maxLength="12000" placeholder="วางบทพากย์ภาษาไทยหรือลาวที่นี่..."/>
        <div className="controls">
          <div>
            <label>เสียงผู้บรรยาย</label>
            <select value={voiceName} onChange={e=>setVoiceName(e.target.value)}>
              <option value="Charon">Charon — สารคดี / ให้ข้อมูล</option>
              <option value="Orus">Orus — หนักแน่น</option>
              <option value="Gacrux">Gacrux — สุขุม / ผู้ใหญ่</option>
              <option value="Algieba">Algieba — นุ่มนวล</option>
              <option value="Achird">Achird — เป็นมิตร</option>
              <option value="Puck">Puck — สดใส</option>
              <option value="Kore">Kore — ชัดเจน / หนักแน่น</option>
              <option value="Fenrir">Fenrir — มีพลัง</option>
              <option value="Aoede">Aoede — เบาสบาย</option>
              <option value="Leda">Leda — อ่อนเยาว์</option>
              <option value="Zephyr">Zephyr — สดใส</option>
              <option value="Sulafat">Sulafat — อบอุ่น</option>
            </select>
          </div>
          <div>
            <label>อารมณ์และรูปแบบการพูด</label>
            <input className="voice-style-input" value={voiceStyle} onChange={e=>setVoiceStyle(e.target.value)} maxLength="500" placeholder="เช่น เสียงสารคดี สุขุม ชัดเจน"/>
          </div>
        </div>
        <button className="primary" onClick={generateVoice} disabled={voiceBusy || !voiceText.trim() || voiceConfigured === false}>
          {voiceBusy ? <LoaderCircle className="spin"/> : <Volume2/>}
          {voiceBusy ? "กำลังสร้างเสียง..." : "สร้างเสียงพากย์ฟรีตามโควตา Google"}
        </button>
        {voiceMessage && <div className="notice success"><CheckCircle2 size={17}/>{voiceMessage}</div>}
        {voiceError && <div className="notice error"><AlertCircle size={17}/>{voiceError}</div>}
        {audioUrl && <div className="voice-output">
          <div className="voice-output-title"><b>เสียงพากย์พร้อมใช้งาน</b><small>Google Gemini · {audioVoice} · {audioExtension.toUpperCase()}</small></div>
          <audio controls preload="metadata" src={audioUrl}/>
          <a className="download-voice" href={audioUrl} download={"TON_Gemini_TTS." + audioExtension}><Download size={16}/> ดาวน์โหลดไฟล์เสียง</a>
        </div>}
        <p className="voice-footnote">หมายเหตุ: ใช้โควตาฟรีของ Google เท่าที่บัญชีและโมเดลอนุญาต การใช้งานเกินโควตาอาจถูกจำกัดหรือคิดค่าบริการตามแพ็กเกจ</p>
      </section>

      {plan && <section className="result">
        <div className="section-title"><div><span className="eyebrow">CLAUDE PRODUCTION PLAN</span><h2>{plan.title}</h2></div><span className="ready">PLAN READY</span></div>
        <p>{plan.logline}</p>
        <div className="stats"><div><b>{plan.scenes?.length || 0}</b><small>ฉาก</small></div><div><b>{plan.characters?.length || 0}</b><small>ตัวละคร</small></div><div><b>{plan.target_language || language}</b><small>ภาษา</small></div></div>
        <h3>Character Bible</h3>{plan.characters?.map(c=><article key={c.id}><b>{c.name}</b><p>{c.appearance_lock}</p><small>Voice: {c.voice_profile}</small></article>)}
        <h3>Storyboard</h3>{plan.scenes?.map(s=><article key={s.scene_number}><b>Scene {s.scene_number} · {s.duration_seconds}s</b><p>{s.visual_description}</p><small>{s.dialogue?.length || 0} บทพูด · Subtitle: {s.subtitle_text}</small></article>)}
        <div className="notice">เวอร์ชันเริ่มต้นนี้สร้างแผนจาก Claude ได้แล้ว ขั้นสร้างภาพและเสียงจะเปิดใช้เมื่อใส่ API Keys ใน Backend</div>
      </section>}
      <footer>TON AI CREATIVE STUDIO · BUILD 0.2.0 · GOOGLE GEMINI TTS ENABLED</footer>
    </main>
  </div>;
}

createRoot(document.getElementById("root")).render(<App/>);
