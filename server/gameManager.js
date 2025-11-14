const { wordsDatabase } = require('./wordsDatabase');

class GameManager {
  constructor(io) {
    this.io = io;
    this.rooms = new Map(); // roomCode -> Room
    this.playerSockets = new Map(); // socketId -> {roomCode, playerId}
    this.history = [];
  }

  createRoom(socket, data) {
    const { playerName, categories, imposterCount, timeLimit } = data;
    
    if (!this.validatePlayerName(playerName)) {
      socket.emit('error', { message: 'Invalid player name' });
      return;
    }

    const roomCode = this.generateRoomCode();
    const room = {
      code: roomCode,
      hostId: socket.id,
      players: new Map(),
      categories: categories || [],
      imposterCount: imposterCount || 1,
      timeLimit: timeLimit || 300, // 5 minutes default
      status: 'waiting', // waiting, playing, voting, finished
      gameData: null,
      votes: new Map(),
      createdAt: Date.now()
    };

    const player = {
      id: socket.id,
      name: this.sanitizeInput(playerName),
      role: null,
      word: null,
      isHost: true,
      hasVoted: false,
      voteTarget: null
    };

    room.players.set(socket.id, player);
    this.rooms.set(roomCode, room);
    this.playerSockets.set(socket.id, { roomCode, playerId: socket.id });

    socket.join(roomCode);
    socket.emit('room-created', { roomCode, player });
    this.broadcastRoomUpdate(roomCode);
  }

  joinRoom(socket, data) {
    const { roomCode, playerName } = data;

    if (!this.validatePlayerName(playerName)) {
      socket.emit('error', { message: 'Invalid player name' });
      return;
    }

    const room = this.rooms.get(roomCode);
    if (!room) {
      socket.emit('error', { message: 'Room not found' });
      return;
    }

    if (room.status !== 'waiting') {
      socket.emit('error', { message: 'Game already in progress' });
      return;
    }

    if (room.players.size >= 12) {
      socket.emit('error', { message: 'Room is full (max 12 players)' });
      return;
    }

    // Check for duplicate names in room
    const nameExists = Array.from(room.players.values()).some(p => 
      p.name.toLowerCase() === playerName.toLowerCase()
    );
    if (nameExists) {
      socket.emit('error', { message: 'Name already taken in this room' });
      return;
    }

    const player = {
      id: socket.id,
      name: this.sanitizeInput(playerName),
      role: null,
      word: null,
      isHost: false,
      hasVoted: false,
      voteTarget: null
    };

    room.players.set(socket.id, player);
    this.playerSockets.set(socket.id, { roomCode, playerId: socket.id });

    socket.join(roomCode);
    socket.emit('room-joined', { roomCode, player });
    this.broadcastRoomUpdate(roomCode);
  }

  startGame(socket, data) {
    const { roomCode } = data;
    const room = this.rooms.get(roomCode);

    if (!room) {
      socket.emit('error', { message: 'Room not found' });
      return;
    }

    if (socket.id !== room.hostId) {
      socket.emit('error', { message: 'Only host can start the game' });
      return;
    }

    if (room.players.size < 3) {
      socket.emit('error', { message: 'Need at least 3 players' });
      return;
    }

    if (room.status !== 'waiting') {
      socket.emit('error', { message: 'Game already started' });
      return;
    }

    // Select category and words
    const selectedCategory = this.selectCategory(room.categories);
    const { crewWord, imposterWord } = this.selectWords(selectedCategory);

    // Assign roles
    const playerArray = Array.from(room.players.values());
    const imposterIds = this.selectImposters(playerArray.length, room.imposterCount);
    
    playerArray.forEach((player, index) => {
      if (imposterIds.includes(index)) {
        player.role = 'imposter';
        player.word = imposterWord;
      } else {
        player.role = 'crewmate';
        player.word = crewWord;
      }
    });

    room.status = 'playing';
    room.gameData = {
      category: selectedCategory,
      crewWord,
      imposterWord,
      startTime: Date.now(),
      endTime: Date.now() + (room.timeLimit * 1000)
    };

    // Send private cards to each player
    playerArray.forEach(player => {
      const playerSocket = this.getSocketById(player.id);
      if (playerSocket) {
        playerSocket.emit('card-revealed', {
          role: player.role,
          word: player.word,
          category: selectedCategory
        });
      }
    });

    // Start timer
    this.startTimer(roomCode, room.timeLimit);

    // Broadcast game started
    this.io.to(roomCode).emit('game-started', {
      category: selectedCategory,
      timeLimit: room.timeLimit,
      playerCount: playerArray.length
    });

    this.broadcastRoomUpdate(roomCode);
  }

