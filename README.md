# Ludo Multiplayer App

A real-time multiplayer Ludo game built with microservices architecture.

## Tech Stack

- **Frontend**: React Native (CLI), JavaScript, Zustand, Socket.IO Client
- **Backend**: Node.js, Express, Socket.IO
- **Auth**: Firebase Authentication
- **Database**: PostgreSQL 17+
- **Cache/Pub-Sub**: Redis
- **Deployment**: Docker & Docker Compose

## Project Structure

```
ludo-multiplayer/
├── docker-compose.yml          # Docker orchestration
├── database/
│   └── init.sql                # PostgreSQL schema
├── services/
│   ├── shared/                 # Shared modules (DB, Redis, Firebase)
│   ├── user-service/           # User profiles, stats, leaderboard
│   ├── lobby-service/          # Room creation, matchmaking
│   ├── game-service/           # Real-time Ludo engine + Socket.IO
│   └── wallet-service/         # Coin system, transactions
└── mobile/                     # React Native app
```

## Backend Services

| Service | Port | Description |
|---------|------|-------------|
| User Service | 3001 | Profiles, stats, leaderboard |
| Lobby Service | 3002 | Room creation, matchmaking |
| Game Service | 3003 | Real-time gameplay (Socket.IO) |
| Wallet Service | 3004 | Coin balance, transactions |

## Setup

### Prerequisites
- Node.js 18+
- PostgreSQL 17+
- Redis 7+
- Docker & Docker Compose
- React Native CLI

### Database Setup
```bash
# Create database
psql -U postgres -c "CREATE DATABASE ludo_db"

# Run schema
psql -U postgres -d ludo_db -f database/init.sql
```

### Running with Docker
```bash
docker compose up --build
```

### Running Services Individually
```bash
# Install dependencies for each service
cd services/user-service && npm install
cd services/lobby-service && npm install
cd services/game-service && npm install
cd services/wallet-service && npm install

# Start each service
cd services/user-service && npm start
cd services/lobby-service && npm start
cd services/game-service && npm start
cd services/wallet-service && npm start
```

### React Native App
```bash
cd mobile
npm install
npx react-native run-android  # or run-ios
```

## API Endpoints

### User Service (Port 3001)
- `POST /api/users/register` - Register after Firebase signup
- `GET /api/users/profile` - Get current user profile
- `PUT /api/users/profile` - Update profile
- `GET /api/users/leaderboard` - Top 50 players
- `GET /api/users/match-history` - Match history

### Lobby Service (Port 3002)
- `POST /api/lobby/create` - Create a room
- `POST /api/lobby/join/:roomCode` - Join room by code
- `GET /api/lobby/rooms` - List available rooms
- `POST /api/lobby/matchmake` - Auto matchmaking

### Wallet Service (Port 3004)
- `GET /api/wallet/balance` - Get balance
- `POST /api/wallet/credit` - Add coins
- `POST /api/wallet/debit` - Deduct coins
- `GET /api/wallet/transactions` - Transaction history

### Game Service (Port 3003) - Socket.IO Events
- `game:join` - Join game room
- `game:roll-dice` - Roll dice
- `game:move-token` - Move a token
- `game:state` - Game state broadcast
- `game:turn` - Turn notification
