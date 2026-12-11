const { describe, it } = require('node:test');
const assert = require('node:assert/strict');

const enums = require('../src/constants/enums');
const categoriesModule = require('../src/constants/categories');

describe('Constants & Enums Invariants', () => {
  it('contains required swap and verification statuses', () => {
    assert.ok(Array.isArray(enums.SwapStatuses));
    for (const status of ['pending', 'negotiating', 'scheduled', 'declined', 'completed']) {
      assert.ok(enums.SwapStatuses.includes(status), `Missing SwapStatus: ${status}`);
    }

    assert.ok(Array.isArray(enums.VerificationStatuses));
    for (const status of ['none', 'pending', 'verified', 'rejected']) {
      assert.ok(enums.VerificationStatuses.includes(status), `Missing VerificationStatus: ${status}`);
    }
  });

  it('contains expected skill levels', () => {
    assert.deepEqual(enums.SkillLevels, ['Beginner', 'Intermediate', 'Advanced', 'Expert']);
  });

  it('maintains 20 main categories with valid subcategories and lookup helper', () => {
    const entries = Object.entries(categoriesModule.CATEGORY_STRUCTURE);
    assert.equal(entries.length, 20, `Expected 20 categories, got ${entries.length}`);
    assert.equal(enums.SkillCategories.length, 20);

    let totalSubcategories = 0;

    for (const [categoryName, data] of entries) {
      assert.ok(Array.isArray(data.subcategories), `Missing subcategories array for ${categoryName}`);
      assert.ok(data.subcategories.length > 0, `Expected non-empty subcategories for ${categoryName}`);

      for (const sub of data.subcategories) {
        assert.equal(typeof sub, 'string');
        assert.ok(sub.trim().length > 0);
        totalSubcategories += 1;
      }
    }

    assert.ok(totalSubcategories >= 230, `Unexpectedly low subcategory count: ${totalSubcategories}`);
    assert.equal(typeof categoriesModule.findCategoryForSubcategory('Python'), 'string');
    assert.equal(typeof categoriesModule.findCategoryForSubcategory('First Aid'), 'string');
    assert.equal(categoriesModule.findCategoryForSubcategory('NonExistentSubcategoryXYZ'), null);
  });
});
