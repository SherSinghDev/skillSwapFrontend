const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const jwtModulePath = path.resolve(__dirname, '../src/utils/jwt.js');

describe('JWT Utility', () => {
  let originalSecret;
  let jwtUtils;

  before(() => {
    originalSecret = process.env.JWT_SECRET;
    process.env.JWT_SECRET = 'test-secret-for-unit-tests';
    delete require.cache[jwtModulePath];
    jwtUtils = require(jwtModulePath);
  });

  after(() => {
    if (originalSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = originalSecret;
    }
    delete require.cache[jwtModulePath];
  });

  it('generates and verifies a valid token with userId', () => {
    const token = jwtUtils.generateToken('user-123');
    assert.equal(typeof token, 'string');
    assert.ok(token.length > 10);

    const decoded = jwtUtils.verifyToken(token);
    assert.equal(decoded.userId, 'user-123');
    assert.ok(decoded.exp > decoded.iat);
  });

  it('rejects a tampered or invalid token', () => {
    const token = jwtUtils.generateToken('user-123');
    const tampered = `${token}corrupted`;

    assert.throws(() => {
      jwtUtils.verifyToken(tampered);
    });
  });
});
