// Game State
let socket = null;
let currentScreen = 'main-menu';
let gameState = {
    mode: null, // 'online' or 'offline'
    roomCode: null,
    playerId: null,
    playerName: null,
    role: null,
    word: null,
    category: null,
    players: [],
    isHost: false,
    timeLeft: 0,
    timerInterval: null
};

// Offline Game State
let offlineState = {
    players: [],
    currentPlayerIndex: 0,
    categories: [],
    imposterCount: 1,
    gameData: null,
    votes: {},
    timerInterval: null
};

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    initializeEventListeners();
    loadCategories();
    loadOfflinePlayers();
});

// Event Listeners
function initializeEventListeners() {
    // Main Menu
    document.getElementById('btn-online').addEventListener('click', () => showScreen('online-setup'));
    document.getElementById('btn-offline').addEventListener('click', () => showScreen('offline-setup'));
    
    // Online Setup
    document.getElementById('back-from-online').addEventListener('click', () => showScreen('main-menu'));
    document.getElementById('btn-create-room').addEventListener('click', createRoom);
    document.getElementById('btn-join-room').addEventListener('click', joinRoom);
    
    // Tab switching
    document.querySelectorAll('.tab').forEach(tab => {
        tab.addEventListener('click', (e) => {
            const tabName = e.target.dataset.tab;
            switchTab(tabName);
        });
    });
    
    // Range inputs
    document.getElementById('imposter-count').addEventListener('input', (e) => {
        document.getElementById('imposter-count-display').textContent = e.target.value;
    });
    document.getElementById('time-limit').addEventListener('input', (e) => {
        document.getElementById('time-limit-display').textContent = e.target.value;
    });
    document.getElementById('offline-imposter-count').addEventListener('input', (e) => {
        document.getElementById('offline-imposter-count-display').textContent = e.target.value;
    });
    
    // Lobby
    document.getElementById('btn-copy-code').addEventListener('click', copyRoomCode);
    document.getElementById('btn-start-game').addEventListener('click', startGame);
    document.getElementById('btn-leave-room').addEventListener('click', leaveRoom);
    
    // Game
    document.getElementById('btn-skip-vote').addEventListener('click', () => castVote(null));
    
    // Results
    document.getElementById('btn-rematch').addEventListener('click', requestRematch);
    document.getElementById('btn-back-to-menu').addEventListener('click', () => {
        if (socket) socket.disconnect();
        resetGame();
        showScreen('main-menu');
    });
    
    // Offline Setup
    document.getElementById('back-from-offline').addEventListener('click', () => {
        showScreen('main-menu');
        setTimeout(() => loadOfflinePlayers(), 100);
    });
    document.getElementById('btn-start-offline').addEventListener('click', startOfflineGame);
    document.getElementById('btn-add-offline-player').addEventListener('click', addOfflinePlayer);
    document.getElementById('offline-player-name-input').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            addOfflinePlayer();
        }
    });
    
    // Load saved players when showing offline setup
    document.getElementById('btn-offline').addEventListener('click', () => {
        setTimeout(() => loadOfflinePlayers(), 100);
    });
    
    // Offline Game
    document.getElementById('btn-reveal-card').addEventListener('click', (e) => {
        e.stopPropagation();
        revealOfflineCard();
    });
    // Click on card to hide it after revealing
    document.getElementById('offline-card-element').addEventListener('click', (e) => {
        const cardContent = document.getElementById('offline-card-content');
        const nextBtn = document.getElementById('btn-next-player');
        const startBtn = document.getElementById('btn-start-discussion');
        
        // Only hide if card is revealed and not clicking on buttons
        if (cardContent && !cardContent.classList.contains('hidden') &&
            e.target !== nextBtn && e.target !== startBtn &&
            !nextBtn.contains(e.target) && !startBtn.contains(e.target)) {
            hideOfflineCard(e);
        }
    });
    document.getElementById('btn-next-player').addEventListener('click', nextOfflinePlayer);
    document.getElementById('btn-start-discussion').addEventListener('click', startOfflineDiscussion);
    document.getElementById('btn-start-voting-offline').addEventListener('click', startOfflineVoting);
    document.getElementById('btn-skip-vote-offline').addEventListener('click', () => castOfflineVote(null));
    document.getElementById('btn-play-again-offline').addEventListener('click', () => {
        resetOfflineGame();
        showScreen('offline-setup');
        setTimeout(() => loadOfflinePlayers(), 100);
    });
    document.getElementById('btn-back-to-menu-offline').addEventListener('click', () => {
        resetOfflineGame();
        showScreen('main-menu');
    });
}

