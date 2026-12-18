import { useEffect, useState } from "react";
import HistoryCard from "../components/HistoryCard";
import { API_BASE } from "../config";

function History() {
  const [sessions, setSessions] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch(`${API_BASE}/api/sessions`)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => setSessions(data))
      .catch((err) => setError(err.message || "Failed to load sessions"));
  }, []);

  return (
    <div style={{ padding: "20px" }}>
      <h1>Workout History</h1>
      {error && <p style={{ color: "#e11d48" }}>{error}</p>}
      {sessions.map((session) => (
        <HistoryCard key={session.id} session={session} />
      ))}
    </div>
  );
}

export default History;
