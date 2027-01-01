// -----------------------------------------------------------------------------
// Orchestration tests: connection lifecycle, discovery, state publishing and
// command routing, driven entirely through fake collaborators.
// -----------------------------------------------------------------------------

import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { createLogger, GladysApiError } from '@gladysassistant/integration-sdk';
import { createHandlers } from '../src/handlers.js';
import {
  createTestGladys,
  assertNothingRefused,
  assertNoTestGladysRefused,
  makeFakeOverkizPool,
  makeFakeTimer,
  makeFakeClock,
  makeOverkizDevice,
  makeWaterHeater,
  makeHitachiAirToAirHeatPump,
  makeHitachiWifiBridge,
} from './helpers.js';

const logger = createLogger({ level: 'silent' });

const VALID_CONFIG = { server: 'somfy_europe', username: 'a@b.c', password: 'secret' };

function makeLight(states = { 'core:OnOffState': 'off', 'core:LightIntensityState': 40 }) {
  return makeOverkizDevice({
    uiClass: 'Light',
    commands: ['on', 'off', 'setIntensity'],
    states,
  });
}

function setup({
  config = VALID_CONFIG,
  devices = [makeLight()],
  startError = null,
  // Extra slots, as `makeFakeOverkiz` options: `{ 2: { devices: [...] } }`.
  accounts = {},
  logger: loggerOverride = logger,
} = {}) {
  const gladys = createTestGladys({ config });
  const pool = makeFakeOverkizPool({ 1: { devices, startError }, ...accounts });
  const scheduleTimer = makeFakeTimer();
  const clock = makeFakeClock();
  const handlers = createHandlers({
    gladys,
    createOverkiz: pool.createOverkiz,
    logger: loggerOverride,
    scheduleTimer,
    now: clock.now,
    sleep: clock.sleep,
  });
  return { gladys, overkiz: pool.get(1), pool, handlers, timer: scheduleTimer, clock };
}

afterEach(assertNoTestGladysRefused);

/** The state batches Gladys accepted, one per POST /state. */
const stateBatches = (gladys) => gladys.fake.bodies('POST', '/state').map((body) => body.states);

/** Forget what Gladys received so far, to assert on what comes next only. */
const forgetReceived = (gladys) => {
  assertNothingRefused(gladys);
  gladys.fake.requests.length = 0;
};

/** Make every `publishStates` call fail like a rate-limited host; returns the mock. */
const failPublishes = (t, gladys) =>
  t.mock.method(gladys, 'publishStates', async () => {
    throw new GladysApiError(429, 'TOO_MANY_REQUESTS', 'RATE_LIMIT_EXCEEDED: max 300 states');
  });

test('an incomplete configuration reports a status instead of connecting', async () => {
  const { gladys, overkiz, handlers } = setup({ config: { server: 'somfy_europe' } });

  await handlers.gladysConnected();

  assert.equal(overkiz.calls.start.length, 0);
  const [status] = gladys.fake.connectionStatuses;
  assert.equal(status.connected, false);
  assert.match(status.message.fr, /Configuration/);
});

test('a complete configuration connects, publishes the devices and their states', async () => {
  const { gladys, overkiz, handlers } = setup();

  await handlers.gladysConnected();

  assert.equal(overkiz.calls.start.length, 1);
  assert.equal(overkiz.calls.start[0].username, 'a@b.c');

  const discovered = gladys.fake.discoveredDevices;
  assert.equal(discovered.length, 1);
  assert.equal(discovered[0].features.length, 2);

  const published = gladys.fake.states;
  assert.deepEqual(
    published.map((s) => s.state).sort(),
    [0, 40], // OnOffState 'off' -> 0, LightIntensityState 40
  );

  assert.equal(gladys.fake.connectionStatus.connected, true);
});

test('a cover with a position but no open/close command logs its raw commands', async () => {
  const warnings = [];
  const fakeLogger = { ...logger, warn: (msg) => warnings.push(msg) };
  const device = makeOverkizDevice({
    uiClass: 'GarageDoor',
    commands: ['setClosure'],
    states: { 'core:ClosureState': 40 },
  });
  const { handlers } = setup({ devices: [device], logger: fakeLogger });

  await handlers.gladysConnected();

  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /GarageDoor/);
  assert.match(warnings[0], /setClosure/);
});

test('a cover with both a position and an open/close command logs nothing', async () => {
  const warnings = [];
  const fakeLogger = { ...logger, warn: (msg) => warnings.push(msg) };
  const device = makeOverkizDevice({
    uiClass: 'RollerShutter',
    commands: ['open', 'close', 'stop', 'setClosure'],
    states: { 'core:ClosureState': 40 },
  });
  const { handlers } = setup({ devices: [device], logger: fakeLogger });

  await handlers.gladysConnected();

  assert.equal(warnings.length, 0);
});

test('unchanged states are not republished', async () => {
  const { gladys, overkiz, handlers } = setup();
  await handlers.gladysConnected();
  const publishedBefore = stateBatches(gladys).length;

  overkiz.connected = true;
  await handlers.scan();

  assert.equal(
    stateBatches(gladys).length,
    publishedBefore,
    'no extra publish for identical states',
  );
});

test('an Overkiz state event publishes only the values that changed', async () => {
  const { gladys, overkiz, handlers } = setup();
  await handlers.gladysConnected();
  forgetReceived(gladys);

  await overkiz.onStates(overkiz.devices[0], [
    { name: 'core:OnOffState', value: 'on' }, // changed: 0 -> 1
    { name: 'core:LightIntensityState', value: 40 }, // unchanged
  ]);

  assert.equal(stateBatches(gladys).length, 1);
  assert.equal(stateBatches(gladys)[0].length, 1);
  assert.equal(stateBatches(gladys)[0][0].state, 1);
});

test('a state event for an unknown device is ignored', async () => {
  const { gladys, overkiz, handlers } = setup();
  await handlers.gladysConnected();
  forgetReceived(gladys);

  await overkiz.onStates(makeOverkizDevice({ deviceURL: 'io://other/1', uiClass: 'Light' }), [
    { name: 'core:OnOffState', value: 'on' },
  ]);

  assert.equal(stateBatches(gladys).length, 0);
});

