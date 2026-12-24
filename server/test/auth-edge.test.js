const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const jwtUtil = require('../src/utils/jwt');

describe('JWT Edge Cases', () => {
  it('rejects empty, malformed, or non-string tokens', () => {
    assert.throws(() => jwtUtil.verifyToken(''));
    assert.throws(() => jwtUtil.verifyToken('not.a.jwt'));
    assert.throws(() => jwtUtil.verifyToken(null));
  });
});
