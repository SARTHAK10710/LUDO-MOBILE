import { io } from 'socket.io-client';
import API_CONFIG from '../config/api';
import useAuthStore from '../store/authStore';
import useGameStore from '../store/gameStore';
import soundManager from './soundManager';

let socket = null;
let matchmakeCallback = null;

/**
 * Set a callback for when matchmaking finds a match
 */
export function setMatchmakeCallback(callback) {
  matchmakeCallback = callback;
}

/**
 * Initialize Socket.IO connection with Firebase auth
 */
export function connectSocket() {
  const token = useAuthStore.getState().token;

  if (!token) {
    console.error('No auth token available for socket connection');
    return null;
  }

  if (socket?.connected) {
    return socket;
  }

  socket = io(API_CONFIG.GAME_SERVICE, {
    auth: { token },
    transports: ['websocket', 'polling'], // Added polling fallback to prevent socket drops
    reconnection: true,
    reconnectionAttempts: Infinity, // Keep trying to reconnect
    reconnectionDelay: 1000,
    reconnectionDelayMax: 5000,
    timeout: 20000,
  });

  // Connection events
  socket.on('connect', () => {
    console.log('Socket connected:', socket.id);
  });

  socket.on('connect_error', (error) => {
    console.error('Socket connection error:', error.message);
  });

  socket.on('disconnect', (reason) => {
    console.log('Socket disconnected:', reason);
  });

  // Game events
  socket.on('game:joined', (data) => {
    console.log('Joined game room:', data);
    useGameStore.getState().setMyColor(data.color);
    useGameStore.getState().setGameMessage(`Joined room. You are ${data.color}`);
  });

  socket.on('game:player-joined', (data) => {
    console.log('Player joined:', data);
    useGameStore.getState().setGameMessage(`${data.username} joined as ${data.color}`);
  });

  socket.on('game:started', (data) => {
    console.log('Game started!', data);
    useGameStore.getState().setGameState(data.state);
    useGameStore.getState().setAbsolutePositions(data.absolutePositions);
    useGameStore.getState().setPlayers(data.players);
    useGameStore.getState().setGameMessage('Game started!');
  });

  socket.on('game:state', (data) => {
    useGameStore.getState().setGameState(data.state);
    useGameStore.getState().setAbsolutePositions(data.absolutePositions);
    if (data.yourColor) {
      useGameStore.getState().setMyColor(data.yourColor);
    }
  });

  socket.on('game:turn', (data) => {
    useGameStore.getState().setCurrentTurn(data.currentTurn);
    const myColor = useGameStore.getState().myColor;
    if (data.currentTurn === myColor) {
      useGameStore.getState().setGameMessage('Your turn! Roll the dice');
    } else {
      useGameStore.getState().setGameMessage(`${data.currentTurn}'s turn`);
    }
  });

  socket.on('game:dice-rolled', (data) => {
    useGameStore.getState().setDiceResult(data.diceValue, data.possibleMoves);
    if (data.autoPassTurn) {
      useGameStore.getState().setGameMessage(
        `${data.color} rolled ${data.diceValue} — no valid moves`
      );
    } else {
      const myColor = useGameStore.getState().myColor;
      if (data.color === myColor) {
        useGameStore.getState().setGameMessage(
          `You rolled ${data.diceValue}! Select a token to move`
        );
      } else {
        useGameStore.getState().setGameMessage(
          `${data.color} rolled ${data.diceValue}`
        );
      }
    }
  });

  socket.on('game:token-moved', (data) => {
    useGameStore.getState().setAbsolutePositions(data.absolutePositions);
  });

  socket.on('game:capture', (data) => {
    soundManager.playCapture();
    useGameStore.getState().setGameMessage(
      `${data.capturer} captured ${data.captured.color}'s token!`
    );
  });

  socket.on('game:player-disconnected', (data) => {
    useGameStore.getState().setGameMessage(`${data.username} disconnected`);
  });

  socket.on('game:player-reconnected', (data) => {
    useGameStore.getState().setGameMessage(`${data.username} reconnected`);
  });

  socket.on('game:finished', (data) => {
    useGameStore.getState().setGameResult(data);
    const myColor = useGameStore.getState().myColor;
    if (data.winner.color === myColor) {
      useGameStore.getState().setGameMessage('🎉 You won!');
    } else {
      useGameStore.getState().setGameMessage(`${data.winner.color} wins!`);
    }
  });

  socket.on('game:error', (data) => {
    console.error('Game error:', data.message);
    useGameStore.getState().setGameMessage(data.message);
  });

  // Matchmaking: receive match result via Socket.IO (forwarded from Redis pub/sub)
  socket.on('matchmake:found', (data) => {
    console.log('Match found via socket!', data);
    if (matchmakeCallback) {
      matchmakeCallback(data);
    }
  });

  return socket;
}

/**
 * Join a game room
 */
export function joinGame(roomId) {
  if (!socket?.connected) {
    connectSocket();
  }
  socket?.emit('game:join', { roomId });
}

/**
 * Roll the dice
 */
export function rollDice() {
  socket?.emit('game:roll-dice');
}

/**
 * Move a token
 */
export function moveToken(tokenIndex) {
  socket?.emit('game:move-token', { tokenIndex });
}

/**
 * Request current game state
 */
export function requestGameState() {
  socket?.emit('game:request-state');
}

/**
 * Disconnect socket
 */
export function disconnectSocket() {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
  matchmakeCallback = null;
}

/**
 * Get socket instance
 */
export function getSocket() {
  return socket;
}