// Screen Management
function showScreen(screenId) {
    document.querySelectorAll('.screen').forEach(screen => {
        screen.classList.remove('active');
    });
    document.getElementById(screenId).classList.add('active');
    currentScreen = screenId;
}

function switchTab(tabName) {
    document.querySelectorAll('.tab').forEach(tab => tab.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(content => content.classList.remove('active'));
    
    document.querySelector(`[data-tab="${tabName}"]`).classList.add('active');
    document.getElementById(`${tabName}-tab`).classList.add('active');
}

// Categories
async function loadCategories() {
    try {
        const response = await fetch('/api/categories');
        const data = await response.json();
        renderCategories(data.categories, 'category-list');
        renderCategories(data.categories, 'offline-category-list');
    } catch (error) {
        // Fallback: use hardcoded categories
        const categories = Object.keys({
            "Movies": [], "Everyday Items": [], "Celebrities": [], "Sports": [],
            "Artists": [], "Superheroes": [], "Animals": [], "Food": [],
            "Vehicles": [], "Professions": [], "Musical Instruments": [],
            "Famous Indian Places": [], "Brands": [], "CartoonsAnime": [],
            "PlantsFlowers": [], "Gadgets": [], "Clothing": [],
            "HistoricalFigures": [], "ProgrammingTech": [], "EmojiInternetSlang": [],
            "IndianCuisine": [], "Festivals": [], "Mythology": [],
            "HouseholdAppliances": [], "Furniture": [], "WebSeries": [],
            "Desserts": [], "Mobile Apps": []
        });
        renderCategories(categories, 'category-list');
        renderCategories(categories, 'offline-category-list');
    }
}

function renderCategories(categories, containerId) {
    const container = document.getElementById(containerId);
    container.innerHTML = '';
    
    categories.forEach(category => {
        const item = document.createElement('div');
        item.className = 'category-item';
        item.textContent = category;
        item.dataset.category = category;
        item.addEventListener('click', () => {
            item.classList.toggle('selected');
        });
        container.appendChild(item);
    });
}

function getSelectedCategories(containerId) {
    const container = document.getElementById(containerId);
    return Array.from(container.querySelectorAll('.category-item.selected'))
        .map(item => item.dataset.category);
}

// Online Mode Functions
function initializeSocket() {
    if (socket && socket.connected) {
        return Promise.resolve();
    }
    
    return new Promise((resolve, reject) => {
        if (socket) {
            socket.disconnect();
        }
        
        socket = io();
        
        socket.on('connect', () => {
            resolve();
        });
        
        socket.on('connect_error', (error) => {
            console.error('Connection error:', error);
            showToast('Failed to connect to server', 'error');
            showLoading(false);
            reject(error);
        });
        
        socket.on('disconnect', () => {
            showToast('Disconnected from server', 'error');
        });
        
        socket.on('error', (data) => {
            console.error('Socket error:', data);
            showToast(data.message || 'An error occurred', 'error');
            showLoading(false);
        });
        
        socket.on('room-created', (data) => {
            gameState.roomCode = data.roomCode;
            gameState.playerId = data.player.id;
            gameState.playerName = data.player.name;
            gameState.isHost = data.player.isHost;
            // Don't call updateLobby here - wait for room-updated event
            showScreen('online-lobby');
        });
        
        socket.on('room-joined', (data) => {
            gameState.roomCode = data.roomCode;
            gameState.playerId = data.player.id;
            gameState.playerName = data.player.name;
            gameState.isHost = data.player.isHost;
            // Don't call updateLobby here - wait for room-updated event
            showScreen('online-lobby');
        });
        
        socket.on('room-updated', (data) => {
            updateLobby(data);
        });
        
        socket.on('card-revealed', (data) => {
            gameState.role = data.role;
            gameState.word = data.word;
            gameState.category = data.category;
            showCard(data.role, data.word, data.category);
            showScreen('game-screen');
        });
        
        socket.on('game-started', (data) => {
            gameState.timeLeft = data.timeLimit;
            startTimer(data.timeLimit);
        });
        
        socket.on('timer-update', (data) => {
            gameState.timeLeft = data.timeLeft;
            updateTimer(data.timeLeft);
        });
        
        socket.on('vote-cast', (data) => {
            updateVotingStatus(data);
        });
        
        socket.on('game-ended', (data) => {
            stopTimer();
            showResults(data);
            showScreen('results-screen');
        });
        
        socket.on('rematch-ready', () => {
            resetGame();
            showScreen('online-lobby');
        });
        
        socket.on('host-changed', (data) => {
            if (data.newHostId === gameState.playerId) {
                gameState.isHost = true;
                document.getElementById('host-controls').classList.remove('hidden');
            }
        });
    });
}

async function createRoom() {
    const playerName = document.getElementById('create-name').value.trim();
    if (!playerName) {
        showToast('Please enter your name', 'error');
        return;
    }
    
    const categories = getSelectedCategories('category-list');
    const imposterCount = parseInt(document.getElementById('imposter-count').value);
    const timeLimit = parseInt(document.getElementById('time-limit').value) * 60;
    
    showLoading(true);
    
    try {
        await initializeSocket();
        
        if (!socket || !socket.connected) {
            showToast('Failed to connect to server', 'error');
            showLoading(false);
            return;
        }
        
        socket.emit('create-room', {
            playerName,
            categories: categories.length > 0 ? categories : [],
            imposterCount,
            timeLimit
        });
    } catch (error) {
        console.error('Error creating room:', error);
        showToast('Failed to create room', 'error');
        showLoading(false);
    }
}

async function joinRoom() {
    const playerName = document.getElementById('join-name').value.trim();
    const roomCode = document.getElementById('room-code').value.trim().toUpperCase();
    
    if (!playerName) {
        showToast('Please enter your name', 'error');
        return;
    }
    
    if (!roomCode || roomCode.length !== 6) {
        showToast('Please enter a valid 6-digit room code', 'error');
        return;
    }
    
    showLoading(true);
    
    try {
        await initializeSocket();
        
        if (!socket || !socket.connected) {
            showToast('Failed to connect to server', 'error');
            showLoading(false);
            return;
        }
        
        socket.emit('join-room', {
            playerName,
            roomCode
        });
    } catch (error) {
        console.error('Error joining room:', error);
        showToast('Failed to join room', 'error');
        showLoading(false);
    }
}

function updateLobby(data) {
    showLoading(false);
    
    if (!data) return;
    
    if (data.roomCode) {
        document.getElementById('room-code-display').textContent = data.roomCode;
    }
    
    if (data.categories !== undefined) {
        document.getElementById('lobby-categories').textContent = 
            data.categories.length > 0 ? data.categories.join(', ') : 'All';
    }
    
    if (data.imposterCount !== undefined) {
        document.getElementById('lobby-imposters').textContent = data.imposterCount;
    }
    
    if (data.timeLimit !== undefined) {
        document.getElementById('lobby-time').textContent = `${data.timeLimit / 60} min`;
    }
    
    if (data.players && Array.isArray(data.players)) {
        const playersList = document.getElementById('players-list');
        playersList.innerHTML = '';
        
        // Store players in gameState for voting
        gameState.players = data.players;
        
        data.players.forEach(player => {
            const item = document.createElement('div');
            item.className = 'player-item';
            item.dataset.playerId = player.id;
            if (player.isHost) item.classList.add('host');
            if (player.hasVoted) item.classList.add('voted');
            item.textContent = player.name;
            playersList.appendChild(item);
        });
    }
    
    if (gameState.isHost) {
        document.getElementById('host-controls').classList.remove('hidden');
    } else {
        document.getElementById('host-controls').classList.add('hidden');
    }
}

function startGame() {
    if (!gameState.isHost) return;
    
    socket.emit('start-game', {
        roomCode: gameState.roomCode
    });
}

function showCard(role, word, category) {
    const roleEl = document.getElementById('card-role');
    const wordEl = document.getElementById('card-word');
    const categoryEl = document.getElementById('game-category');
    
    roleEl.textContent = role === 'imposter' ? '🕵️ Imposter' : '👤 Crewmate';
    roleEl.className = `card-role ${role}`;
    wordEl.textContent = word;
    categoryEl.textContent = category;
    
    // Show voting section after a delay
    setTimeout(() => {
        setupVoting();
    }, 2000);
}

function setupVoting() {
    const votingSection = document.getElementById('voting-section');
    const voteOptions = document.getElementById('vote-options');
    
    // Get players from the last room update
    const playersList = document.querySelectorAll('.player-item');
    const players = Array.from(playersList).map(item => {
        const name = item.textContent.replace('👑', '').replace('✓', '').trim();
        return {
            id: item.dataset.playerId || name, // Use name as fallback ID
            name: name
        };
    });
    
    voteOptions.innerHTML = '';
    
    // Use players from gameState if available
    const playersToVote = gameState.players.length > 0 ? gameState.players : players;
    
    playersToVote.forEach(player => {
        // Can't vote for yourself
        if (player.id === gameState.playerId || player.name === gameState.playerName) return;
        
        const option = document.createElement('div');
        option.className = 'vote-option';
        option.textContent = player.name;
        option.addEventListener('click', () => castVote(player.id));
        voteOptions.appendChild(option);
    });
    
    // Add skip option
    const skipOption = document.createElement('div');
    skipOption.className = 'vote-option';
    skipOption.textContent = 'Skip Vote';
    skipOption.style.background = 'var(--bg-card)';
    skipOption.addEventListener('click', () => castVote(null));
    voteOptions.appendChild(skipOption);
    
    votingSection.classList.remove('hidden');
}

function castVote(targetPlayerId) {
    socket.emit('cast-vote', {
        roomCode: gameState.roomCode,
        targetPlayerId
    });
    
    document.getElementById('voting-section').classList.add('hidden');
    showToast('Vote cast!', 'success');
}

function updateVotingStatus(data) {
    // Update UI to show who has voted
    const playersList = document.querySelectorAll('.player-item');
    playersList.forEach(item => {
        // This would need player IDs to work properly
    });
}

function startTimer(duration) {
    gameState.timeLeft = duration;
    updateTimer(duration);
    
    if (gameState.timerInterval) clearInterval(gameState.timerInterval);
    
    gameState.timerInterval = setInterval(() => {
        gameState.timeLeft--;
        updateTimer(gameState.timeLeft);
        
        if (gameState.timeLeft <= 0) {
            stopTimer();
        }
    }, 1000);
}

function updateTimer(seconds) {
    const timerEl = document.getElementById('timer');
    const minutes = Math.floor(seconds / 60);
    const secs = seconds % 60;
    timerEl.textContent = `${minutes}:${secs.toString().padStart(2, '0')}`;
    
    timerEl.classList.remove('warning', 'danger');
    if (seconds <= 30) {
        timerEl.classList.add('danger');
    } else if (seconds <= 60) {
        timerEl.classList.add('warning');
    }
}

function stopTimer() {
    if (gameState.timerInterval) {
        clearInterval(gameState.timerInterval);
        gameState.timerInterval = null;
    }
}

function showResults(data) {
    const winnerBanner = document.getElementById('winner-banner');
    const winnerText = document.getElementById('winner-text');
    const ejectedPlayer = document.getElementById('ejected-player');
    const allCardsList = document.getElementById('all-cards-list');
    const voteBreakdown = document.getElementById('vote-breakdown');
    const rematchBtn = document.getElementById('btn-rematch');
    
    // Winner banner
    winnerBanner.className = `winner-banner ${data.winner}`;
    winnerText.textContent = data.winner === 'crewmate' ? 'Crewmates Win! 🎉' : 'Imposters Win! 🕵️';
    
    // Ejected player
    if (data.ejectedPlayer) {
        ejectedPlayer.innerHTML = `
            <h4>Ejected: ${data.ejectedPlayer.name}</h4>
            <p>Role: ${data.ejectedPlayer.role}</p>
        `;
    } else {
        ejectedPlayer.innerHTML = '<p>No one was ejected</p>';
    }
    
    // All cards
    allCardsList.innerHTML = '';
    data.allPlayers.forEach(player => {
        const card = document.createElement('div');
        card.className = `result-card ${player.role}`;
        card.innerHTML = `
            <div class="role">${player.role === 'imposter' ? '🕵️ Imposter' : '👤 Crewmate'}</div>
            <div class="word">${player.word}</div>
            <div style="margin-top: 0.5rem; color: var(--text-muted);">${player.name}</div>
        `;
        allCardsList.appendChild(card);
    });
    
    // Vote breakdown
    voteBreakdown.innerHTML = '<h4>Vote Breakdown</h4>';
    data.votes.forEach(vote => {
        const item = document.createElement('div');
        item.className = 'vote-item';
        item.innerHTML = `
            <span>${vote.targetName}</span>
            <span>${vote.count} votes</span>
        `;
        voteBreakdown.appendChild(item);
    });
    
    // Rematch button (only for host)
    if (gameState.isHost) {
        rematchBtn.classList.remove('hidden');
    } else {
        rematchBtn.classList.add('hidden');
    }
}

function requestRematch() {
    socket.emit('request-rematch', {
        roomCode: gameState.roomCode
    });
}

function leaveRoom() {
    if (socket) {
        socket.disconnect();
        socket = null;
    }
    resetGame();
    showScreen('main-menu');
}

function copyRoomCode() {
    const roomCode = document.getElementById('room-code-display').textContent;
    navigator.clipboard.writeText(roomCode).then(() => {
        showToast('Room code copied!', 'success');
    });
}

// Offline Mode Functions - Player Management
let savedOfflinePlayers = [];

function loadOfflinePlayers() {
    try {
        const saved = localStorage.getItem('offlinePlayers');
        if (saved) {
            savedOfflinePlayers = JSON.parse(saved);
        } else {
            savedOfflinePlayers = [];
        }
    } catch (error) {
        console.error('Error loading saved players:', error);
        savedOfflinePlayers = [];
    }
    renderOfflinePlayers();
}

function saveOfflinePlayers() {
    try {
        localStorage.setItem('offlinePlayers', JSON.stringify(savedOfflinePlayers));
    } catch (error) {
        console.error('Error saving players:', error);
    }
}

function renderOfflinePlayers() {
    const playersList = document.getElementById('offline-players-list');
    playersList.innerHTML = '';
    
    if (savedOfflinePlayers.length === 0) {
        const emptyMsg = document.createElement('p');
        emptyMsg.style.color = 'var(--text-muted)';
        emptyMsg.style.textAlign = 'center';
        emptyMsg.style.padding = '1rem';
        emptyMsg.textContent = 'No players added yet. Add players to start!';
        playersList.appendChild(emptyMsg);
        return;
    }
    
    savedOfflinePlayers.forEach((playerName, index) => {
        const item = document.createElement('div');
        item.className = 'player-item';
        item.dataset.index = index;
        
        const nameSpan = document.createElement('span');
        nameSpan.textContent = playerName;
        nameSpan.style.flex = '1';
        nameSpan.style.cursor = 'pointer';
        nameSpan.addEventListener('click', () => editOfflinePlayer(index));
        
        const deleteBtn = document.createElement('button');
        deleteBtn.className = 'delete-btn';
        deleteBtn.textContent = 'Delete';
        deleteBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            deleteOfflinePlayer(index);
        });
        
        item.appendChild(nameSpan);
        item.appendChild(deleteBtn);
        playersList.appendChild(item);
    });
}

