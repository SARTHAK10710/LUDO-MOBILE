const express = require('express');
const router = express.Router();
const walletController = require('../controllers/walletController');

const path = require('path');
const fs = require('fs');
function getSharedPath() {
  if (fs.existsSync('/app/shared/firebase.js')) return '/app/shared';
  return path.join(__dirname, '..', '..', '..', 'shared');
}
const { verifyFirebaseToken } = require(path.join(getSharedPath(), 'firebase'));
const { validate, validateQuery, schemas } = require(path.join(getSharedPath(), 'validation'));

router.use(verifyFirebaseToken);

router.get('/balance', walletController.getBalance);
router.post('/credit', validate(schemas.walletTransaction), walletController.credit);
router.post('/debit', validate(schemas.walletTransaction), walletController.debit);
router.get('/transactions', validateQuery(schemas.pagination), walletController.getTransactions);

module.exports = router;