  castVote(socket, data) {
    const { roomCode, targetPlayerId } = data;
    const room = this.rooms.get(roomCode);

    if (!room) {
      socket.emit('error', { message: 'Room not found' });
      return;
    }

    if (room.status !== 'playing') {
      socket.emit('error', { message: 'Voting not available now' });
      return;
    }

    const voter = room.players.get(socket.id);
    if (!voter) {
      socket.emit('error', { message: 'Player not in room' });
      return;
    }

    if (voter.hasVoted) {
      socket.emit('error', { message: 'Already voted' });
      return;
    }

    if (targetPlayerId && !room.players.has(targetPlayerId)) {
      socket.emit('error', { message: 'Invalid target player' });
      return;
    }

    voter.hasVoted = true;
    voter.voteTarget = targetPlayerId || null;

    if (!room.votes.has(targetPlayerId)) {
      room.votes.set(targetPlayerId, 0);
    }
    room.votes.set(targetPlayerId, room.votes.get(targetPlayerId) + 1);

    this.io.to(roomCode).emit('vote-cast', {
      voterId: socket.id,
      voterName: voter.name
    });

    // Check if all players voted
    const allVoted = Array.from(room.players.values()).every(p => p.hasVoted);
    if (allVoted) {
      this.endGame(roomCode);
    }
  }

  endGame(roomCode) {
    const room = this.rooms.get(roomCode);
    if (!room || room.status === 'finished') return;

    room.status = 'finished';

    // Calculate results
    const votes = Array.from(room.votes.entries())
      .map(([targetId, count]) => ({
        targetId,
        targetName: targetId ? room.players.get(targetId)?.name : 'Skip',
        count
      }))
      .sort((a, b) => b.count - a.count);

    const mostVoted = votes[0];
    const ejectedPlayer = mostVoted.targetId ? room.players.get(mostVoted.targetId) : null;
    
    let winner = 'crewmate';
    if (ejectedPlayer && ejectedPlayer.role === 'imposter') {
      winner = 'crewmate';
    } else if (ejectedPlayer && ejectedPlayer.role === 'crewmate') {
      winner = 'imposter';
    } else {
      // No one voted or skip - check if imposters win by default
      const remainingImposters = Array.from(room.players.values())
        .filter(p => p.role === 'imposter' && p.id !== ejectedPlayer?.id).length;
      const remainingCrew = Array.from(room.players.values())
        .filter(p => p.role === 'crewmate' && p.id !== ejectedPlayer?.id).length;
      
      if (remainingImposters >= remainingCrew) {
        winner = 'imposter';
      }
    }

    const results = {
      winner,
      votes,
      ejectedPlayer: ejectedPlayer ? {
        id: ejectedPlayer.id,
        name: ejectedPlayer.name,
        role: ejectedPlayer.role
      } : null,
      allPlayers: Array.from(room.players.values()).map(p => ({
        id: p.id,
        name: p.name,
        role: p.role,
        word: p.word
      })),
      gameData: room.gameData
    };

    // Save to history
    this.history.push({
      roomCode,
      timestamp: Date.now(),
      ...results
    });

    // Broadcast results
    this.io.to(roomCode).emit('game-ended', results);
    this.broadcastRoomUpdate(roomCode);
  }

