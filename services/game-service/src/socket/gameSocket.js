const LudoEngine = require('../engine/ludoEngine');

const path = require('path');
const fs = require('fs');
function getSharedPath() {
  if (fs.existsSync('/app/shared/db.js')) return '/app/shared';
  return path.join(__dirname, '..', '..', '..', 'shared');
}
const sharedPath = getSharedPath();
const redis = require(path.join(sharedPath, 'redis'));
const pool = require(path.join(sharedPath, 'db'));
const { admin } = require(path.join(sharedPath, 'firebase'));

const GAME_TTL = 7200; // 2 hours

/**
 * Initialize Socket.IO event handlers
 */
function initializeSocket(io) {
  // Authenticate socket connections via Firebase token
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth.token;
      if (!token) {
        return next(new Error('Authentication token required'));
      }

      const decodedToken = await admin.auth().verifyIdToken(token);

      // Get user from DB
      const userResult = await pool.query(
        'SELECT id, username FROM users WHERE firebase_uid = $1',
        [decodedToken.uid]
      );

      if (userResult.rows.length === 0) {
        return next(new Error('User not found'));
      }

      socket.userId = userResult.rows[0].id;
      socket.username = userResult.rows[0].username;
      socket.firebaseUid = decodedToken.uid;

      next();
    } catch (error) {
      console.error('Socket auth error:', error.message);
      next(new Error('Authentication failed'));
    }
  });

  // Create a separate Redis connection for pub/sub subscriptions
  const Redis = require('ioredis');
  const redisSub = new Redis({
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT) || 6379,
  });

  // Track which users are subscribed for matchmaking
  const matchmakeSubs = new Map(); // userId -> socketId

  redisSub.on('pmessage', (pattern, channel, message) => {
    // channel is like 'matchmake:123'
    const userId = channel.split(':')[1];
    const socketId = matchmakeSubs.get(userId);
    if (socketId) {
      try {
        const data = JSON.parse(message);
        io.to(socketId).emit('matchmake:found', data);
        console.log(`Matchmake result forwarded to user ${userId} (socket ${socketId})`);
      } catch (err) {
        console.error('Matchmake message parse error:', err);
      }
    }
  });

  redisSub.psubscribe('matchmake:*');

  io.on('connection', (socket) => {
    console.log(`Player connected: ${socket.username} (${socket.id})`);

    // Map socket to user for reconnection
    redis.set(`socket:user:${socket.userId}`, socket.id, 'EX', 3600);

    // Register this socket for matchmaking notifications
    matchmakeSubs.set(socket.userId.toString(), socket.id);

    /**
     * Join a game room
     */
    socket.on('game:join', async (data) => {
      try {
        const { roomId } = data;

        const roomResult = await pool.query(
          `SELECT r.*, rp.color 
           FROM rooms r
           JOIN room_players rp ON rp.room_id = r.id AND rp.user_id = $1
           WHERE r.id = $2`,
          [socket.userId, roomId]
        );

        if (roomResult.rows.length === 0) {
          return socket.emit('game:error', { message: 'Room not found or not a member' });
        }

        const room = roomResult.rows[0];
        const playerColor = room.color;

        socket.join(roomId);
        socket.currentRoom = roomId;
        socket.playerColor = playerColor;

        let gameState = await getGameState(roomId);

        if (gameState) {
          // Reconnecting to existing game
          LudoEngine.handleReconnect(gameState, playerColor, socket.id);
          await saveGameState(roomId, gameState);

          socket.emit('game:state', {
            state: LudoEngine.getPublicState(gameState),
            yourColor: playerColor,
            absolutePositions: LudoEngine.getAbsolutePositions(gameState),
          });

          socket.to(roomId).emit('game:player-reconnected', {
            color: playerColor,
            username: socket.username,
          });
        } else {
          socket.to(roomId).emit('game:player-joined', {
            color: playerColor,
            username: socket.username,
            userId: socket.userId,
          });

          // Emit room update event for WaitingRoom real-time updates
          socket.to(roomId).emit('room:player-joined', {
            color: playerColor,
            username: socket.username,
            userId: socket.userId,
          });

          socket.emit('game:joined', {
            roomId,
            color: playerColor,
            message: 'Joined game room',
          });
        }

        // Check if all players are joined — start game
        const connectedSockets = await io.in(roomId).fetchSockets();
        const allPlayers = await pool.query(
          'SELECT COUNT(*) as count FROM room_players WHERE room_id = $1',
          [roomId]
        );

        const totalPlayers = parseInt(allPlayers.rows[0].count);

        if (connectedSockets.length >= totalPlayers && totalPlayers >= 2 && !gameState) {
          await startGame(io, roomId);
        }
      } catch (error) {
        console.error('game:join error:', error);
        socket.emit('game:error', { message: 'Failed to join game' });
      }
    });

    /**
     * Roll dice
     */
    socket.on('game:roll-dice', async () => {
      try {
        const roomId = socket.currentRoom;
        if (!roomId) {
          return socket.emit('game:error', { message: 'Not in a game room' });
        }

        const gameState = await getGameState(roomId);
        if (!gameState) {
          return socket.emit('game:error', { message: 'Game not found' });
        }

        const result = LudoEngine.rollDice(gameState, socket.playerColor);

        if (!result.valid) {
          return socket.emit('game:error', { message: result.message });
        }

        await saveGameState(roomId, gameState);

        io.in(roomId).emit('game:dice-rolled', {
          color: socket.playerColor,
          diceValue: result.diceValue,
          possibleMoves: result.possibleMoves,
          autoPassTurn: result.autoPassTurn,
        });

        if (result.autoPassTurn) {
          io.in(roomId).emit('game:state', {
            state: LudoEngine.getPublicState(gameState),
            absolutePositions: LudoEngine.getAbsolutePositions(gameState),
          });

          io.in(roomId).emit('game:turn', {
            currentTurn: gameState.currentTurn,
          });
        }
      } catch (error) {
        console.error('game:roll-dice error:', error);
        socket.emit('game:error', { message: 'Failed to roll dice' });
      }
    });

    /**
     * Move a token
     */
    socket.on('game:move-token', async (data) => {
      try {
        const { tokenIndex } = data;
        const roomId = socket.currentRoom;

        if (!roomId) {
          return socket.emit('game:error', { message: 'Not in a game room' });
        }

        const gameState = await getGameState(roomId);
        if (!gameState) {
          return socket.emit('game:error', { message: 'Game not found' });
        }

        const result = LudoEngine.moveToken(gameState, socket.playerColor, tokenIndex);

        if (!result.valid) {
          return socket.emit('game:error', { message: result.message });
        }

        await saveGameState(roomId, gameState);

        io.in(roomId).emit('game:token-moved', {
          move: result.move,
          captured: result.captured,
          absolutePositions: LudoEngine.getAbsolutePositions(gameState),
        });

        io.in(roomId).emit('game:state', {
          state: LudoEngine.getPublicState(gameState),
          absolutePositions: LudoEngine.getAbsolutePositions(gameState),
        });

        io.in(roomId).emit('game:turn', {
          currentTurn: gameState.currentTurn,
        });

        if (result.captured) {
          io.in(roomId).emit('game:capture', {
            capturer: socket.playerColor,
            captured: result.captured,
          });
        }

        if (gameState.status === 'finished') {
          await handleGameEnd(io, roomId, gameState);
        }
      } catch (error) {
        console.error('game:move-token error:', error);
        socket.emit('game:error', { message: 'Failed to move token' });
      }
    });

    /**
     * Request current game state (for reconnection)
     */
    socket.on('game:request-state', async () => {
      try {
        const roomId = socket.currentRoom;
        if (!roomId) {
          return socket.emit('game:error', { message: 'Not in a game room' });
        }

        const gameState = await getGameState(roomId);
        if (!gameState) {
          return socket.emit('game:error', { message: 'Game not found' });
        }

        socket.emit('game:state', {
          state: LudoEngine.getPublicState(gameState),
          yourColor: socket.playerColor,
          absolutePositions: LudoEngine.getAbsolutePositions(gameState),
        });
      } catch (error) {
        console.error('game:request-state error:', error);
        socket.emit('game:error', { message: 'Failed to get game state' });
      }
    });

    /**
     * Handle disconnection
     */
    socket.on('disconnect', async () => {
      console.log(`Player disconnected: ${socket.username} (${socket.id})`);

      if (socket.currentRoom && socket.playerColor) {
        const roomId = socket.currentRoom;
        const gameState = await getGameState(roomId);

        if (gameState && gameState.status === 'playing') {
          LudoEngine.handleDisconnect(gameState, socket.playerColor);
          await saveGameState(roomId, gameState);

          io.in(roomId).emit('game:player-disconnected', {
            color: socket.playerColor,
            username: socket.username,
          });

          io.in(roomId).emit('game:state', {
            state: LudoEngine.getPublicState(gameState),
            absolutePositions: LudoEngine.getAbsolutePositions(gameState),
          });

          io.in(roomId).emit('game:turn', {
            currentTurn: gameState.currentTurn,
          });
        }
      }

      // Clean up matchmaking subscription
      matchmakeSubs.delete(socket.userId.toString());

      await redis.del(`socket:user:${socket.userId}`);
    });
  });
}

