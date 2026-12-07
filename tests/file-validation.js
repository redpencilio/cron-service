import assert from 'node:assert/strict';
import test from 'node:test';
import * as fs from 'node:fs/promises';
import { SCRIPT_DIR } from '../lib/constants.js';
import { verifyExecutablePath, makeFullScriptPath } from '../lib/file-validation.js';

test('script path creation forms paths for correct paths', _ => {
  assert.equal(
    makeFullScriptPath("padje.sh"),
    `${SCRIPT_DIR}/padje.sh`
  );
  assert.equal(
    makeFullScriptPath("compleet/van/het/padje.sh"),
    `${SCRIPT_DIR}/compleet/van/het/padje.sh`
  );
  assert.equal(
    makeFullScriptPath("./compleet/van/het/padje.sh"),
    `${SCRIPT_DIR}/compleet/van/het/padje.sh`
  );
});

test('script path creation returns null on bad paths', _ => {
  assert.equal(makeFullScriptPath("../../../../ik/steel/je/padje.sh"), null);
  assert.equal(makeFullScriptPath("ik/../../steel/je/padje.sh"), null);
  assert.equal(makeFullScriptPath("/../../../ik/../steel/je/padje.sh"), null);
  assert.equal(makeFullScriptPath("/ik/../steel/../je/padje.sh"), null);
});

test('script executability testing rejects non-existing files', async _ => {
  const scriptPath = makeFullScriptPath("padje.sh");
  assert.rejects(verifyExecutablePath(scriptPath));
});

test('script executability testing rejects non-executable files', async _ => {
  const scriptPath = "niet-uitvoerbaar-padje.sh";
  const file = await fs.open(scriptPath, 'w');
  await file.close();
  assert.rejects(verifyExecutablePath(scriptPath));
  await fs.rm(scriptPath);
});

test('script executability testing accepts executable files', async _ => {
  const scriptPath = "uitvoerbaar-padje.sh";
  const file = await fs.open(scriptPath, 'w+');
  await fs.chmod(scriptPath, 0o755);
  await file.close();
  await verifyExecutablePath(scriptPath);
  await fs.rm(scriptPath);
});