function addOfflinePlayer() {
    const input = document.getElementById('offline-player-name-input');
    const playerName = input.value.trim();
    
    if (!playerName) {
        showToast('Please enter a player name', 'error');
        return;
    }
    
    if (playerName.length > 20) {
        showToast('Player name must be 20 characters or less', 'error');
        return;
    }
    
    // Check for duplicates (case-insensitive)
    if (savedOfflinePlayers.some(name => name.toLowerCase() === playerName.toLowerCase())) {
        showToast('Player name already exists', 'error');
        return;
    }
    
    savedOfflinePlayers.push(playerName);
    saveOfflinePlayers();
    renderOfflinePlayers();
    
    input.value = '';
    input.focus();
}

function editOfflinePlayer(index) {
    const playersList = document.getElementById('offline-players-list');
    const item = playersList.children[index];
    if (!item) return;
    
    const playerName = savedOfflinePlayers[index];
    item.classList.add('editing');
    
    const input = document.createElement('input');
    input.type = 'text';
    input.value = playerName;
    input.maxLength = 20;
    
    const editActions = document.createElement('div');
    editActions.className = 'edit-actions';
    
    const saveBtn = document.createElement('button');
    saveBtn.className = 'edit-btn';
    saveBtn.textContent = 'Save';
    saveBtn.addEventListener('click', () => {
        const newName = input.value.trim();
        if (!newName) {
            showToast('Player name cannot be empty', 'error');
            return;
        }
        if (newName.length > 20) {
            showToast('Player name must be 20 characters or less', 'error');
            return;
        }
        // Check for duplicates (excluding current index)
        if (savedOfflinePlayers.some((name, i) => i !== index && name.toLowerCase() === newName.toLowerCase())) {
            showToast('Player name already exists', 'error');
            return;
        }
        savedOfflinePlayers[index] = newName;
        saveOfflinePlayers();
        renderOfflinePlayers();
    });
    
    const cancelBtn = document.createElement('button');
    cancelBtn.className = 'cancel-btn';
    cancelBtn.textContent = 'Cancel';
    cancelBtn.addEventListener('click', () => {
        renderOfflinePlayers();
    });
    
    editActions.appendChild(saveBtn);
    editActions.appendChild(cancelBtn);
    
    item.innerHTML = '';
    item.appendChild(input);
    item.appendChild(editActions);
    
    input.focus();
    input.select();
    
    // Save on Enter key
    input.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            saveBtn.click();
        } else if (e.key === 'Escape') {
            cancelBtn.click();
        }
    });
}