test('a command is translated into an Overkiz execution', async () => {
  const shutter = makeOverkizDevice({
    uiClass: 'RollerShutter',
    commands: ['open', 'close', 'stop', 'setClosure'],
    states: { 'core:ClosureState': 100 },
  });
  const { overkiz, handlers } = setup({ devices: [shutter] });
  await handlers.gladysConnected();

  const gladysDevice = {
    external_id: 'ext:overkiz:overkiz:io-1234-5678-9012-12345678',
    name: 'Shutter',
  };
  const feature = { external_id: 'ext:overkiz:overkiz:io-1234-5678-9012-12345678:position' };
  await handlers.setValue(gladysDevice, feature, 70);

  assert.equal(overkiz.calls.execute.length, 1);
  assert.deepEqual(overkiz.calls.execute[0].command, { name: 'setClosure', parameters: [30] });
  assert.equal(overkiz.calls.execute[0].deviceUrl, shutter.deviceURL);
});

test('a command echoes the new value back immediately', async () => {
  const shutter = makeOverkizDevice({
    uiClass: 'RollerShutter',
    commands: ['open', 'close', 'stop', 'setClosure'],
    states: { 'core:ClosureState': 100 },
  });
  const { gladys, handlers } = setup({ devices: [shutter] });
  await handlers.gladysConnected();
  forgetReceived(gladys);

  const featureId = 'ext:overkiz:overkiz:io-1234-5678-9012-12345678:position';
  await handlers.setValue(
    { external_id: 'ext:overkiz:overkiz:io-1234-5678-9012-12345678', name: 'Shutter' },
    { external_id: featureId },
    70,
  );

  // Without this the UI would sit on the stale position for a whole polling
  // period.
  assert.deepEqual(gladys.fake.states, [{ device_feature_external_id: featureId, state: 70 }]);
});

// --- Cover state -------------------------------------------------------------

const COVER_ID = 'ext:overkiz:overkiz:io-1234-5678-9012-12345678';

/** A connected cover, with what Gladys received so far already forgotten. */
async function setupCover(overrides = {}) {
  const cover = makeOverkizDevice({
    uiClass: 'RollerShutter',
    commands: ['open', 'close', 'stop', 'setClosure'],
    states: { 'core:ClosureState': 100, 'core:OpenClosedState': 'closed' },
    ...overrides,
  });
  const context = setup({ devices: [cover] });
  await context.handlers.gladysConnected();
  const initial = [...context.gladys.fake.states];
  forgetReceived(context.gladys);
  return {
    ...context,
    cover,
    initial,
    command: (value) =>
      context.handlers.setValue(
        { external_id: COVER_ID, name: 'Shutter' },
        { external_id: `${COVER_ID}:state` },
        value,
      ),
    /** `overkiz-client` writes the values into the device before it emits. */
    report: async (states) => {
      const list = Object.entries(states).map(([name, value]) => ({ name, value }));
      cover.updateStates(list);
      await context.overkiz.onStates(cover, list);
    },
  };
}

/** Fire the pending timers, and let what they publish reach Gladys. */
const runTimers = async (timer) => {
  await timer.runAll();
  await new Promise((resolve) => {
    setImmediate(resolve);
  });
};

const coverValue = (key, state) => ({ device_feature_external_id: `${COVER_ID}:${key}`, state });

test('a cover opened from Gladys then closed from a remote shows as closed', async () => {
  const { gladys, initial, command, report } = await setupCover();
  assert.deepEqual(initial, [coverValue('position', 0), coverValue('state', -1)]);

  await command(1);
  await report({ 'core:ClosureState': 0, 'core:OpenClosedState': 'open' });
  // The state is not sent: Gladys saved the command itself, and a second
  // record would start the scenes triggered by it twice.
  assert.deepEqual(gladys.fake.states, [coverValue('position', 100)]);

  forgetReceived(gladys);
  await report({ 'core:ClosureState': 100, 'core:OpenClosedState': 'closed' });
  assert.deepEqual(gladys.fake.states, [coverValue('position', 0), coverValue('state', -1)]);
});

test('a cover stopped half-way shows as stopped, once', async () => {
  const { gladys, timer, report } = await setupCover();

  await report({ 'core:ClosureState': 60, 'core:OpenClosedState': 'open' });
  await report({ 'core:ClosureState': 50 });
  // Nothing says that it has stopped until it reports no new position.
  assert.deepEqual(gladys.fake.states, [coverValue('position', 40), coverValue('position', 50)]);

  forgetReceived(gladys);
  await runTimers(timer);
  assert.deepEqual(gladys.fake.states, [coverValue('state', 0)]);
});

test('a cover that does not say it moves keeps the command on its way', async () => {
  const { gladys, timer, command, report } = await setupCover();

  await command(1);
  for (const closure of [99, 60, 20, 1]) {
    await report({ 'core:ClosureState': closure });
  }
  await runTimers(timer);
  assert.deepEqual(gladys.fake.states, [
    coverValue('position', 1),
    coverValue('position', 40),
    coverValue('position', 80),
    coverValue('position', 99),
  ]);

  // Stopped from a remote on its way down.
  await command(-1);
  forgetReceived(gladys);
  await report({ 'core:ClosureState': 30 });
  await runTimers(timer);
  assert.deepEqual(gladys.fake.states, [coverValue('position', 70), coverValue('state', 0)]);
});

test('a scan does not bring the old state of a moving cover back', async () => {
  // With and without `core:MovingState`, which a cover only reports once it moves.
  for (const moving of [{}, { 'core:MovingState': false }]) {
    const { gladys, handlers, timer, clock, command, report } = await setupCover({
      states: { 'core:ClosureState': 100, ...moving },
    });

    await command(1);
    await handlers.scan();
    await report({ 'core:ClosureState': 60 });
    await handlers.scan();
    assert.deepEqual(gladys.fake.states, [coverValue('position', 40)]);

    await report({ 'core:ClosureState': 0 });
    await handlers.scan();
    await runTimers(timer);
    assert.deepEqual(gladys.fake.states, [coverValue('position', 40), coverValue('position', 100)]);

    // A cover that never moved ends up showing what it really is.
    await command(-1);
    forgetReceived(gladys);
    await handlers.scan();
    await runTimers(timer);
    assert.equal(stateBatches(gladys).length, 0, 'the command may still be running');
    await clock.sleep(2 * 60_000);
    await runTimers(timer);
    assert.deepEqual(gladys.fake.states, [coverValue('state', 1)]);
  }
});

