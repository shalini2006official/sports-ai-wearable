import { useState } from "react";
import { X, Save, User, Sun, Moon, Bell, Sliders } from "lucide-react";

const CONDITIONS = [
  { key: "normal", label: "Normal Activity" },
  { key: "intense", label: "Intense Activity" },
  { key: "high_fatigue", label: "High Fatigue" },
  { key: "recovery", label: "Recovery" },
];

export default function SettingsModal({
  open,
  onClose,
  theme: C,
  dark,
  setDark,
  settings,
  onSaveSettings,
  condition,
  onChangeCondition,
}) {
  const [form, setForm] = useState(settings);
  const [localDark, setLocalDark] = useState(dark);
  const [localCond, setLocalCond] = useState(condition);

  if (!open) return null;

  const handleSave = () => {
    setDark(localDark);
    onSaveSettings(form);
    if (localCond !== condition) {
      onChangeCondition(localCond);
    }
    onClose();
  };

  const inputStyle = {
    background: C.subtleBg,
    border: `1px solid ${C.border}`,
    color: C.text,
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(0,0,0,0.6)", backdropFilter: "blur(6px)" }}
    >
      <div
        className="w-full max-w-lg rounded-2xl p-6 space-y-5 max-h-[90vh] overflow-y-auto"
        style={{ background: C.panel, border: `1px solid ${C.border}`, color: C.text }}
      >
        <div className="flex items-center justify-between">
          <h2 className="f-display font-semibold text-lg flex items-center gap-2">
            <Sliders size={18} color={C.cyan} /> Application Settings
          </h2>
          <button onClick={onClose} className="p-1.5 rounded-lg cursor-pointer" style={{ color: C.muted }}>
            <X size={18} />
          </button>
        </div>

        {/* Profile */}
        <div className="space-y-3">
          <div className="f-display text-xs font-semibold uppercase tracking-wider flex items-center gap-1.5" style={{ color: C.cyan }}>
            <User size={13} /> Profile Details
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="f-body text-xs" style={{ color: C.muted }}>Athlete / Coach Name</label>
              <input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="mt-1 w-full px-3 py-2 rounded-lg f-body text-sm outline-none"
                style={inputStyle}
              />
            </div>
            <div>
              <label className="f-body text-xs" style={{ color: C.muted }}>Sport / Focus</label>
              <input
                value={form.sport}
                onChange={(e) => setForm({ ...form, sport: e.target.value })}
                className="mt-1 w-full px-3 py-2 rounded-lg f-body text-sm outline-none"
                style={inputStyle}
              />
            </div>
            <div>
              <label className="f-body text-xs" style={{ color: C.muted }}>Max Heart Rate (BPM)</label>
              <input
                type="number"
                min={140}
                max={220}
                value={form.maxHr}
                onChange={(e) => setForm({ ...form, maxHr: Number(e.target.value) || 190 })}
                className="mt-1 w-full px-3 py-2 rounded-lg f-mono text-sm outline-none"
                style={inputStyle}
              />
            </div>
            <div>
              <label className="f-body text-xs" style={{ color: C.muted }}>Fatigue Alert Threshold (%)</label>
              <input
                type="number"
                min={40}
                max={95}
                value={form.fatigueThreshold}
                onChange={(e) => setForm({ ...form, fatigueThreshold: Number(e.target.value) || 70 })}
                className="mt-1 w-full px-3 py-2 rounded-lg f-mono text-sm outline-none"
                style={inputStyle}
              />
            </div>
          </div>
        </div>

        {/* Theme */}
        <div className="space-y-2">
          <div className="f-display text-xs font-semibold uppercase tracking-wider flex items-center gap-1.5" style={{ color: C.cyan }}>
            {localDark ? <Moon size={13} /> : <Sun size={13} />} Appearance Theme
          </div>
          <div className="grid grid-cols-2 gap-2">
            {[
              { id: true, label: "Dark Mode", Icon: Moon },
              { id: false, label: "Light Mode", Icon: Sun },
            ].map((opt) => (
              <button
                key={String(opt.id)}
                type="button"
                onClick={() => setLocalDark(opt.id)}
                className="flex items-center justify-center gap-2 py-2.5 rounded-xl f-body text-xs font-medium cursor-pointer"
                style={{
                  background: localDark === opt.id ? "rgba(34,211,238,0.15)" : C.subtleBg,
                  border: `1px solid ${localDark === opt.id ? C.cyan : C.border}`,
                  color: localDark === opt.id ? C.cyan : C.muted,
                }}
              >
                <opt.Icon size={14} /> {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Notifications */}
        <div className="space-y-2">
          <div className="f-display text-xs font-semibold uppercase tracking-wider flex items-center gap-1.5" style={{ color: C.cyan }}>
            <Bell size={13} /> Notification Preferences
          </div>
          <label className="flex items-center justify-between p-3 rounded-xl cursor-pointer" style={{ background: C.subtleBg, border: `1px solid ${C.border}` }}>
            <span className="f-body text-xs">Enable Vitals &amp; Fatigue Alerts</span>
            <input
              type="checkbox"
              checked={form.alertsEnabled}
              onChange={(e) => setForm({ ...form, alertsEnabled: e.target.checked })}
            />
          </label>
          <label className="flex items-center justify-between p-3 rounded-xl cursor-pointer" style={{ background: C.subtleBg, border: `1px solid ${C.border}` }}>
            <span className="f-body text-xs">Notify on Completed Video &amp; AI Updates</span>
            <input
              type="checkbox"
              checked={form.coachNotifsEnabled}
              onChange={(e) => setForm({ ...form, coachNotifsEnabled: e.target.checked })}
            />
          </label>
        </div>

        {/* Athlete Simulation Profile */}
        <div className="space-y-2">
          <div className="f-display text-xs font-semibold uppercase tracking-wider" style={{ color: C.cyan }}>
            Athlete Simulation Profile
          </div>
          <div className="grid grid-cols-2 gap-2">
            {CONDITIONS.map((c) => (
              <button
                key={c.key}
                type="button"
                onClick={() => setLocalCond(c.key)}
                className="py-2 px-3 rounded-xl f-body text-xs font-medium cursor-pointer text-left"
                style={{
                  background: localCond === c.key ? "rgba(34,211,238,0.15)" : C.subtleBg,
                  border: `1px solid ${localCond === c.key ? C.cyan : C.border}`,
                  color: localCond === c.key ? C.cyan : C.muted,
                }}
              >
                {c.label}
              </button>
            ))}
          </div>
          <label className="flex items-center justify-between p-3 rounded-xl cursor-pointer mt-2" style={{ background: C.subtleBg, border: `1px solid ${C.border}` }}>
            <span className="f-body text-xs">Live Periodic Data Updates (every 2s)</span>
            <input
              type="checkbox"
              checked={form.liveUpdates}
              onChange={(e) => setForm({ ...form, liveUpdates: e.target.checked })}
            />
          </label>
        </div>

        <div className="flex justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl f-body text-xs cursor-pointer"
            style={{ background: C.subtleBg, border: `1px solid ${C.border}`, color: C.muted }}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="flex items-center gap-1.5 px-5 py-2 rounded-xl f-body text-xs font-semibold cursor-pointer"
            style={{ background: `linear-gradient(135deg, ${C.cyan}, ${C.blue})`, color: "#04121A" }}
          >
            <Save size={14} /> Save Settings
          </button>
        </div>
      </div>
    </div>
  );
}
