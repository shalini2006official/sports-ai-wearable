import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  LineChart, Line, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, BarChart, Bar, Legend,
} from "recharts";
import {
  Activity, Heart, Wind, Zap, TrendingUp, Users, Radio, Bell, Settings,
  LogOut, Search, ChevronDown, ChevronRight, ChevronLeft, Award,
  ShieldAlert, Info, AlertTriangle, Droplet, Moon, Sun,
  Play, ArrowRight, CheckCircle2, Lock, Star, Clock, Gauge, Flame,
  BarChart3, Eye, EyeOff, Trophy, Video, RefreshCw, FileText, Download,
  GitCompare, Target, HeartPulse, History as HistoryIcon,
} from "lucide-react";
import { Routes, Route, Navigate, useNavigate } from "react-router-dom";
import VideoAnalysis from "./pages/VideoAnalysis";
import SettingsModal from "./components/SettingsModal";
import NotificationsPopover from "./components/NotificationsPopover";
import { API_BASE, getTheme } from "./config";

const DEFAULT_SETTINGS = {
  name: "Alex Carter",
  sport: "Track & Field / Soccer",
  maxHr: 190,
  fatigueThreshold: 70,
  alertsEnabled: true,
  coachNotifsEnabled: true,
  liveUpdates: true,
};

const CONDITION_OPTIONS = [
  { key: "normal", label: "Normal Activity" },
  { key: "intense", label: "Intense Activity" },
  { key: "high_fatigue", label: "High Fatigue" },
  { key: "recovery", label: "Recovery" },
];

const FontStyles = ({ C }) => (
  <style>{`
    @import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600;700&display=swap');
    .f-display { font-family: 'Space Grotesk', sans-serif; }
    .f-body { font-family: 'Inter', sans-serif; }
    .f-mono { font-family: 'JetBrains Mono', monospace; }
    * { scrollbar-width: thin; scrollbar-color: rgba(94,234,255,0.25) transparent; }
    ::-webkit-scrollbar { width: 6px; height: 6px; }
    ::-webkit-scrollbar-thumb { background: rgba(94,234,255,0.25); border-radius: 4px; }
    @keyframes dash { to { stroke-dashoffset: -400; } }
    @keyframes fadeUp { from { opacity: 0; transform: translateY(14px);} to {opacity:1; transform:translateY(0);} }
    @keyframes pulseDot { 0%,100% { opacity:1; } 50% { opacity:0.35; } }
    @keyframes floaty { 0%,100% { transform: translateY(0);} 50% { transform: translateY(-6px);} }
    .fade-up { animation: fadeUp 0.5s ease both; }
    .pulse-dot { animation: pulseDot 1.6s ease-in-out infinite; }
    .floaty { animation: floaty 4s ease-in-out infinite; }
    body { background: ${C.void}; color: ${C.text}; }
    @media (prefers-reduced-motion: reduce) {
      .fade-up, .pulse-dot, .floaty { animation: none !important; }
    }
  `}</style>
);

function ECGLine({ color, height = 60, opacity = 1, strokeWidth = 2 }) {
  const path = "M0,30 L40,30 L52,30 L58,8 L66,52 L74,14 L80,30 L100,30 L140,30 L152,30 L158,8 L166,52 L174,14 L180,30 L200,30 L240,30 L252,30 L258,8 L266,52 L274,14 L280,30 L300,30 L340,30 L352,30 L358,8 L366,52 L374,14 L380,30 L400,30";
  return (
    <svg viewBox="0 0 400 60" width="100%" height={height} preserveAspectRatio="none" style={{ opacity }}>
      <path d={path} fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round"
        strokeDasharray="14 8" style={{ animation: "dash 3.2s linear infinite" }} />
    </svg>
  );
}

function hashNoise(seed, t) {
  const x = Math.sin(seed * 12.9898 + t * 78.233) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1;
}
function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

function telemetryAt(seed, t, fitnessBase) {
  const ph = seed * 13.7;
  const n1 = hashNoise(seed, t);
  const n2 = hashNoise(seed + 50, t * 1.3);
  const hr = clamp(72 + (seed % 5) * 2 + 20 * Math.sin((t + ph) / 9) + 9 * Math.sin((t + ph) / 3.1) + n1 * 4, 54, 192);
  const spo2 = clamp(98 - Math.abs(Math.sin((t + ph) / 15)) * 2.4 + n2 * 0.5, 90, 100);
  const accelX = Math.sin((t + ph) / 2) * (0.6 + (hr - 70) / 55) + n1 * 0.25;
  const accelY = Math.cos((t + ph) / 2.3) * (0.6 + (hr - 70) / 60) + n2 * 0.25;
  const accelZ = 9.8 + n1 * 0.15;
  const gyroX = Math.sin((t + ph) / 1.6) * (10 + (hr - 70) / 3) + n2 * 3;
  const gyroY = Math.cos((t + ph) / 1.9) * (8 + (hr - 70) / 4) + n1 * 3;
  const gyroZ = Math.sin((t + ph) / 2.4) * 6 + n2 * 2;
  const movement = Math.sqrt(accelX * accelX + accelY * accelY) * 10;
  let activity = "Idle";
  if (movement > 9) activity = "Sprinting";
  else if (movement > 5.5) activity = "Running";
  else if (movement > 2.2) activity = "Walking";
  const fatigue = clamp(28 + (hr - 75) * 0.55 + 14 * Math.sin((t + ph) / 30) + n2 * 3, 4, 98);
  const performance = clamp(fitnessBase + (hr > 95 && hr < 165 ? 6 : -4) - fatigue * 0.25 + n1 * 3, 35, 99);
  return {
    hr: Math.round(hr), spo2: Math.round(spo2 * 10) / 10,
    accel: { x: Math.round(accelX * 100) / 100, y: Math.round(accelY * 100) / 100, z: Math.round(accelZ * 100) / 100 },
    gyro: { x: Math.round(gyroX * 10) / 10, y: Math.round(gyroY * 10) / 10, z: Math.round(gyroZ * 10) / 10 },
    movement: Math.round(movement * 10) / 10, activity,
    fatigue: Math.round(fatigue), performance: Math.round(performance),
    fitness: Math.round(clamp(fitnessBase + n1 * 2, 40, 99)),
  };
}

function makeInitialDemoTelemetry() {
  return {
    mode: "demo",
    condition: "normal",
    condition_label: "Normal Activity",
    hr: 128,
    spo2: 98.1,
    fitness: 86,
    fatigue: 34,
    performance: 87,
    readiness_score: 84,
    hr_zone_pct: 67.4,
    alert_level: "info",
    activity: "Running",
    steps: 3420,
    temperature: 36.8,
    posture: "Good",
    spine_tilt: 9.2,
    stride_length: 1.22,
    cadence: 158,
    movement: 14.2,
    accel: { x: 1.02, y: 0.98, z: 9.81 },
    gyro: { x: 12.4, y: -9.8, z: 6.1 },
    sources: { wrist: "simulated", mode: "demo" },
    timestamp: new Date().toLocaleTimeString(),
  };
}

function useLiveTelemetry(tick, liveUpdates) {
  const [data, setData] = useState(() => makeInitialDemoTelemetry());
  const [history, setHistory] = useState(() => {
    const now = Date.now();
    return Array.from({ length: 8 }, (_, i) => {
      const s = telemetryAt(1, Math.floor(now / 2000) - (7 - i), 88);
      return {
        t: new Date(now - (7 - i) * 2000).toLocaleTimeString(),
        hr: s.hr,
        spo2: s.spo2,
        movement: s.movement,
      };
    });
  });
  const [backendOnline, setBackendOnline] = useState(false);
  const [aiStatus, setAiStatus] = useState("local_fallback");

  useEffect(() => {
    if (!liveUpdates) return;
    let cancelled = false;

    async function poll() {
      try {
        const [liveRes, healthRes] = await Promise.all([
          fetch(`${API_BASE}/api/sensors/live`),
          fetch(`${API_BASE}/api/health`),
        ]);
        if (!liveRes.ok) throw new Error(`HTTP ${liveRes.status}`);
        const json = await liveRes.json();
        if (healthRes.ok) {
          const h = await healthRes.json();
          if (!cancelled) {
            setBackendOnline(h.backend === "online");
            setAiStatus(h.ai_service || "local_fallback");
          }
        }
        if (cancelled) return;
        setData(json);
        setHistory((h) => [
          ...h.slice(-23),
          { t: json.timestamp, hr: json.hr, spo2: json.spo2, movement: json.movement },
        ]);
      } catch {
        if (cancelled) return;
        setBackendOnline(false);
        // Smooth local fallback demo update so UI never stalls
        const local = telemetryAt(1, tick, 87);
        const nowStr = new Date().toLocaleTimeString();
        setData((prev) => ({
          ...prev,
          ...local,
          readiness_score: Math.round(clamp((100 - local.fatigue) * 0.45 + local.performance * 0.4 + 15, 20, 99)),
          timestamp: nowStr,
        }));
        setHistory((h) => [...h.slice(-23), { t: nowStr, hr: local.hr, spo2: local.spo2, movement: local.movement }]);
      }
    }

    poll();
    return () => { cancelled = true; };
  }, [tick, liveUpdates]);

  return { data, setData, history, backendOnline, aiStatus };
}

const PLAYERS = [
  { id: 1, name: "Alex Carter", jersey: 7, position: "Forward", seed: 1, fitnessBase: 88 },
  { id: 2, name: "Maya Chen", jersey: 11, position: "Midfielder", seed: 2, fitnessBase: 91 },
  { id: 3, name: "Jordan Blake", jersey: 4, position: "Defender", seed: 3, fitnessBase: 79 },
  { id: 4, name: "Sam Okafor", jersey: 9, position: "Forward", seed: 4, fitnessBase: 85 },
  { id: 5, name: "Riley Novak", jersey: 2, position: "Defender", seed: 5, fitnessBase: 74 },
  { id: 6, name: "Priya Menon", jersey: 14, position: "Midfielder", seed: 6, fitnessBase: 93 },
  { id: 7, name: "Theo Reyes", jersey: 21, position: "Goalkeeper", seed: 7, fitnessBase: 82 },
  { id: 8, name: "Nina Kowalski", jersey: 17, position: "Midfielder", seed: 8, fitnessBase: 87 },
];