test('a garage door without a position reports open and closed', async () => {
  const { gladys, initial, report } = await setupCover({
    uiClass: 'GarageDoor',
    controllableName: 'io:DynamicGarageDoor',
    commands: ['open', 'close', 'stop'],
    states: { 'core:OpenClosedState': 'closed' },
  });
  assert.deepEqual(initial, [coverValue('state', -1)]);

  await report({ 'core:OpenClosedState': 'open' });
  assert.deepEqual(gladys.fake.states, [coverValue('state', 1)]);
});

test('a cover says nothing of its state while it moves', async () => {
  const { gladys, command, report } = await setupCover({
    states: { 'core:ClosureState': 100, 'core:MovingState': false },
  });

  // Opened from Gladys: neither "closed" nor "stopped" on the way up.
  await command(1);
  await report({ 'core:MovingState': 'true' });
  await report({ 'core:ClosureState': '60' });
  await report({ 'core:ClosureState': '0', 'core:MovingState': 'false' });
  assert.deepEqual(gladys.fake.states, [coverValue('position', 40), coverValue('position', 100)]);

  // Closed back from a remote before it moved for good: only the end of the
  // move tells it, the position being the same as before.
  await report({ 'core:ClosureState': '100' });
  await command(1);
  forgetReceived(gladys);
  await report({ 'core:MovingState': 'true' });
  await report({ 'core:MovingState': 'false' });
  assert.deepEqual(gladys.fake.states, [coverValue('state', -1)]);
});

test('a cover command that fails puts the actual state back', async () => {
  const { gladys, overkiz, command } = await setupCover();

  await command(1);
  assert.equal(stateBatches(gladys).length, 0, 'Gladys saves the command itself');

  // Nothing moved, so no state event will ever correct it.
  overkiz.calls.execute[0].onFailure('FAILED');
  await new Promise((resolve) => {
    setImmediate(resolve);
  });
  assert.deepEqual(gladys.fake.states, [coverValue('state', -1)]);
});

test('a cover command replaced by another one does not bring the old state back', async () => {
  const { gladys, overkiz, command, report } = await setupCover();

  await command(1);
  await command(0);
  // Overkiz reports the first one as failed, with the cover still known as
  // closed: publishing that would start the scenes waiting for it to close.
  overkiz.calls.execute[0].onFailure('FAILED', 'CMDCANCELLED');
  await report({ 'core:ClosureState': 60, 'core:OpenClosedState': 'open' });

  assert.deepEqual(gladys.fake.states, [coverValue('position', 40)]);
});

test('a cover taken over by hand does not bring the old state back', async () => {
  for (const failureType of ['WHILEEXEC_MANUALLY_CONTROLLED', 'NONEXEC_MANUALLY_CONTROLLED']) {
    const { gladys, overkiz, timer, command, report } = await setupCover();

    await command(1);
    overkiz.calls.execute[0].onFailure('FAILED', failureType);
    await report({ 'core:ClosureState': 60, 'core:OpenClosedState': 'open' });
    await runTimers(timer);

    assert.deepEqual(gladys.fake.states, [coverValue('position', 40), coverValue('state', 0)]);
  }
});

test('a cover command without news from the cloud keeps the command', async () => {
  const { gladys, overkiz, command } = await setupCover();

  await command(1);
  overkiz.calls.execute[0].onFailure('TIMED_OUT');
  await new Promise((resolve) => {
    setImmediate(resolve);
  });
  assert.equal(stateBatches(gladys).length, 0);
});

test('a cover command the cloud refuses leaves the state alone', async (t) => {
  const { gladys, overkiz, command, report } = await setupCover();
  t.mock.method(overkiz, 'execute', async () => {
    throw new Error('refused');
  });

  await assert.rejects(() => command(1), /refused/);
  await report({ 'core:ClosureState': 100 });
  assert.equal(stateBatches(gladys).length, 0, 'still known as closed');
});

test('a one-way io cover keeps the last command after a reconnection', async () => {
  const { gladys, handlers, command } = await setupCover({
    controllableName: 'io:RollerShutterUnoIOComponent',
    states: { 'core:ClosureState': 124, 'core:OpenClosedState': 'open' },
  });

  await command(-1);
  await handlers.scan();
  assert.equal(stateBatches(gladys).length, 0, 'closed from Gladys, and still shown as such');
});

test('a cover that reports nothing keeps the last command', async () => {
  const { gladys, overkiz, initial, command } = await setupCover({ states: {} });
  assert.deepEqual(initial, []);

  await command(1);
  overkiz.calls.execute[0].onFailure('FAILED');
  assert.equal(stateBatches(gladys).length, 0);
});

test('the "My" button of a TaHoma Switch shutter is accepted by Gladys and sends goToAlias', async () => {
  const shutter = makeOverkizDevice({
    deviceURL: 'ogp://2117-8895-9275/10252080',
    uiClass: 'Shutter',
    controllableName: 'ogp:Shutter',
    commands: [
      'close',
      'goToAlias',
      'identify',
      'open',
      'saveAlias',
      'setClosure',
      'setName',
      'stop',
    ],
    states: { 'core:ClosureState': 0 },
    attributes: {
      'core:SupportedAliases': [{ id: '1', type: 'favorite1', features: ['openClosePosition'] }],
    },
  });
  const { gladys, overkiz, handlers } = setup({ devices: [shutter] });
  await handlers.gladysConnected();

  const [discovered] = gladys.fake.discoveredDevices;
  const my = discovered.features.find((f) => f.external_id.endsWith(':my_position'));
  assert.ok(my, 'the discovered shutter carries the "My" button');
  forgetReceived(gladys);

  await handlers.setValue(discovered, my, 1);

  assert.deepEqual(overkiz.calls.execute[0].command, { name: 'goToAlias', parameters: ['1'] });
  assert.equal(stateBatches(gladys).length, 0, 'a push button has no state to echo');
});

