import "dotenv/config";
import express from "express";
import fetch from "node-fetch";
import cors from "cors";
import { createServer } from "http";
import { Server } from "socket.io";

const app = express();
app.use(cors());
app.use(express.json());

// 🔑 Create HTTP server
const httpServer = createServer(app);

// 🔑 Attach Socket.IO
const io = new Server(httpServer, {
  cors: {
    origin: "*",
  },
});

// ---- Session store ----
const sessions = {}; // call_id -> { phase, socketId }

// ---- Socket.IO ----
io.on("connection", (socket) => {
  console.log("🔌 Socket connected:", socket.id);

  socket.on("REGISTER_CALL", ({ call_id }) => {
    if (!sessions[call_id]) {
      sessions[call_id] = { phase: "SUPPORT", socketId: socket.id };
    } else {
      sessions[call_id].socketId = socket.id;
    }

    console.log("🔗 Socket registered for", call_id);

    // 🔥 APPLY PHASE IF ALREADY SET
    if (sessions[call_id].phase === "APPOINTMENT") {
      socket.emit("PHASE_CHANGE", { phase: "APPOINTMENT" });
      console.log("🚀 Late socket received PHASE_CHANGE");
    }
  });



  socket.on("disconnect", () => {
    console.log("❌ Socket disconnected:", socket.id);
  });
});

// ---- REST APIs ----
app.post("/create-web-call", async (req, res) => {
  try {
    const response = await fetch(
      "https://api.retellai.com/v2/create-web-call",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.RETELL_SECRET_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          agent_id: process.env.RETELL_AGENT_ID,
          retell_llm_dynamic_variables: {
            phase: "SUPPORT",
          },
        }),
      }
    );

    const data = await response.json();

    res.json({
      access_token: data.access_token,
      call_id: data.call_id,
    });
  } catch (err) {
    res.status(500).json({ error: "Failed to create web call" });
  }
});

app.post("/submit-appointment", async (req, res) => {
  const { call_id, form } = req.body;

  if (!call_id || !form) {
    return res.status(400).json({ error: "Missing data" });
  }

  console.log("✅ Appointment submitted:", form);

  // Update session phase
  if (!sessions[call_id]) {
    sessions[call_id] = { phase: "CONFIRMATION", socketId: null };
  } else {
    sessions[call_id].phase = "CONFIRMATION";
  }

  // Update Retell dynamic variable
await fetch(`https://api.retellai.com/v2/calls/${call_id}`, {
  method: "PATCH",
  headers: {
    Authorization: `Bearer ${process.env.RETELL_SECRET_KEY}`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    retell_llm_dynamic_variables: {
      phase: "CONFIRMATION",
      just_confirmed: "true",
    },
  }),
});

  // Notify frontend
  const socketId = sessions[call_id].socketId;
  if (socketId) {
    io.to(socketId).emit("PHASE_CHANGE", {
      phase: "CONFIRMATION",
      form,
    });
  }

  res.json({ success: true });
});


app.post("/start-appointment", async (req, res) => {
  console.log("🔥 START APPOINTMENT CALLED");

  const call_id = req.body.call?.call_id;
  if (!call_id) return res.status(400).json({ error: "Missing call_id" });

  // Create session if not exists
  if (!sessions[call_id]) {
    sessions[call_id] = {
      phase: "APPOINTMENT",
      socketId: null,
    };
    console.log("⏳ Session created, waiting for socket");
  } else {
    sessions[call_id].phase = "APPOINTMENT";
  }

  // Update Retell LLM phase
  await fetch(`https://api.retellai.com/v2/calls/${call_id}`, {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${process.env.RETELL_SECRET_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      retell_llm_dynamic_variables: { phase: "APPOINTMENT" },
    }),
  });

  // Emit ONLY if socket already connected
  const socketId = sessions[call_id].socketId;
  if (socketId) {
    io.to(socketId).emit("PHASE_CHANGE", { phase: "APPOINTMENT" });
    console.log("✅ PHASE_CHANGE emitted immediately");
  } else {
    console.log("⏳ Socket not connected yet");
  }

  res.json({ success: true });
});


// 🔑 IMPORTANT: listen on httpServer, NOT app
httpServer.listen(3000, () => {
  console.log("Backend + Socket.IO running on http://localhost:3000");
});
