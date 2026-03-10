import { ENV } from './env';

const API_HOST = ENV?.API_HOST || '127.0.0.1';
const IS_TUNNEL = API_HOST.includes('loca.lt') || API_HOST.includes('ngrok');
const PROTOCOL = IS_TUNNEL ? 'https' : 'http';

const API_CONFIG = {
  HOST: API_HOST,
  USER_SERVICE: IS_TUNNEL ? `${PROTOCOL}://${API_HOST}/api` : `${PROTOCOL}://${API_HOST}:3001/api`,
  LOBBY_SERVICE: IS_TUNNEL ? `${PROTOCOL}://${API_HOST}/api` : `${PROTOCOL}://${API_HOST}:3002/api`,
  GAME_SERVICE: IS_TUNNEL ? `${PROTOCOL}://${API_HOST}` : `${PROTOCOL}://${API_HOST}:3003`,
  WALLET_SERVICE: IS_TUNNEL ? `${PROTOCOL}://${API_HOST}/api` : `${PROTOCOL}://${API_HOST}:3004/api`,
};

export default API_CONFIG;