test('a command on an unknown device or feature is rejected', async () => {
  const { handlers } = setup();
  await handlers.gladysConnected();

  await assert.rejects(
    () => handlers.setValue({ external_id: 'ext:overkiz:overkiz:nope' }, { external_id: 'x' }, 1),
    /Unknown Overkiz device/,
  );
  await assert.rejects(
    () =>
      handlers.setValue(
        { external_id: 'ext:overkiz:overkiz:io-1234-5678-9012-12345678' },
        { external_id: 'ext:overkiz:overkiz:io-1234-5678-9012-12345678:nope' },
        1,
      ),
    /Unknown feature/,
  );
});

test('discovered devices opt out of Gladys polling', () => {
  // The Overkiz event poller pushes every change, so there is no onPoll handler
  // and the devices must not ask the Gladys scheduler to poll them.
  const { gladys, handlers } = setup();
  return handlers.gladysConnected().then(() => {
    assert.equal(handlers.poll, undefined);
    for (const device of gladys.fake.discoveredDevices) {
      assert.equal(device.should_poll, false);
    }
  });
});

test('a scan reconnects when the Overkiz client is down', async () => {
  const { overkiz, handlers } = setup();
  await handlers.gladysConnected();
  assert.equal(overkiz.calls.start.length, 1);

  overkiz.stop(); // the Overkiz session dropped in the meantime
  await handlers.scan();

  assert.equal(overkiz.calls.start.length, 2, 'the scan re-established the connection');
});

test('losing the Overkiz connection is reported to Gladys', async () => {
  const { gladys, overkiz, handlers } = setup();
  // The callback belongs to an account, which only exists once the
  // configuration has been read.
  await handlers.gladysConnected();

  overkiz.onConnectionChange(false);

  const status = gladys.fake.connectionStatus;
  assert.equal(status.connected, false);
  assert.match(status.message.fr, /Déconnecté/);
});

test('shutdown stops the Overkiz client', async () => {
  const { overkiz, handlers } = setup();
  await handlers.gladysConnected();

  handlers.shutdown('SIGTERM');

  assert.equal(overkiz.calls.stopped, 1);
});

test('the manifest actions are all exposed as handlers', () => {
  const { handlers } = setup();
  for (const handler of Object.values(handlers.actions)) {
    assert.equal(typeof handler, 'function');
  }
});

// --- "Test the connection" reports the truth ---------------------------------

test('testing the connection reports the real cause of a failure', async () => {
  // The regression this guards: a refused password used to answer
  // "Connection OK, 0 supported device(s) found." — in green, since the SDK
  // only shows red when the action handler throws.
  const { handlers } = setup({ startError: 'Error 401 Bad credentials (AUTHENTICATION_ERROR)' });
  await handlers.configUpdated(VALID_CONFIG);

  await assert.rejects(handlers.actions.test_connection(), /identifiants/);
});

test('testing the connection distinguishes an unreachable cloud', async () => {
  const { handlers } = setup({ startError: 'getaddrinfo ENOTFOUND ha101-1.overkiz.com' });
  await handlers.configUpdated(VALID_CONFIG);

  await assert.rejects(handlers.actions.test_connection(), /injoignable/);
});

test('testing the connection counts the supported devices on success', async () => {
  const { handlers } = setup();
  await handlers.configUpdated(VALID_CONFIG);

  const message = await handlers.actions.test_connection();

  assert.match(message.fr, /Connexion OK, 1 appareil/);
});

test('testing the connection asks for the missing configuration first', async () => {
  const { handlers } = setup({ config: {} });
  await handlers.gladysConnected();

  await assert.rejects(handlers.actions.test_connection(), /Configuration incomplète/);
});

// --- A failed publish must not lose the state --------------------------------

test('states are only remembered once Gladys accepted them', async (t) => {
  // The regression this guards: the values were recorded before publishing, so
  // a rejected batch was skipped forever by the deduplication.
  const { gladys, handlers, timer } = setup();
  const publishStates = failPublishes(t, gladys);

  await handlers.gladysConnected();
  assert.equal(stateBatches(gladys).length, 0, 'nothing got through');
  assert.equal(timer.pending.length, 1, 'a resynchronization was scheduled');

  publishStates.mock.restore();
  await timer.runAll();

  const published = gladys.fake.states;
  assert.deepEqual(
    published.map((s) => s.state).sort(),
    [0, 40],
    'the lost values were replayed, not swallowed',
  );
});

test('a failed publish schedules a single resynchronization', async (t) => {
  const { gladys, overkiz, handlers, timer } = setup();
  failPublishes(t, gladys);
  await handlers.gladysConnected();

  await overkiz.onStates(overkiz.devices[0], [{ name: 'core:OnOffState', value: 'on' }]);

  assert.equal(timer.pending.length, 1, 'failures coalesce into one pending replay');
});

test('shutdown cancels a pending resynchronization', async (t) => {
  const { gladys, handlers, timer } = setup();
  const publishStates = failPublishes(t, gladys);
  await handlers.gladysConnected();
  assert.equal(timer.pending.length, 1);

  handlers.shutdown('SIGTERM');
  publishStates.mock.restore();
  await timer.runAll();

  assert.equal(stateBatches(gladys).length, 0, 'the cancelled replay did not run');
});

// --- Reconnection: never re-authenticate for nothing --------------------------

test('a Gladys reconnection reuses the existing Overkiz session', async () => {
  // The regression this guards: every WebSocket reconnection triggered a full
  // Overkiz login, and Overkiz locks accounts that authenticate too often.
  const { gladys, overkiz, handlers } = setup();
  await handlers.gladysConnected();
  assert.equal(overkiz.calls.start.length, 1);

  await handlers.gladysConnected();

  assert.equal(overkiz.calls.start.length, 1, 'no second login');
  assert.equal(gladys.fake.connectionStatus.connected, true);
});

test('a Gladys reconnection after a credentials change does reconnect', async () => {
  const { gladys, overkiz, handlers } = setup();
  await handlers.gladysConnected();

  gladys.fake.config = { ...VALID_CONFIG, password: 'rotated' };
  await handlers.gladysConnected();

  assert.equal(overkiz.calls.start.length, 2);
});

test('saving an unchanged configuration keeps the session', async () => {
  const { overkiz, handlers } = setup();
  await handlers.gladysConnected();

  await handlers.configUpdated(VALID_CONFIG);

  assert.equal(overkiz.calls.start.length, 1);
});

