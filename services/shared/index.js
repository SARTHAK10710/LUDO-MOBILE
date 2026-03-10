/**
 * Shared module resolver
 * Works both in local development and inside Docker containers
 */
const path = require('path');
const fs = require('fs');

function resolveSharedPath(moduleName) {
  // Try Docker path first: /app/shared/
  const dockerPath = path.join('/app', 'shared', moduleName);
  if (fs.existsSync(dockerPath)) {
    return dockerPath;
  }

  // Fall back to local development path: ../../shared/
  const localPath = path.join(__dirname, '..', '..', 'shared', moduleName);
  if (fs.existsSync(localPath)) {
    return localPath;
  }

  // Try relative to services/
  const servicesPath = path.join(__dirname, '..', '..', '..', 'shared', moduleName);
  if (fs.existsSync(servicesPath)) {
    return servicesPath;
  }

  throw new Error(`Cannot find shared module: ${moduleName}`);
}

const db = require(resolveSharedPath('db.js'));
const redis = require(resolveSharedPath('redis.js'));
const { admin, verifyFirebaseToken } = require(resolveSharedPath('firebase.js'));

module.exports = { db, redis, admin, verifyFirebaseToken };
