import assert from 'node:assert/strict';
import os from 'node:os';

/**
 * Serializes a cadence AST and script path into a single crontab entry line,
 * with the cadence fields separated from the script path by a tab.
 *
 * @param {Object} cadence - cadence AST with minute, hour, day, month and weekday fields
 * @param {String} scriptPath - path of the script to schedule
 * @returns {String} the crontab entry line
 */
export function serialize(cadence, scriptPath) {
  const user = os.userInfo().username;
  return `${ serializeCadence(cadence) } ${user} ${ scriptPath }`;
}

/**
 * Serializes a cadence AST into the five cron schedule fields.
 *
 * @param {Object} cadence - cadence AST with minute, hour, day, month and weekday fields
 * @returns {String} the space-separated crontab schedule fields
 */
function serializeCadence(cadence) {
  const { minute, hour, day, month, weekday } = cadence;
  const minuteStr = serializeField(minute);
  const hourStr = serializeField(hour);
  const dayStr = serializeField(day);
  const monthStr = serializeField(month);
  const weekdayStr = serializeField(weekday);

  return `${minuteStr} ${hourStr} ${dayStr} ${monthStr} ${weekdayStr}`;
}

/**
 * Dispatches on the kind of a cadence field AST and serializes it.
 *
 * @param {Object} ast - AST of a single crontab field
 * @returns {String} the serialized field
 * @throws {Error} when the AST kind is unknown
 */
function serializeField(ast) {
  switch (ast.kind) {
  case 'wildcard':
    return serializeWildcard(ast);
  case 'number':
    return serializeNumber(ast);
  case 'range':
    return serializeRange(ast);
  case 'list':
    return serializeList(ast);
  default:
    throw new Error(`unknown value encountered during crontab field serialization: ${value}`);
  }
}

/**
 * Serializes a wildcard field, optionally with a step value.
 *
 * @param {Object} ast - AST with kind 'wildcard' and an optional numeric step
 * @returns {String} `*` or `*` followed by a `/step` suffix
 */
function serializeWildcard(ast) {
  assert.equal(ast.kind, 'wildcard');

  return ast.step ? `*/${ast.step}` : '*';
}

/**
 * Serializes a number field, optionally with a step value.
 *
 * @param {Object} ast - AST with kind 'number', a numeric value and an optional numeric step
 * @returns {String} the number, or `value/step`
 */
function serializeNumber(ast) {
  assert.equal(ast.kind, 'number');
  assert.ok(typeof ast.value === 'number');

  return ast.step ? `${ast.value}/${ast.step}` : `${ast.value}`;
}

/**
 * Serializes a range field, optionally with a step value.
 *
 * @param {Object} ast - AST with kind 'range', numeric rangeBegin and rangeEnd,
 *   and an optional numeric step
 * @returns {String} `begin-end`, optionally suffixed with `/step`
 */
function serializeRange(ast) {
  assert.equal(ast.kind, 'range');
  assert.ok(typeof ast.rangeBegin === 'number');
  assert.ok(typeof ast.rangeEnd === 'number');

  return ast.step
    ? `${ast.rangeBegin}-${ast.rangeEnd}/${ast.step}`
    : `${ast.rangeBegin}-${ast.rangeEnd}`;
}

/**
 * Serializes a list field of numbers and ranges, joined by commas.
 *
 * @param {Object} ast - AST with kind 'list' and an array of number or range values
 * @returns {String} the comma-separated serialized values
 * @throws {Error} when a list value has an unexpected kind
 */
function serializeList(ast) {
  assert.equal(ast.kind, 'list');
  assert.ok(Array.isArray(ast.values));

  return ast.values.map(value => {
    switch (value.kind) {
    case 'number':
      return serializeNumber(value);
    case 'range':
      return serializeRange(value);
    default:
      throw new Error(`unknown value encountered during list serialization: ${value}`);
    }
  }).join(', ');
}
