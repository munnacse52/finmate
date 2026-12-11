import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const rulesText = fs.readFileSync(new URL('./firestore.rules', import.meta.url), 'utf8');

test('firestore.rules uses rules_version 2 and default-deny catch-all', () => {
  assert.match(rulesText, /rules_version\s*=\s*'2';/);
  assert.match(rulesText, /match\s*\/\{document=\*\*\}\s*\{\s*allow\s+read,\s*write:\s*if\s+false;\s*\}/);
});

test('firestore.rules enforces verified owner isolation and email_verified on all collections', () => {
  assert.match(rulesText, /request\.auth\.uid\s*==\s*userId/);
  assert.match(rulesText, /request\.auth\.token\.email_verified\s*==\s*true/);
  assert.doesNotMatch(rulesText, /allow\s+(read|list|get)\s*:\s*if\s+isSignedIn\(\)\s*;/);
});

test('firestore.rules covers every collection declared in firebase-blueprint.json', () => {
  const blueprint = JSON.parse(fs.readFileSync(new URL('./firebase-blueprint.json', import.meta.url), 'utf8'));
  const expected = ['users/{userId}', 'private/{docId}', 'accounts/{accountId}', 'categories/{categoryId}', 'persons/{personId}', 'transactions/{txId}', 'goals/{goalId}'];
  for (const path of expected) {
    assert.ok(rulesText.includes(path), `Missing rules match block for ${path}`);
  }
  assert.equal(Object.keys(blueprint.firestore).length, expected.length);
});

test('firestore.rules enforces strict validation blueprints, affectedKeys, server timestamps, and id guards', () => {
  const helpers = [
    'isValidUserRoot',
    'isValidPrivateProfile',
    'isValidAccount',
    'isValidCategory',
    'isValidPerson',
    'isValidTransaction',
    'isValidGoal',
  ];
  for (const h of helpers) {
    assert.ok(rulesText.includes(h), `Missing validation helper ${h}`);
  }
  assert.match(rulesText, /affectedKeys\(\)\.hasOnly\(/);
  assert.match(rulesText, /serverCreatedAt\s*==\s*request\.time/);
  assert.match(rulesText, /serverUpdatedAt\s*==\s*request\.time/);
  assert.match(rulesText, /isValidId\(/);
});
