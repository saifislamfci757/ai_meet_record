// server.js
const http = require('http');
const express = require('express');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*"
  }
});

const rooms = {}; // roomId => [socketId...]

io.on('connection', socket => {
  console.log('socket connected:', socket.id);

  socket.on('join-room', ({ roomId, userId }) => {
    socket.join(roomId);
    rooms[roomId] = rooms[roomId] || [];
    rooms[roomId].push(socket.id);

    // inform others
    socket.to(roomId).emit('user-joined', { socketId: socket.id });

    // send current members to new user
    const others = rooms[roomId].filter(id => id !== socket.id);
    socket.emit('current-users', { others });
  });

  socket.on('signal', ({ to, from, data }) => {
    io.to(to).emit('signal', { from, data });
  });

  socket.on('disconnecting', () => {
    const joinedRooms = Array.from(socket.rooms).filter(r => r !== socket.id);
    joinedRooms.forEach(roomId => {
      rooms[roomId] = (rooms[roomId] || []).filter(id => id !== socket.id);
      socket.to(roomId).emit('user-left', { socketId: socket.id });
    });
  });

  socket.on('disconnect', () => {
    console.log('socket disconnected:', socket.id);
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Signaling server running on :${PORT}`));
