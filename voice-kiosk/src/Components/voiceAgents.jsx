import { useEffect, useRef, useState } from "react";
import { RetellWebClient } from "retell-client-js-sdk";
import { io } from "socket.io-client";

export default function VoiceAgent() {
  const retellRef = useRef(null);
  const socketRef = useRef(null);

  const [isCallActive, setIsCallActive] = useState(false);
  const [isAgentTalking, setIsAgentTalking] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [phase, setPhase] = useState("SUPPORT");

  // 🔌 WebSocket
  useEffect(() => {
    socketRef.current = io("http://localhost:3000");

    socketRef.current.on("PHASE_CHANGE", ({ phase }) => {
      setPhase(phase);
    });

    return () => socketRef.current.disconnect();
  }, []);

  // 🎙 Retell
  useEffect(() => {
    retellRef.current = new RetellWebClient();
    const retell = retellRef.current;

    retell.on("call_started", () => setIsCallActive(true));
    retell.on("call_ended", () => {
      setIsCallActive(false);
      setIsAgentTalking(false);
    });

    retell.on("agent_start_talking", () => setIsAgentTalking(true));
    retell.on("agent_stop_talking", () => setIsAgentTalking(false));

    retell.on("update", (update) => {
      if (update?.transcript) {
        setTranscript(update.transcript.join(" "));
      }
    });

    return () => retell.stopCall();
  }, []);

  const startCall = async () => {
    const res = await fetch("http://localhost:3000/create-web-call", {
      method: "POST",
    });
    const data = await res.json();

    socketRef.current.emit("REGISTER_CALL", {
      call_id: data.call_id,
    });

    await retellRef.current.startCall({
      accessToken: data.access_token,
      sampleRate: 24000,
    });
  };

  return (
    <div style={page}>
      {/* Header */}
      <div style={header}>
        <div style={logo}>EyeCare Hospital</div>
      </div>

      {/* Main Content */}
      <div style={content}>
        {/* Left: Voice Assistant */}
        <div style={leftPanel}>
          <div
            style={{
              ...orb,
              backgroundColor: isAgentTalking ? "#60a5fa" : "#2563eb",
              transform: isAgentTalking ? "scale(1.1)" : "scale(1)",
            }}
          />

          <p style={statusText}>
            {isAgentTalking
              ? "Assistant speaking…"
              : isCallActive
              ? "Listening…"
              : "Tap to start"}
          </p>

          <button
            onClick={startCall}
            disabled={isCallActive}
            style={{
              ...startButton,
              opacity: isCallActive ? 0.5 : 1,
            }}
          >
            {isCallActive ? "In Progress" : "Start"}
          </button>
        </div>

        {/* Right: Appointment Form */}
        {phase === "APPOINTMENT" && (
          <div style={formCard}>
            <h3 style={formTitle}>Appointment Details</h3>

            <FormField label="Full Name" />
            <FormField label="Age" type="number" />
            <FormField label="Gender" />
            <FormField label="Phone Number" />
            <FormField label="Reason for Visit" />

            <button style={submitButton}>Submit</button>
          </div>
        )}
      </div>

      {/* Footer Transcript */}
      {transcript && <div style={transcriptBar}>{transcript}</div>}
    </div>
  );
}

/* ---------- Components ---------- */

function FormField({ label, type = "text" }) {
  return (
    <div style={{ marginBottom: 14 }}>
      <label style={labelStyle}>{label}</label>
      <input type={type} style={input} />
    </div>
  );
}

/* ---------- Styles ---------- */

const page = {
  height: "100vh",
  background: "#f8fafc",
  fontFamily: "system-ui, sans-serif",
  display: "flex",
  flexDirection: "column",
};

const header = {
  height: 60,
  background: "white",
  borderBottom: "1px solid #e5e7eb",
  display: "flex",
  alignItems: "center",
  padding: "0 24px",
};

const logo = {
  fontSize: 18,
  fontWeight: 600,
  color: "#1e3a8a",
};

const content = {
  flex: 1,
  display: "flex",
  padding: 32,
  gap: 40,
};

const leftPanel = {
  width: 300,
  background: "white",
  borderRadius: 12,
  border: "1px solid #e5e7eb",
  padding: 24,
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
};

const orb = {
  width: 96,
  height: 96,
  borderRadius: "50%",
  transition: "transform 0.3s ease, background-color 0.3s ease",
};

const statusText = {
  marginTop: 16,
  fontSize: 14,
  color: "#475569",
};

const startButton = {
  marginTop: 20,
  padding: "10px 20px",
  borderRadius: 8,
  border: "none",
  background: "#2563eb",
  color: "white",
  fontSize: 14,
  cursor: "pointer",
};

const formCard = {
  flex: 1,
  background: "white",
  borderRadius: 12,
  border: "1px solid #e5e7eb",
  padding: 24,
  maxWidth: 480,
};

const formTitle = {
  marginBottom: 20,
  fontSize: 18,
  color: "#1e293b",
};

const labelStyle = {
  display: "block",
  fontSize: 13,
  marginBottom: 4,
  color: "#475569",
};

const input = {
  width: "100%",
  padding: 10,
  borderRadius: 6,
  border: "1px solid #cbd5f5",
};

const submitButton = {
  marginTop: 20,
  width: "100%",
  padding: 12,
  background: "#2563eb",
  color: "white",
  border: "none",
  borderRadius: 8,
  fontSize: 15,
  cursor: "pointer",
};

const transcriptBar = {
  padding: "10px 16px",
  background: "#e5e7eb",
  fontSize: 13,
  color: "#334155",
};