test('saving a changed polling period reconnects', async () => {
  const { overkiz, handlers } = setup();
  await handlers.gladysConnected();

  await handlers.configUpdated({ ...VALID_CONFIG, polling_period: 60 });

  assert.equal(overkiz.calls.start.length, 2);
  assert.equal(overkiz.calls.start[1].polling_period, 60);
});

// --- Retry: only what can heal on its own -------------------------------------

test('an unreachable cloud is retried automatically', async () => {
  const { overkiz, handlers, timer } = setup({
    startError: 'getaddrinfo ENOTFOUND ha101-1.overkiz.com',
  });
  await handlers.configUpdated(VALID_CONFIG);
  assert.equal(overkiz.calls.start.length, 1);
  assert.equal(timer.pending.length, 1, 'a retry was armed');

  overkiz.startError = null; // the cloud came back
  await timer.runAll();

  assert.equal(overkiz.calls.start.length, 2);
  assert.equal(overkiz.connected, true);
});

test('a dropped link is reconnected, not just reported', async () => {
  // The regression this guards: `overkiz-client` STOPS its own refresh and
  // polling timers when it loses the session and never logs in again by itself,
  // so an account that dropped its link stayed silent until the user restarted
  // the integration — while the status claimed it was reconnecting.
  const { overkiz, handlers, timer } = setup();
  await handlers.gladysConnected();
  assert.equal(overkiz.calls.start.length, 1);

  overkiz.connected = false;
  overkiz.onConnectionChange(false);
  assert.equal(timer.pending.length, 1, 'a reconnection was armed');

  await timer.runAll();

  assert.equal(overkiz.calls.start.length, 2, 'the account logged in again');
  assert.equal(overkiz.connected, true);
});

test('a reconnection that hits a malformed response keeps retrying', async () => {
  // The sequence a user reported: the link dropped, and the reconnection met
  // an HTTP response the Overkiz cloud had sent malformed. No retry was armed
  // after it, and the account stayed offline for two days.
  const { overkiz, handlers, timer } = setup();
  await handlers.gladysConnected();

  overkiz.connected = false;
  overkiz.startError = 'Parse Error: Missing expected CR after response line';
  overkiz.onConnectionChange(false);
  await timer.runAll();
  assert.equal(overkiz.calls.start.length, 2);
  assert.equal(timer.pending.length, 1, 'another attempt was armed');

  overkiz.startError = null;
  await timer.runAll();
  assert.equal(overkiz.calls.start.length, 3);
  assert.equal(overkiz.connected, true);
});

test('a link that comes back on its own cancels the pending reconnection', async () => {
  const { overkiz, handlers, timer } = setup();
  await handlers.gladysConnected();

  // An expired token followed by a successful re-authentication: logging in
  // again on top of that is exactly what gets an Overkiz account locked.
  overkiz.onConnectionChange(false);
  overkiz.onConnectionChange(true);
  await timer.runAll();

  assert.equal(overkiz.calls.start.length, 1, 'no needless re-authentication');
});

test('a scan during a pending retry does not stack reconnections', async () => {
  const { overkiz, handlers, timer } = setup({ startError: 'Error 503' });
  await handlers.configUpdated(VALID_CONFIG);
  assert.equal(overkiz.calls.start.length, 1);

  // A scan reconnects a failing account without cancelling anything, so the
  // retry it schedules must REPLACE the pending one — leaving both armed makes
  // the attempts double at every round.
  await handlers.scan();

  const armed = timer.pending.filter((entry) => !entry.cancelled);
  assert.equal(armed.length, 1, 'only one reconnection is armed at a time');

  overkiz.startError = null;
  await timer.runAll();

  assert.equal(overkiz.calls.start.length, 3, 'the config update, the scan, and one retry');
});

test('a login that goes through before the device fetch fails does not reset the backoff', async () => {
  // `overkiz-client` reports `connect` as soon as the LOGIN succeeds, before
  // the device list is fetched. A cloud accepting logins but failing that
  // fetch used to reset the backoff at every attempt: one full login a minute
  // for as long as the outage lasted — how an Overkiz account gets locked.
  const { overkiz, handlers, timer } = setup({ startError: 'Error 503' });
  const start = overkiz.start;
  overkiz.start = async function (config) {
    this.onConnectionChange(true);
    return start.call(this, config);
  };
  await handlers.configUpdated(VALID_CONFIG);

  const delays = [];
  for (let attempt = 0; attempt < 3; attempt += 1) {
    delays.push(timer.pending.at(-1).delayMs);
    await timer.runAll();
  }
  assert.deepEqual(delays, [60_000, 120_000, 240_000]);

  // A connection that fully went through does reset it.
  overkiz.startError = null;
  await timer.runAll();
  assert.equal(overkiz.connected, true);
  overkiz.onConnectionChange(false);
  assert.equal(timer.pending.at(-1).delayMs, 60_000);
});

test('refused credentials are never retried', async () => {
  const { handlers, timer } = setup({
    startError: 'Error 401 Bad credentials (AUTHENTICATION_ERROR)',
  });

  await handlers.configUpdated(VALID_CONFIG);

  assert.equal(timer.pending.length, 0, 'retrying a wrong password would lock the account');
});

test('a locked account is never retried either', async () => {
  const { handlers, timer } = setup({ startError: 'Error 400 too many attempts, try again later' });

  await handlers.configUpdated(VALID_CONFIG);

  assert.equal(timer.pending.length, 0);
});

test('shutdown cancels a pending retry', async () => {
  const { overkiz, handlers, timer } = setup({ startError: 'Error 503' });
  await handlers.configUpdated(VALID_CONFIG);
  assert.equal(timer.pending.length, 1);

  handlers.shutdown('SIGTERM');
  await timer.runAll();

  assert.equal(overkiz.calls.start.length, 1, 'the cancelled retry did not run');
});

// --- Rate limit ---------------------------------------------------------------

test('publishing more than 300 states a minute pauses instead of being rejected', async () => {
  // 200 lights x 2 features = 400 states, over the 300/minute host limit.
  const devices = Array.from({ length: 200 }, (_, i) =>
    makeOverkizDevice({
      deviceURL: `io://1234-5678-9012/${i}`,
      uiClass: 'Light',
      commands: ['on', 'off', 'setIntensity'],
      states: { 'core:OnOffState': 'on', 'core:LightIntensityState': 40 },
    }),
  );
  const { gladys, handlers, clock } = setup({ devices });

  await handlers.gladysConnected();

  assert.equal(stateBatches(gladys).length, 4, '400 states sent as 4 batches');
  assert.ok(
    stateBatches(gladys).every((batch) => batch.length <= 100),
    'no batch exceeds the 100-per-request limit',
  );
  assert.equal(clock.sleeps.length, 1, 'the 4th batch waited for the window to slide');
});

