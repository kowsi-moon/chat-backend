import express from "express";
import http from "http";
import { Server } from "socket.io";
import mongoose from "mongoose";
import cors from "cors";

// -------------------
// App Setup
// -------------------
const app = express();
app.use(cors());

const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: "http://localhost:5173",
    methods: ["GET", "POST"],
  },
});

// -------------------
// MongoDB Connection
// -------------------
mongoose
  .connect("mongodb://127.0.0.1:27017/mydb")
  .then(() => console.log("✅ MongoDB Connected"))
  .catch((err) => console.log("❌ MongoDB Error:", err));

// -------------------
// Message Schema
// -------------------
const messageSchema = new mongoose.Schema({
  user: String,
  text: String,
  profilePic: String,
  room: String,
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

const Message = mongoose.model("Message", messageSchema);

// -------------------
// Socket.IO
// -------------------
io.on("connection", (socket) => {
  console.log("🟢 User connected:", socket.id);

  // 🔐 Join Private Room
  socket.on("join_room", (room) => {
    socket.join(room);
    console.log(`📦 User joined room: ${room}`);
  });

  // 💬 Send Message
  socket.on("send_message", async (data) => {
    try {
      console.log("💾 Saving message:", data);

      const newMessage = new Message({
        user: data.user,
        text: data.text,
        profilePic: data.profilePic || "",
        room: data.room || "",
      });

      await newMessage.save();

      // 🔥 If private room → send only to room
      if (data.room) {
        io.to(data.room).emit("receive_message", data);
      } else {
        // 🌍 Global chat
        io.emit("receive_message", data);
      }

    } catch (error) {
      console.log("❌ Save error:", error);
    }
  });

  // ⌨ Typing
  socket.on("typing", (data) => {
    if (data.room) {
      socket.to(data.room).emit("user_typing", data.user);
    } else {
      socket.broadcast.emit("user_typing", data.user);
    }
  });

  socket.on("stop_typing", (data) => {
    if (data.room) {
      socket.to(data.room).emit("user_stop_typing");
    } else {
      socket.broadcast.emit("user_stop_typing");
    }
  });

  // 🔴 Disconnect
  socket.on("disconnect", () => {
    console.log("🔴 User disconnected:", socket.id);
  });
});

// -------------------
// Start Server
// -------------------
server.listen(5000, () => {
  console.log("🚀 Server running on port 5000");
});