function aiMessagesFor(t) {
  const msgs = [];
  if (t.hr > 165) msgs.push({ p: "critical", icon: Heart, text: `Heart rate at ${t.hr} BPM is above normal training zone. Ease intensity now.` });
  if (t.spo2 < 95) msgs.push({ p: "critical", icon: Wind, text: `SpO₂ dropped to ${t.spo2}%. Slow breathing and recover.` });
  if (t.fatigue > 70) msgs.push({ p: "warning", icon: Flame, text: `Fatigue is high at ${t.fatigue}%. Schedule active recovery.` });
  if (msgs.length < 2) msgs.push({ p: "info", icon: Droplet, text: "Stay hydrated — 250 ml water every 20 minutes of training." });
  if (msgs.length < 3) msgs.push({ p: "info", icon: TrendingUp, text: `Heart rate (${t.hr} BPM) is in a productive training zone.` });
  return msgs.slice(0, 4);
}

const BADGES = [
  { name: "Iron Lungs", desc: "SpO₂ above 97% for a full session", icon: Wind, earned: true },
  { name: "Steady Heart", desc: "Resting HR under 65 BPM", icon: Heart, earned: true },
  { name: "Century Club", desc: "100 sessions logged", icon: Award, earned: false },
  { name: "Sprint King", desc: "Peak movement intensity in top 5%", icon: Zap, earned: true },
  { name: "Comeback", desc: "Fatigue recovery under 10 minutes", icon: TrendingUp, earned: false },
  { name: "Perfect Week", desc: "7 straight days of logged activity", icon: Star, earned: true },
];

/* ============================== UI PRIMITIVES ============================== */
function GlassCard({ children, className = "", style = {}, glow, C }) {
  return (
    <div
      className={`rounded-2xl backdrop-blur-md ${className}`}
      style={{
        background: C.cardBg,
        border: `1px solid ${glow ? C.borderBright : C.border}`,
        boxShadow: glow
          ? `0 0 0 1px rgba(94,234,255,0.06), 0 12px 40px -12px rgba(34,211,238,0.2)`
          : C.dark
          ? "0 8px 30px -18px rgba(0,0,0,0.6)"
          : "0 4px 20px -10px rgba(15,23,42,0.12)",
        ...style,
      }}
    >
      {children}
    </div>
  );
}

function Ring({ value, size = 76, stroke = 7, color, label, sub, C }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const off = c - (clamp(value, 0, 100) / 100) * c;
  return (
    <div className="flex flex-col items-center justify-center">
      <div style={{ position: "relative", width: size, height: size }}>
        <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={C.subtleBg} strokeWidth={stroke} />
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke}
            strokeDasharray={c} strokeDashoffset={off} strokeLinecap="round"
            style={{ transition: "stroke-dashoffset 0.7s ease" }} />
        </svg>
        <div style={{ position: "absolute", inset: 0 }} className="flex items-center justify-center f-mono font-semibold">
          <span style={{ color: C.text, fontSize: size * 0.22 }}>
            {sub ? parseInt(sub, 10) : Math.round(value)}
          </span>
        </div>
      </div>
      {label && <div className="f-body text-xs mt-2 text-center" style={{ color: C.muted }}>{label}</div>}
      {sub && <div className="f-mono text-[11px]" style={{ color: C.muted2 }}>{sub}</div>}
    </div>
  );
}

function PriorityBadge({ p, C }) {
  const map = {
    critical: { bg: "rgba(251,113,133,0.14)", fg: C.pulse, label: "Critical", Icon: AlertTriangle },
    warning: { bg: "rgba(251,191,36,0.14)", fg: C.amber, label: "Warning", Icon: ShieldAlert },
    positive: { bg: "rgba(52,211,153,0.14)", fg: C.green, label: "Optimal", Icon: CheckCircle2 },
    info: { bg: "rgba(34,211,238,0.14)", fg: C.cyan, label: "Info", Icon: Info },
  };
  const m = map[p] || map.info;
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] f-body font-medium"
      style={{ background: m.bg, color: m.fg }}>
      <m.Icon size={11} /> {m.label}
    </span>
  );
}

function StatChip({ icon: Icon, label, value, unit, color, C }) {
  return (
    <div className="flex items-center gap-3 px-4 py-3 rounded-xl" style={{ background: C.subtleBg, border: `1px solid ${C.border}` }}>
      <div className="p-2 rounded-lg" style={{ background: `${color}1A` }}><Icon size={16} color={color} /></div>
      <div>
        <div className="f-mono text-lg font-semibold" style={{ color: C.text, lineHeight: 1 }}>
          {value}<span className="text-xs ml-1" style={{ color: C.muted }}>{unit}</span>
        </div>
        <div className="f-body text-[11px]" style={{ color: C.muted }}>{label}</div>
      </div>
    </div>
  );
}

/* Remove unused DemoDot */