test('a small setup never waits', async () => {
  const { clock, handlers } = setup();

  await handlers.gladysConnected();

  assert.deepEqual(clock.sleeps, []);
});

// --- Batteries ---------------------------------------------------------------

test('a cover pushes its battery states like any other', async () => {
  const cover = makeOverkizDevice({
    uiClass: 'RollerShutter',
    commands: ['open', 'close', 'stop', 'setClosure'],
    states: {
      'core:ClosureState': 30,
      'core:BatteryLevelState': 90,
      'core:SensorDefectState': 'noDefect',
    },
  });
  const { gladys, overkiz, handlers } = setup({ devices: [cover] });
  await handlers.gladysConnected();

  const deviceId = 'ext:overkiz:overkiz:io-1234-5678-9012-12345678';
  assert.deepEqual(gladys.fake.states, [
    { device_feature_external_id: `${deviceId}:position`, state: 70 },
    { device_feature_external_id: `${deviceId}:state`, state: 0 },
    { device_feature_external_id: `${deviceId}:battery`, state: 90 },
    { device_feature_external_id: `${deviceId}:battery_low`, state: 0 },
  ]);

  forgetReceived(gladys);
  cover.states.find((s) => s.name === 'core:SensorDefectState').value = 'lowBattery';
  await overkiz.onStates(cover, [{ name: 'core:SensorDefectState', value: 'lowBattery' }]);
  assert.deepEqual(gladys.fake.states, [
    { device_feature_external_id: `${deviceId}:battery_low`, state: 1 },
  ]);
});

// A solar Velux cover has neither a gauge nor a sensor defect state: the
// discrete level is its only battery signal, on discovery and on every update.
test('a solar Velux cover pushes its discrete battery level', async () => {
  const cover = makeOverkizDevice({
    uiClass: 'RollerShutter',
    controllableName: 'io:RollerShutterVeluxIOComponent',
    commands: ['open', 'close', 'stop', 'setClosure'],
    states: {
      'core:ClosureState': 100,
      'core:BatteryDiscreteLevelState': 'good',
    },
  });
  const { gladys, overkiz, handlers } = setup({ devices: [cover] });
  await handlers.gladysConnected();

  const deviceId = 'ext:overkiz:overkiz:io-1234-5678-9012-12345678';
  assert.deepEqual(gladys.fake.states, [
    { device_feature_external_id: `${deviceId}:position`, state: 0 },
    { device_feature_external_id: `${deviceId}:state`, state: -1 },
    { device_feature_external_id: `${deviceId}:battery_low`, state: 0 },
  ]);

  forgetReceived(gladys);
  cover.states.find((s) => s.name === 'core:BatteryDiscreteLevelState').value = 'low';
  await overkiz.onStates(cover, [{ name: 'core:BatteryDiscreteLevelState', value: 'low' }]);
  assert.deepEqual(gladys.fake.states, [
    { device_feature_external_id: `${deviceId}:battery_low`, state: 1 },
  ]);
});

// --- Water heaters -----------------------------------------------------------

const WATER_HEATER_ID = 'ext:overkiz:overkiz:io-1111-2222-3333-44444444-1';

test('a derived feature is recomputed when any of its states changes', async () => {
  const heater = makeWaterHeater();
  const { gladys, overkiz, handlers } = setup({ devices: [heater] });
  await handlers.gladysConnected();
  forgetReceived(gladys);

  // `overkiz-client` writes the new values into the device before it emits, so
  // the fake reproduces that ordering.
  const emit = async (name, value) => {
    heater.states.find((s) => s.name === name).value = value;
    await overkiz.onStates(heater, [{ name, value }]);
  };

  // The mode reads `io:DHWModeState`, but the appliance's absence flag alone
  // flips it to the Gladys AWAY mode.
  await emit('io:AwayModeDurationState', 'always');
  assert.deepEqual(gladys.fake.states, [
    { device_feature_external_id: `${WATER_HEATER_ID}:mode`, state: 5 },
  ]);

  forgetReceived(gladys);
  await emit('io:AwayModeDurationState', '0');
  assert.deepEqual(gladys.fake.states, [
    { device_feature_external_id: `${WATER_HEATER_ID}:mode`, state: 2 },
  ]);

  forgetReceived(gladys);
  await emit('io:DHWModeState', 'autoMode');
  assert.deepEqual(gladys.fake.states, [
    { device_feature_external_id: `${WATER_HEATER_ID}:mode`, state: 1 },
  ]);
});

test('a batch touching both states of a derived feature publishes it once', async () => {
  const heater = makeWaterHeater();
  const { gladys, overkiz, handlers } = setup({ devices: [heater] });
  await handlers.gladysConnected();
  forgetReceived(gladys);

  heater.states.find((s) => s.name === 'io:DHWModeState').value = 'autoMode';
  heater.states.find((s) => s.name === 'io:AwayModeDurationState').value = '0';
  await overkiz.onStates(heater, [
    { name: 'io:DHWModeState', value: 'autoMode' },
    { name: 'io:AwayModeDurationState', value: '0' },
  ]);

  assert.deepEqual(gladys.fake.states, [
    { device_feature_external_id: `${WATER_HEATER_ID}:mode`, state: 1 },
  ]);
});

test('a water heater publishes its initial states on connection', async () => {
  const { gladys, handlers } = setup({ devices: [makeWaterHeater()] });

  await handlers.gladysConnected();

  const published = Object.fromEntries(
    gladys.fake.states.map((s) => [s.device_feature_external_id, s.state]),
  );
  assert.deepEqual(published, {
    [`${WATER_HEATER_ID}:mode`]: 2,
    [`${WATER_HEATER_ID}:target_temperature`]: 54,
    [`${WATER_HEATER_ID}:remaining_hot_water`]: 70,
    [`${WATER_HEATER_ID}:water_temperature`]: 48.5,
    // boost 0 and heating 'off' both map to 0 and are published as such.
    [`${WATER_HEATER_ID}:boost`]: 0,
    [`${WATER_HEATER_ID}:heating`]: 0,
  });
});

