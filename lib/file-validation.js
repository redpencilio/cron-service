import * as fs from 'node:fs/promises';
import path from 'node:path';
import { SCRIPT_DIR } from './constants.js';

/**
 * Resolves when the file at scriptPath exists and is executable; the returned promise
 * rejects otherwise.
 *
 * @param {String} scriptPath - path of the script to check
 */
export async function verifyExecutablePath(scriptPath) {
  await fs.access(scriptPath, fs.constants.X_OK);
}

/**
 * Resolves a script path against the script directory, or returns null when
 * the path is unsafe.
 *
 * @param {String} scriptPath - relative script path inside the script directory
 * @param {String} [scriptDir=SCRIPT_DIR] - the script directory path
 * @returns {String|null} the resolved absolute path, or null for unsafe paths
 */
export function makeFullScriptPath(scriptPath, scriptDir=SCRIPT_DIR) {
  if (!isSafePath(scriptDir, scriptPath)) {
    return null;
  }
  return path.resolve(scriptDir, scriptPath);
}

/**
 * Checks whether a script path stays safely inside the script directory.
 *
 * @param {String} scriptPath - relative script path inside the script directory
 * @param {String} scriptDir - path of the script directory
 * @returns {boolean} true when the path cannot resolve outside the script directory
 */
function isSafePath(scriptDir, scriptPath) {
  if (!scriptPath) {
    return false;
  }

  // path.resolve ignores scriptDir when scriptPath is absolute,
  // this check covers both absolute and relative inputs.
  const relativePath = path.relative(scriptDir, path.resolve(scriptDir, scriptPath));

  if (relativePath === '..' || relativePath.startsWith('../')) {
    return false;
  }

  // Replace paths that resolve outside scriptDir.
  const removedParentRefs = relativePath
    // remove '.' paths
    .replace(/(?<=^|\/)\.(?=\/|$)/g, '')
    // remove '//', '///', '////', ...
    .replace(/\/{2,}/g, '/')
    // cancel out each 'segment/..' pair (single pass).
    .replace(/(^|\/)(?!\.\.(?:\/|$))[^/]+\/\.\.(?=\/|$)/g, '$1');

  // This check catches paths that traverse outside in the middle of the path
  // even when they resolve back inside.
  const LEFTOVER_PARENT_REFERENCE = /(?:^|\/)\.\.(?:\/|$)/;
  return !LEFTOVER_PARENT_REFERENCE.test(removedParentRefs);
}