/**
 * Start a game
 */
async function startGame(io, roomId) {
  try {
    const playersResult = await pool.query(
      `SELECT rp.color, rp.user_id, u.username
       FROM room_players rp
       JOIN users u ON u.id = rp.user_id
       WHERE rp.room_id = $1
       ORDER BY rp.joined_at`,
      [roomId]
    );

    const players = [];
    for (const row of playersResult.rows) {
      const socketId = await redis.get(`socket:user:${row.user_id}`);
      players.push({
        userId: row.user_id,
        username: row.username,
        color: row.color,
        socketId: socketId || '',
      });
    }

    const gameState = LudoEngine.createGame(roomId, players);
    await saveGameState(roomId, gameState);

    await pool.query(
      "UPDATE rooms SET status = 'playing' WHERE id = $1",
      [roomId]
    );

    io.in(roomId).emit('game:started', {
      state: LudoEngine.getPublicState(gameState),
      absolutePositions: LudoEngine.getAbsolutePositions(gameState),
      players: players.map((p) => ({
        userId: p.userId,
        username: p.username,
        color: p.color,
      })),
    });

    io.in(roomId).emit('game:turn', {
      currentTurn: gameState.currentTurn,
    });

    console.log(`Game started in room ${roomId} with ${players.length} players`);
  } catch (error) {
    console.error('Start game error:', error);
  }
}

