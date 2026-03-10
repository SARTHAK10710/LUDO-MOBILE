import axios from 'axios';
import API_CONFIG from '../config/api';
import useAuthStore from '../store/authStore';

function createApiClient(baseURL) {
  const client = axios.create({
    baseURL,
    timeout: 10000,
    headers: {
      'Content-Type': 'application/json',
    },
  });

  client.interceptors.request.use(
    async (config) => {
      const token = useAuthStore.getState().token;
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
      return config;
    },
    (error) => Promise.reject(error)
  );

  client.interceptors.response.use(
    (response) => response.data,
    (error) => {
      const message =
        error.response?.data?.message || error.message || 'Something went wrong';
      console.error('API Error:', message);
      return Promise.reject(new Error(message));
    }
  );

  return client;
}

const userApi = createApiClient(API_CONFIG.USER_SERVICE);
const lobbyApi = createApiClient(API_CONFIG.LOBBY_SERVICE);
const walletApi = createApiClient(API_CONFIG.WALLET_SERVICE);

export const userService = {
  register: (username) => userApi.post('/users/register', { username }),
  getProfile: () => userApi.get('/users/profile'),
  getProfileById: (id) => userApi.get(`/users/profile/${id}`),
  updateProfile: (data) => userApi.put('/users/profile', data),
  getStats: () => userApi.get('/users/stats'),
  getLeaderboard: () => userApi.get('/users/leaderboard'),
  getMatchHistory: (limit = 20, offset = 0) =>
    userApi.get(`/users/match-history?limit=${limit}&offset=${offset}`),
};

export const lobbyService = {
  createRoom: (entryFee = 0) => lobbyApi.post('/lobby/create', { entry_fee: entryFee }),
  joinRoom: (roomCode) => lobbyApi.post(`/lobby/join/${roomCode}`),
  listRooms: () => lobbyApi.get('/lobby/rooms'),
  getRoomDetails: (roomId) => lobbyApi.get(`/lobby/room/${roomId}`),
  matchmake: () => lobbyApi.post('/lobby/matchmake'),
  leaveRoom: (roomId) => lobbyApi.post(`/lobby/leave/${roomId}`),
};

export const walletService = {
  getBalance: () => walletApi.get('/wallet/balance'),
  credit: (amount, description) =>
    walletApi.post('/wallet/credit', { amount, description }),
  debit: (amount, description) =>
    walletApi.post('/wallet/debit', { amount, description }),
  getTransactions: (limit = 20, offset = 0) =>
    walletApi.get(`/wallet/transactions?limit=${limit}&offset=${offset}`),
};
