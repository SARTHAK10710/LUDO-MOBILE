const express = require('express');
const { createServer } = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');

const path = require('path');
const fs = require('fs');
function getSharedPath() {
  if (fs.existsSync('/app/shared/db.js')) return '/app/shared';
  return path.join(__dirname, '..', '..', 'shared');
}
const pool = require(path.join(getSharedPath(), 'db'));
const { rateLimiters } = require(path.join(getSharedPath(), 'rateLimit'));

const { initializeSocket } = require('./socket/gameSocket');

const app = express();
const httpServer = createServer(app);
const PORT = process.env.PORT || 3003;

const io = new Server(httpServer, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
  pingTimeout: 60000,
  pingInterval: 25000,
});

app.use(helmet());
app.use(cors());
app.use(morgan('dev'));
app.use(express.json());

app.use(rateLimiters.general);

app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'game-service' });
});

app.get('/api/games/active', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT r.id, r.room_code, r.created_at, COUNT(rp.id) as player_count
       FROM rooms r
       JOIN room_players rp ON rp.room_id = r.id
       WHERE r.status = 'playing'
       GROUP BY r.id`
    );

    res.json({
      success: true,
      data: result.rows,
    });
  } catch (error) {
    console.error('Get active games error:', error);
    res.status(500).json({ success: false, message: 'Failed to get active games' });
  }
});

initializeSocket(io);

app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ success: false, message: 'Internal server error' });
});

const start = async () => {
  try {
    const client = await pool.connect();
    console.log('Connected to PostgreSQL');
    client.release();

    httpServer.listen(PORT, () => {
      console.log(`Game Service running on port ${PORT}`);
      console.log(`Socket.IO listening on port ${PORT}`);
    });
  } catch (err) {
    console.error('Failed to start Game Service:', err);
    process.exit(1);
  }
};

start();
