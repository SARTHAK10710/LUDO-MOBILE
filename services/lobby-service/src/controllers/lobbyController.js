const path = require('path');
const fs = require('fs');
function getSharedPath() {
  if (fs.existsSync('/app/shared/db.js')) return '/app/shared';
  return path.join(__dirname, '..', '..', '..', 'shared');
}
const pool = require(path.join(getSharedPath(), 'db'));
const redis = require(path.join(getSharedPath(), 'redis'));

const COLORS = ['red', 'green', 'yellow', 'blue'];

/**
 * Generate a random 6-character room code
 */
function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

/**
 * Get user ID from Firebase UID
 */
async function getUserId(firebaseUid) {
  const result = await pool.query(
    'SELECT id FROM users WHERE firebase_uid = $1',
    [firebaseUid]
  );
  return result.rows.length > 0 ? result.rows[0].id : null;
}

/**
 * Create a new game room
 */
const createRoom = async (req, res) => {
  const client = await pool.connect();
  try {
    const userId = await getUserId(req.user.uid);
    if (!userId) {
      client.release();
      return res.status(404).json({ success: false, message: 'User not found. Please register first.' });
    }

    const { entry_fee = 0 } = req.body;

    await client.query('BEGIN');

    // Deduct entry fee from wallet if > 0
    if (entry_fee > 0) {
      const walletCheck = await client.query(
        'SELECT id, balance FROM wallets WHERE user_id = $1 FOR UPDATE',
        [userId]
      );

      if (walletCheck.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({ success: false, message: 'Wallet not found' });
      }

      if (walletCheck.rows[0].balance < entry_fee) {
        await client.query('ROLLBACK');
        return res.status(400).json({ success: false, message: `Insufficient balance. Need ${entry_fee} coins.` });
      }

      await client.query(
        'UPDATE wallets SET balance = balance - $1 WHERE user_id = $2',
        [entry_fee, userId]
      );

      await client.query(
        `INSERT INTO transactions (wallet_id, type, amount, description)
         VALUES ($1, 'debit', $2, $3)`,
        [walletCheck.rows[0].id, entry_fee, 'Room entry fee']
      );
    }

    let roomCode;
    let codeExists = true;
    while (codeExists) {
      roomCode = generateRoomCode();
      const existing = await client.query('SELECT id FROM rooms WHERE room_code = $1', [roomCode]);
      codeExists = existing.rows.length > 0;
    }

    const roomResult = await client.query(
      `INSERT INTO rooms (host_id, room_code, status, max_players, entry_fee)
       VALUES ($1, $2, 'waiting', 4, $3) RETURNING *`,
      [userId, roomCode, entry_fee]
    );

    const room = roomResult.rows[0];

    await client.query(
      `INSERT INTO room_players (room_id, user_id, color) VALUES ($1, $2, $3)`,
      [room.id, userId, COLORS[0]]
    );

    await client.query('COMMIT');

    await redis.setex(
      `room:${room.id}`,
      3600,
      JSON.stringify({
        id: room.id,
        roomCode: room.room_code,
        hostId: userId,
        status: 'waiting',
        players: [{ userId, color: COLORS[0] }],
        maxPlayers: 4,
        entryFee: entry_fee,
      })
    );

    res.status(201).json({
      success: true,
      message: 'Room created',
      data: {
        id: room.id,
        roomCode: room.room_code,
        status: room.status,
        maxPlayers: room.max_players,
        entryFee: room.entry_fee,
        playerCount: 1,
      },
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Create room error:', error);
    res.status(500).json({ success: false, message: 'Failed to create room' });
  } finally {
    client.release();
  }
};

/**
 * Join an existing room by room code
 */
const joinRoom = async (req, res) => {
  const client = await pool.connect();
  try {
    const userId = await getUserId(req.user.uid);
    if (!userId) {
      client.release();
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const { roomCode } = req.params;

    const roomResult = await client.query(
      `SELECT * FROM rooms WHERE room_code = $1 AND status = 'waiting'`,
      [roomCode.toUpperCase()]
    );

    if (roomResult.rows.length === 0) {
      client.release();
      return res.status(404).json({ success: false, message: 'Room not found or already started' });
    }

    const room = roomResult.rows[0];

    const alreadyJoined = await client.query(
      'SELECT id FROM room_players WHERE room_id = $1 AND user_id = $2',
      [room.id, userId]
    );

    if (alreadyJoined.rows.length > 0) {
      client.release();
      return res.status(409).json({ success: false, message: 'Already in this room' });
    }

    const currentPlayers = await client.query(
      'SELECT color FROM room_players WHERE room_id = $1',
      [room.id]
    );

    if (currentPlayers.rows.length >= room.max_players) {
      client.release();
      return res.status(400).json({ success: false, message: 'Room is full' });
    }

    await client.query('BEGIN');

    // Deduct entry fee from wallet if > 0
    const entryFee = room.entry_fee || 0;
    if (entryFee > 0) {
      const walletCheck = await client.query(
        'SELECT id, balance FROM wallets WHERE user_id = $1 FOR UPDATE',
        [userId]
      );

      if (walletCheck.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({ success: false, message: 'Wallet not found' });
      }

      if (walletCheck.rows[0].balance < entryFee) {
        await client.query('ROLLBACK');
        return res.status(400).json({ success: false, message: `Insufficient balance. Need ${entryFee} coins.` });
      }

      await client.query(
        'UPDATE wallets SET balance = balance - $1 WHERE user_id = $2',
        [entryFee, userId]
      );

      await client.query(
        `INSERT INTO transactions (wallet_id, type, amount, description)
         VALUES ($1, 'debit', $2, $3)`,
        [walletCheck.rows[0].id, entryFee, `Entry fee for room ${room.room_code}`]
      );
    }

    const takenColors = currentPlayers.rows.map((p) => p.color);
    const availableColor = COLORS.find((c) => !takenColors.includes(c));

    await client.query(
      'INSERT INTO room_players (room_id, user_id, color) VALUES ($1, $2, $3)',
      [room.id, userId, availableColor]
    );

    await client.query('COMMIT');

    const cachedRoom = await redis.get(`room:${room.id}`);
    if (cachedRoom) {
      const roomData = JSON.parse(cachedRoom);
      roomData.players.push({ userId, color: availableColor });
      await redis.setex(`room:${room.id}`, 3600, JSON.stringify(roomData));
    }

    const playerCount = currentPlayers.rows.length + 1;

    res.json({
      success: true,
      message: 'Joined room successfully',
      data: {
        roomId: room.id,
        roomCode: room.room_code,
        color: availableColor,
        playerCount,
      },
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Join room error:', error);
    res.status(500).json({ success: false, message: 'Failed to join room' });
  } finally {
    client.release();
  }
};

/**
 * List available rooms
 */
const listRooms = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT r.id, r.room_code, r.status, r.max_players, r.entry_fee, r.created_at,
              u.username as host_name,
              COUNT(rp.id) as player_count
       FROM rooms r
       JOIN users u ON u.id = r.host_id
       LEFT JOIN room_players rp ON rp.room_id = r.id
       WHERE r.status = 'waiting'
       GROUP BY r.id, u.username
       ORDER BY r.created_at DESC
       LIMIT 20`
    );

    res.json({ success: true, data: result.rows });
  } catch (error) {
    console.error('List rooms error:', error);
    res.status(500).json({ success: false, message: 'Failed to list rooms' });
  }
};

/**
 * Get room details
 */
const getRoomDetails = async (req, res) => {
  try {
    const { roomId } = req.params;

    const roomResult = await pool.query(
      `SELECT r.*, u.username as host_name
       FROM rooms r
       JOIN users u ON u.id = r.host_id
       WHERE r.id = $1`,
      [roomId]
    );

    if (roomResult.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Room not found' });
    }

    const playersResult = await pool.query(
      `SELECT rp.color, rp.is_ready, rp.joined_at,
              u.id as user_id, u.username, u.avatar_url, u.games_won
       FROM room_players rp
       JOIN users u ON u.id = rp.user_id
       WHERE rp.room_id = $1
       ORDER BY rp.joined_at`,
      [roomId]
    );

    res.json({
      success: true,
      data: { ...roomResult.rows[0], players: playersResult.rows },
    });
  } catch (error) {
    console.error('Get room details error:', error);
    res.status(500).json({ success: false, message: 'Failed to get room details' });
  }
};

/**
 * Matchmaking
 */
const matchmake = async (req, res) => {
  try {
    const userId = await getUserId(req.user.uid);
    if (!userId) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const entryFee = 100;

    // Check balance before allowing into queue
    const walletCheck = await pool.query('SELECT balance FROM wallets WHERE user_id = $1', [userId]);
    if (walletCheck.rows.length === 0 || walletCheck.rows[0].balance < entryFee) {
      return res.status(400).json({ success: false, message: `Insufficient balance. Need ${entryFee} coins to matchmake.` });
    }

    const queueKey = 'matchmaking:queue';
    await redis.zadd(queueKey, Date.now(), userId.toString());

    const queueSize = await redis.zcard(queueKey);

    if (queueSize >= 4) {
      const players = await redis.zrange(queueKey, 0, 3);
      await redis.zremrangebyrank(queueKey, 0, 3);

      let roomCode;
      let codeExists = true;
      while (codeExists) {
        roomCode = generateRoomCode();
        const existing = await pool.query('SELECT id FROM rooms WHERE room_code = $1', [roomCode]);
        codeExists = existing.rows.length > 0;
      }

      const hostId = parseInt(players[0]);
      const roomResult = await pool.query(
        `INSERT INTO rooms(host_id, room_code, status, max_players, entry_fee)
         VALUES($1, $2, 'waiting', 4, $3) RETURNING * `,
        [hostId, roomCode, entryFee]
      );

      const room = roomResult.rows[0];

      // Insert players and deduct the entry fee
      for (let i = 0; i < players.length; i++) {
        const playerId = parseInt(players[i]);
        await pool.query(
          'INSERT INTO room_players (room_id, user_id, color) VALUES ($1, $2, $3)',
          [room.id, playerId, COLORS[i]]
        );

        // Debit wallet
        const wResult = await pool.query(
          'UPDATE wallets SET balance = balance - $1 WHERE user_id = $2 RETURNING id',
          [entryFee, playerId]
        );

        if (wResult.rows.length > 0) {
          await pool.query(
            `INSERT INTO transactions(wallet_id, type, amount, description)
             VALUES($1, 'debit', $2, 'Matchmaking entry fee')`,
            [wResult.rows[0].id, entryFee]
          );
        }
      }

      await redis.setex(
        `room: ${room.id}`,
        3600,
        JSON.stringify({
          id: room.id,
          roomCode: room.room_code,
          hostId,
          status: 'waiting',
          players: players.map((p, i) => ({ userId: parseInt(p), color: COLORS[i] })),
          maxPlayers: 4,
          entryFee: entryFee,
        })
      );

      for (const playerId of players) {
        await redis.publish(
          `matchmake: ${playerId}`,
          JSON.stringify({ roomId: room.id, roomCode: room.room_code })
        );
      }

      return res.json({
        success: true,
        message: 'Match found!',
        data: { roomId: room.id, roomCode: room.room_code },
      });
    }

    res.json({
      success: true,
      message: 'Added to matchmaking queue',
      data: { position: queueSize, status: 'waiting' },
    });
  } catch (error) {
    console.error('Matchmake error:', error);
    res.status(500).json({ success: false, message: 'Matchmaking failed' });
  }
};

/**
 * Leave a room
 */
const leaveRoom = async (req, res) => {
  try {
    const userId = await getUserId(req.user.uid);
    if (!userId) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const { roomId } = req.params;

    await pool.query(
      'DELETE FROM room_players WHERE room_id = $1 AND user_id = $2',
      [roomId, userId]
    );

    const remaining = await pool.query(
      'SELECT COUNT(*) as count FROM room_players WHERE room_id = $1',
      [roomId]
    );

    if (parseInt(remaining.rows[0].count) === 0) {
      await pool.query('DELETE FROM rooms WHERE id = $1', [roomId]);
      await redis.del(`room: ${roomId}`);
    } else {
      const cachedRoom = await redis.get(`room: ${roomId}`);
      if (cachedRoom) {
        const roomData = JSON.parse(cachedRoom);
        roomData.players = roomData.players.filter((p) => p.userId !== userId);
        await redis.setex(`room: ${roomId}`, 3600, JSON.stringify(roomData));
      }
    }

    res.json({ success: true, message: 'Left room' });
  } catch (error) {
    console.error('Leave room error:', error);
    res.status(500).json({ success: false, message: 'Failed to leave room' });
  }
};

module.exports = {
  createRoom,
  joinRoom,
  listRooms,
  getRoomDetails,
  matchmake,
  leaveRoom,
};
