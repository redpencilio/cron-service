import { app } from 'mu';
import assert from 'node:assert/strict';
import { loadConfigToCrontab } from './lib/cron.js';

//////////////////////////
// Initialization Logic //
//////////////////////////

let _crontab = await loadConfigToCrontab();

console.log(`loaded crontab:\n${_crontab.serializedContents}`);

////////////
// Routes //
////////////

app.get('/status', handleIncomingStatusRequest);
app.post('/reset', handleIncomingResetRequest);

//////////////////////
// Request Handlers //
//////////////////////

/**
 * Responds to a GET on /status with the serialized contents of the
 * current crontab.
 *
 * @param {Object} request - incoming request object
 * @param {Object} response - outgoing response object
 * @returns {Promise<void>}
 */
async function handleIncomingStatusRequest(request, response) {
  try {
    assert.ok(request);
    assert.ok(response);

    response
      .status(200)
      .send(_crontab.serializedContents);
  } catch (error) {
    console.log(`Failed to process GET on /status: ${error}`);
    response.status(500).send();
  }
}

/**
 * Responds to a POST on /reset by rebuilding the crontab from the config
 * file, replacing the current one, and sending back the serialized
 * contents of the current crontab.
 *
 * @param {Object} request - incoming request object
 * @param {Object} response - outgoing response object
 * @returns {Promise<void>}
 */
async function handleIncomingResetRequest(request, response) {
  try {
    assert.ok(request);
    assert.ok(response);

    _crontab = await loadConfigToCrontab();

    response
      .status(200)
      .send(_crontab.serializedContents);

    console.log(`Reloaded the following cron config:\n${_crontab.serializedContents}`);
  } catch (error) {
    console.log(`Failed to process POST on /reset: ${error}`);
    response.status(500).send();
  }
}
