import assert from 'node:assert/strict';
import test from 'node:test';
import * as fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { read } from '../lib/config-reader.js';

test('read parses a minimal config file', async _ => {
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'cron-config-'));
  const configPath = path.join(tempDir, 'config.json');
  await fs.writeFile(
    configPath,
    JSON.stringify({ version: '0.1.0', scripts: [] }),
    { encoding: 'utf8' }
  );

  const config = await read(tempDir);
  assert.equal(typeof config, 'object');
  assert.ok(Array.isArray(config.scripts));

  await fs.rm(tempDir, { recursive: true, force: true });
});

test('read parses the example config file', async _ => {
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'cron-config-'));
  const configPath = path.join(tempDir, 'config.json');
  await fs.copyFile(
    path.resolve('examples/config.json'),
    configPath
  );

  const config = await read(tempDir);
  assert.equal(config.version, '0.1.0');
  assert.equal(config.scripts[0].cadence.minute, '*/1');
  assert.deepEqual(
    config.scripts.map(script => script.script),
    ['i-am-a-shell-script-and-i-must-scream.sh', 'shu.sh']
  );

  await fs.rm(tempDir, { recursive: true, force: true });
});

test('read rejects when the config file is missing', async _ => {
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'cron-config-'));
  await assert.rejects(read(tempDir));
  await fs.rm(tempDir, { recursive: true, force: true });
});

test('read rejects when the config has an unexpected version', async _ => {
  await assertReadRejects({ version: '0.2.0', scripts: [] });
});

test('read rejects when the scripts key is missing', async _ => {
  await assertReadRejects({ version: '0.1.0' });
});

test('read rejects when scripts is not an array', async _ => {
  await assertReadRejects({ version: '0.1.0', scripts: 'shu.sh' });
});

test('read rejects when a script entry is not an object', async _ => {
  await assertReadRejects({ version: '0.1.0', scripts: ['shu.sh'] });
});

test('read rejects when a script entry lacks a script key', async _ => {
  await assertReadRejects({ version: '0.1.0', scripts: [{ cadence: {} }] });
});

test('read rejects when the script key is not a string', async _ => {
  await assertReadRejects({ version: '0.1.0', scripts: [{ script: 42, cadence: {} }] });
});

test('read rejects when a script entry lacks a cadence key', async _ => {
  await assertReadRejects({ version: '0.1.0', scripts: [{ script: 'shu.sh' }] });
});

test('read rejects when the cadence is not an object', async _ => {
  await assertReadRejects({
    version: '0.1.0',
    scripts: [{ script: 'shu.sh', cadence: 'every minute' }]
  });
});

test('read accepts an incomplete cadence specification', async _ => {
  const config = await readConfig({
    version: '0.1.0',
    scripts: [{ script: 'shu.sh', cadence: { minute: '*/1' } }]
  });

  assert.deepEqual(config.scripts[0].cadence, { minute: '*/1' });
});

test('read rejects when a cadence field is not a string', async _ => {
  await assertReadRejects({
    version: '0.1.0',
    scripts: [{ script: 'shu.sh', cadence: { minute: 5 } }]
  });
});

test('read rejects when a top-level key is unrecognized', async _ => {
  await assertReadRejects({
    version: '0.1.0',
    scripts: [],
    schedules: []
  });
});

test('read rejects when a script entry has an unrecognized key', async _ => {
  await assertReadRejects({
    version: '0.1.0',
    scripts: [{ script: 'shu.sh', cadence: {}, description: 'bla' }]
  });
});

test('read rejects when the cadence has an unrecognized key', async _ => {
  await assertReadRejects({
    version: '0.1.0',
    scripts: [{ script: 'shu.sh', cadence: { minutes: '*/1' } }]
  });
});

test('read rejects when the config file is not valid JSON', async _ => {
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'cron-config-'));
  const configPath = path.join(tempDir, 'config.json');
  await fs.writeFile(configPath, 'definitely not json', { encoding: 'utf8' });

  await assert.rejects(read(tempDir));
  await fs.rm(tempDir, { recursive: true, force: true });
});

async function readConfig(config) {
  const tempDir = await writeConfigDir(config);
  try {
    return await read(tempDir);
  } finally {
    await fs.rm(tempDir, { recursive: true, force: true });
  }
}

async function assertReadRejects(config) {
  const tempDir = await writeConfigDir(config);
  try {
    await assert.rejects(read(tempDir));
  } finally {
    await fs.rm(tempDir, { recursive: true, force: true });
  }
}

async function writeConfigDir(config) {
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'cron-config-'));
  await fs.writeFile(
    path.join(tempDir, 'config.json'),
    JSON.stringify(config),
    { encoding: 'utf8' }
  );
  return tempDir;
}
