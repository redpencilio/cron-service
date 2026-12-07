import * as fs from 'node:fs/promises';
import path from 'node:path';
import { CONFIG_DIR } from './constants.js';

/**
 * Top-level keys a config file may contain.
 */
const CONFIG_KEYS = ['version', 'scripts'];

/**
 * Keys a script entry in the scripts array may contain.
 */
const SCRIPT_KEYS = ['script', 'cadence'];

/**
 * Cron fields a cadence may specify, in crontab order.
 */
const CADENCE_KEYS = ['minute', 'hour', 'day', 'month', 'weekday'];

/**
 * Reads and parses the config.json file located in the given directory,
 * which defaults to the configured configuration directory, and validates
 * its contents:
 *
 * - the top-level key set is exactly `{ version, scripts }`
 * - `version` matches '0.1.0'
 * - `scripts` is an array of objects with `{ script, cadence }` keys, where
 *   `script` is a string and `cadence` is a possibly incomplete object of
 *   cron field names (`minute`, `hour`, `day`, `month`, `weekday`) mapped
 *   to strings
 * - any unrecognized key at any level causes an error
 *
 * @param {String} [configDir=CONFIG_DIR] - directory containing the config file
 * @returns {Promise<Object>} the parsed and validated contents of the config file
 * @throws {Error} when the file is missing, invalid JSON, or fails validation
 */
export async function read(configDir = CONFIG_DIR) {
  const configPath = path.resolve(configDir, 'config.json');
  const contents = await fs.readFile(configPath, 'utf8');
  const config = JSON.parse(contents);

  validateConfig(config, configPath);
  return config;
}

/**
 * Validates the parsed config contents against the expected structure,
 * throwing an error that mentions the config file path when invalid.
 *
 * @param {Object} config - parsed contents of a config.json file
 * @param {String} configPath - path the config was read from, used in error messages
 * @returns {void}
 * @throws {Error} when the config does not match the expected structure
 */
function validateConfig(config, configPath) {
  const error = message => new Error(`Invalid config file '${configPath}': ${message}`);

  assertNoUnknownKeys(config, CONFIG_KEYS, 'top-level', error);

  if (config.version !== '0.1.0') {
    throw error(`expected version '0.1.0' but found '${config.version}'`);
  }

  if (!Array.isArray(config.scripts)) {
    throw error("expected 'scripts' to be an array");
  }

  config.scripts.forEach((entry, index) => {
    validateScriptEntry(entry, index, error);
  });
}

/**
 * Validates a single entry of the scripts array.
 *
 * @param {Object} entry - an element of the scripts array
 * @param {Number} index - position of the entry in the scripts array
 * @param {Function} error - message-to-error function from validateConfig
 * @returns {void}
 * @throws {Error} when the entry does not match the expected structure
 */
function validateScriptEntry(entry, index, error) {
  const prefix = `scripts[${index}]`;

  if (typeof entry !== 'object' || entry === null || Array.isArray(entry)) {
    throw error(`expected ${prefix} to be an object`);
  }

  assertNoUnknownKeys(entry, SCRIPT_KEYS, prefix, error);

  if (typeof entry.script !== 'string') {
    throw error(`expected ${prefix}.script to be a string`);
  }

  validateCadence(entry.cadence, prefix, error);
}

/**
 * Validates the cadence object of a script entry. A cadence may be an
 * incomplete crontab specification: only the given cron field keys are
 * checked, any of them may be omitted, but unknown keys are rejected.
 *
 * @param {Object} cadence - cron field names mapped to field values
 * @param {String} prefix - entry location, used in error messages
 * @param {Function} error - message-to-error function from validateConfig
 * @returns {void}
 * @throws {Error} when the cadence is missing or contains invalid fields
 */
function validateCadence(cadence, prefix, error) {
  if (typeof cadence !== 'object' || cadence === null || Array.isArray(cadence)) {
    throw error(`expected ${prefix}.cadence to be an object`);
  }

  assertNoUnknownKeys(cadence, CADENCE_KEYS, `${prefix}.cadence`, error);

  for (const key of CADENCE_KEYS) {
    if (key in cadence && typeof cadence[key] !== 'string') {
      throw error(`expected ${prefix}.cadence.${key} to be a string`);
    }
  }
}

/**
 * Checks that every key of the given object is part of the allowed keys,
 * throwing an error listing the unrecognized keys otherwise.
 *
 * @param {Object} object - object whose keys should be checked
 * @param {Array<String>} allowedKeys - the only keys the object may have
 * @param {String} prefix - object location, used in error messages
 * @param {Function} error - message-to-error function from validateConfig
 * @returns {void}
 * @throws {Error} when the object contains unknown keys
 */
function assertNoUnknownKeys(object, allowedKeys, prefix, error) {
  const unknownKeys = Object.keys(object).filter(key => !allowedKeys.includes(key));
  if (unknownKeys.length > 0) {
    throw error(
      `unrecognized key(s) in ${prefix}: ${unknownKeys.map(key => `'${key}'`).join(', ')}`
    );
  }
}
