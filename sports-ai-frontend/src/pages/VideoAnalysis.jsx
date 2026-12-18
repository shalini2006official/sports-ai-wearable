import { useEffect, useMemo, useRef, useState } from "react";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  LineChart, Line, Legend,
} from "recharts";
import {
  Upload, Video, Play, RotateCcw, Download, AlertTriangle, CheckCircle2,
  Clock, Activity, ShieldAlert, History as HistoryIcon, Loader2,
} from "lucide-react";
import { API_BASE, getTheme } from "../config";

const ALLOWED_EXTS = [".mp4", ".mov", ".avi", ".webm", ".mkv", ".m4v"];
const MAX_SIZE_MB = 100;

export default function VideoAnalysis({ theme, onVideoAnalyzed }) {
  const C = theme || getTheme(true);
  const fileInputRef = useRef(null);

  const [video, setVideo] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [stageText, setStageText] = useState("");
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const fetchHistory = async () => {
    setLoadingHistory(true);
    try {
      const res = await fetch(`${API_BASE}/api/video/history`);
      if (res.ok) {
        const data = await res.json();
        setHistory(Array.isArray(data) ? data : []);
      }
    } catch {
      // ignore background history error
    } finally {
      setLoadingHistory(false);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, []);

  useEffect(() => {
    if (!video) {
      setPreviewUrl("");
      return;
    }
    const url = URL.createObjectURL(video);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [video]);

  const validateAndSelect = (file) => {
    setError("");
    if (!file) return;
    const name = file.name || "";
    const ext = name.slice(name.lastIndexOf(".")).toLowerCase();
    if (!ALLOWED_EXTS.includes(ext)) {
      setError(`Unsupported format "${ext}". Please upload MP4, MOV, AVI, WebM, or MKV.`);
      return;
    }
    const sizeMb = file.size / (1024 * 1024);
    if (sizeMb > MAX_SIZE_MB) {
      setError(`File is ${sizeMb.toFixed(1)} MB. Maximum supported size is ${MAX_SIZE_MB} MB.`);
      return;
    }
    if (file.size === 0) {
      setError("Selected file is empty (0 bytes). Please choose a valid video.");
      return;
    }
    setVideo(file);
    setResult(null);
  };

  const handleVideo = (e) => {
    validateAndSelect(e.target.files?.[0]);
  };

  const resetForNewVideo = () => {
    setVideo(null);
    setPreviewUrl("");
    setResult(null);
    setError("");
    setProgress(0);
    setStageText("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const analyzeVideo = async () => {
    if (!video) {
      setError("Please select a video file first.");
      return;
    }

    setLoading(true);
    setError("");
    setProgress(15);
    setStageText("Uploading video to analysis server...");

    const timer1 = setTimeout(() => {
      setProgress(48);
      setStageText("Extracting frames and computing optical flow...");
    }, 500);
    const timer2 = setTimeout(() => {
      setProgress(78);
      setStageText("Evaluating posture alignment, balance & movement consistency...");
    }, 1200);

    try {
      const formData = new FormData();
      formData.append("video", video);

      const response = await fetch(`${API_BASE}/api/video`, {
        method: "POST",
        body: formData,
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || `Server returned ${response.status}`);
      }

      setProgress(100);
      setStageText("Analysis complete.");
      const resObj = data.result || null;
      setResult(resObj);
      await fetchHistory();
      if (onVideoAnalyzed && resObj) {
        onVideoAnalyzed(resObj);
      }
    } catch (err) {
      setError(err.message || "Unable to process uploaded video.");
    } finally {
      clearTimeout(timer1);
      clearTimeout(timer2);
      setLoading(false);
    }
  };

  const scoreChartData = useMemo(() => {
    if (!result) return [];
    return [
      { metric: "Posture", score: result.posture_score },
      { metric: "Balance", score: result.balance_score },
      { metric: "Consistency", score: result.consistency_score },
      { metric: "Quality", score: result.movement_quality },
      { metric: "Overall", score: result.overall_score },
    ];
  }, [result]);

  const cardStyle = {
    background: C.cardBg,
    border: `1px solid ${C.border}`,
    borderRadius: 16,
    padding: 20,
  };

  const riskColor =
    result?.injury_risk === "High"
      ? C.pulse
      : result?.injury_risk === "Moderate"
      ? C.amber
      : C.green;

  return (
    <div className="space-y-6" style={{ color: C.text }}>
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="f-display text-xl font-semibold flex items-center gap-2">
            <Video size={20} color={C.cyan} /> AI Movement &amp; Posture Video Analysis
          </h2>
          <p className="f-body text-xs mt-1" style={{ color: C.muted }}>
            Upload an athlete training clip (MP4, MOV, AVI, WebM, MKV · up to {MAX_SIZE_MB} MB) for real frame-by-frame biomechanical analysis.
          </p>
        </div>
        {result && (
          <button
            onClick={resetForNewVideo}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg f-body text-xs font-medium cursor-pointer"
            style={{ background: C.subtleBg, border: `1px solid ${C.border}`, color: C.text }}
          >
            <RotateCcw size={14} /> Analyze Another Video
          </button>
        )}
      </div>

      {/* Upload + Preview */}
      <div style={cardStyle}>
        <div
          onClick={() => !loading && fileInputRef.current?.click()}
          className="rounded-xl p-8 text-center cursor-pointer transition"
          style={{
            border: `2px dashed ${C.borderBright}`,
            background: C.subtleBg,
          }}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".mp4,.mov,.avi,.webm,.mkv,.m4v,video/*"
            onChange={handleVideo}
            className="hidden"
          />
          <Upload size={28} color={C.cyan} className="mx-auto mb-2" />
          <div className="f-display font-medium text-sm">
            {video ? video.name : "Click to choose a video from your device"}
          </div>
          <div className="f-body text-xs mt-1" style={{ color: C.muted }}>
            {video
              ? `${(video.size / (1024 * 1024)).toFixed(2)} MB · Ready for preview & analysis`
              : "Supported: MP4, MOV, AVI, WebM, MKV"}
          </div>
        </div>

        {error && (
          <div
            className="mt-4 p-3 rounded-xl flex items-center gap-2 f-body text-xs"
            style={{ background: "rgba(225,29,72,0.12)", border: `1px solid ${C.pulse}`, color: C.pulse }}
          >
            <AlertTriangle size={16} className="flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {previewUrl && (
          <div className="mt-5 space-y-4">
            <div className="f-body text-xs font-medium" style={{ color: C.muted }}>
              Video Preview
            </div>
            <video
              controls
              src={previewUrl}
              className="w-full rounded-xl"
              style={{ maxHeight: 360, background: "#000", border: `1px solid ${C.border}` }}
            />
            <div className="flex flex-wrap gap-3">
              <button
                onClick={analyzeVideo}
                disabled={loading}
                className="flex-1 min-w-[180px] flex items-center justify-center gap-2 py-3 px-5 rounded-xl f-body text-sm font-semibold cursor-pointer transition disabled:opacity-60"
                style={{ background: `linear-gradient(135deg, ${C.cyan}, ${C.blue})`, color: "#04121A" }}
              >
                {loading ? <Loader2 size={16} className="animate-spin" /> : <Play size={16} />}
                {loading ? "Analyzing Video..." : "Analyze Video"}
              </button>
              <button
                onClick={resetForNewVideo}
                disabled={loading}
                className="py-3 px-4 rounded-xl f-body text-sm cursor-pointer"
                style={{ background: C.subtleBg, border: `1px solid ${C.border}`, color: C.muted }}
              >
                Clear
              </button>
            </div>
          </div>
        )}

        {loading && (
          <div className="mt-5 p-4 rounded-xl" style={{ background: C.subtleBg, border: `1px solid ${C.border}` }}>
            <div className="flex items-center justify-between text-xs f-mono mb-2">
              <span style={{ color: C.cyan }}>{stageText}</span>
              <span>{progress}%</span>
            </div>
            <div className="w-full h-2 rounded-full overflow-hidden" style={{ background: "rgba(128,128,128,0.2)" }}>
              <div
                className="h-full transition-all duration-300"
                style={{ width: `${progress}%`, background: `linear-gradient(90deg, ${C.cyan}, ${C.blue})` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Analysis Report */}
      {result && (
        <div className="space-y-5">
          <div style={cardStyle}>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 size={18} color={C.green} />
                  <h3 className="f-display font-semibold text-base">
                    Analysis Report: {result.filename}
                  </h3>
                </div>
                <p className="f-mono text-[11px] mt-1" style={{ color: C.muted }}>
                  Duration: {result.duration_sec}s · Frames: {result.total_frames}
                </p>
              </div>
              <span
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs f-mono font-medium"
                style={{ background: `${riskColor}1F`, color: riskColor }}
              >
                <ShieldAlert size={13} /> Injury Risk: {result.injury_risk}
              </span>
            </div>

            <p className="f-body text-sm mb-5" style={{ color: C.text }}>
              {result.summary}
            </p>

            {/* Score Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mb-6">
              {[
                { label: "Overall", val: result.overall_score, color: C.cyan },
                { label: "Posture", val: result.posture_score, color: C.green },
                { label: "Balance", val: result.balance_score, color: C.blue },
                { label: "Consistency", val: result.consistency_score, color: C.amber },
                { label: "Movement", val: result.movement_quality, color: C.pulse },
              ].map((s) => (
                <div
                  key={s.label}
                  className="p-3 rounded-xl text-center"
                  style={{ background: C.subtleBg, border: `1px solid ${C.border}` }}
                >
                  <div className="f-mono text-2xl font-bold" style={{ color: s.color }}>
                    {Math.round(s.val)}
                  </div>
                  <div className="f-body text-[11px] mt-0.5" style={{ color: C.muted }}>
                    {s.label} / 100
                  </div>
                </div>
              ))}
            </div>

            {/* Charts */}
            <div className="grid md:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl" style={{ background: C.subtleBg, border: `1px solid ${C.border}` }}>
                <div className="f-display font-semibold text-xs mb-3">Biomechanical Score Breakdown</div>
                <ResponsiveContainer width="100%" height={190}>
                  <BarChart data={scoreChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke={C.border} vertical={false} />
                    <XAxis dataKey="metric" stroke={C.muted2} fontSize={11} />
                    <YAxis domain={[0, 100]} stroke={C.muted2} fontSize={11} />
                    <Tooltip contentStyle={{ background: C.panel2, border: `1px solid ${C.border}`, borderRadius: 8, fontSize: 12, color: C.text }} />
                    <Bar dataKey="score" fill={C.cyan} radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="p-4 rounded-xl" style={{ background: C.subtleBg, border: `1px solid ${C.border}` }}>
                <div className="f-display font-semibold text-xs mb-3">Frame-by-Frame Motion, Symmetry &amp; Stability</div>
                <ResponsiveContainer width="100%" height={190}>
                  <LineChart data={result.frame_metrics || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke={C.border} vertical={false} />
                    <XAxis dataKey="time_sec" stroke={C.muted2} fontSize={10} unit="s" />
                    <YAxis stroke={C.muted2} fontSize={10} />
                    <Tooltip contentStyle={{ background: C.panel2, border: `1px solid ${C.border}`, borderRadius: 8, fontSize: 12, color: C.text }} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Line type="monotone" dataKey="symmetry" name="Symmetry %" stroke={C.cyan} strokeWidth={2} dot={false} />
                    <Line type="monotone" dataKey="stability" name="Stability %" stroke={C.green} strokeWidth={2} dot={false} />
                    <Line type="monotone" dataKey="motion_energy" name="Motion" stroke={C.pulse} strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Observations & Suggestions */}
            <div className="grid md:grid-cols-2 gap-4 mt-5">
              <div className="p-4 rounded-xl" style={{ background: C.subtleBg, border: `1px solid ${C.border}` }}>
                <div className="f-display font-semibold text-xs mb-2 flex items-center gap-1.5" style={{ color: C.cyan }}>
                  <Activity size={14} /> Measured Observations
                </div>
                <ul className="space-y-2 f-body text-xs" style={{ color: C.text }}>
                  {(result.observations || []).map((obs, idx) => (
                    <li key={idx} className="leading-relaxed">• {obs}</li>
                  ))}
                </ul>
              </div>
              <div className="p-4 rounded-xl" style={{ background: C.subtleBg, border: `1px solid ${C.border}` }}>
                <div className="f-display font-semibold text-xs mb-2 flex items-center gap-1.5" style={{ color: C.green }}>
                  <CheckCircle2 size={14} /> Coaching Improvements
                </div>
                <ul className="space-y-2 f-body text-xs" style={{ color: C.text }}>
                  {(result.suggestions || []).map((sug, idx) => (
                    <li key={idx} className="leading-relaxed">• {sug}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap gap-3">
              <button
                onClick={() => window.open(`${API_BASE}/api/report`, "_blank")}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl f-body text-xs font-semibold cursor-pointer"
                style={{ background: C.green, color: "#04121A" }}
              >
                <Download size={14} /> Download PDF Report
              </button>
              <button
                onClick={resetForNewVideo}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl f-body text-xs font-medium cursor-pointer"
                style={{ background: C.subtleBg, border: `1px solid ${C.border}`, color: C.text }}
              >
                <RotateCcw size={14} /> Analyze Another Video
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Video Analysis History */}
      <div style={cardStyle}>
        <div className="flex items-center justify-between mb-3">
          <h3 className="f-display font-semibold text-sm flex items-center gap-2">
            <HistoryIcon size={16} color={C.cyan} /> Previous Video Analyses
          </h3>
          <button
            onClick={fetchHistory}
            className="f-body text-xs cursor-pointer"
            style={{ color: C.cyan }}
          >
            {loadingHistory ? "Refreshing..." : "Refresh"}
          </button>
        </div>

        {history.length === 0 ? (
          <p className="f-body text-xs" style={{ color: C.muted }}>
            No previous video analyses saved yet. Upload a video above to create your first biomechanical report.
          </p>
        ) : (
          <div className="space-y-2">
            {history.map((item) => (
              <button
                key={item.id}
                onClick={() => setResult(item)}
                className="w-full text-left p-3 rounded-xl flex flex-wrap items-center justify-between gap-3 cursor-pointer transition hover:opacity-90"
                style={{
                  background: result?.id === item.id ? "rgba(34,211,238,0.10)" : C.subtleBg,
                  border: `1px solid ${result?.id === item.id ? C.borderBright : C.border}`,
                }}
              >
                <div>
                  <div className="f-body text-sm font-medium">{item.filename}</div>
                  <div className="f-mono text-[11px] flex items-center gap-2 mt-0.5" style={{ color: C.muted }}>
                    <Clock size={11} />
                    {item.timestamp ? new Date(item.timestamp).toLocaleString() : "Recent"} · {item.duration_sec}s
                  </div>
                </div>
                <div className="flex items-center gap-3 f-mono text-xs">
                  <span style={{ color: C.cyan }}>Overall: {Math.round(item.overall_score)}/100</span>
                  <span style={{ color: C.muted }}>Posture: {Math.round(item.posture_score)}</span>
                  <span style={{ color: item.injury_risk === "High" ? C.pulse : item.injury_risk === "Moderate" ? C.amber : C.green }}>
                    {item.injury_risk} Risk
                  </span>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
