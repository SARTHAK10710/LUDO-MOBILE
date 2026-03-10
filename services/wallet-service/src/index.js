const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const walletRoutes = require('./routes/walletRoutes');

const path = require('path');
const fs = require('fs');
function getSharedPath() {
  if (fs.existsSync('/app/shared/db.js')) return '/app/shared';
  return path.join(__dirname, '..', '..', 'shared');
}
const pool = require(path.join(getSharedPath(), 'db'));
const { rateLimiters } = require(path.join(getSharedPath(), 'rateLimit'));

const app = express();
const PORT = process.env.PORT || 3004;

app.use(helmet());
app.use(cors());
app.use(morgan('dev'));
app.use(express.json());

app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'wallet-service' });
});

app.use('/api/wallet', rateLimiters.wallet);

app.use('/api/wallet', walletRoutes);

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
      console.log(`Wallet Service running on port ${PORT}`);
    });
  } catch (err) {
    console.error('Failed to start Wallet Service:', err);
    process.exit(1);
  }
};

start();