test('a mode command sends the whole ordered sequence and echoes the mode', async () => {
  const heater = makeWaterHeater();
  const { gladys, overkiz, handlers } = setup({ devices: [heater] });
  await handlers.gladysConnected();
  forgetReceived(gladys);

  const featureId = `${WATER_HEATER_ID}:mode`;
  await handlers.setValue(
    { external_id: WATER_HEATER_ID, name: 'Water heater' },
    { external_id: featureId },
    1,
  );

  assert.equal(overkiz.calls.execute.length, 1, 'one action carries the whole sequence');
  assert.deepEqual(overkiz.calls.execute[0].command, [
    { name: 'setCurrentOperatingMode', parameters: [{ relaunch: 'off', absence: 'off' }] },
    { name: 'setDHWMode', parameters: ['autoMode'] },
  ]);
  // A derived feature echoes too: it has feedback, just not a single state.
  assert.deepEqual(gladys.fake.states, [{ device_feature_external_id: featureId, state: 1 }]);
});

test('a boost command is refused when the appliance cannot boost', async () => {
  const heater = makeWaterHeater({ commands: ['setTargetTemperature'] });
  const { handlers } = setup({ devices: [heater] });
  await handlers.gladysConnected();

  await assert.rejects(
    () =>
      handlers.setValue(
        { external_id: WATER_HEATER_ID },
        { external_id: `${WATER_HEATER_ID}:boost` },
        1,
      ),
    /No Overkiz command/,
  );
});

// --- Hitachi air conditioners --------------------------------------------------

const HITACHI_ID = 'ext:overkiz:overkiz:hlrrwifi-0000-1111-2222-1';

test('a Hitachi air conditioner is discovered without its bridge, with its states', async () => {
  const { gladys, handlers } = setup({
    devices: [makeHitachiWifiBridge(), makeHitachiAirToAirHeatPump()],
  });

  await handlers.gladysConnected();

  // Accepted by Gladys: the SDK fake refuses an unknown category, type or unit.
  const discovered = gladys.fake.discoveredDevices;
  assert.deepEqual(
    discovered.map((d) => d.external_id),
    [HITACHI_ID],
  );
  assert.equal(discovered[0].name, 'Living Room');
  assert.equal(discovered[0].should_poll, false);
  const published = Object.fromEntries(
    gladys.fake.states.map((s) => [s.device_feature_external_id, s.state]),
  );
  assert.deepEqual(published, {
    [`${HITACHI_ID}:binary`]: 0,
    [`${HITACHI_ID}:mode`]: 0,
    [`${HITACHI_ID}:target_temperature`]: 25,
    [`${HITACHI_ID}:fan_speed`]: 0,
    [`${HITACHI_ID}:swing_vertical`]: 0,
    [`${HITACHI_ID}:swing_horizontal`]: 0,
    [`${HITACHI_ID}:temperature`]: 12,
  });
});

test('a Hitachi scene sent back to back does not undo its own first steps', async () => {
  // A scene turning the unit on, then picking a mode, then a setpoint, runs
  // its actions without waiting for the cloud to report each one: every
  // `globalControl` after the first must still carry what the earlier ones set.
  const unit = makeHitachiAirToAirHeatPump();
  const { gladys, overkiz, handlers } = setup({ devices: [unit] });
  await handlers.gladysConnected();
  forgetReceived(gladys);

  const device = { external_id: HITACHI_ID, name: 'Living Room' };
  await handlers.setValue(device, { external_id: `${HITACHI_ID}:binary` }, 1);
  await handlers.setValue(device, { external_id: `${HITACHI_ID}:mode` }, 1);
  await handlers.setValue(device, { external_id: `${HITACHI_ID}:target_temperature` }, 22);

  assert.deepEqual(
    overkiz.calls.execute.map((call) => call.command.parameters),
    [
      ['on', 25, 'auto', 'auto', 'stop', 'off'],
      ['on', 25, 'auto', 'cooling', 'stop', 'off'],
      ['on', 22, 'auto', 'cooling', 'stop', 'off'],
    ],
  );
  assert.deepEqual(gladys.fake.states, [
    { device_feature_external_id: `${HITACHI_ID}:binary`, state: 1 },
    { device_feature_external_id: `${HITACHI_ID}:mode`, state: 1 },
    { device_feature_external_id: `${HITACHI_ID}:target_temperature`, state: 22 },
  ]);
});

test('Hitachi commands sent at the same time are applied one after the other', async () => {
  // Gladys runs the actions of a scene block in parallel, and the SDK handles
  // each command without waiting for the previous one.
  const unit = makeHitachiAirToAirHeatPump();
  const { overkiz, handlers } = setup({ devices: [unit] });
  await handlers.gladysConnected();

  const device = { external_id: HITACHI_ID, name: 'Living Room' };
  await Promise.all([
    handlers.setValue(device, { external_id: `${HITACHI_ID}:binary` }, 1),
    handlers.setValue(device, { external_id: `${HITACHI_ID}:mode` }, 1),
    handlers.setValue(device, { external_id: `${HITACHI_ID}:target_temperature` }, 22),
  ]);

  assert.deepEqual(
    overkiz.calls.execute.map((call) => call.command.parameters),
    [
      ['on', 25, 'auto', 'auto', 'stop', 'off'],
      ['on', 25, 'auto', 'cooling', 'stop', 'off'],
      ['on', 22, 'auto', 'cooling', 'stop', 'off'],
    ],
  );
});

test('a Hitachi report older than a command does not undo it', async () => {
  const unit = makeHitachiAirToAirHeatPump();
  const { overkiz, handlers, clock } = setup({ devices: [unit] });
  await handlers.gladysConnected();
  const device = { external_id: HITACHI_ID, name: 'Living Room' };

  await handlers.setValue(device, { external_id: `${HITACHI_ID}:mode` }, 1);
  // The cloud reports the unit as it was before the mode change.
  unit.updateStates([{ name: 'hlrrwifi:ModeChangeState', value: 'autoCooling' }]);
  await handlers.setValue(device, { external_id: `${HITACHI_ID}:target_temperature` }, 22);
  assert.equal(overkiz.calls.execute[1].command.parameters[3], 'cooling');

  // Long after the command, a report is the unit's own word: a remote may
  // well have changed the mode since.
  await clock.sleep(2 * 60_000);
  await handlers.setValue(device, { external_id: `${HITACHI_ID}:target_temperature` }, 23);
  assert.equal(overkiz.calls.execute[2].command.parameters[3], 'auto');
});

