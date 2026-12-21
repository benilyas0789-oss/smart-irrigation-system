import test from 'node:test';
import assert from 'node:assert/strict';
import { recommend } from '../src/services/irrigation.mjs';

const now = 1800000000000;
const plot = { mode: 'auto', minimum: 35, target: 50, secondsPerPoint: 1 };
const reading = { soilMoisture: 30, temperature: 25, timestamp: now, pump: false, source: 'simulated' };
const decide = (r, p) => recommend({ ...plot, ...p }, { ...reading, ...r }, now);

test('Sol sec en automatique', () => {
  assert.deepEqual(decide(), { reason: 'dry', durationSec: 20, command: 'start' });
});
test('Conseil seul en manuel', () => {
  assert.deepEqual(decide({}, { mode: 'manual' }), { reason: 'dry', durationSec: 20, command: null });
});
test('Plafond et arrondi', () => {
  assert.equal(decide({}, { secondsPerPoint: 5 }).durationSec, 60);
  assert.equal(decide({ soilMoisture: 30.5 }).durationSec, 20);
});
test('Hystérésis et arrêt à la cible', () => {
  assert.equal(decide({ soilMoisture: 35 }).command, null);
  assert.equal(decide({ pump: true, soilMoisture: 45 }).command, null);
  assert.equal(decide({ pump: true, soilMoisture: 50 }).command, 'stop');
});
test('Attente après arrêt', () => {
  assert.equal(decide({}, { lastStop: now - 29999 }).reason, 'settling');
  assert.equal(decide({}, { lastStop: now - 30000 }).command, 'start');
});
test('Aucun départ sur une mesure périmée ou future', () => {
  for (const offset of [-15001, 3001]) assert.equal(decide({ timestamp: now + offset }).command, null);
});
test('Rejet des configurations et mesures invalides', () => {
  for (const r of [{ soilMoisture: -1 }, { temperature: NaN }, { source: 'test' }, { pump: 1 }])
    assert.throws(() => decide(r), RangeError);
  assert.throws(() => decide({}, { target: 35 }), RangeError);
});
