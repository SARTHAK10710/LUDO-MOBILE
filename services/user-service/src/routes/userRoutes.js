const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');

const path = require('path');
const fs = require('fs');
function getSharedPath() {
  if (fs.existsSync('/app/shared/firebase.js')) return '/app/shared';
  return path.join(__dirname, '..', '..', '..', 'shared');
}
const { verifyFirebaseToken } = require(path.join(getSharedPath(), 'firebase'));
const { validate, validateQuery, schemas } = require(path.join(getSharedPath(), 'validation'));

// Public routes
router.get('/leaderboard', userController.getLeaderboard);

// Protected routes (requires Firebase auth)
router.post('/register', verifyFirebaseToken, validate(schemas.register), userController.register);
router.get('/profile', verifyFirebaseToken, userController.getProfile);
router.get('/profile/:id', verifyFirebaseToken, userController.getProfileById);
router.put('/profile', verifyFirebaseToken, validate(schemas.updateProfile), userController.updateProfile);
router.get('/stats', verifyFirebaseToken, userController.getStats);
router.get('/match-history', verifyFirebaseToken, validateQuery(schemas.pagination), userController.getMatchHistory);

module.exports = router;