/**
 * Handle game end — save results to DB
 */
async function handleGameEnd(io, roomId, gameState) {
  try {
    const winnerColor = gameState.winner;
    const winnerId = gameState.players[winnerColor].userId;
    const duration = Math.floor((Date.now() - gameState.startedAt) / 1000);

    const matchResult = await pool.query(
      `INSERT INTO matches (room_id, winner_id, duration_seconds, finished_at)
       VALUES ($1, $2, $3, NOW()) RETURNING id`,
      [roomId, winnerId, duration]
    );

    const matchId = matchResult.rows[0].id;

    let position = 1;
    for (const color of gameState.finishOrder) {
      const player = gameState.players[color];
      await pool.query(
        `INSERT INTO match_players (match_id, user_id, color, position, tokens_home)
         VALUES ($1, $2, $3, $4, $5)`,
        [matchId, player.userId, color, position, player.tokensHome]
      );
      position++;
    }

    for (const [color, player] of Object.entries(gameState.players)) {
      const isWinner = color === winnerColor;
      await pool.query(
        `UPDATE users SET 
          games_played = games_played + 1,
          games_won = games_won + $1
         WHERE id = $2`,
        [isWinner ? 1 : 0, player.userId]
      );
    }

    // --- Wallet: Credit winnings to the winner ---
    let winnings = 0;
    try {
      const roomResult = await pool.query(
        'SELECT entry_fee FROM rooms WHERE id = $1',
        [roomId]
      );
      const entryFee = roomResult.rows[0]?.entry_fee || 0;

      if (entryFee > 0) {
        const playerCount = Object.keys(gameState.players).length;
        winnings = entryFee * playerCount; // Prize pool = entry_fee × players

        const walletResult = await pool.query(
          'UPDATE wallets SET balance = balance + $1 WHERE user_id = $2 RETURNING id, balance',
          [winnings, winnerId]
        );

        if (walletResult.rows.length > 0) {
          await pool.query(
            `INSERT INTO transactions (wallet_id, type, amount, description)
             VALUES ($1, 'credit', $2, $3)`,
            [walletResult.rows[0].id, winnings, `Game winnings (Match #${matchId})`]
          );
          console.log(`Credited ${winnings} coins to winner ${winnerId}`);
        }
      }
    } catch (walletError) {
      console.error('Wallet credit error (non-fatal):', walletError);
    }

    await pool.query(
      "UPDATE rooms SET status = 'finished' WHERE id = $1",
      [roomId]
    );

    io.in(roomId).emit('game:finished', {
      winner: { color: winnerColor, userId: winnerId },
      finishOrder: gameState.finishOrder,
      duration,
      matchId,
      winnings,
    });

    setTimeout(async () => {
      await redis.del(`game:${roomId}`);
    }, 60000);

    console.log(`Game finished in room ${roomId}. Winner: ${winnerColor}`);
  } catch (error) {
    console.error('Handle game end error:', error);
  }
}

/**
 * Helper: Get game state from Redis
 */
async function getGameState(roomId) {
  const data = await redis.get(`game:${roomId}`);
  return data ? JSON.parse(data) : null;
}

/**
 * Helper: Save game state to Redis
 */
async function saveGameState(roomId, gameState) {
  await redis.setex(`game:${roomId}`, GAME_TTL, JSON.stringify(gameState));
}

module.exports = { initializeSocket };
