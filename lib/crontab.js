import assert from 'node:assert/strict';
import os from 'node:os';
import * as fs from 'node:fs/promises';
import { CRONTAB_DIR, SCRIPT_DIR, CRONTAB_VARIABLES } from './constants.js';
import cronFieldParser from './cron-field-parser.js';
import { serialize } from './crontab-serialization.js';
import { makeFullScriptPath, verifyExecutablePath } from './file-validation.js';

/**
 * Builds an in-memory crontab for the current user from scheduled scripts,
 * which can then be written to a crontab file.
 */
export default class Crontab {
  /**
   * Creates an empty crontab.
   *
   * @throws {Error} when the platform is not Linux
   */
  constructor() {
    // This was only tested on Linux-based platforms.
    assert.equal(os.platform(), 'linux');
    this.tab = new Map();
  }

  /**
   * Schedules a script at the given cadence, filling omitted cron fields
   * with their default value so the script executes daily at midnight.
   *
   * @param {Object} cadence - possibly incomplete object of cron field names
   *   (`minute`, `hour`, `day`, `month`, `weekday`) mapped to strings
   * @param {String} script - name of the script to schedule
   * @param {String} [scriptDir=SCRIPT_DIR] - directory containing the script
   * @returns {Promise<void>}
   * @throws {Error} when the full script path does not exist or is not executable
   */
  async schedule(cadence, script, scriptDir=SCRIPT_DIR) {
    // Default is to execute every day at 00:00 (midnight).
    const { minute = '0', hour = '0', day = '*', month = '*', weekday = '*' } = cadence;
    const scriptPath = makeFullScriptPath(script, scriptDir);

    try {
      await verifyExecutablePath(scriptPath);
    } catch {
      throw new Error(`The path '${scriptPath}' does not exist, or is not executable.`);
    }

    this.tab.set(scriptPath, {
      minute: cronFieldParser.parseMinute(minute),
      hour: cronFieldParser.parseHour(hour),
      day: cronFieldParser.parseDay(day),
      month: cronFieldParser.parseMonth(month),
      weekday: cronFieldParser.parseWeekday(weekday),
    });
  }

  /**
   * Serializes the crontab entries as a JSON string.
   *
   * @returns {String} the crontab entries as a JSON string.
   */
  get serializedContents() {
    return JSON.stringify([...this.tab.entries()]);
  }

  /**
   * Writes the crontab, including the configured environment variables, for
   * to a file named `cron-service` in the given directory.
   *
   * @param {String} [crontabDir=CRONTAB_DIR] - directory to write the crontab file to
   * @returns {Promise<void>}
   * @throws {Error} when the crontab file cannot be written
   */
  async write(crontabDir = CRONTAB_DIR) {
    const crontabPath = `${crontabDir}/cron-service`;
    const buffer = [];

    buffer.push(`SHELL=${CRONTAB_VARIABLES.SHELL}`);

    for (const [scriptPath, cadence] of this.tab.entries()) {
      buffer.push(serialize(cadence, scriptPath));
    }

    // Crontabs require a newline before EOF
    buffer.push("");

    try {
      await fs.writeFile(crontabPath, buffer.join('\n'));
    } catch (error) {
      throw new Error(`an error occured while trying to write: '${crontabPath}': ${error}`);
    }
  }
}