test('a Hitachi command that fails once accepted is not sent again', async () => {
  const unit = makeHitachiAirToAirHeatPump();
  const { overkiz, handlers } = setup({ devices: [unit] });
  await handlers.gladysConnected();
  const device = { external_id: HITACHI_ID, name: 'Living Room' };

  await handlers.setValue(device, { external_id: `${HITACHI_ID}:target_temperature` }, 32);
  assert.equal(unit.get('core:TargetTemperatureState'), 32);
  // The unit refuses it: the cloud reports no state change at all.
  overkiz.calls.execute[0].onFailure('FAILED');

  assert.equal(unit.get('core:TargetTemperatureState'), 25);
  await handlers.setValue(device, { external_id: `${HITACHI_ID}:binary` }, 0);
  assert.equal(overkiz.calls.execute[1].command.parameters[1], 25);
});

test('a refused Hitachi command records nothing on the device', async (t) => {
  const unit = makeHitachiAirToAirHeatPump();
  const { overkiz, handlers } = setup({ devices: [unit] });
  await handlers.gladysConnected();
  t.mock.method(overkiz, 'execute', async () => {
    throw new Error('EXEC_QUEUE_FULL');
  });

  await assert.rejects(() =>
    handlers.setValue({ external_id: HITACHI_ID }, { external_id: `${HITACHI_ID}:binary` }, 1),
  );

  assert.equal(unit.get('hlrrwifi:MainOperationState'), 'off');
});

// --- The dump action ---------------------------------------------------------

test('the dump action asks for a connection first', async () => {
  const { handlers } = setup();

  const message = await handlers.actions.dump_devices();

  assert.match(message.fr, /connexion/);
});

test('the dump action writes every device to the logs', async () => {
  const lines = [];
  const gladys = createTestGladys({ config: VALID_CONFIG });
  const heater = makeWaterHeater();
  heater.attributes = [{ name: 'core:Manufacturer', value: 'Atlantic' }];
  const pool = makeFakeOverkizPool({ 1: { devices: [heater] } });
  const handlers = createHandlers({
    gladys,
    createOverkiz: pool.createOverkiz,
    logger: { ...logger, info: (line) => lines.push(line) },
    scheduleTimer: makeFakeTimer(),
  });
  await handlers.gladysConnected();

  const message = await handlers.actions.dump_devices();

  const dump = lines.find((line) => line.startsWith('Device dump:'));
  assert.ok(dump, 'the raw device is logged');
  const payload = JSON.parse(dump.slice('Device dump: '.length));
  assert.equal(payload.uiClass, 'WaterHeatingSystem');
  assert.equal(
    payload.controllableName,
    'io:AtlanticDomesticHotWaterProductionV2_CV4E_IOComponent',
  );
  assert.ok(payload.commands.includes('setDHWMode'));
  assert.ok(payload.states.some((s) => s.name === 'io:DHWModeState'));
  assert.deepEqual(payload.attributes, [{ name: 'core:Manufacturer', value: 'Atlantic' }]);
  // The dump carries the hub serial number, so the message says so.
  assert.match(message.fr, /1 appareil/);
  assert.match(message.fr, /numéro de série/);
});

// --- Creating a device in Gladys ---------------------------------------------

test('creating a device publishes its states, which discovery could not', async () => {
  // The regression this guards: states published before the user creates the
  // device are ACCEPTED by the host API and silently dropped — there is no
  // feature to attach them to yet — but they were recorded as published, so
  // the freshly created device stayed empty until each of its states happened
  // to change. A water heater mode or setpoint does not change on its own.
  const heater = makeWaterHeater();
  const { gladys, handlers } = setup({ devices: [heater] });
  await handlers.gladysConnected();
  assert.ok(gladys.fake.states.length > 0, 'discovery published them into the void');
  forgetReceived(gladys);

  await handlers.deviceCreated({ external_id: WATER_HEATER_ID });

  const published = Object.fromEntries(
    gladys.fake.states.map((s) => [s.device_feature_external_id, s.state]),
  );
  assert.deepEqual(published, {
    [`${WATER_HEATER_ID}:mode`]: 2,
    [`${WATER_HEATER_ID}:boost`]: 0,
    [`${WATER_HEATER_ID}:target_temperature`]: 54,
    [`${WATER_HEATER_ID}:remaining_hot_water`]: 70,
    [`${WATER_HEATER_ID}:heating`]: 0,
    [`${WATER_HEATER_ID}:water_temperature`]: 48.5,
  });
});

test('creating one device does not republish the others', async () => {
  const heater = makeWaterHeater();
  const { gladys, handlers } = setup({ devices: [heater, makeLight()] });
  await handlers.gladysConnected();
  forgetReceived(gladys);

  await handlers.deviceCreated({ external_id: WATER_HEATER_ID });

  const ids = gladys.fake.states.map((s) => s.device_feature_external_id);
  assert.ok(ids.length > 0);
  assert.ok(
    ids.every((id) => id.startsWith(WATER_HEATER_ID)),
    'only the created device is republished',
  );
});

test('creating a device Overkiz does not know about is ignored', async () => {
  const { gladys, handlers } = setup();
  await handlers.gladysConnected();
  forgetReceived(gladys);

  await handlers.deviceCreated({ external_id: 'ext:overkiz:overkiz:not-ours' });

  assert.equal(stateBatches(gladys).length, 0);
});

test('deleting a device lets a later recreation publish again', async () => {
  const heater = makeWaterHeater();
  const { gladys, handlers } = setup({ devices: [heater] });
  await handlers.gladysConnected();

  await handlers.deviceDeleted({ external_id: WATER_HEATER_ID });
  forgetReceived(gladys);
  await handlers.deviceCreated({ external_id: WATER_HEATER_ID });

  assert.equal(gladys.fake.states.length, 6, 'the values were not remembered as published');
});
