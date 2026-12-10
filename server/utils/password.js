const crypto = require('crypto');

function generateTemporaryPassword(length = 14) {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%';
  return Array.from({ length }, () => alphabet[crypto.randomInt(alphabet.length)]).join('');
}

module.exports = { generateTemporaryPassword };
