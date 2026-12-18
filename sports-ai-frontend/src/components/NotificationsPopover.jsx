import { CheckCheck, AlertTriangle, Info, ShieldAlert, X } from "lucide-react";

export default function NotificationsPopover({
  open,
  onClose,
  theme: C,
  notifications,
  onMarkRead,
  onMarkAllRead,
}) {
  if (!open) return null;

  return (
    <div
      className="absolute right-0 top-12 w-80 sm:w-96 rounded-2xl p-4 z-40 shadow-2xl"
      style={{ background: C.panel, border: `1px solid ${C.border}`, color: C.text }}
    >
      <div className="flex items-center justify-between pb-3 mb-3" style={{ borderBottom: `1px solid ${C.border}` }}>
        <span className="f-display font-semibold text-sm">Notifications</span>
        <div className="flex items-center gap-2">
          {notifications.some((n) => !n.read) && (
            <button
              onClick={onMarkAllRead}
              className="flex items-center gap-1 f-body text-[11px] cursor-pointer"
              style={{ color: C.cyan }}
            >
              <CheckCheck size={13} /> Mark all read
            </button>
          )}
          <button onClick={onClose} className="p-1 rounded cursor-pointer" style={{ color: C.muted }}>
            <X size={14} />
          </button>
        </div>
      </div>

      {notifications.length === 0 ? (
        <div className="py-6 text-center f-body text-xs" style={{ color: C.muted }}>
          No notifications yet.
        </div>
      ) : (
        <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
          {notifications.map((n) => {
            const color =
              n.level === "critical" ? C.pulse : n.level === "warning" ? C.amber : C.cyan;
            const Icon =
              n.level === "critical" ? AlertTriangle : n.level === "warning" ? ShieldAlert : Info;
            return (
              <div
                key={n.id}
                onClick={() => onMarkRead(n.id)}
                className="p-3 rounded-xl cursor-pointer transition"
                style={{
                  background: n.read ? C.subtleBg : `${color}14`,
                  border: `1px solid ${n.read ? C.border : `${color}44`}`,
                  opacity: n.read ? 0.72 : 1,
                }}
              >
                <div className="flex items-start gap-2.5">
                  <Icon size={15} color={color} className="mt-0.5 flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="f-body text-xs font-semibold truncate">{n.title}</span>
                      {!n.read && (
                        <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: color }} />
                      )}
                    </div>
                    <p className="f-body text-[11px] mt-0.5 leading-relaxed" style={{ color: C.muted }}>
                      {n.message}
                    </p>
                    <span className="f-mono text-[10px]" style={{ color: C.muted2 }}>{n.time}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
