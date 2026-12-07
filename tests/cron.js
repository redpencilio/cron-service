import assert from 'node:assert/strict';
import test from 'node:test';
import * as fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { loadConfigToCrontab } from '../lib/cron.js';

const USER = os.userInfo().username;

test('writes a correct crontab based on a correct config', async _ => {
  const configDirPath = path.join(os.tmpdir(), 'cron-config-');
  const scriptDirPath = path.join(os.tmpdir(), 'cron-script-');
  const cronDirPath = path.join(os.tmpdir(), 'cron-dir-');

  const configDir = await fs.mkdtemp(configDirPath);
  const scriptDir = await fs.mkdtemp(scriptDirPath);
  const cronDir = await fs.mkdtemp(cronDirPath);

  try {
    // setup some dummy script files
    const one = await fs.open(`${scriptDir}/one.sh`, 'w+');
    const two = await fs.open(`${scriptDir}/two.sh`, 'w+');
    await fs.chmod(`${scriptDir}/one.sh`, 0o755);
    await fs.chmod(`${scriptDir}/two.sh`, 0o755);
    await one.close();
    await two.close();

    // set up a dummy config
    const sourceConfig = {
      version: '0.1.0',
      scripts: [
        { script: 'one.sh', cadence: { minute: '*/1', hour: '*' } },
        { script: 'two.sh', cadence: { minute: '*/2', hour: '*' } }
      ]
    };

    await fs.writeFile(
      `${configDir}/config.json`,
      JSON.stringify(sourceConfig),
      { encoding: 'utf8' }
    );

    // do the thing™
    await loadConfigToCrontab(configDir, scriptDir, cronDir);

    // verify it has done the thing™
    const resultFile = await fs.readFile(`${cronDir}/cron-service`, 'utf-8');

    assert.equal(
      resultFile,
      `SHELL=/bin/sh
*/1 * * * * ${USER} ${scriptDir}/one.sh
*/2 * * * * ${USER} ${scriptDir}/two.sh
`
    );
  } finally {
    await fs.rm(scriptDir, { recursive: true, force: true });
    await fs.rm(configDir, { recursive: true, force: true });
    await fs.rm(cronDir, { recursive: true, force: true });
  }
});

test('logs an error to the console whenever something goes wrong', async _ => {
  const configDirPath = path.join(os.tmpdir(), 'cron-config-');
  const scriptDirPath = path.join(os.tmpdir(), 'cron-script-');
  const cronDirPath = path.join(os.tmpdir(), 'cron-dir-');

  const configDir = await fs.mkdtemp(configDirPath);
  const scriptDir = await fs.mkdtemp(scriptDirPath);
  const cronDir = await fs.mkdtemp(cronDirPath);

  // spy on console.log
  const originalConsoleLog = console.log;
  let logCalls = [];
  console.log = (...args) => logCalls.push(args);

  try {
    // no config.json is written to configDir,
    // so reading the config is bound to fail

    // do the thing™
    await loadConfigToCrontab(configDir, scriptDir, cronDir);

    // verify it logged the failure
    assert.equal(logCalls.length, 1);
    assert.equal(
      logCalls[0][0],
      'Failed to create a new crontab based on the config:\n'
    );
    assert.ok(logCalls[0][1] instanceof Error);
  } finally {
    console.log = originalConsoleLog;
    await fs.rm(scriptDir, { recursive: true, force: true });
    await fs.rm(configDir, { recursive: true, force: true });
    await fs.rm(cronDir, { recursive: true, force: true });
  }
});
