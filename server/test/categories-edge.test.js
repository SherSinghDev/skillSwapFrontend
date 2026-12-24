const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const categoriesMod = require('../src/constants/categories');

describe('Categories Edge Cases', () => {
  it('exports a category lookup helper', () => {
    assert.equal(typeof categoriesMod.findCategoryForSubcategory, 'function');
  });

  it('returns null for unknown or empty subcategory', () => {
    assert.equal(categoriesMod.findCategoryForSubcategory('NonExistentSubcategory'), null);
    assert.equal(categoriesMod.findCategoryForSubcategory(''), null);
  });
});
