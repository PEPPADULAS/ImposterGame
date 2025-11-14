const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const { GameManager } = require('./server/gameManager');
const { wordsDatabase } = require('./server/wordsDatabase');

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100 // limit each IP to 100 requests per windowMs
});
app.use('/api/', limiter);

const gameManager = new GameManager(io);

// REST API endpoints
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.get('/api/categories', (req, res) => {
  const categories = Object.keys(wordsDatabase);
  res.json({ categories });
});

app.get('/api/words/:category', (req, res) => {
  const category = req.params.category;
  const words = wordsDatabase[category] || [];
  res.json({ words });
});

// Socket.IO connection handling
io.on('connection', (socket) => {
  console.log('Player connected:', socket.id);

  socket.on('create-room', (data) => {
    console.log('create-room event received:', data);
    try {
      gameManager.createRoom(socket, data);
    } catch (error) {
      console.error('Error in create-room:', error);
      socket.emit('error', { message: 'Failed to create room' });
    }
  });

  socket.on('join-room', (data) => {
    gameManager.joinRoom(socket, data);
  });

  socket.on('start-game', (data) => {
    gameManager.startGame(socket, data);
  });

  socket.on('cast-vote', (data) => {
    gameManager.castVote(socket, data);
  });

  socket.on('request-rematch', (data) => {
    gameManager.requestRematch(socket, data);
  });

  socket.on('disconnect', () => {
    gameManager.handleDisconnect(socket);
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
