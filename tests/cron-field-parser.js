import assert from 'node:assert/strict';
import test from 'node:test';
import {
  parseMinute,
  parseHour,
  parseDay,
  parseMonth,
  parseWeekday,
} from '../lib/cron-field-parser.js';

test('parsing single numbers', _ => {
  assert.deepEqual(parseMinute("5"), { kind: "number", value: 5 });
  assert.deepEqual(parseHour("0"), { kind: "number", value: 0 });
  assert.deepEqual(parseDay("31"), { kind: "number", value: 31 });
});

test('parsing wildcards with and without steps', _ => {
  assert.deepEqual(parseMonth("*"), { kind: "wildcard" });
  assert.deepEqual(parseMinute("*/5"), { kind: "wildcard", step: 5 });
});

test('parsing ranges with and without steps', _ => {
  assert.deepEqual(parseHour("9-17"), { kind: "range", rangeBegin: 9, rangeEnd: 17 });
  assert.deepEqual(parseMinute("10-30/5"), { kind: "range", rangeBegin: 10, rangeEnd: 30, step: 5 });
  assert.deepEqual(parseWeekday("1-5"), { kind: "range", rangeBegin: 1, rangeEnd: 5 });
});

test('parsing open ranges keeps the upper bound unset', _ => {
  assert.deepEqual(parseDay("20"), { kind: "number", value: 20 });
});

test('parsing lists of numbers and ranges', _ => {
  assert.deepEqual(parseMonth("1,7,12"), {
    kind: "list",
    values: [
      { kind: "number", value: 1 },
      { kind: "number", value: 7 },
      { kind: "number", value: 12 },
    ],
  });
  assert.deepEqual(parseWeekday("0,2-4,6"), {
    kind: "list",
    values: [
      { kind: "number", value: 0 },
      { kind: "range", rangeBegin: 2, rangeEnd: 4 },
      { kind: "number", value: 6 },
    ],
  });
});

test('weekday field accepts 0 through 7', _ => {
  assert.deepEqual(parseWeekday("0"), { kind: "number", value: 0 });
  assert.deepEqual(parseWeekday("7"), { kind: "number", value: 7 });
  assert.deepEqual(parseWeekday("*/2"), { kind: "wildcard", step: 2 });
});

test('rejecting numbers outside the field bounds', _ => {
  assert.throws(_ => parseMinute("60"), /outside the range \[0,59\]/);
  assert.throws(_ => parseHour("24"), /outside the range \[0,23\]/);
  assert.throws(_ => parseDay("0"), /outside the range \[1,31\]/);
  assert.throws(_ => parseMonth("13"), /outside the range \[1,12\]/);
  assert.throws(_ => parseWeekday("8"), /outside the range \[0,7\]/);
});

test('rejecting invalid syntax', _ => {
  assert.throws(_ => parseMinute(""), /the field is empty/);
  assert.throws(_ => parseMinute("x"), /expected either a wildcard or a number/);
  assert.throws(_ => parseMinute("5-"), /expected more input, but the field ended/);
  assert.throws(_ => parseMinute("5,"), /expected more input, but the field ended/);
  assert.throws(_ => parseMinute(",5"), /expected either a wildcard or a number/);
  assert.throws(_ => parseMinute("5-2"), /ends at '2' before it begins at '5'/);
  assert.throws(_ => parseMinute("*/0"), /outside the range/);
  assert.throws(_ => parseMinute("*/"), /expected more input, but the field ended/);
  assert.throws(_ => parseMinute("*,5"), /expected a step/);
  assert.throws(_ => parseMinute("5--3"), /a range includes a number after/);
});

test('rejecting steps that do not apply', _ => {
  assert.throws(_ => parseMinute("5/*"), /a step includes a number after/);
  assert.throws(_ => parseMinute("*/2,3"), /a list cannot contain a wildcard/);
});
