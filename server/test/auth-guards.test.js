const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const { generateToken } = require('../src/utils/jwt');

describe('Auth Token Guard Invariants', () => {
  it('generates a JWT containing userId and rejects expired tokens', () => {
    const token = generateToken('user_test_123');
    assert.equal(typeof token, 'string');
    const decoded = jwt.decode(token);
    assert.equal(decoded.userId, 'user_test_123');

    const secret = process.env.JWT_SECRET || 'dev-secret';
    const expired = jwt.sign({ userId: 'user_test_123' }, secret, { expiresIn: -1 });
    assert.throws(() => jwt.verify(expired, secret));
  });
});
