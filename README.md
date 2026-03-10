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
- Docker & Docker Compose
- React Native CLI
- Ngrok (for remote testing)

### 1. Secret Configuration (Required)
Since security files are ignored by git, you must create them manually:

1.  **Backend `.env`**: Create a `.env` in the root:
    ```env
    # Firebase
    FIREBASE_PROJECT_ID=ludo-c21f9
    # Postgres
    DB_HOST=postgres
    DB_PORT=5432
    DB_USER=ludo_admin
    DB_PASSWORD=ludo_secret_2026
    DB_NAME=ludo_db
    # Redis
    REDIS_HOST=redis
    REDIS_PORT=6379
    ```
2.  **Service Account**: Add `serviceAccountKey.json` to `services/shared/`.
3.  **Mobile Env**: Update `mobile/src/config/env.js` with your Ngrok/Localhost URL.

### 2. Running the Backend
```bash
# 1. Start Docker containers
docker compose up -d

# 2. Start API Gateway (Required for Tunneling)
node gateway.js
```

### 3. Testing with Friends (Remote)
To play with someone on another network:
1.  Run the **Gateway**: `node gateway.js`
2.  Start **Ngrok**: `ngrok http 3000`
3.  Give your friend the Ngrok URL and update it in your `mobile/src/config/env.js`.

### 4. Running the App
```bash
cd mobile
npm install
npx react-native run-android  # or run-ios
```

## API Gateway (Port 3000)
All microservices are unified through the gateway:
- `/api/users/*` -> User Service (3001)
- `/api/lobby/*` -> Lobby Service (3002)
- `/api/wallet/*` -> Wallet Service (3004)
- `/*` -> Game Service (3003) (Socket.IO + Active Games)
