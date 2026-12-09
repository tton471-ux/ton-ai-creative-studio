import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import { Sparkles, Brain, Image as ImageIcon, AudioLines, Subtitles, FolderOpen, Settings, WandSparkles, LoaderCircle, CheckCircle2, AlertCircle } from "lucide-react";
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

  async function createPlan() {
    setBusy(true); setError(""); setStatus("กำลังส่งไอเดียให้ Claude...");
    try {
      const r = await fetch(`${API}/api/projects/plan`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idea, language, aspectRatio: ratio, voiceEnabled: true })
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || "เกิดข้อผิดพลาด");
      setPlan(data.plan); setStatus("Claude วางแผนโปรเจกต์สำเร็จ");
    } catch (e) { setError(e.message); setStatus(""); }
    finally { setBusy(false); }
  }

  return <div className="app">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark">TON</div><div><b>TON AI</b><small>CREATIVE STUDIO</small></div></div>
      <div className="nav active"><Sparkles size={18}/> สร้างโปรเจกต์</div>
      <div className="nav"><FolderOpen size={18}/> โปรเจกต์ของฉัน</div>
      <div className="nav"><ImageIcon size={18}/> คลังรูปภาพ</div>
      <div className="nav"><AudioLines size={18}/> Voice Studio</div>
      <div className="nav"><Subtitles size={18}/> Subtitle Studio</div>
      <div className="nav"><Settings size={18}/> ตั้งค่าระบบ</div>
      <div className="sidebar-foot">AUTO PRODUCTION<br/><span>Claude · OpenAI · ElevenLabs</span></div>
    </aside>
    <main>
      <header><div><span className="eyebrow">AI PRODUCTION WORKSPACE</span><h1>Creative Studio</h1><p>คุณคิดไอเดีย ที่เหลือให้ AI ช่วยวางแผนและผลิต</p></div><div className="auto-pill"><i/> AUTO MODE</div></header>
      <section className="agents">
        <div className="agent"><div className="agent-icon claude"><Brain/></div><div><b>Claude Brain</b><small>คิดเรื่อง · เขียนบท · Storyboard</small></div><span className="role">THINK</span></div>
        <div className="agent"><div className="agent-icon openai"><ImageIcon/></div><div><b>OpenAI Image</b><small>สร้างภาพทุกฉาก</small></div><span className="role">CREATE</span></div>
        <div className="agent"><div className="agent-icon eleven"><AudioLines/></div><div><b>ElevenLabs</b><small>พากย์เสียงหลายภาษา</small></div><span className="role">VOICE</span></div>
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
      {plan && <section className="result">
        <div className="section-title"><div><span className="eyebrow">CLAUDE PRODUCTION PLAN</span><h2>{plan.title}</h2></div><span className="ready">PLAN READY</span></div>
        <p>{plan.logline}</p>
        <div className="stats"><div><b>{plan.scenes?.length || 0}</b><small>ฉาก</small></div><div><b>{plan.characters?.length || 0}</b><small>ตัวละคร</small></div><div><b>{plan.target_language || language}</b><small>ภาษา</small></div></div>
        <h3>Character Bible</h3>{plan.characters?.map(c=><article key={c.id}><b>{c.name}</b><p>{c.appearance_lock}</p><small>Voice: {c.voice_profile}</small></article>)}
        <h3>Storyboard</h3>{plan.scenes?.map(s=><article key={s.scene_number}><b>Scene {s.scene_number} · {s.duration_seconds}s</b><p>{s.visual_description}</p><small>{s.dialogue?.length || 0} บทพูด · Subtitle: {s.subtitle_text}</small></article>)}
        <div className="notice">เวอร์ชันเริ่มต้นนี้สร้างแผนจาก Claude ได้แล้ว ขั้นสร้างภาพและเสียงจะเปิดใช้เมื่อใส่ API Keys ใน Backend</div>
      </section>}
      <footer>TON AI CREATIVE STUDIO · BUILD 0.1.0 · RESPONSIVE WEB / ANDROID PWA READY</footer>
    </main>
  </div>;
}
createRoot(document.getElementById("root")).render(<App/>);