function deleteOfflinePlayer(index) {
    if (savedOfflinePlayers.length <= 3) {
        showToast('Need at least 3 players', 'error');
        return;
    }
    
    savedOfflinePlayers.splice(index, 1);
    saveOfflinePlayers();
    renderOfflinePlayers();
}

async function startOfflineGame() {
    const categories = getSelectedCategories('offline-category-list');
    const imposterCount = parseInt(document.getElementById('offline-imposter-count').value);
    
    if (savedOfflinePlayers.length < 3) {
        showToast('Need at least 3 players', 'error');
        return;
    }
    
    showLoading(true);
    
    // Initialize players from saved names
    offlineState.players = [];
    savedOfflinePlayers.forEach((playerName, index) => {
        offlineState.players.push({
            id: index + 1,
            name: playerName,
            role: null,
            word: null,
            hasVoted: false,
            voteTarget: null
        });
    });
    
    // Get available categories
    let availableCategories = categories;
    if (availableCategories.length === 0) {
        try {
            const response = await fetch('/api/categories');
            const data = await response.json();
            availableCategories = data.categories;
        } catch (error) {
            showToast('Error loading categories', 'error');
            showLoading(false);
            return;
        }
    }
    
    offlineState.categories = availableCategories;
    offlineState.imposterCount = imposterCount;
    
    // Select category and words
    const selectedCategory = selectOfflineCategory();
    const words = await selectOfflineWords(selectedCategory);
    
    if (!words) {
        showToast('Error loading words', 'error');
        showLoading(false);
        return;
    }
    
    const { crewWord, imposterWord } = words;
    
    // Assign roles
    const imposterIndices = selectOfflineImposters(offlineState.players.length, imposterCount);
    offlineState.players.forEach((player, index) => {
        if (imposterIndices.includes(index)) {
            player.role = 'imposter';
            player.word = imposterWord;
        } else {
            player.role = 'crewmate';
            player.word = crewWord;
        }
    });
    
    offlineState.gameData = {
        category: selectedCategory,
        crewWord,
        imposterWord
    };
    
    offlineState.currentPlayerIndex = 0;
    showLoading(false);
    
    // Verify we have players before showing card
    if (offlineState.players.length === 0) {
        showToast('No players found', 'error');
        return;
    }
    
    showOfflineCard();
}