/* ============================== LANDING PAGE ============================== */
function Landing({ onGetStarted, dark, setDark, C }) {
  const [openFaq, setOpenFaq] = useState(0);
  const faqs = [
    { q: "Do I need physical ESP32 hardware to use this?", a: "No. The platform includes a complete Software-Only Demo Mode that generates realistic athlete telemetry, stores sessions in SQLite, and powers AI coaching and video analysis without any physical sensors." },
    { q: "How does the AI Coach work?", a: "It uses Gemini AI when an API key is configured, and automatically runs a local rule-based sports coaching engine using the athlete's real metrics and fatigue score." },
    { q: "How does Video Analysis work?", a: "Upload any training video (MP4, MOV, AVI, WebM, MKV). OpenCV optical-flow and motion-symmetry analysis evaluates posture, balance, and movement consistency frame by frame." },
    { q: "Can a coach monitor the whole team?", a: "Yes. Switch to Coach Login to view simulated team vitals, filter by activity, inspect individual athletes, and review alerts." },
  ];
  const features = [
    { icon: Heart, title: "Simulated Live Vitals", desc: "Heart rate, SpO₂, cadence, temperature, and fatigue simulated in real time." },
    { icon: Activity, title: "Video Biomechanics", desc: "Upload training clips for frame-by-frame posture, balance, and consistency scoring." },
    { icon: Zap, title: "AI Coaching", desc: "Personalized, reason-backed recommendations from Gemini or our local sports engine." },
    { icon: FileText, title: "Reports & History", desc: "SQLite session tracking, side-by-side comparison, and downloadable PDF reports." },
  ];

  return (
    <div className="min-h-screen f-body" style={{ background: C.void, color: C.text }}>
      <FontStyles C={C} />
      <nav className="sticky top-0 z-30 flex items-center justify-between px-6 md:px-12 py-4" style={{ background: C.navBg, backdropFilter: "blur(10px)", borderBottom: `1px solid ${C.border}` }}>
        <div className="flex items-center gap-2 f-display font-semibold text-lg">
          <Activity color={C.cyan} size={22} /> Sports<span style={{ color: C.cyan }}>AI</span> Wearable
        </div>
        <div className="hidden md:flex items-center gap-8 f-body text-sm" style={{ color: C.muted }}>
          <a href="#features" className="hover:opacity-80 transition">Features</a>
          <a href="#how" className="hover:opacity-80 transition">How It Works</a>
          <a href="#faq" className="hover:opacity-80 transition">FAQ</a>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setDark(!dark)}
            aria-label="Toggle theme"
            className="p-2 rounded-lg cursor-pointer"
            style={{ background: C.subtleBg, border: `1px solid ${C.border}` }}
          >
            {dark ? <Sun size={16} color={C.muted} /> : <Moon size={16} color={C.muted} />}
          </button>
          <button onClick={onGetStarted} className="px-4 py-2 rounded-full f-body text-sm font-medium transition hover:opacity-90 cursor-pointer"
            style={{ background: `linear-gradient(135deg, ${C.cyan}, ${C.blue})`, color: "#04121A" }}>
            Get Started
          </button>
        </div>
      </nav>

      <header className="relative px-6 md:px-12 pt-16 pb-24 overflow-hidden">
        <div className="absolute inset-x-0 top-24 opacity-30 pointer-events-none">
          <ECGLine color={C.pulse} height={120} strokeWidth={1.5} />
        </div>
        <div className="relative max-w-3xl mx-auto text-center fade-up">
          <h1 className="f-display font-semibold leading-tight text-4xl md:text-6xl">
            Every heartbeat, every stride,<br />
            <span style={{ color: C.cyan }}>analyzed in real time.</span>
          </h1>
          <p className="mt-6 f-body text-base md:text-lg" style={{ color: C.muted }}>
            A complete Sports AI analytics platform combining simulated athlete telemetry,
            AI coaching, computer-vision video analysis, and PDF reporting.
          </p>
          <div className="mt-9 flex items-center justify-center gap-4">
            <button onClick={onGetStarted} className="flex items-center gap-2 px-6 py-3 rounded-full f-body font-medium transition hover:opacity-90 cursor-pointer"
              style={{ background: `linear-gradient(135deg, ${C.cyan}, ${C.blue})`, color: "#04121A" }}>
              Get Started <ArrowRight size={16} />
            </button>
            <a href="#how" className="flex items-center gap-2 px-6 py-3 rounded-full f-body font-medium" style={{ border: `1px solid ${C.border}`, color: C.text }}>
              <Play size={15} /> See How It Works
            </a>
          </div>
        </div>

        <div className="relative max-w-4xl mx-auto mt-16 grid grid-cols-2 md:grid-cols-4 gap-3 fade-up">
          <StatChip C={C} icon={Heart} label="Heart Rate" value="134" unit="BPM" color={C.pulse} />
          <StatChip C={C} icon={Wind} label="SpO₂" value="98.1" unit="%" color={C.cyan} />
          <StatChip C={C} icon={Activity} label="Movement" value="Running" unit="" color={C.blue} />
          <StatChip C={C} icon={Gauge} label="Readiness" value="84" unit="/100" color={C.green} />
        </div>
      </header>

      <section id="features" className="px-6 md:px-12 py-20" style={{ borderTop: `1px solid ${C.border}` }}>
        <div className="max-w-6xl mx-auto">
          <div className="mb-12 max-w-lg">
            <h2 className="f-display text-2xl md:text-3xl font-semibold">Complete Sports AI Suite</h2>
            <p className="mt-3 f-body text-sm" style={{ color: C.muted }}>Telemetry simulation, AI coaching, video biomechanics, and session history.</p>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-5">
            {features.map((f, i) => (
              <GlassCard C={C} key={i} className="p-6">
                <div className="p-2.5 rounded-lg inline-flex mb-4" style={{ background: `${C.cyan}1A` }}>
                  <f.icon size={20} color={C.cyan} />
                </div>
                <h3 className="f-display font-semibold text-base">{f.title}</h3>
                <p className="mt-2 f-body text-sm" style={{ color: C.muted }}>{f.desc}</p>
              </GlassCard>
            ))}
          </div>
        </div>
      </section>

      <section id="how" className="px-6 md:px-12 py-20" style={{ borderTop: `1px solid ${C.border}` }}>
        <div className="max-w-6xl mx-auto">
          <h2 className="f-display text-2xl md:text-3xl font-semibold mb-12 text-center">How it works</h2>
          <div className="grid md:grid-cols-3 gap-8">
            {[
              { t: "1. Sign in immediately", d: "Choose Player or Coach role and enter the dashboard right away — no hardware pairing wait." },
              { t: "2. Explore Demo Conditions", d: "Switch between Normal, Intense, High Fatigue, and Recovery modes to watch metrics, charts, and alerts adapt." },
              { t: "3. Coach, Video & Reports", d: "Generate personalized AI advice, upload training videos for CV analysis, and download PDF reports." },
            ].map((s, i) => (
              <div key={i}>
                <div className="f-mono text-xs mb-3" style={{ color: C.cyan }}>STEP {i + 1}</div>
                <h3 className="f-display font-semibold text-lg">{s.t}</h3>
                <p className="mt-2 f-body text-sm" style={{ color: C.muted }}>{s.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="faq" className="px-6 md:px-12 py-20" style={{ borderTop: `1px solid ${C.border}` }}>
        <div className="max-w-2xl mx-auto">
          <h2 className="f-display text-2xl md:text-3xl font-semibold mb-10 text-center">Frequently asked questions</h2>
          <div className="space-y-3">
            {faqs.map((f, i) => (
              <GlassCard C={C} key={i} className="overflow-hidden">
                <button className="w-full flex items-center justify-between px-5 py-4 text-left cursor-pointer" onClick={() => setOpenFaq(openFaq === i ? -1 : i)}>
                  <span className="f-body text-sm font-medium">{f.q}</span>
                  <ChevronDown size={16} style={{ transform: openFaq === i ? "rotate(180deg)" : "none", transition: "0.2s", color: C.muted }} />
                </button>
                {openFaq === i && <p className="px-5 pb-4 f-body text-sm" style={{ color: C.muted }}>{f.a}</p>}
              </GlassCard>
            ))}
          </div>
        </div>
      </section>

      <footer className="px-6 md:px-12 py-10 flex flex-col md:flex-row items-center justify-between gap-4" style={{ borderTop: `1px solid ${C.border}`, color: C.muted2 }}>
        <div className="flex items-center gap-2 f-display text-sm"><Activity size={16} color={C.cyan} /> Sports AI Wearable</div>
        <p className="f-body text-xs">© 2026 Sports AI Wearable — Software-Only Demo Platform.</p>
      </footer>
    </div>
  );
}

/* ============================== LOGIN ============================== */
function LoginPage({ onLoginSuccess, onBack, C }) {
  const [mode, setMode] = useState("login"); // 'login' | 'register'
  const [role, setRole] = useState("player");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [forgotMsg, setForgotMsg] = useState("");

  const submit = async () => {
    setError("");
    setForgotMsg("");

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !pw) {
      setError("Please enter both email and password.");
      return;
    }

    setSubmitting(true);
    try {
      const endpoint = mode === "login" ? "/api/auth/login" : "/api/auth/register";
      const payload =
        mode === "login"
          ? { email: trimmedEmail, password: pw, role }
          : { email: trimmedEmail, password: pw, name: name.trim(), role };

      const res = await fetch(`${API_BASE}${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Authentication failed. Please check your credentials.");
        return;
      }

      onLoginSuccess(data.token, data.user, remember);
    } catch {
      setError("Unable to reach authentication server. Please ensure the backend is running.");
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = () => {
    setError("");
    if (role === "coach") {
      setEmail("coach@club.io");
      setPw("coach123");
    } else {
      setEmail("alex.carter@club.io");
      setPw("player123");
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center f-body px-4 relative overflow-hidden" style={{ background: C.void, color: C.text }}>
      <FontStyles C={C} />
      <div className="absolute inset-x-0 top-10 opacity-20 pointer-events-none"><ECGLine color={C.cyan} height={140} /></div>
      <button onClick={onBack} className="absolute top-6 left-6 flex items-center gap-1 text-sm f-body cursor-pointer" style={{ color: C.muted }}>
        <ChevronLeft size={16} /> Back
      </button>
      <GlassCard C={C} className="w-full max-w-md p-8 relative fade-up" glow>
        <div className="flex items-center gap-2 f-display font-semibold text-lg justify-center mb-1">
          <Activity color={C.cyan} size={20} /> Sports<span style={{ color: C.cyan }}>AI</span>
        </div>
        <p className="text-center f-body text-xs mb-6" style={{ color: C.muted }}>
          {mode === "login" ? "Sign in to your account" : "Create a new Player or Coach account"}
        </p>

        <div className="grid grid-cols-2 gap-2 mb-5 p-1 rounded-xl" style={{ background: C.subtleBg }}>
          {["player", "coach"].map((r) => (
            <button key={r} type="button" onClick={() => { setRole(r); setError(""); }}
              className="py-2 rounded-lg f-body text-sm font-medium capitalize transition cursor-pointer"
              style={{ background: role === r ? `linear-gradient(135deg, ${C.cyan}, ${C.blue})` : "transparent", color: role === r ? "#04121A" : C.muted }}>
              {r} {mode === "login" ? "Login" : ""}
            </button>
          ))}
        </div>

        <div className="space-y-4">
          {mode === "register" && (
            <div>
              <label className="f-body text-xs" style={{ color: C.muted }}>Full Name</label>
              <input value={name} onChange={(e) => setName(e.target.value)} type="text" placeholder={role === "coach" ? "Coach Delgado" : "Alex Carter"}
                className="mt-1 w-full px-3 py-2.5 rounded-lg f-body text-sm outline-none"
                style={{ background: C.subtleBg, border: `1px solid ${C.border}`, color: C.text }} />
            </div>
          )}
          <div>
            <label className="f-body text-xs" style={{ color: C.muted }}>Email</label>
            <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" placeholder={role === "player" ? "alex.carter@club.io" : "coach@club.io"}
              className="mt-1 w-full px-3 py-2.5 rounded-lg f-body text-sm outline-none"
              style={{ background: C.subtleBg, border: `1px solid ${C.border}`, color: C.text }} />
          </div>
          <div>
            <label className="f-body text-xs" style={{ color: C.muted }}>Password</label>
            <div className="relative mt-1">
              <input value={pw} onChange={(e) => setPw(e.target.value)} type={showPw ? "text" : "password"} placeholder="••••••••"
                onKeyDown={(e) => { if (e.key === "Enter") submit(); }}
                className="w-full px-3 py-2.5 rounded-lg f-body text-sm outline-none pr-10"
                style={{ background: C.subtleBg, border: `1px solid ${C.border}`, color: C.text }} />
              <button type="button" onClick={() => setShowPw(!showPw)} className="absolute right-3 top-2.5 cursor-pointer" style={{ color: C.muted }}>
                {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          {error && (
            <div className="p-2.5 rounded-lg text-xs f-body flex items-center gap-2" style={{ background: "rgba(225,29,72,0.12)", border: `1px solid ${C.pulse}`, color: C.pulse }}>
              <AlertTriangle size={14} className="flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex items-center justify-between text-xs f-body" style={{ color: C.muted }}>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={remember} onChange={() => setRemember(!remember)} /> Remember me
            </label>
            <button type="button" onClick={() => setForgotMsg("Default accounts — Coach: coach@club.io / coach123 · Player: alex.carter@club.io / player123")} className="hover:underline cursor-pointer" style={{ color: C.cyan }}>
              Forgot password?
            </button>
          </div>
          {forgotMsg && (
            <div className="p-2.5 rounded-lg text-xs f-body" style={{ background: `${C.cyan}15`, color: C.cyan }}>
              {forgotMsg}
            </div>
          )}

          <button type="button" onClick={submit} disabled={submitting}
            className="w-full py-2.5 rounded-lg f-body font-medium text-sm transition hover:opacity-90 cursor-pointer disabled:opacity-60"
            style={{ background: `linear-gradient(135deg, ${C.cyan}, ${C.blue})`, color: "#04121A" }}>
            {submitting
              ? "Authenticating..."
              : mode === "login"
              ? `Sign in as ${role === "player" ? "Player" : "Coach"}`
              : `Create ${role === "player" ? "Player" : "Coach"} Account`}
          </button>

          <div className="flex items-center justify-between pt-2 text-xs f-body" style={{ borderTop: `1px solid ${C.border}`, color: C.muted }}>
            <button type="button" onClick={fillDemo} className="hover:underline cursor-pointer" style={{ color: C.cyan }}>
              Fill {role === "coach" ? "Coach" : "Player"} credentials
            </button>
            <button type="button" onClick={() => { setMode(mode === "login" ? "register" : "login"); setError(""); }} className="hover:underline cursor-pointer" style={{ color: C.text }}>
              {mode === "login" ? "Create account" : "Back to Sign in"}
            </button>
          </div>
        </div>
      </GlassCard>
    </div>
  );
}

/* ============================== SHELL ============================== */
function Sidebar({ items, active, setActive, collapsed, setCollapsed, onLogout, roleLabel, name, C }) {
  return (
    <div className="flex flex-col h-full flex-shrink-0" style={{ width: collapsed ? 72 : 236, transition: "width 0.2s", background: C.panel, borderRight: `1px solid ${C.border}` }}>
      <div className="flex items-center gap-2 px-4 py-5" style={{ borderBottom: `1px solid ${C.border}` }}>
        <Activity color={C.cyan} size={22} className="flex-shrink-0" />
        {!collapsed && <span className="f-display font-semibold text-sm truncate">Sports<span style={{ color: C.cyan }}>AI</span></span>}
      </div>
      <nav className="flex-1 py-4 px-2 space-y-1 overflow-y-auto">
        {items.map((it) => (
          <button key={it.key} onClick={() => setActive(it.key)}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg f-body text-sm transition cursor-pointer"
            style={{ background: active === it.key ? "rgba(34,211,238,0.12)" : "transparent", color: active === it.key ? C.cyan : C.muted }}>
            <it.icon size={17} className="flex-shrink-0" />
            {!collapsed && <span className="truncate">{it.label}</span>}
          </button>
        ))}
      </nav>
      <div className="p-2 space-y-1" style={{ borderTop: `1px solid ${C.border}` }}>
        {!collapsed && (
          <div className="px-3 py-2 mb-1">
            <div className="f-body text-xs font-medium truncate" style={{ color: C.text }}>{name}</div>
            <div className="f-body text-[11px]" style={{ color: C.muted }}>{roleLabel}</div>
          </div>
        )}
        <button onClick={onLogout} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg f-body text-sm cursor-pointer" style={{ color: C.pulse }}>
          <LogOut size={17} /> {!collapsed && "Logout"}
        </button>
        <button onClick={() => setCollapsed(!collapsed)} className="w-full flex items-center gap-3 px-3 py-2 rounded-lg f-body text-xs cursor-pointer" style={{ color: C.muted2 }}>
          {collapsed ? <ChevronRight size={15} /> : <ChevronLeft size={15} />} {!collapsed && "Collapse"}
        </button>
      </div>
    </div>
  );
}

function TopBar({
  title,
  dark,
  setDark,
  C,
  notifications,
  onMarkRead,
  onMarkAllRead,
  onOpenSettings,
}) {
  const [showNotif, setShowNotif] = useState(false);
  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="flex items-center justify-between gap-3 px-6 py-4" style={{ borderBottom: `1px solid ${C.border}`, background: C.panel }}>
      <h1 className="f-display font-semibold text-lg">{title}</h1>

      <div className="flex items-center gap-2.5 relative">
        <button
          onClick={() => setDark(!dark)}
          title={dark ? "Switch to Light Mode" : "Switch to Dark Mode"}
          className="p-2 rounded-lg cursor-pointer"
          style={{ background: C.subtleBg, border: `1px solid ${C.border}` }}
        >
          {dark ? <Sun size={16} color={C.amber} /> : <Moon size={16} color={C.blue} />}
        </button>

        <button
          onClick={() => setShowNotif(!showNotif)}
          title="Notifications"
          className="p-2 rounded-lg relative cursor-pointer"
          style={{ background: C.subtleBg, border: `1px solid ${C.border}` }}
        >
          <Bell size={16} color={C.muted} />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full text-[9px] flex items-center justify-center f-mono"
              style={{ background: C.pulse, color: "#fff" }}>
              {unreadCount}
            </span>
          )}
        </button>

        <button
          onClick={onOpenSettings}
          title="Settings"
          className="p-2 rounded-lg cursor-pointer"
          style={{ background: C.subtleBg, border: `1px solid ${C.border}` }}
        >
          <Settings size={16} color={C.muted} />
        </button>

        <NotificationsPopover
          open={showNotif}
          onClose={() => setShowNotif(false)}
          theme={C}
          notifications={notifications}
          onMarkRead={onMarkRead}
          onMarkAllRead={onMarkAllRead}
        />
      </div>
    </div>
  );
}

/* ============================== PLAYER DASHBOARD ============================== */
function PlayerDashboard({ tick, onLogout, dark, setDark, C, settings, onSaveSettings }) {
  const [active, setActive] = useState("overview");
  const [collapsed, setCollapsed] = useState(false);
  const [range, setRange] = useState("Today");
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [sessions, setSessions] = useState([]);
  const [analyticsSummary, setAnalyticsSummary] = useState({ weekly: [], progress: null, averages: {} });
  const [coachData, setCoachData] = useState(null);
  const [coachLoading, setCoachLoading] = useState(false);

  const [compareA, setCompareA] = useState("");
  const [compareB, setCompareB] = useState("");

  const [notifications, setNotifications] = useState([
    {
      id: "welcome-demo",
      title: "Demo Mode Active",
      message: "Software-only simulated athlete telemetry is streaming. No physical hardware required.",
      level: "info",
      time: new Date().toLocaleTimeString(),
      read: false,
    },
  ]);

  const { data: t, setData: setLiveData, history } = useLiveTelemetry(
    tick,
    settings.liveUpdates
  );

  const pushNotification = useCallback((id, title, message, level = "info") => {
    setNotifications((prev) => {
      if (prev.some((n) => n.id === id)) return prev;
      return [{ id, title, message, level, time: new Date().toLocaleTimeString(), read: false }, ...prev].slice(0, 20);
    });
  }, []);

  const loadSessionsAndSummary = useCallback(async () => {
    try {
      const [sessRes, sumRes] = await Promise.all([
        fetch(`${API_BASE}/api/sessions`),
        fetch(`${API_BASE}/api/analytics/summary`),
      ]);
      if (sessRes.ok) {
        const sData = await sessRes.json();
        setSessions(sData);
        if (sData.length >= 2) {
          setCompareA((prev) => prev || String(sData[0].id));
          setCompareB((prev) => prev || String(sData[1].id));
        }
      }
      if (sumRes.ok) {
        const sumData = await sumRes.json();
        setAnalyticsSummary(sumData);
      }
    } catch {
      // ignore if offline
    }
  }, []);

  const loadCoach = useCallback(async (telemetryOverride = null) => {
    setCoachLoading(true);
    const src = telemetryOverride || t;
    const payload = {
      heart_rate: src.hr,
      spo2: src.spo2,
      fatigue: src.fatigue,
      performance: src.performance,
      activity: src.activity,
      steps: src.steps,
      cadence: src.cadence,
      stride_length: src.stride_length,
      temperature: src.temperature,
      posture: src.posture,
      max_hr: settings.maxHr,
    };
    try {
      const res = await fetch(`${API_BASE}/api/coach`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setCoachData(data);
    } catch {
      // Local JS fallback so AI Coach never errors
      setCoachData({
        source: "local",
        model: "local-browser-fallback",
        readiness_score: src.readiness_score || 80,
        recovery_plan: [
          "5 min cool-down walk and diaphragmatic breathing.",
          "Hydrate with 300 ml water + electrolytes.",
        ],
        daily_goals: [
          { id: "steps", title: "Daily Step Volume", current: src.steps || 3420, target: 8500, unit: "steps", progress: 40 },
        ],
        recommendations: [
          {
            category: "Heart Rate",
            priority: src.hr > 165 ? "critical" : "positive",
            title: src.hr > 165 ? "Ease Intensity" : "Steady Training Zone",
            recommendation: src.hr > 165 ? "Slow down to a walk for 3 minutes." : "Maintain current aerobic pace.",
            reason: `Heart rate is ${src.hr} BPM with fatigue at ${src.fatigue}%.`,
          },
          {
            category: "SpO2 & Oxygenation",
            priority: src.spo2 < 95 ? "warning" : "positive",
            title: "Oxygenation Status",
            recommendation: src.spo2 < 95 ? "Take deep rhythmic breaths." : "Oxygen delivery is strong.",
            reason: `SpO2 is ${src.spo2}%.`,
          },
          {
            category: "Fatigue & Recovery",
            priority: src.fatigue >= 70 ? "critical" : "info",
            title: "Recovery Guidance",
            recommendation: src.fatigue >= 70 ? "Stop sprints and hydrate immediately." : "Continue with planned cool-down.",
            reason: `Fatigue is ${src.fatigue}% at ${src.temperature}°C.`,
          },
        ],
      });
    } finally {
      setCoachLoading(false);
    }
  }, [t, settings.maxHr]);

  useEffect(() => {
    loadSessionsAndSummary();
    loadCoach();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Derive real athlete-activity notifications when thresholds are crossed
  useEffect(() => {
    if (!settings.alertsEnabled) return;
    if (t.fatigue >= settings.fatigueThreshold) {
      pushNotification(
        `fatigue-${Math.floor(t.fatigue / 5)}`,
        "High Fatigue Detected",
        `Fatigue reached ${t.fatigue}% (threshold ${settings.fatigueThreshold}%). Consider active recovery.`,
        "warning"
      );
    }
    if (t.hr > 168) {
      pushNotification(
        `hr-high-${Math.floor(t.hr / 5)}`,
        "Elevated Heart Rate",
        `Heart rate is ${t.hr} BPM during ${t.activity}. Monitor breathing closely.`,
        "critical"
      );
    }
    if (t.spo2 < 94.5) {
      pushNotification(
        `spo2-low-${Math.floor(t.spo2)}`,
        "Low SpO₂ Reading",
        `SpO₂ dipped to ${t.spo2}%. Pause intense effort and recover.`,
        "critical"
      );
    }
  }, [t.fatigue, t.hr, t.spo2, t.activity, settings.alertsEnabled, settings.fatigueThreshold, pushNotification]);

  const handleChangeCondition = async (cond) => {
    try {
      const res = await fetch(`${API_BASE}/api/demo/condition`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ condition: cond }),
      });
      if (res.ok) {
        const updated = await res.json();
        setLiveData(updated);
        loadCoach(updated);
        loadSessionsAndSummary();
        if (settings.coachNotifsEnabled) {
          pushNotification(
            `cond-${cond}-${Date.now()}`,
            "Demo Condition Updated",
            `Switched simulation to ${updated.condition_label}. AI Coach & metrics updated.`,
            "info"
          );
        }
      }
    } catch {
      // ignore if offline
    }
  };

  const items = [
    { key: "overview", label: "Overview", icon: Gauge },
    { key: "analytics", label: "Analytics", icon: BarChart3 },
    { key: "ai", label: "AI Coach", icon: Zap },
    { key: "video", label: "Video Analysis", icon: Video },
    { key: "history", label: "Session History", icon: HistoryIcon },
    { key: "reports", label: "Reports", icon: FileText },
    { key: "achievements", label: "Achievements", icon: Award },
  ];

  const titleMap = {
    overview: "Player Overview",
    analytics: "Performance Analytics",
    ai: "AI Coach",
    video: "Video Analysis",
    history: "Session History & Comparison",
    reports: "Performance Reports",
    achievements: "Achievements",
  };

  const sessA = sessions.find((s) => String(s.id) === String(compareA));
  const sessB = sessions.find((s) => String(s.id) === String(compareB));

  return (
    <div className="min-h-screen flex f-body" style={{ background: C.void, color: C.text }}>
      <FontStyles C={C} />
      <Sidebar
        C={C}
        items={items}
        active={active}
        setActive={setActive}
        collapsed={collapsed}
        setCollapsed={setCollapsed}
        onLogout={onLogout}
        roleLabel={settings.sport}
        name={settings.name}
      />
      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar
          title={titleMap[active] || "Dashboard"}
          dark={dark}
          setDark={setDark}
          C={C}
          notifications={notifications}
          onMarkRead={(id) =>
            setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)))
          }
          onMarkAllRead={() => setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))}
          onOpenSettings={() => setSettingsOpen(true)}
        />

        <div className="p-6 space-y-6 overflow-y-auto flex-1" style={{ maxHeight: "calc(100vh - 76px)" }}>
          {/* Demo Condition Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl" style={{ background: C.panel, border: `1px solid ${C.border}` }}>
            <div className="flex items-center gap-2 text-xs f-body" style={{ color: C.muted }}>
              <Radio size={14} color={C.cyan} />
              <span>Athlete Demo Condition:</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {CONDITION_OPTIONS.map((opt) => (
                <button
                  key={opt.key}
                  onClick={() => handleChangeCondition(opt.key)}
                  className="px-3 py-1 rounded-full text-xs f-body font-medium cursor-pointer transition"
                  style={{
                    background: t.condition === opt.key ? C.cyan : C.subtleBg,
                    color: t.condition === opt.key ? "#04121A" : C.muted,
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {active === "overview" && (
            <>
              {/* Vitals + Readiness Rings */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
                <GlassCard C={C} className="p-4 flex flex-col items-center" glow>
                  <Ring C={C} value={t.readiness_score || 82} color={C.cyan} label="Readiness" sub={`${t.readiness_score || 82}/100`} />
                </GlassCard>
                <GlassCard C={C} className="p-4 flex flex-col items-center">
                  <Ring C={C} value={(t.hr / (settings.maxHr || 190)) * 100} color={C.pulse} label="Heart Rate" sub={`${t.hr} BPM`} />
                </GlassCard>
                <GlassCard C={C} className="p-4 flex flex-col items-center">
                  <Ring C={C} value={t.spo2} color={C.blue} label="SpO₂" sub={`${t.spo2}%`} />
                </GlassCard>
                <GlassCard C={C} className="p-4 flex flex-col items-center">
                  <Ring C={C} value={t.fatigue} color={C.amber} label="Fatigue" sub={`${t.fatigue}%`} />
                </GlassCard>
                <GlassCard C={C} className="p-4 flex flex-col items-center">
                  <Ring C={C} value={t.performance} color={C.green} label="Performance" sub={`${t.performance}/100`} />
                </GlassCard>
                <GlassCard C={C} className="p-4 flex flex-col items-center">
                  <Ring C={C} value={t.fitness} color={C.cyan} label="Fitness" sub={`${t.fitness}/100`} />
                </GlassCard>
              </div>

              {/* Motion & Biomechanics + Recovery Recommendation */}
              <div className="grid lg:grid-cols-3 gap-4">
                <GlassCard C={C} className="p-5 lg:col-span-2">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="f-display font-semibold text-sm">Simulated Live Motion &amp; Biomechanics</h3>
                    <span className="px-2.5 py-1 rounded-full text-xs f-mono" style={{ background: `${C.blue}1A`, color: C.blue }}>{t.activity}</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="p-3 rounded-lg" style={{ background: C.subtleBg }}>
                      <div className="f-body text-[11px]" style={{ color: C.muted }}>Steps</div>
                      <div className="f-mono text-base font-semibold">{t.steps}</div>
                    </div>
                    <div className="p-3 rounded-lg" style={{ background: C.subtleBg }}>
                      <div className="f-body text-[11px]" style={{ color: C.muted }}>Cadence</div>
                      <div className="f-mono text-base font-semibold">{t.cadence} spm</div>
                    </div>
                    <div className="p-3 rounded-lg" style={{ background: C.subtleBg }}>
                      <div className="f-body text-[11px]" style={{ color: C.muted }}>Stride Length</div>
                      <div className="f-mono text-base font-semibold">{t.stride_length} m</div>
                    </div>
                    <div className="p-3 rounded-lg" style={{ background: C.subtleBg }}>
                      <div className="f-body text-[11px]" style={{ color: C.muted }}>Temp / Posture</div>
                      <div className="f-mono text-sm font-semibold">{t.temperature}°C · {t.posture}</div>
                    </div>
                    {["x", "y", "z"].map((ax) => (
                      <div key={ax} className="p-3 rounded-lg" style={{ background: C.subtleBg }}>
                        <div className="f-body text-[11px]" style={{ color: C.muted }}>Accel {ax.toUpperCase()}</div>
                        <div className="f-mono text-sm font-semibold">{t.accel?.[ax]}</div>
                      </div>
                    ))}
                    <div className="p-3 rounded-lg" style={{ background: C.subtleBg }}>
                      <div className="f-body text-[11px]" style={{ color: C.muted }}>Spine Tilt</div>
                      <div className="f-mono text-sm font-semibold">{t.spine_tilt ?? 9.2}°</div>
                    </div>
                  </div>
                </GlassCard>

                {/* Recovery Recommendation */}
                <GlassCard C={C} className="p-5 flex flex-col justify-between">
                  <div>
                    <h3 className="f-display font-semibold text-sm flex items-center gap-2 mb-3">
                      <HeartPulse size={16} color={C.green} /> Recovery Recommendation
                    </h3>
                    <ul className="space-y-2 f-body text-xs" style={{ color: C.muted }}>
                      {(coachData?.recovery_plan || [
                        "5 min cool-down walk & rhythmic breathing.",
                        "Rehydrate with 300 ml water + electrolytes.",
                      ]).map((tip, i) => (
                        <li key={i} className="leading-relaxed" style={{ color: C.text }}>• {tip}</li>
                      ))}
                    </ul>
                  </div>
                  <button
                    onClick={() => setActive("ai")}
                    className="mt-4 w-full py-2 rounded-xl f-body text-xs font-medium cursor-pointer"
                    style={{ background: `${C.cyan}1A`, color: C.cyan }}
                  >
                    Open Full AI Coach →
                  </button>
                </GlassCard>
              </div>

              {/* AI Training Goals */}
              <GlassCard C={C} className="p-5">
                <h3 className="f-display font-semibold text-sm flex items-center gap-2 mb-4">
                  <Target size={16} color={C.cyan} /> AI Daily Training Goals
                </h3>
                <div className="grid md:grid-cols-3 gap-4">
                  {(coachData?.daily_goals || []).map((g) => (
                    <div key={g.id} className="p-4 rounded-xl" style={{ background: C.subtleBg, border: `1px solid ${C.border}` }}>
                      <div className="flex items-center justify-between text-xs f-body mb-2">
                        <span className="font-medium">{g.title}</span>
                        <span className="f-mono" style={{ color: C.cyan }}>{g.current} / {g.target} {g.unit}</span>
                      </div>
                      <div className="w-full h-2 rounded-full overflow-hidden" style={{ background: "rgba(128,128,128,0.2)" }}>
                        <div className="h-full" style={{ width: `${g.progress}%`, background: `linear-gradient(90deg, ${C.cyan}, ${C.green})` }} />
                      </div>
                    </div>
                  ))}
                </div>
              </GlassCard>

              {/* Heart Rate Trend */}
              <GlassCard C={C} className="p-5">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="f-display font-semibold text-sm">Heart Rate Trend</h3>
                  <div className="flex gap-1">
                    {["Today", "7 Days", "Session"].map((r) => (
                      <button key={r} onClick={() => setRange(r)} className="px-2.5 py-1 rounded-full text-[11px] f-body cursor-pointer"
                        style={{ background: range === r ? C.cyan : C.subtleBg, color: range === r ? "#04121A" : C.muted }}>{r}</button>
                    ))}
                  </div>
                </div>
                <ResponsiveContainer width="100%" height={200}>
                  <AreaChart data={history}>
                    <defs>
                      <linearGradient id="hrGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={C.pulse} stopOpacity={0.4} />
                        <stop offset="100%" stopColor={C.pulse} stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke={C.border} vertical={false} />
                    <XAxis dataKey="t" stroke={C.muted2} fontSize={10} tickLine={false} />
                    <YAxis stroke={C.muted2} fontSize={10} tickLine={false} domain={["auto", "auto"]} />
                    <Tooltip contentStyle={{ background: C.panel2, border: `1px solid ${C.border}`, borderRadius: 8, fontSize: 12, color: C.text }} />
                    <Area type="monotone" dataKey="hr" stroke={C.pulse} fill="url(#hrGrad)" strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              </GlassCard>
            </>
          )}

          {active === "analytics" && (
            <>
              {/* Training Progress Tracker */}
              {analyticsSummary.progress && (
                <GlassCard C={C} className="p-5">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="f-display font-semibold text-sm flex items-center gap-2">
                      <TrendingUp size={16} color={C.green} /> Training Progress Tracker (Latest vs Previous Session)
                    </h3>
                    <button onClick={loadSessionsAndSummary} className="text-xs f-body cursor-pointer" style={{ color: C.cyan }}>
                      Refresh
                    </button>
                  </div>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    {[
                      { label: "Performance Δ", val: analyticsSummary.progress.performance_delta, unit: "pts", goodUp: true },
                      { label: "Fatigue Δ", val: analyticsSummary.progress.fatigue_delta, unit: "%", goodUp: false },
                      { label: "Heart Rate Δ", val: analyticsSummary.progress.hr_delta, unit: "BPM", goodUp: false },
                      { label: "SpO₂ Δ", val: analyticsSummary.progress.spo2_delta, unit: "%", goodUp: true },
                    ].map((d) => {
                      const pos = d.val > 0;
                      const good = d.goodUp ? d.val >= 0 : d.val <= 0;
                      return (
                        <div key={d.label} className="p-3 rounded-xl" style={{ background: C.subtleBg, border: `1px solid ${C.border}` }}>
                          <div className="f-body text-xs" style={{ color: C.muted }}>{d.label}</div>
                          <div className="f-mono text-lg font-semibold mt-1" style={{ color: good ? C.green : C.amber }}>
                            {pos ? `+${d.val}` : d.val} {d.unit}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </GlassCard>
              )}

              <div className="grid md:grid-cols-2 gap-4">
                <GlassCard C={C} className="p-5">
                  <h3 className="f-display font-semibold text-sm mb-3">SpO₂ Trend</h3>
                  <ResponsiveContainer width="100%" height={190}>
                    <LineChart data={history}>
                      <CartesianGrid strokeDasharray="3 3" stroke={C.border} vertical={false} />
                      <XAxis dataKey="t" stroke={C.muted2} fontSize={10} />
                      <YAxis stroke={C.muted2} fontSize={10} domain={[90, 100]} />
                      <Tooltip contentStyle={{ background: C.panel2, border: `1px solid ${C.border}`, borderRadius: 8, fontSize: 12, color: C.text }} />
                      <Line type="monotone" dataKey="spo2" stroke={C.cyan} strokeWidth={2} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </GlassCard>
                <GlassCard C={C} className="p-5">
                  <h3 className="f-display font-semibold text-sm mb-3">Movement Intensity</h3>
                  <ResponsiveContainer width="100%" height={190}>
                    <BarChart data={history}>
                      <CartesianGrid strokeDasharray="3 3" stroke={C.border} vertical={false} />
                      <XAxis dataKey="t" stroke={C.muted2} fontSize={10} />
                      <YAxis stroke={C.muted2} fontSize={10} />
                      <Tooltip contentStyle={{ background: C.panel2, border: `1px solid ${C.border}`, borderRadius: 8, fontSize: 12, color: C.text }} />
                      <Bar dataKey="movement" fill={C.blue} radius={[3, 3, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </GlassCard>
              </div>

              {/* Weekly Performance Summary */}
              <GlassCard C={C} className="p-5">
                <h3 className="f-display font-semibold text-sm mb-3">Weekly Performance Summary (Stored Sessions)</h3>
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={analyticsSummary.weekly || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke={C.border} vertical={false} />
                    <XAxis dataKey="date" stroke={C.muted2} fontSize={11} />
                    <YAxis stroke={C.muted2} fontSize={11} />
                    <Tooltip contentStyle={{ background: C.panel2, border: `1px solid ${C.border}`, borderRadius: 8, fontSize: 12, color: C.text }} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="avg_performance" name="Avg Performance" fill={C.green} radius={[4, 4, 0, 0]} />
                    <Bar dataKey="avg_fatigue" name="Avg Fatigue %" fill={C.amber} radius={[4, 4, 0, 0]} />
                    <Bar dataKey="avg_hr" name="Avg HR" fill={C.pulse} radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </GlassCard>
            </>
          )}

          {active === "ai" && (
            <div className="space-y-4">
              <GlassCard C={C} className="p-6">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                  <div>
                    <h2 className="f-display text-xl font-semibold flex items-center gap-2" style={{ color: C.cyan }}>
                      <Zap size={20} /> Personalized AI Coach
                    </h2>
                    <p className="f-mono text-[11px] mt-1" style={{ color: C.muted }}>
                      Readiness: {coachData?.readiness_score ?? t.readiness_score}/100
                    </p>
                  </div>
                  <button
                    onClick={() => loadCoach()}
                    disabled={coachLoading}
                    className="flex items-center gap-2 px-4 py-2 rounded-xl f-body text-xs font-semibold cursor-pointer"
                    style={{ background: `linear-gradient(135deg, ${C.cyan}, ${C.blue})`, color: "#04121A" }}
                  >
                    <RefreshCw size={14} className={coachLoading ? "animate-spin" : ""} />
                    {coachLoading ? "Refreshing..." : "Refresh Recommendation"}
                  </button>
                </div>

                {coachData?.source === "gemini" && coachData?.advice && (
                  <div className="p-4 rounded-xl mb-5 f-body text-sm whitespace-pre-wrap leading-relaxed" style={{ background: C.subtleBg, border: `1px solid ${C.border}` }}>
                    {coachData.advice}
                  </div>
                )}

                <div className="grid md:grid-cols-2 gap-4">
                  {(coachData?.recommendations || []).map((rec, idx) => (
                    <div key={idx} className="p-4 rounded-xl space-y-2" style={{ background: C.subtleBg, border: `1px solid ${C.border}` }}>
                      <div className="flex items-center justify-between gap-2">
                        <span className="f-mono text-[11px] uppercase" style={{ color: C.cyan }}>{rec.category}</span>
                        <PriorityBadge C={C} p={rec.priority} />
                      </div>
                      <h4 className="f-display font-semibold text-sm">{rec.title}</h4>
                      <p className="f-body text-xs leading-relaxed" style={{ color: C.text }}>{rec.recommendation}</p>
                      <div className="pt-2 f-body text-[11px] leading-relaxed" style={{ borderTop: `1px solid ${C.border}`, color: C.muted }}>
                        <strong style={{ color: C.text }}>Reason:</strong> {rec.reason}
                      </div>
                    </div>
                  ))}
                </div>
              </GlassCard>
            </div>
          )}

          {active === "video" && (
            <VideoAnalysis
              theme={C}
              onVideoAnalyzed={(resObj) => {
                if (settings.coachNotifsEnabled) {
                  pushNotification(
                    `video-${resObj.id || Date.now()}`,
                    "Video Analysis Complete",
                    `${resObj.filename}: Overall ${Math.round(resObj.overall_score)}/100 (${resObj.injury_risk} risk).`,
                    resObj.injury_risk === "High" ? "warning" : "info"
                  );
                }
              }}
            />
          )}

          {active === "history" && (
            <div className="space-y-6">
              {/* Session Comparison */}
              <GlassCard C={C} className="p-5">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                  <h3 className="f-display font-semibold text-sm flex items-center gap-2">
                    <GitCompare size={16} color={C.cyan} /> Session Comparison
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    <select value={compareA} onChange={(e) => setCompareA(e.target.value)}
                      className="px-3 py-1.5 rounded-lg text-xs f-body" style={{ background: C.panel2, border: `1px solid ${C.border}`, color: C.text }}>
                      {sessions.map((s) => (
                        <option key={s.id} value={s.id}>Session #{s.id} ({s.activity})</option>
                      ))}
                    </select>
                    <select value={compareB} onChange={(e) => setCompareB(e.target.value)}
                      className="px-3 py-1.5 rounded-lg text-xs f-body" style={{ background: C.panel2, border: `1px solid ${C.border}`, color: C.text }}>
                      {sessions.map((s) => (
                        <option key={s.id} value={s.id}>Session #{s.id} ({s.activity})</option>
                      ))}
                    </select>
                  </div>
                </div>
                {sessA && sessB ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
                    {[
                      { label: "Heart Rate", a: `${sessA.heart_rate} BPM`, b: `${sessB.heart_rate} BPM` },
                      { label: "SpO₂", a: `${sessA.spo2}%`, b: `${sessB.spo2}%` },
                      { label: "Fatigue", a: `${sessA.fatigue}%`, b: `${sessB.fatigue}%` },
                      { label: "Performance", a: `${sessA.performance}`, b: `${sessB.performance}` },
                      { label: "Steps", a: `${sessA.steps}`, b: `${sessB.steps}` },
                      { label: "Cadence", a: `${sessA.cadence ?? 0} spm`, b: `${sessB.cadence ?? 0} spm` },
                    ].map((row) => (
                      <div key={row.label} className="p-3 rounded-xl" style={{ background: C.subtleBg, border: `1px solid ${C.border}` }}>
                        <div className="f-body text-[11px]" style={{ color: C.muted }}>{row.label}</div>
                        <div className="f-mono text-xs mt-1" style={{ color: C.cyan }}>A: {row.a}</div>
                        <div className="f-mono text-xs" style={{ color: C.green }}>B: {row.b}</div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="f-body text-xs" style={{ color: C.muted }}>At least 2 stored sessions are needed for comparison.</p>
                )}
              </GlassCard>

              {/* Session History Table */}
              <GlassCard C={C} className="p-5">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="f-display font-semibold text-sm">Stored Session History ({sessions.length})</h3>
                  <button onClick={loadSessionsAndSummary} className="flex items-center gap-1 text-xs f-body cursor-pointer" style={{ color: C.cyan }}>
                    <RefreshCw size={13} /> Refresh
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs f-body">
                    <thead>
                      <tr style={{ color: C.muted, borderBottom: `1px solid ${C.border}` }}>
                        {["ID", "Date & Time", "Activity", "HR", "SpO₂", "Fatigue", "Perf", "Steps", "Posture"].map((h) => (
                          <th key={h} className="text-left py-2 px-2 font-medium">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {sessions.map((s) => (
                        <tr key={s.id} style={{ borderBottom: `1px solid ${C.border}` }}>
                          <td className="py-2 px-2 f-mono">#{s.id}</td>
                          <td className="py-2 px-2">{s.timestamp ? new Date(s.timestamp).toLocaleString() : "-"}</td>
                          <td className="py-2 px-2">{s.activity}</td>
                          <td className="py-2 px-2 f-mono">{s.heart_rate} BPM</td>
                          <td className="py-2 px-2 f-mono">{s.spo2}%</td>
                          <td className="py-2 px-2 f-mono">{s.fatigue}%</td>
                          <td className="py-2 px-2 f-mono">{s.performance}</td>
                          <td className="py-2 px-2 f-mono">{s.steps}</td>
                          <td className="py-2 px-2">{s.posture || "Good"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </GlassCard>
            </div>
          )}

          {active === "reports" && (
            <GlassCard C={C} className="p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="f-display text-xl font-semibold flex items-center gap-2">
                    <FileText size={20} color={C.cyan} /> Athlete Performance Report
                  </h2>
                  <p className="f-body text-xs mt-1" style={{ color: C.muted }}>
                    Generated from your stored SQLite session metrics, AI Coach guidance, and latest video biomechanics analysis.
                  </p>
                </div>
                <button
                  onClick={() => window.open(`${API_BASE}/api/report`, "_blank")}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl f-body text-sm font-semibold cursor-pointer"
                  style={{ background: C.green, color: "#04121A" }}
                >
                  <Download size={16} /> Download PDF Report
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <StatChip C={C} icon={Heart} label="Latest HR" value={t.hr} unit="BPM" color={C.pulse} />
                <StatChip C={C} icon={Wind} label="SpO₂" value={t.spo2} unit="%" color={C.cyan} />
                <StatChip C={C} icon={Flame} label="Fatigue" value={t.fatigue} unit="%" color={C.amber} />
                <StatChip C={C} icon={Gauge} label="Readiness" value={t.readiness_score} unit="/100" color={C.green} />
              </div>

              <div className="p-4 rounded-xl" style={{ background: C.subtleBg, border: `1px solid ${C.border}` }}>
                <div className="f-display font-semibold text-sm mb-2">Included AI Coaching Summary</div>
                <p className="f-body text-xs whitespace-pre-wrap leading-relaxed" style={{ color: C.muted }}>
                  {coachData?.advice || "Click Refresh Recommendation in AI Coach or download the PDF directly — the server generates the latest coaching summary automatically."}
                </p>
              </div>
            </GlassCard>
          )}

          {active === "achievements" && (
            <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-4">
              {BADGES.map((b, i) => (
                <GlassCard C={C} key={i} className="p-5 flex items-start gap-3" style={{ opacity: b.earned ? 1 : 0.5 }}>
                  <div className="p-2.5 rounded-lg" style={{ background: b.earned ? `${C.cyan}1A` : C.subtleBg }}>
                    {b.earned ? <b.icon size={18} color={C.cyan} /> : <Lock size={18} color={C.muted2} />}
                  </div>
                  <div>
                    <h4 className="f-display font-semibold text-sm">{b.name}</h4>
                    <p className="f-body text-xs mt-1" style={{ color: C.muted }}>{b.desc}</p>
                  </div>
                </GlassCard>
              ))}
            </div>
          )}
        </div>
      </div>

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        theme={C}
        dark={dark}
        setDark={setDark}
        settings={settings}
        onSaveSettings={onSaveSettings}
        condition={t.condition || "normal"}
        onChangeCondition={handleChangeCondition}
      />
    </div>
  );
}

/* ============================== COACH DASHBOARD ============================== */
function CoachDashboard({ tick, onLogout, name, dark, setDark, C, settings, onSaveSettings }) {
  const [active, setActive] = useState("overview");
  const [collapsed, setCollapsed] = useState(false);
  const [query, setQuery] = useState("");
  const [activityFilter, setActivityFilter] = useState("All");
  const [sortBy, setSortBy] = useState("performance");
  const [selected, setSelected] = useState(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [readAlertIds, setReadAlertIds] = useState([]);

  const withTelemetry = useMemo(
    () => PLAYERS.map((p) => ({ ...p, t: telemetryAt(p.seed, tick, p.fitnessBase), simulated: true })),
    [tick]
  );

  const filtered = useMemo(() => {
    let arr = withTelemetry.filter((p) => p.name.toLowerCase().includes(query.toLowerCase()));
    if (activityFilter !== "All") {
      arr = arr.filter((p) => p.t.activity === activityFilter);
    }
    arr.sort((a, b) => {
      if (sortBy === "performance") return b.t.performance - a.t.performance;
      if (sortBy === "fitness") return b.t.fitness - a.t.fitness;
      if (sortBy === "fatigue") return b.t.fatigue - a.t.fatigue;
      return 0;
    });
    return arr;
  }, [withTelemetry, query, activityFilter, sortBy]);

  const alerts = useMemo(() => withTelemetry.flatMap((p) => {
    const a = [];
    if (p.t.hr > 165) a.push({ id: `hr-${p.id}`, p: p.name, text: `Abnormal heart rate: ${p.t.hr} BPM`, level: "critical" });
    if (p.t.spo2 < 94.5) a.push({ id: `spo2-${p.id}`, p: p.name, text: `Low SpO₂: ${p.t.spo2}%`, level: "critical" });
    if (p.t.fatigue > 72) a.push({ id: `fat-${p.id}`, p: p.name, text: `High fatigue: ${p.t.fatigue}%`, level: "warning" });
    return a;
  }), [withTelemetry]);

  const notifications = useMemo(
    () =>
      alerts.map((a) => ({
        id: a.id,
        title: a.p,
        message: a.text,
        level: a.level,
        time: "Live Demo",
        read: readAlertIds.includes(a.id),
      })),
    [alerts, readAlertIds]
  );

  const teamAvgHr = Math.round(withTelemetry.reduce((s, p) => s + p.t.hr, 0) / withTelemetry.length);
  const teamAvgSpo2 = Math.round((withTelemetry.reduce((s, p) => s + p.t.spo2, 0) / withTelemetry.length) * 10) / 10;
  const teamPerf = Math.round(withTelemetry.reduce((s, p) => s + p.t.performance, 0) / withTelemetry.length);
  const teamFatigue = Math.round(withTelemetry.reduce((s, p) => s + p.t.fatigue, 0) / withTelemetry.length);

  const items = [
    { key: "overview", label: "Overview", icon: Gauge },
    { key: "players", label: "Players", icon: Users },
    { key: "leaderboard", label: "Leaderboard", icon: Trophy },
    { key: "alerts", label: "Alerts", icon: Bell },
  ];

  const selectedPlayer = selected ? withTelemetry.find((x) => x.id === selected) : null;

  return (
    <div className="min-h-screen flex f-body" style={{ background: C.void, color: C.text }}>
      <FontStyles C={C} />
      <Sidebar
        C={C}
        items={items}
        active={active}
        setActive={(k) => { setSelected(null); setActive(k); }}
        collapsed={collapsed}
        setCollapsed={setCollapsed}
        onLogout={onLogout}
        roleLabel="Coach"
        name={name}
      />
      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar
          title={
            selectedPlayer
              ? `${selectedPlayer.name} · #${selectedPlayer.jersey}`
              : active === "overview"
              ? "Team Overview"
              : active === "players"
              ? "Players"
              : active === "leaderboard"
              ? "Leaderboard"
              : "Team Alerts"
          }
          dark={dark}
          setDark={setDark}
          C={C}
          notifications={notifications}
          onMarkRead={(id) => setReadAlertIds((prev) => [...prev, id])}
          onMarkAllRead={() => setReadAlertIds(alerts.map((a) => a.id))}
          onOpenSettings={() => setSettingsOpen(true)}
        />

        <div className="p-6 space-y-6 overflow-y-auto flex-1" style={{ maxHeight: "calc(100vh - 76px)" }}>
          {selectedPlayer ? (
            <>
              <button onClick={() => setSelected(null)} className="flex items-center gap-1 f-body text-sm cursor-pointer" style={{ color: C.cyan }}>
                <ChevronLeft size={15} /> Back to players
              </button>
              <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                <GlassCard C={C} className="p-4 flex flex-col items-center"><Ring C={C} value={(selectedPlayer.t.hr / 190) * 100} color={C.pulse} label="Heart Rate" sub={`${selectedPlayer.t.hr} BPM`} /></GlassCard>
                <GlassCard C={C} className="p-4 flex flex-col items-center"><Ring C={C} value={selectedPlayer.t.spo2} color={C.cyan} label="SpO₂" sub={`${selectedPlayer.t.spo2}%`} /></GlassCard>
                <GlassCard C={C} className="p-4 flex flex-col items-center"><Ring C={C} value={selectedPlayer.t.fatigue} color={C.amber} label="Fatigue" sub={`${selectedPlayer.t.fatigue}%`} /></GlassCard>
                <GlassCard C={C} className="p-4 flex flex-col items-center"><Ring C={C} value={selectedPlayer.t.performance} color={C.green} label="Performance" sub={`${selectedPlayer.t.performance}/100`} /></GlassCard>
                <GlassCard C={C} className="p-4 flex flex-col items-center"><Ring C={C} value={selectedPlayer.t.fitness} color={C.blue} label="Fitness" sub={`${selectedPlayer.t.fitness}/100`} /></GlassCard>
              </div>
              <div className="space-y-3">
                <h3 className="f-display font-semibold text-sm">AI Recommendations for {selectedPlayer.name}</h3>
                {aiMessagesFor(selectedPlayer.t).map((m, i) => (
                  <GlassCard C={C} key={i} className="p-4 flex gap-3 items-start">
                    <div className="p-2 rounded-lg flex-shrink-0" style={{ background: C.subtleBg }}><m.icon size={16} /></div>
                    <div><PriorityBadge C={C} p={m.p} /><p className="f-body text-sm mt-2">{m.text}</p></div>
                  </GlassCard>
                ))}
              </div>
            </>
          ) : (
            <>
              {active === "overview" && (
                <>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <StatChip C={C} icon={Users} label="Total Players" value={PLAYERS.length} unit="" color={C.blue} />
                    <StatChip C={C} icon={Radio} label="Active Athletes" value={PLAYERS.length} unit="" color={C.cyan} />
                    <StatChip C={C} icon={Heart} label="Avg Team HR" value={teamAvgHr} unit="BPM" color={C.pulse} />
                    <StatChip C={C} icon={AlertTriangle} label="Active Alerts" value={alerts.length} unit="" color={C.amber} />
                  </div>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <GlassCard C={C} className="p-4 flex flex-col items-center"><Ring C={C} value={(teamAvgHr / 190) * 100} color={C.pulse} label="Avg Team HR" sub={`${teamAvgHr} BPM`} /></GlassCard>
                    <GlassCard C={C} className="p-4 flex flex-col items-center"><Ring C={C} value={teamAvgSpo2} color={C.cyan} label="Avg Team SpO₂" sub={`${teamAvgSpo2}%`} /></GlassCard>
                    <GlassCard C={C} className="p-4 flex flex-col items-center"><Ring C={C} value={teamPerf} color={C.green} label="Team Performance" sub={`${teamPerf}/100`} /></GlassCard>
                    <GlassCard C={C} className="p-4 flex flex-col items-center"><Ring C={C} value={teamFatigue} color={C.amber} label="Team Fatigue" sub={`${teamFatigue}%`} /></GlassCard>
                  </div>
                  <GlassCard C={C} className="p-5">
                    <h3 className="f-display font-semibold text-sm mb-4">Team Roster</h3>
                    <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      {withTelemetry.map((p) => (
                        <button key={p.id} onClick={() => setSelected(p.id)} className="text-left p-3 rounded-xl transition hover:opacity-90 cursor-pointer" style={{ background: C.subtleBg, border: `1px solid ${C.border}` }}>
                          <div className="flex items-center justify-between">
                            <span className="f-body text-sm font-medium">{p.name}</span>
                            <span className="f-mono text-[11px]" style={{ color: C.muted }}>#{p.jersey}</span>
                          </div>
                          <div className="flex items-center gap-3 mt-1.5 f-mono text-xs" style={{ color: C.muted }}>
                            <span className="flex items-center gap-1"><Heart size={11} color={C.pulse} />{p.t.hr}</span>
                            <span className="flex items-center gap-1"><Wind size={11} color={C.cyan} />{p.t.spo2}%</span>
                          </div>
                        </button>
                      ))}
                    </div>
                  </GlassCard>
                </>
              )}

              {active === "players" && (
                <>
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="relative flex-1 min-w-[200px]">
                      <Search size={15} className="absolute left-3 top-2.5" color={C.muted} />
                      <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search players..."
                        className="w-full pl-9 pr-3 py-2 rounded-lg f-body text-sm outline-none" style={{ background: C.subtleBg, border: `1px solid ${C.border}`, color: C.text }} />
                    </div>
                    <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="px-3 py-2 rounded-lg f-body text-sm outline-none"
                      style={{ background: C.panel2, border: `1px solid ${C.border}`, color: C.text }}>
                      <option value="performance">Sort: Performance</option>
                      <option value="fitness">Sort: Fitness</option>
                      <option value="fatigue">Sort: Fatigue</option>
                    </select>
                    {["All", "Idle", "Walking", "Running", "Sprinting"].map((f) => (
                      <button
                        key={f}
                        onClick={() => setActivityFilter(f)}
                        className="px-3 py-1.5 rounded-full text-[11px] f-body cursor-pointer"
                        style={{
                          background: activityFilter === f ? C.cyan : C.subtleBg,
                          color: activityFilter === f ? "#04121A" : C.muted,
                          border: `1px solid ${C.border}`,
                        }}
                      >
                        {f}
                      </button>
                    ))}
                  </div>
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {filtered.map((p) => (
                      <GlassCard C={C} key={p.id} className="p-5 cursor-pointer transition hover:opacity-95">
                        <div onClick={() => setSelected(p.id)}>
                          <div className="flex items-start justify-between">
                            <div>
                              <h4 className="f-display font-semibold text-sm">{p.name}</h4>
                              <p className="f-body text-xs" style={{ color: C.muted }}>#{p.jersey} · {p.position}</p>
                            </div>
                          </div>
                          <div className="grid grid-cols-2 gap-2 mt-4">
                            <div className="flex items-center gap-1.5 f-mono text-sm"><Heart size={13} color={C.pulse} />{p.t.hr} BPM</div>
                            <div className="flex items-center gap-1.5 f-mono text-sm"><Wind size={13} color={C.cyan} />{p.t.spo2}%</div>
                            <div className="flex items-center gap-1.5 f-body text-xs" style={{ color: C.muted }}><Activity size={13} />{p.t.activity}</div>
                            <div className="flex items-center gap-1.5 f-body text-xs" style={{ color: C.muted }}><Gauge size={13} />Perf {p.t.performance}</div>
                          </div>
                        </div>
                      </GlassCard>
                    ))}
                  </div>
                </>
              )}

              {active === "leaderboard" && (
                <GlassCard C={C} className="p-5">
                  <h3 className="f-display font-semibold text-sm mb-4">Leaderboard · Performance Score</h3>
                  <div className="space-y-2">
                    {[...withTelemetry].sort((a, b) => b.t.performance - a.t.performance).map((p, i) => (
                      <div key={p.id} onClick={() => setSelected(p.id)} className="flex items-center gap-4 p-3 rounded-xl cursor-pointer" style={{ background: i < 3 ? "rgba(34,211,238,0.08)" : C.subtleBg }}>
                        <span className="f-mono text-sm w-6" style={{ color: i === 0 ? C.amber : C.muted }}>{i + 1}</span>
                        <span className="flex-1 f-body text-sm">{p.name}</span>
                        <span className="f-body text-xs" style={{ color: C.muted }}>#{p.jersey}</span>
                        <span className="f-mono text-sm font-semibold" style={{ color: C.green }}>{p.t.performance}</span>
                      </div>
                    ))}
                  </div>
                </GlassCard>
              )}

              {active === "alerts" && (
                <div className="space-y-3 max-w-2xl">
                  {alerts.length === 0 && <GlassCard C={C} className="p-6 text-center f-body text-sm" style={{ color: C.muted }}>No active alerts — the whole team looks steady.</GlassCard>}
                  {alerts.map((a) => (
                    <GlassCard C={C} key={a.id} className="p-4 flex items-center gap-3">
                      <div className="p-2 rounded-lg" style={{ background: a.level === "critical" ? "rgba(251,113,133,0.12)" : "rgba(251,191,36,0.12)" }}>
                        <AlertTriangle size={16} color={a.level === "critical" ? C.pulse : C.amber} />
                      </div>
                      <div className="flex-1">
                        <span className="f-body text-sm font-medium">{a.p}</span>
                        <p className="f-body text-xs" style={{ color: C.muted }}>{a.text}</p>
                      </div>
                      <PriorityBadge C={C} p={a.level} />
                    </GlassCard>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        theme={C}
        dark={dark}
        setDark={setDark}
        settings={settings}
        onSaveSettings={onSaveSettings}
        condition="normal"
        onChangeCondition={() => {}}
      />
    </div>
  );
}

/* ============================== ROOT APP ============================== */
export default function App() {
  const navigate = useNavigate();

  const [dark, setDark] = useState(() => {
    const saved = localStorage.getItem("sports_ai_dark");
    return saved === null ? true : saved === "true";
  });

  useEffect(() => {
    localStorage.setItem("sports_ai_dark", String(dark));
  }, [dark]);

  const C = useMemo(() => getTheme(dark), [dark]);

  const [settings, setSettings] = useState(() => {
    try {
      const saved = localStorage.getItem("sports_ai_settings");
      return saved ? { ...DEFAULT_SETTINGS, ...JSON.parse(saved) } : DEFAULT_SETTINGS;
    } catch {
      return DEFAULT_SETTINGS;
    }
  });

  const handleSaveSettings = (next) => {
    setSettings(next);
    localStorage.setItem("sports_ai_settings", JSON.stringify(next));
  };

  const [session, setSession] = useState(() => {
    try {
      const raw =
        localStorage.getItem("sports_ai_session") ||
        sessionStorage.getItem("sports_ai_session");
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed?.user?.role && parsed?.token ? parsed : null;
    } catch {
      return null;
    }
  });

  // Verify persisted session token in background on page refresh without kicking valid users out
  useEffect(() => {
    if (!session?.token) return;
    let cancelled = false;
    fetch(`${API_BASE}/api/auth/me`, {
      headers: { Authorization: `Bearer ${session.token}` },
    })
      .then((res) => {
        if (res.status === 401 && !cancelled) {
          setSession(null);
          localStorage.removeItem("sports_ai_session");
          sessionStorage.removeItem("sports_ai_session");
        } else if (res.ok) {
          return res.json();
        }
      })
      .then((data) => {
        if (!cancelled && data?.user) {
          setSession((prev) => (prev ? { ...prev, user: data.user } : prev));
        }
      })
      .catch(() => {
        // Keep current session on transient network error
      });
    return () => {
      cancelled = true;
    };
  }, [session?.token]);

  const [tick, setTick] = useState(Math.floor(Date.now() / 1000 / 2));

  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 2000);
    return () => clearInterval(id);
  }, []);

  const handleLoginSuccess = (token, user, remember = true) => {
    const nextSession = { token, user };
    setSession(nextSession);
    localStorage.removeItem("sports_ai_session");
    sessionStorage.removeItem("sports_ai_session");
    if (remember) {
      localStorage.setItem("sports_ai_session", JSON.stringify(nextSession));
    } else {
      sessionStorage.setItem("sports_ai_session", JSON.stringify(nextSession));
    }
    navigate(user.role === "coach" ? "/coach" : "/player");
  };

  const handleLogout = () => {
    fetch(`${API_BASE}/api/auth/logout`, { method: "POST" }).catch(() => {});
    setSession(null);
    localStorage.removeItem("sports_ai_session");
    sessionStorage.removeItem("sports_ai_session");
    navigate("/");
  };

  const userRole = session?.user?.role;
  const userName = session?.user?.name;

  return (
    <Routes>
      <Route
        path="/"
        element={<Landing C={C} dark={dark} setDark={setDark} onGetStarted={() => navigate(userRole ? (userRole === "coach" ? "/coach" : "/player") : "/login")} />}
      />
      <Route
        path="/login"
        element={
          userRole ? (
            <Navigate to={userRole === "coach" ? "/coach" : "/player"} replace />
          ) : (
            <LoginPage C={C} onLoginSuccess={handleLoginSuccess} onBack={() => navigate("/")} />
          )
        }
      />
      <Route
        path="/player"
        element={
          userRole === "player" ? (
            <PlayerDashboard
              tick={tick}
              onLogout={handleLogout}
              dark={dark}
              setDark={setDark}
              C={C}
              settings={{ ...settings, name: userName || settings.name }}
              onSaveSettings={handleSaveSettings}
            />
          ) : userRole === "coach" ? (
            <Navigate to="/coach" replace />
          ) : (
            <Navigate to="/login" replace />
          )
        }
      />
      <Route
        path="/coach"
        element={
          userRole === "coach" ? (
            <CoachDashboard
              tick={tick}
              onLogout={handleLogout}
              name={userName || "Coach Delgado"}
              dark={dark}
              setDark={setDark}
              C={C}
              settings={settings}
              onSaveSettings={handleSaveSettings}
            />
          ) : userRole === "player" ? (
            <Navigate to="/player" replace />
          ) : (
            <Navigate to="/login" replace />
          )
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
