
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static("public"));

const rooms = {};
const words = ["ใช่","ไม่","หรอ","หรือ","งง","ครับ","ค่ะ","โอเค","จริงๆ","แบบว่า"];

io.on("connection", socket => {

  socket.on("createRoom", data => {
    const roomId = Math.random().toString(36).substring(2,7).toUpperCase();
    rooms[roomId] = { host: socket.id, players: [] };
    join(socket, roomId, data);
    socket.emit("host");
  });

  socket.on("joinRoom", data => {
    if (!rooms[data.roomId]) {
      socket.emit("errorMsg","ไม่พบห้อง");
      return;
    }
    join(socket, data.roomId, data);
  });

  socket.on("startGame", () => {
    const room = rooms[socket.roomId];
    if (!room || room.host !== socket.id) return;

    const shuffled = [...words].sort(() => Math.random() - 0.5);
    room.players.forEach((p,i)=> p.word = shuffled[i % shuffled.length]);

    room.players.forEach(p => {
      io.to(p.id).emit("yourWord", p.word);
    });

    io.to(socket.roomId).emit("gameStart", {
      host: room.host,
      players: room.players.map(p => ({
        id: p.id,
        name: p.name,
        avatar: p.avatar
      }))
    });
  });

  socket.on("losePlayer", id => {
    const room = rooms[socket.roomId];
    if (!room || room.host !== socket.id) return;
    io.to(socket.roomId).emit("playerLost", id);
  });

  socket.on("disconnect", () => {
    const room = rooms[socket.roomId];
    if (!room) return;
    room.players = room.players.filter(p => p.id !== socket.id);
    io.to(socket.roomId).emit("roomUpdate", room.players);
  });
});

function join(socket, roomId, data) {
  socket.join(roomId);
  socket.roomId = roomId;
  rooms[roomId].players.push({
    id: socket.id,
    name: data.name,
    avatar: data.avatar,
    word: null
  });
  io.to(roomId).emit("roomUpdate", rooms[roomId].players);
}

server.listen(3000, () => console.log("Server running on :3000"));
