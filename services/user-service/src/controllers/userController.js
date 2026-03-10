const path = require('path');
const fs = require('fs');
function getSharedPath() {
  if (fs.existsSync('/app/shared/db.js')) return '/app/shared';
  return path.join(__dirname, '..', '..', '..', 'shared');
}
const pool = require(path.join(getSharedPath(), 'db'));

/**
 * Register a new user (called after Firebase signup)
 */
const register = async (req, res) => {
  try {
    const { uid } = req.user;
    const { username } = req.body;

    if (!username || username.length < 3 || username.length > 50) {
      return res.status(400).json({
        success: false,
        message: 'Username must be between 3 and 50 characters',
      });
    }

    // Check if user already exists
    const existingUser = await pool.query(
      'SELECT id FROM users WHERE firebase_uid = $1',
      [uid]
    );

    if (existingUser.rows.length > 0) {
      return res.status(409).json({
        success: false,
        message: 'User already registered',
      });
    }

    // Check if username is taken
    const existingUsername = await pool.query(
      'SELECT id FROM users WHERE username = $1',
      [username]
    );

    if (existingUsername.rows.length > 0) {
      return res.status(409).json({
        success: false,
        message: 'Username already taken',
      });
    }

    // Create user (wallet is auto-created via DB trigger)
    const result = await pool.query(
      'INSERT INTO users (firebase_uid, username) VALUES ($1, $2) RETURNING *',
      [uid, username]
    );

    res.status(201).json({
      success: true,
      message: 'User registered successfully',
      data: result.rows[0],
    });
  } catch (error) {
    console.error('Register error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to register user',
    });
  }
};

/**
 * Get current user's profile (by Firebase UID)
 */
const getProfile = async (req, res) => {
  try {
    const { uid } = req.user;

    const result = await pool.query(
      `SELECT u.*, w.balance as wallet_balance
       FROM users u
       LEFT JOIN wallets w ON w.user_id = u.id
       WHERE u.firebase_uid = $1`,
      [uid]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    res.json({
      success: true,
      data: {
        ...result.rows[0],
        email: req.user.email // Include email from Firebase Auth token
      },
    });
  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get profile',
    });
  }
};

/**
 * Get user profile by user ID
 */
const getProfileById = async (req, res) => {
  try {
    const { id } = req.params;

    const result = await pool.query(
      `SELECT id, username, avatar_url, games_played, games_won, created_at
       FROM users WHERE id = $1`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    res.json({
      success: true,
      data: result.rows[0],
    });
  } catch (error) {
    console.error('Get profile by ID error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get profile',
    });
  }
};

/**
 * Update user profile
 */
const updateProfile = async (req, res) => {
  try {
    const { uid } = req.user;
    const { username, avatar_url } = req.body;

    const updates = [];
    const values = [];
    let paramIndex = 1;

    if (username) {
      const existing = await pool.query(
        'SELECT id FROM users WHERE username = $1 AND firebase_uid != $2',
        [username, uid]
      );

      if (existing.rows.length > 0) {
        return res.status(409).json({
          success: false,
          message: 'Username already taken',
        });
      }

      updates.push(`username = $${paramIndex++}`);
      values.push(username);
    }

    if (avatar_url !== undefined) {
      updates.push(`avatar_url = $${paramIndex++}`);
      values.push(avatar_url);
    }

    if (updates.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No fields to update',
      });
    }

    values.push(uid);
    const result = await pool.query(
      `UPDATE users SET ${updates.join(', ')} WHERE firebase_uid = $${paramIndex} RETURNING *`,
      values
    );

    res.json({
      success: true,
      message: 'Profile updated',
      data: result.rows[0],
    });
  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update profile',
    });
  }
};

/**
 * Get user stats
 */
const getStats = async (req, res) => {
  try {
    const { uid } = req.user;

    const result = await pool.query(
      `SELECT u.games_played, u.games_won,
              CASE WHEN u.games_played > 0 
                   THEN ROUND((u.games_won::decimal / u.games_played) * 100, 1) 
                   ELSE 0 END as win_rate,
              w.balance as wallet_balance
       FROM users u
       LEFT JOIN wallets w ON w.user_id = u.id
       WHERE u.firebase_uid = $1`,
      [uid]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    res.json({
      success: true,
      data: result.rows[0],
    });
  } catch (error) {
    console.error('Get stats error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get stats',
    });
  }
};

/**
 * Get leaderboard (top 50 players by wins)
 */
const getLeaderboard = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, username, avatar_url, games_played, games_won,
              CASE WHEN games_played > 0 
                   THEN ROUND((games_won::decimal / games_played) * 100, 1) 
                   ELSE 0 END as win_rate
       FROM users
       WHERE games_played > 0
       ORDER BY games_won DESC, win_rate DESC
       LIMIT 50`
    );

    res.json({
      success: true,
      data: result.rows,
    });
  } catch (error) {
    console.error('Get leaderboard error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get leaderboard',
    });
  }
};

/**
 * Get user's match history
 */
const getMatchHistory = async (req, res) => {
  try {
    const { uid } = req.user;
    const limit = parseInt(req.query.limit) || 20;
    const offset = parseInt(req.query.offset) || 0;

    const userResult = await pool.query(
      'SELECT id FROM users WHERE firebase_uid = $1',
      [uid]
    );

    if (userResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    const userId = userResult.rows[0].id;

    const result = await pool.query(
      `SELECT m.id, m.duration_seconds, m.finished_at,
              mp.color, mp.position, mp.tokens_home,
              m.winner_id,
              winner.username as winner_name
       FROM match_players mp
       JOIN matches m ON m.id = mp.match_id
       LEFT JOIN users winner ON winner.id = m.winner_id
       WHERE mp.user_id = $1
       ORDER BY m.finished_at DESC
       LIMIT $2 OFFSET $3`,
      [userId, limit, offset]
    );

    res.json({
      success: true,
      data: result.rows,
    });
  } catch (error) {
    console.error('Get match history error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get match history',
    });
  }
};

module.exports = {
  register,
  getProfile,
  getProfileById,
  updateProfile,
  getStats,
  getLeaderboard,
  getMatchHistory,
};