  requestRematch(socket, data) {
    const { roomCode } = data;
    const room = this.rooms.get(roomCode);

    if (!room) {
      socket.emit('error', { message: 'Room not found' });
      return;
    }

    if (socket.id !== room.hostId) {
      socket.emit('error', { message: 'Only host can start rematch' });
      return;
    }

    // Reset room for rematch
    room.status = 'waiting';
    room.gameData = null;
    room.votes.clear();
    Array.from(room.players.values()).forEach(player => {
      player.role = null;
      player.word = null;
      player.hasVoted = false;
      player.voteTarget = null;
    });

    this.broadcastRoomUpdate(roomCode);
    this.io.to(roomCode).emit('rematch-ready');
  }

  startTimer(roomCode, duration) {
    const room = this.rooms.get(roomCode);
    if (!room) return;

    let timeLeft = duration;
    const interval = setInterval(() => {
      if (!this.rooms.has(roomCode)) {
        clearInterval(interval);
        return;
      }

      const currentRoom = this.rooms.get(roomCode);
      if (currentRoom.status !== 'playing') {
        clearInterval(interval);
        return;
      }

      timeLeft--;
      this.io.to(roomCode).emit('timer-update', { timeLeft });

      if (timeLeft <= 0) {
        clearInterval(interval);
        this.endGame(roomCode);
      }
    }, 1000);
  }

  handleDisconnect(socket) {
    const playerInfo = this.playerSockets.get(socket.id);
    if (!playerInfo) return;

    const { roomCode } = playerInfo;
    const room = this.rooms.get(roomCode);
    if (!room) return;

    room.players.delete(socket.id);
    this.playerSockets.delete(socket.id);

    // If host left, assign new host or close room
    if (room.hostId === socket.id) {
      if (room.players.size > 0) {
        const newHost = Array.from(room.players.values())[0];
        room.hostId = newHost.id;
        newHost.isHost = true;
        this.io.to(roomCode).emit('host-changed', { newHostId: newHost.id });
      } else {
        this.rooms.delete(roomCode);
        return;
      }
    }

    this.broadcastRoomUpdate(roomCode);
  }

  selectCategory(selectedCategories) {
    const availableCategories = selectedCategories.length > 0 
      ? selectedCategories 
      : Object.keys(wordsDatabase);
    
    const randomIndex = Math.floor(Math.random() * availableCategories.length);
    return availableCategories[randomIndex];
  }

  selectWords(category) {
    const words = wordsDatabase[category];
    if (!words || words.length < 2) {
      // Fallback
      return { crewWord: 'Unknown', imposterWord: 'Mystery' };
    }

    const crewWordIndex = Math.floor(Math.random() * words.length);
    const crewWord = words[crewWordIndex];

    // Select imposter word - different but related
    let imposterWordIndex;
    do {
      imposterWordIndex = Math.floor(Math.random() * words.length);
    } while (imposterWordIndex === crewWordIndex);

    const imposterWord = words[imposterWordIndex];

    return { crewWord, imposterWord };
  }

  selectImposters(totalPlayers, imposterCount) {
    const count = Math.min(imposterCount, Math.floor(totalPlayers / 2));
    const indices = [];
    while (indices.length < count) {
      const index = Math.floor(Math.random() * totalPlayers);
      if (!indices.includes(index)) {
        indices.push(index);
      }
    }
    return indices;
  }

  broadcastRoomUpdate(roomCode) {
    const room = this.rooms.get(roomCode);
    if (!room) return;

    const players = Array.from(room.players.values()).map(p => ({
      id: p.id,
      name: p.name,
      isHost: p.isHost,
      hasVoted: p.hasVoted
    }));

    this.io.to(roomCode).emit('room-updated', {
      players,
      status: room.status,
      roomCode: room.code,
      categories: room.categories,
      imposterCount: room.imposterCount,
      timeLimit: room.timeLimit
    });
  }

  getSocketById(socketId) {
    return this.io.sockets.sockets.get(socketId);
  }

  generateRoomCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
    return code;
  }

  validatePlayerName(name) {
    if (!name || typeof name !== 'string') return false;
    const trimmed = name.trim();
    return trimmed.length >= 1 && trimmed.length <= 20;
  }

  sanitizeInput(input) {
    if (typeof input !== 'string') return '';
    return input.trim().slice(0, 100);
  }
}

module.exports = { GameManager };

