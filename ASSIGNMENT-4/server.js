require("dotenv").config();

const express = require("express");
const http = require("http");
const jwt = require("jsonwebtoken");
const { Server } = require("socket.io");
const path = require("path");
const { connectDB, closeDB } = require("./db");
const authRoutes = require("./routes/auth");
const notesRoutes = require("./routes/notes");
const { authenticateToken, allowRoles } = require("./middleware/auth");
const appEvents = require("./events");

const required = ["JWT_SECRET", "MONGODB_URI"];
for (const key of required) {
  if (!process.env[key]) {
    console.error(`Missing required environment variable: ${key}`);
    process.exit(1);
  }
}

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.json({ limit: "20kb" }));
app.use(express.urlencoded({ extended: false }));
app.use(express.static(path.join(__dirname, "public")));

app.get("/", (req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));
app.get("/api/health", (req, res) => res.json({ status: "ok" }));

app.use("/api/auth", authRoutes);
app.use("/api/notes", notesRoutes);

app.get("/api/profile", authenticateToken, (req, res) => {
  res.json({ message: "Protected profile", user: req.user });
});

// Demonstration RBAC route. Promote a test account to role "admin" in MongoDB to access it.
app.get("/api/admin", authenticateToken, allowRoles("admin"), (req, res) => {
  res.json({ message: "Welcome, administrator", user: req.user });
});

io.use((socket, next) => {
  try {
    const token = socket.handshake.auth && socket.handshake.auth.token;
    if (!token) return next(new Error("Authentication required"));
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    socket.user = { id: payload.userId, username: payload.username || "user" };
    next();
  } catch {
    next(new Error("Invalid or expired token"));
  }
});

io.on("connection", socket => {
  console.log(`User connected: ${socket.user.username} (${socket.user.id})`);
  socket.join("general");

  socket.emit("chat:system", { message: "Connected to general chat" });

  socket.on("chat:message", data => {
    if (!data || typeof data.message !== "string") return;
    const message = data.message.trim();
    if (!message || message.length > 500) return;

    const chatMessage = {
      username: socket.user.username,
      userId: socket.user.id,
      message,
      room: "general",
      sentAt: new Date().toISOString()
    };

    appEvents.emit("chat:message", { username: socket.user.username, room: "general" });
    io.to("general").emit("chat:message", chatMessage);
  });

  socket.on("disconnect", reason => {
    console.log(`User disconnected: ${socket.user.username} (${reason})`);
  });
});

async function start() {
  try {
    await connectDB();
    const port = Number(process.env.PORT || 5000);
    server.listen(port, () => console.log(`Server listening on http://localhost:${port}`));
  } catch (error) {
    console.error("Startup failed:", error);
    process.exit(1);
  }
}

async function shutdown() {
  console.log("Shutting down...");
  server.close(async () => {
    await closeDB();
    process.exit(0);
  });
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

start();
