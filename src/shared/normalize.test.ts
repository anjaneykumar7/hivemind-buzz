import { test } from 'node:test';
import assert from 'node:assert/strict';
import { answerKey, checkAnswers, cleanAnswer, isBlocked } from './normalize.ts';

test('cleans case, punctuation, emoji and articles', () => {
  assert.equal(cleanAnswer('  MILK!! 🥛 '), 'milk');
  assert.equal(cleanAnswer('The Remote'), 'remote');
  assert.equal(cleanAnswer("alarm didn’t go off"), "alarm didn't go off");
});

test('singularizes and applies aliases', () => {
  assert.equal(answerKey('Keys'), 'key');
  assert.equal(answerKey('car keys', { 'car key': 'key' }), 'key');
  assert.equal(answerKey('Cherries'), 'cherry');
  assert.equal(answerKey('boxes'), 'box');
  assert.equal(answerKey('glass'), 'glass');
});

test('singular and plural of -ie and -y words match', () => {
  const pairs = [
    ['cookie', 'Cookies'],
    ['movie', 'movies'],
    ['pie', 'pies'],
    ['hoodie', 'hoodies'],
    ['cherry', 'cherries'],
    ['battery', 'batteries'],
  ];
  for (const [one, many] of pairs) {
    assert.equal(answerKey(one!), answerKey(many!), `${one} / ${many}`);
  }
});

test('rejects duplicates after normalization', () => {
  const p = checkAnswers(['Milk', 'eggs', 'milks']);
  assert.equal(p?.index, 2);
});

test('rejects too-short and blocked answers', () => {
  assert.equal(checkAnswers(['a', 'eggs', 'milk'])?.index, 0);
  assert.ok(checkAnswers(['eggs', 'milk', 'shit'])?.message.includes('friendly'));
});

test('blocks slurs and spaced-out swears', () => {
  for (const bad of ['f u c k', 'Bullshit', 'rape', 'Nazis', 'kys', 'faggot']) {
    assert.equal(isBlocked(bad), true, bad);
  }
});

test('does not block innocent words that contain a blocked word', () => {
  for (const ok of ['grapes', 'grape juice', 'therapist', 'drapes', 'skyscraper', 'sky', 'fagioli']) {
    assert.equal(isBlocked(ok), false, ok);
  }
});

test('accepts three good answers', () => {
  assert.equal(checkAnswers(['milk', 'eggs', 'butter']), null);
});
