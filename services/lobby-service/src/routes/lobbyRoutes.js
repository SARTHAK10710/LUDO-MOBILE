const express = require('express');
const router = express.Router();
const lobbyController = require('../controllers/lobbyController');

const path = require('path');
const fs = require('fs');
function getSharedPath() {
  if (fs.existsSync('/app/shared/firebase.js')) return '/app/shared';
  return path.join(__dirname, '..', '..', '..', 'shared');
}
const { verifyFirebaseToken } = require(path.join(getSharedPath(), 'firebase'));
const { validate, validateParams, schemas } = require(path.join(getSharedPath(), 'validation'));

router.use(verifyFirebaseToken);

router.post('/create', validate(schemas.createRoom), lobbyController.createRoom);
router.post('/join/:roomCode', validateParams(schemas.joinRoom), lobbyController.joinRoom);
router.get('/rooms', lobbyController.listRooms);
router.get('/room/:roomId', lobbyController.getRoomDetails);
router.post('/matchmake', lobbyController.matchmake);
router.post('/leave/:roomId', lobbyController.leaveRoom);

module.exports = router;
