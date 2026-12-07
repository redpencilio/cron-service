import { CRONTAB_DIR, SCRIPT_DIR, CONFIG_DIR } from './constants.js';
import { read } from './config-reader.js';
import Crontab from './crontab.js';

/**
 * Loads the config from the given directory into a fresh crontab by
 * scheduling every script entry and writing the resulting crontab file.
 *
 * @param {String} [configDir=CONFIG_DIR] - directory containing the config file
 * @param {String} [scriptDir=SCRIPT_DIR] - directory containing the scheduled scripts
 * @param {String} [crontabDir=CRONTAB_DIR] - directory to write the crontab file to
 * @returns {Promise<Crontab>}
 */
export async function loadConfigToCrontab(
    configDir = CONFIG_DIR,
    scriptDir = SCRIPT_DIR,
    crontabDir = CRONTAB_DIR
) {
  try {
    const config = await read(configDir);
    const crontab = new Crontab();

    for (const { cadence, script } of config.scripts) {
      await crontab.schedule(cadence, script, scriptDir);
    }

    await crontab.write(crontabDir);

    return crontab;
  } catch (error) {
    console.log('Failed to create a new crontab based on the config:\n', error);
  }
}
