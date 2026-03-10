const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const lobbyRoutes = require('./routes/lobbyRoutes');

const path = require('path');
const fs = require('fs');
function getSharedPath() {
  if (fs.existsSync('/app/shared/db.js')) return '/app/shared';
  return path.join(__dirname, '..', '..', 'shared');
}
const pool = require(path.join(getSharedPath(), 'db'));
const { rateLimiters } = require(path.join(getSharedPath(), 'rateLimit'));

const app = express();
const PORT = process.env.PORT || 3002;

app.use(helmet());
app.use(cors());
app.use(morgan('dev'));
app.use(express.json());

app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'lobby-service' });
});

app.use('/api/lobby', rateLimiters.general);

app.use('/api/lobby', lobbyRoutes);

app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ success: false, message: 'Internal server error' });
});

const start = async () => {
  try {
    const client = await pool.connect();
    console.log('Connected to PostgreSQL');
    client.release();

    app.listen(PORT, () => {
      console.log(`Lobby Service running on port ${PORT}`);
    });
  } catch (err) {
    console.error('Failed to start Lobby Service:', err);
    process.exit(1);
  }
};

start();