function selectOfflineCategory() {
    const categories = offlineState.categories;
    const randomIndex = Math.floor(Math.random() * categories.length);
    return categories[randomIndex];
}

async function selectOfflineWords(category) {
    try {
        const response = await fetch(`/api/words/${encodeURIComponent(category)}`);
        const data = await response.json();
        const words = data.words;
        
        if (!words || words.length < 2) {
            return { crewWord: 'Unknown', imposterWord: 'Mystery' };
        }
        
        const crewWordIndex = Math.floor(Math.random() * words.length);
        const crewWord = words[crewWordIndex];
        
        let imposterWordIndex;
        do {
            imposterWordIndex = Math.floor(Math.random() * words.length);
        } while (imposterWordIndex === crewWordIndex);
        
        const imposterWord = words[imposterWordIndex];
        
        return { crewWord, imposterWord };
    } catch (error) {
        console.error('Error fetching words:', error);
        return null;
    }
}

function selectOfflineImposters(totalPlayers, imposterCount) {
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

function showOfflineCard() {
    const player = offlineState.players[offlineState.currentPlayerIndex];
    const wordEl = document.getElementById('offline-card-word');
    const playerNameEl = document.getElementById('offline-player-name');
    const nextBtn = document.getElementById('btn-next-player');
    const startBtn = document.getElementById('btn-start-discussion');
    const overlay = document.getElementById('offline-card-overlay');
    const cardContent = document.getElementById('offline-card-content');
    const cardElement = document.getElementById('offline-card-element');
    
    playerNameEl.textContent = player.name;
    wordEl.textContent = player.word;
    
    // Reset card state - show overlay, hide content
    overlay.classList.remove('hidden');
    cardContent.classList.add('hidden');
    nextBtn.classList.add('hidden');
    startBtn.classList.add('hidden');
    cardElement.style.cursor = 'default';
    
    showScreen('offline-card');
}

function revealOfflineCard() {
    const overlay = document.getElementById('offline-card-overlay');
    const cardContent = document.getElementById('offline-card-content');
    const cardElement = document.getElementById('offline-card-element');
    const nextBtn = document.getElementById('btn-next-player');
    const startBtn = document.getElementById('btn-start-discussion');
    
    // Hide overlay, show card content
    overlay.classList.add('hidden');
    cardContent.classList.remove('hidden');
    cardElement.style.cursor = 'pointer';
    
    // Show next/start button
    if (offlineState.currentPlayerIndex < offlineState.players.length - 1) {
        nextBtn.classList.remove('hidden');
    } else {
        startBtn.classList.remove('hidden');
    }
}

function hideOfflineCard(e) {
    const cardContent = document.getElementById('offline-card-content');
    const overlay = document.getElementById('offline-card-overlay');
    const cardElement = document.getElementById('offline-card-element');
    const nextBtn = document.getElementById('btn-next-player');
    const startBtn = document.getElementById('btn-start-discussion');
    
    // Hide the card and show overlay again
    cardContent.classList.add('hidden');
    overlay.classList.remove('hidden');
    nextBtn.classList.add('hidden');
    startBtn.classList.add('hidden');
    cardElement.style.cursor = 'default';
}

function nextOfflinePlayer() {
    offlineState.currentPlayerIndex++;
    if (offlineState.currentPlayerIndex < offlineState.players.length) {
        showOfflineCard();
    }
}

function startOfflineDiscussion() {
    const duration = 5 * 60; // 5 minutes
    offlineState.timeLeft = duration;
    updateOfflineTimer(duration);
    
    if (offlineState.timerInterval) clearInterval(offlineState.timerInterval);
    
    offlineState.timerInterval = setInterval(() => {
        offlineState.timeLeft--;
        updateOfflineTimer(offlineState.timeLeft);
        
        if (offlineState.timeLeft <= 0) {
            clearInterval(offlineState.timerInterval);
        }
    }, 1000);
    
    showScreen('offline-discussion');
}

function updateOfflineTimer(seconds) {
    const timerEl = document.getElementById('offline-timer');
    const minutes = Math.floor(seconds / 60);
    const secs = seconds % 60;
    timerEl.textContent = `${minutes}:${secs.toString().padStart(2, '0')}`;
}

function startOfflineVoting() {
    if (offlineState.timerInterval) {
        clearInterval(offlineState.timerInterval);
    }
    
    // Reset voting state
    offlineVotingState = {
        currentVoterIndex: 0,
        votes: {}
    };
    
    // Reset player voting status
    offlineState.players.forEach(player => {
        player.hasVoted = false;
        player.voteTarget = null;
    });
    
    updateOfflineVotingUI();
    showScreen('offline-voting');
}

// Track offline voting state
let offlineVotingState = {
    currentVoterIndex: 0,
    votes: {}
};

function castOfflineVote(playerIndex) {
    const currentVoter = offlineState.players[offlineVotingState.currentVoterIndex];
    if (!currentVoter) {
        showOfflineResults();
        return;
    }
    
    currentVoter.hasVoted = true;
    currentVoter.voteTarget = playerIndex;
    
    if (playerIndex !== null) {
        offlineVotingState.votes[playerIndex] = (offlineVotingState.votes[playerIndex] || 0) + 1;
    }
    
    offlineVotingState.currentVoterIndex++;
    
    if (offlineVotingState.currentVoterIndex >= offlineState.players.length) {
        showOfflineResults();
    } else {
        updateOfflineVotingUI();
    }
}

function updateOfflineVotingUI() {
    const currentVoter = offlineState.players[offlineVotingState.currentVoterIndex];
    const votingList = document.getElementById('offline-voting-list');
    
    votingList.innerHTML = `<h3>${currentVoter.name}'s Turn</h3>`;
    
    offlineState.players.forEach((player, index) => {
        if (index === offlineVotingState.currentVoterIndex) return; // Can't vote for yourself
        
        const item = document.createElement('div');
        item.className = 'vote-option';
        item.textContent = player.name;
        item.addEventListener('click', () => castOfflineVote(index));
        votingList.appendChild(item);
    });
    
    // Add skip option
    const skipOption = document.createElement('div');
    skipOption.className = 'vote-option';
    skipOption.textContent = 'Skip Vote';
    skipOption.style.background = 'var(--bg-card)';
    skipOption.addEventListener('click', () => castOfflineVote(null));
    votingList.appendChild(skipOption);
}

function showOfflineResults() {
    // Calculate results from voting state
    const votes = offlineVotingState.votes;
    
    const sortedVotes = Object.entries(votes)
        .map(([index, count]) => ({ index: parseInt(index), count }))
        .sort((a, b) => b.count - a.count);
    
    const mostVoted = sortedVotes[0];
    const ejectedPlayer = mostVoted ? offlineState.players[mostVoted.index] : null;
    
    let winner = 'crewmate';
    if (ejectedPlayer && ejectedPlayer.role === 'imposter') {
        winner = 'crewmate';
    } else if (ejectedPlayer && ejectedPlayer.role === 'crewmate') {
        winner = 'imposter';
    } else {
        // Check if imposters win by default
        const remainingImposters = offlineState.players.filter(p => 
            p.role === 'imposter' && p.id !== ejectedPlayer?.id
        ).length;
        const remainingCrew = offlineState.players.filter(p => 
            p.role === 'crewmate' && p.id !== ejectedPlayer?.id
        ).length;
        
        if (remainingImposters >= remainingCrew) {
            winner = 'imposter';
        }
    }
    
    // Display results
    const winnerBanner = document.getElementById('offline-winner-banner');
    const winnerText = document.getElementById('offline-winner-text');
    const allCardsList = document.getElementById('offline-all-cards-list');
    
    winnerBanner.className = `winner-banner ${winner}`;
    winnerText.textContent = winner === 'crewmate' ? 'Crewmates Win! 🎉' : 'Imposters Win! 🕵️';
    
    // Get list of imposters
    const imposters = offlineState.players.filter(p => p.role === 'imposter');
    const crewmates = offlineState.players.filter(p => p.role === 'crewmate');
    
    allCardsList.innerHTML = '';
    
    // Show imposters section
    if (imposters.length > 0) {
        const impostersHeader = document.createElement('h4');
        impostersHeader.textContent = '🕵️ Imposters:';
        impostersHeader.style.color = 'var(--danger)';
        impostersHeader.style.marginTop = '1rem';
        impostersHeader.style.marginBottom = '0.5rem';
        allCardsList.appendChild(impostersHeader);
        
        imposters.forEach(player => {
            const card = document.createElement('div');
            card.className = `result-card imposter`;
            card.innerHTML = `
                <div class="role">🕵️ Imposter</div>
                <div class="word">${player.word}</div>
                <div style="margin-top: 0.5rem; color: var(--text-muted); font-weight: 600;">${player.name}</div>
            `;
            allCardsList.appendChild(card);
        });
    }
    
    // Show crewmates section
    if (crewmates.length > 0) {
        const crewmatesHeader = document.createElement('h4');
        crewmatesHeader.textContent = '👤 Crewmates:';
        crewmatesHeader.style.color = 'var(--success)';
        crewmatesHeader.style.marginTop = '1.5rem';
        crewmatesHeader.style.marginBottom = '0.5rem';
        allCardsList.appendChild(crewmatesHeader);
        
        crewmates.forEach(player => {
            const card = document.createElement('div');
            card.className = `result-card crewmate`;
            card.innerHTML = `
                <div class="role">👤 Crewmate</div>
                <div class="word">${player.word}</div>
                <div style="margin-top: 0.5rem; color: var(--text-muted);">${player.name}</div>
            `;
            allCardsList.appendChild(card);
        });
    }
    
    showScreen('offline-results');
}

function resetOfflineGame() {
    if (offlineState.timerInterval) {
        clearInterval(offlineState.timerInterval);
    }
    
    offlineState = {
        players: [],
        currentPlayerIndex: 0,
        categories: [],
        imposterCount: 1,
        gameData: null,
        votes: {},
        timerInterval: null
    };
    
    offlineVotingState = {
        currentVoterIndex: 0,
        votes: {}
    };
}

// Utility Functions
function resetGame() {
    gameState = {
        mode: null,
        roomCode: null,
        playerId: null,
        playerName: null,
        role: null,
        word: null,
        category: null,
        players: [],
        isHost: false,
        timeLeft: 0,
        timerInterval: null
    };
    
    stopTimer();
}

function showToast(message, type = '') {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.className = `toast ${type}`;
    toast.classList.remove('hidden');
    
    setTimeout(() => {
        toast.classList.add('hidden');
    }, 3000);
}

function showLoading(show) {
    const loading = document.getElementById('loading');
    if (show) {
        loading.classList.remove('hidden');
    } else {
        loading.classList.add('hidden');
    }
}

