const path = require('path');
const fs = require('fs');
function getSharedPath() {
  if (fs.existsSync('/app/shared/db.js')) return '/app/shared';
  return path.join(__dirname, '..', '..', '..', 'shared');
}
const pool = require(path.join(getSharedPath(), 'db'));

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
 * Get wallet balance
 */
const getBalance = async (req, res) => {
  try {
    const userId = await getUserId(req.user.uid);
    if (!userId) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const result = await pool.query(
      'SELECT balance FROM wallets WHERE user_id = $1',
      [userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Wallet not found' });
    }

    res.json({
      success: true,
      data: { balance: result.rows[0].balance },
    });
  } catch (error) {
    console.error('Get balance error:', error);
    res.status(500).json({ success: false, message: 'Failed to get balance' });
  }
};

/**
 * Credit coins to wallet
 */
const credit = async (req, res) => {
  const client = await pool.connect();
  try {
    const userId = await getUserId(req.user.uid);
    if (!userId) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const { amount, description = 'Credit' } = req.body;

    if (!amount || amount <= 0) {
      return res.status(400).json({ success: false, message: 'Invalid amount' });
    }

    await client.query('BEGIN');

    const walletResult = await client.query(
      'UPDATE wallets SET balance = balance + $1 WHERE user_id = $2 RETURNING *',
      [amount, userId]
    );

    if (walletResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ success: false, message: 'Wallet not found' });
    }

    await client.query(
      `INSERT INTO transactions (wallet_id, type, amount, description)
       VALUES ($1, 'credit', $2, $3)`,
      [walletResult.rows[0].id, amount, description]
    );

    await client.query('COMMIT');

    res.json({
      success: true,
      message: 'Coins credited',
      data: { balance: walletResult.rows[0].balance },
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Credit error:', error);
    res.status(500).json({ success: false, message: 'Failed to credit coins' });
  } finally {
    client.release();
  }
};

/**
 * Debit coins from wallet
 */
const debit = async (req, res) => {
  const client = await pool.connect();
  try {
    const userId = await getUserId(req.user.uid);
    if (!userId) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const { amount, description = 'Debit' } = req.body;

    if (!amount || amount <= 0) {
      return res.status(400).json({ success: false, message: 'Invalid amount' });
    }

    await client.query('BEGIN');

    const checkResult = await client.query(
      'SELECT id, balance FROM wallets WHERE user_id = $1 FOR UPDATE',
      [userId]
    );

    if (checkResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ success: false, message: 'Wallet not found' });
    }

    if (checkResult.rows[0].balance < amount) {
      await client.query('ROLLBACK');
      return res.status(400).json({ success: false, message: 'Insufficient balance' });
    }

    const walletResult = await client.query(
      'UPDATE wallets SET balance = balance - $1 WHERE user_id = $2 RETURNING *',
      [amount, userId]
    );

    await client.query(
      `INSERT INTO transactions (wallet_id, type, amount, description)
       VALUES ($1, 'debit', $2, $3)`,
      [walletResult.rows[0].id, amount, description]
    );

    await client.query('COMMIT');

    res.json({
      success: true,
      message: 'Coins debited',
      data: { balance: walletResult.rows[0].balance },
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Debit error:', error);
    res.status(500).json({ success: false, message: 'Failed to debit coins' });
  } finally {
    client.release();
  }
};

/**
 * Get transaction history
 */
const getTransactions = async (req, res) => {
  try {
    const userId = await getUserId(req.user.uid);
    if (!userId) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const limit = parseInt(req.query.limit) || 20;
    const offset = parseInt(req.query.offset) || 0;

    const result = await pool.query(
      `SELECT t.id, t.type, t.amount, t.description, t.created_at
       FROM transactions t
       JOIN wallets w ON w.id = t.wallet_id
       WHERE w.user_id = $1
       ORDER BY t.created_at DESC
       LIMIT $2 OFFSET $3`,
      [userId, limit, offset]
    );

    res.json({
      success: true,
      data: result.rows,
    });
  } catch (error) {
    console.error('Get transactions error:', error);
    res.status(500).json({ success: false, message: 'Failed to get transactions' });
  }
};

module.exports = {
  getBalance,
  credit,
  debit,
  getTransactions,
};
