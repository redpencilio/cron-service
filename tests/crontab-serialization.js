import assert from 'node:assert/strict';
import test from 'node:test';
import os from 'node:os';
import { serialize } from '../lib/crontab-serialization.js';

const USER = os.userInfo().username;

test('serialization produces wildcard entries', _ => {
  const cadence = {
    minute: { kind: 'wildcard' },
    hour: { kind: 'wildcard' },
    day: { kind: 'wildcard' },
    month: { kind: 'wildcard' },
    weekday: { kind: 'wildcard' }
  };
  assert.equal(serialize(cadence, 'script.sh'), `* * * * * ${USER} script.sh`);
});

test('serialization produces stepped wildcard entries', _ => {
  const cadence = {
    minute: { kind: 'wildcard', step: 5 },
    hour: { kind: 'wildcard' },
    day: { kind: 'wildcard' },
    month: { kind: 'wildcard' },
    weekday: { kind: 'wildcard' }
  };
  assert.equal(serialize(cadence, 'script.sh'), `*/5 * * * * ${USER} script.sh`);
});

test('serialization produces number entries', _ => {
  const cadence = {
    minute: { kind: 'number', value: 30 },
    hour: { kind: 'number', value: 4 },
    day: { kind: 'wildcard' },
    month: { kind: 'number', value: 12 },
    weekday: { kind: 'wildcard' }
  };
  assert.equal(serialize(cadence, 'script.sh'), `30 4 * 12 * ${USER} script.sh`);
});

test('serialization produces stepped number entries', _ => {
  const cadence = {
    minute: { kind: 'number', value: 10, step: 2 },
    hour: { kind: 'wildcard' },
    day: { kind: 'wildcard' },
    month: { kind: 'wildcard' },
    weekday: { kind: 'wildcard' }
  };
  assert.equal(serialize(cadence, 'script.sh'), `10/2 * * * * ${USER} script.sh`);
});

test('serialization produces range entries', _ => {
  const cadence = {
    minute: { kind: 'range', rangeBegin: 1, rangeEnd: 5 },
    hour: { kind: 'range', rangeBegin: 9, rangeEnd: 17 },
    day: { kind: 'wildcard' },
    month: { kind: 'wildcard' },
    weekday: { kind: 'range', rangeBegin: 1, rangeEnd: 5 }
  };
  assert.equal(serialize(cadence, 'script.sh'), `1-5 9-17 * * 1-5 ${USER} script.sh`);
});

test('serialization produces stepped range entries', _ => {
  const cadence = {
    minute: { kind: 'range', rangeBegin: 0, rangeEnd: 59, step: 15 },
    hour: { kind: 'wildcard' },
    day: { kind: 'wildcard' },
    month: { kind: 'wildcard' },
    weekday: { kind: 'wildcard' }
  };
  assert.equal(serialize(cadence, 'script.sh'), `0-59/15 * * * * ${USER} script.sh`);
});

test('serialization produces list entries', _ => {
  const cadence = {
    minute: { kind: 'list', values: [
      { kind: 'number', value: 15 },
      { kind: 'range', rangeBegin: 30, rangeEnd: 45 }
    ] },
    hour: { kind: 'wildcard' },
    day: { kind: 'wildcard' },
    month: { kind: 'wildcard' },
    weekday: { kind: 'wildcard' }
  };
  assert.equal(serialize(cadence, 'script.sh'), `15, 30-45 * * * * ${USER} script.sh`);
});

test('serialization rejects unknown field kinds', _ => {
  const cadence = {
    minute: { kind: 'nope' },
    hour: { kind: 'wildcard' },
    day: { kind: 'wildcard' },
    month: { kind: 'wildcard' },
    weekday: { kind: 'wildcard' }
  };
  assert.throws(_ => serialize(cadence, 'script.sh'));
});
