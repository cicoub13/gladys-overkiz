// -----------------------------------------------------------------------------
// Overkiz client wrapper: connection lifecycle and cleanup, driven through an
// injected fake `overkiz-client`.
// -----------------------------------------------------------------------------

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Overkiz, createOverkizClient } from '../src/overkiz.js';
import { describeOverkizError } from '../src/errors.js';

function makeFakeClient({ getDevicesError = null, devices = {} } = {}) {
  const calls = { getDevices: 0, removeAllListeners: 0, refreshPeriods: [], pollingPeriods: [] };
  return {
    calls,
    devices,
    listeners: {},
    on(event, cb) {
      this.listeners[event] = cb;
    },
    removeAllListeners() {
      calls.removeAllListeners += 1;
    },
    async getDevices() {
      calls.getDevices += 1;
      if (getDevicesError) {
        throw getDevicesError;
      }
      return Object.values(devices);
    },
    setRefreshTaskPeriod(p) {
      calls.refreshPeriods.push(p);
    },
    setPollingTaskPeriod(p) {
      calls.pollingPeriods.push(p);
    },
  };
}

function makeFakeDevice(deviceURL) {
  return {
    deviceURL,
    listeners: {},
    on(event, cb) {
      this.listeners[event] = cb;
    },
    removeAllListeners(event) {
      delete this.listeners[event];
    },
  };
}

const CONFIG = { server: 'somfy_europe', username: 'a@b.c', password: 'x', polling_period: 30 };

test('a successful start reports connected and returns the devices', async () => {
  const device = makeFakeDevice('io://1/1');
  const client = makeFakeClient({ devices: { 'io://1/1': device } });
  const overkiz = new Overkiz({ createClient: () => client });

  const devices = await overkiz.start(CONFIG);

  assert.equal(overkiz.connected, true);
  assert.deepEqual(devices, [device]);
  assert.equal(typeof device.listeners.states, 'function', 'state updates are subscribed to');
});

test('a failed start leaves the wrapper disconnected', async () => {
  // The regression this guards: `connected` used to be true after a failure,
  // which made "Test the connection" answer "Connection OK".
  const client = makeFakeClient({ getDevicesError: 'Error 401 Bad credentials' });
  const overkiz = new Overkiz({ createClient: () => client });

  await assert.rejects(() => overkiz.start(CONFIG), /401/);

  assert.equal(overkiz.connected, false);
  assert.equal(client.calls.removeAllListeners, 1, 'the half-started client was torn down');
  assert.deepEqual(client.calls.pollingPeriods, [0], 'its polling timers were stopped');
});

test('restarting drops the previous client and its listeners', async () => {
  const device = makeFakeDevice('io://1/1');
  const first = makeFakeClient({ devices: { 'io://1/1': device } });
  const second = makeFakeClient({ devices: { 'io://1/1': makeFakeDevice('io://1/1') } });
  const clients = [first, second];
  const overkiz = new Overkiz({ createClient: () => clients.shift() });

  await overkiz.start(CONFIG);
  await overkiz.start(CONFIG);

  assert.equal(first.calls.removeAllListeners, 1);
  assert.equal(device.listeners.states, undefined, 'old device listeners are removed');
  assert.equal(overkiz.connected, true);
});

test('state updates are forwarded to onStates', async () => {
  const device = makeFakeDevice('io://1/1');
  const client = makeFakeClient({ devices: { 'io://1/1': device } });
  const overkiz = new Overkiz({ createClient: () => client });
  const received = [];
  overkiz.onStates = (dev, states) => received.push({ dev, states });

  await overkiz.start(CONFIG);
  device.listeners.states([{ name: 'core:OnOffState', value: 'on' }]);

  assert.equal(received.length, 1);
  assert.equal(received[0].dev, device);
});

test('a failing state handler is logged, not left to crash the process', async () => {
  // `onStates` is asynchronous and no one awaits it from the event listener:
  // an unhandled rejection would take the whole integration down with it.
  const device = makeFakeDevice('io://1/1');
  const client = makeFakeClient({ devices: { 'io://1/1': device } });
  const errors = [];
  const logger = { debug() {}, info() {}, warn() {}, error: (...args) => errors.push(args) };
  const overkiz = new Overkiz({ createClient: () => client, logger });
  overkiz.onStates = async () => {
    throw new Error('boom');
  };

  await overkiz.start(CONFIG);
  device.listeners.states([{ name: 'core:OnOffState', value: 'on' }]);
  await Promise.resolve(); // let the rejection settle

  assert.equal(errors.length, 1);
  assert.match(errors[0][0], /io:\/\/1\/1/);
});

test('a failed device refresh inside overkiz-client is logged, not left to crash the process', async () => {
  // When the cloud reports a completed state refresh, `overkiz-client` calls
  // its own `refreshDevices()` without awaiting nor catching it: a failed GET
  // there was an unhandled rejection, which ends the process.
  const errors = [];
  const logger = { debug() {}, info() {}, warn() {}, error: (...args) => errors.push(args) };
  const client = createOverkizClient(CONFIG, logger);
  client.listenerId = 'listener';
  client.api.request = async ({ method }) => {
    if (method === 'get') {
      throw 'Error 503 Service Unavailable';
    }
    return [{ name: 'RefreshAllDevicesStatesCompletedEvent' }];
  };
  const unhandled = [];
  const onUnhandled = (reason) => unhandled.push(reason);
  process.on('unhandledRejection', onUnhandled);
  try {
    await client.fetchEvents();
    await new Promise((resolve) => setImmediate(resolve)); // let a rejection surface
  } finally {
    process.off('unhandledRejection', onUnhandled);
  }

  assert.deepEqual(unhandled, []);
  assert.equal(errors.length, 1);
  assert.equal(errors[0][1], 'Error 503 Service Unavailable');
});

test('every Overkiz request has a timeout', () => {
  // axios waits forever by default: a stalled login held up every account
  // behind it, and a stalled event fetch froze the poller for good.
  const logger = { debug() {}, info() {}, warn() {}, error() {} };
  for (const server of ['somfy_europe', 'cozytouch']) {
    const client = createOverkizClient({ ...CONFIG, server }, logger);
    assert.equal(client.api.client.defaults.timeout, 30_000, server);
  }
  // What axios rejects with once it fires, flattened by overkiz-client: it
  // must be retried like any other unreachable cloud.
  assert.equal(describeOverkizError('timeout of 30000ms exceeded').transient, true);
});

test('Overkiz requests do not reuse kept-alive sockets', () => {
  // Node keeps a socket alive 5 s, and after a command the poller fetches every
  // 5 s: the reused socket had just been closed by the cloud, and the fetch
  // failed with "socket hang up".
  const logger = { debug() {}, info() {}, warn() {}, error() {} };
  const client = createOverkizClient(CONFIG, logger);
  assert.equal(client.api.client.defaults.httpsAgent.keepAlive, false);
});

test('the event poller never pauses more than a minute after errors', () => {
  const logger = { debug() {}, info() {}, warn() {}, error() {} };
  const client = createOverkizClient(CONFIG, logger);
  for (let i = 0; i < 20; i++) {
    client.pollingErrorLockDuration *= 2; // what overkiz-client does after each failure
  }
  assert.equal(client.pollingErrorLockDuration, 60);
  client.pollingErrorLockDuration = 10; // and after a success
  assert.equal(client.pollingErrorLockDuration, 10);
});

/** A real client whose HTTP layer answers from `respond(method, url)`. */
function makeOfflineClient(respond, logger) {
  const client = createOverkizClient(CONFIG, logger);
  client.listenerId = 'listener';
  client.delay = async () => {}; // the pause after a failed fetch
  client.api.request = async ({ method, url }) => respond(method, url);
  return client;
}

function makeStateRecorder() {
  return {
    updates: [],
    updateStates(states) {
      this.updates.push(states);
    },
  };
}

test('states are read back once event polling recovers from an error', async () => {
  // A failed fetch may have lost events: a change made from a remote meanwhile
  // only showed up at the next 30-minute refresh.
  const logger = { debug() {}, info() {}, warn() {}, error() {} };
  const fresh = [{ name: 'core:OnOffState', value: 'on' }];
  let fetchFails = true;
  const requests = [];
  const client = makeOfflineClient((method, url) => {
    requests.push(`${method} ${url}`);
    if (url === '/setup/devices') {
      return [{ deviceURL: 'io://1/1', states: fresh }];
    }
    if (fetchFails) {
      throw 'socket hang up';
    }
    return [];
  }, logger);
  const device = makeStateRecorder();
  client.devices['io://1/1'] = device;

  await client.fetchEvents();
  assert.deepEqual(device.updates, [], 'nothing to read back while the cloud fails');
  fetchFails = false;
  await client.fetchEvents();
  await new Promise((resolve) => setImmediate(resolve));

  assert.deepEqual(device.updates, [fresh]);
  await client.fetchEvents();
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(
    requests.filter((r) => r === 'get /setup/devices').length,
    1,
    'a healthy poller does not refresh',
  );
});

test('a device refresh also updates the sub-devices filed as sensors', async () => {
  // overkiz-client's own refresh only walked the devices it lists as
  // physical, so a consumption meter or a zone thermometer never caught up.
  const logger = { debug() {}, info() {}, warn() {}, error() {} };
  const client = makeOfflineClient(
    () => [
      { deviceURL: 'io://1/1', states: [{ name: 'core:OnOffState', value: 'on' }] },
      { deviceURL: 'io://1/1#2', states: [{ name: 'core:TemperatureState', value: 21 }] },
      { deviceURL: 'io://1/9', states: [] }, // unknown to the client: ignored
    ],
    logger,
  );
  const main = makeStateRecorder();
  const sensor = makeStateRecorder();
  client.devices['io://1/1'] = main;
  client.devices['io://1/1#2'] = sensor;

  await client.refreshDevices();

  assert.deepEqual(main.updates, [[{ name: 'core:OnOffState', value: 'on' }]]);
  assert.deepEqual(sensor.updates, [[{ name: 'core:TemperatureState', value: 21 }]]);
});

test('connection changes are forwarded to onConnectionChange', async () => {
  const client = makeFakeClient();
  const overkiz = new Overkiz({ createClient: () => client });
  const changes = [];
  overkiz.onConnectionChange = (connected) => changes.push(connected);

  await overkiz.start(CONFIG);
  client.listeners.connect();
  client.listeners.disconnect();

  assert.deepEqual(changes, [true, false]);
});

test('commands and refreshes are refused while disconnected', async () => {
  const overkiz = new Overkiz({ createClient: () => makeFakeClient() });

  await assert.rejects(() => overkiz.refreshDevices(), /not connected/);
  await assert.rejects(
    () => overkiz.execute('io://1/1', { name: 'on', parameters: [] }),
    /not connected/,
  );
});

test('stop is idempotent and clears the device map', async () => {
  const client = makeFakeClient({ devices: { 'io://1/1': makeFakeDevice('io://1/1') } });
  const overkiz = new Overkiz({ createClient: () => client });
  await overkiz.start(CONFIG);

  overkiz.stop();
  overkiz.stop();

  assert.equal(overkiz.connected, false);
  assert.equal(overkiz.getDevice('io://1/1'), null);
  assert.equal(client.calls.removeAllListeners, 1, 'the second stop is a no-op');
});

test('execute accepts a single command or an ordered list', async () => {
  const executions = [];
  const client = makeFakeClient();
  client.execute = async (label, execution) => executions.push({ label, execution });
  const overkiz = new Overkiz({ createClient: () => client });
  await overkiz.start(CONFIG);

  await overkiz.execute('io://1/1', { name: 'on', parameters: [] });
  assert.deepEqual(
    executions[0].execution.actions[0].commands.map((c) => [c.name, c.parameters]),
    [['on', []]],
  );

  // Water heaters need `setXxx` then `refreshXxx`, and a single action is what
  // guarantees Overkiz runs them in that order.
  await overkiz.execute('io://1/1', [
    { name: 'setTargetTemperature', parameters: [58] },
    { name: 'refreshTargetTemperature', parameters: [] },
  ]);
  const { actions } = executions[1].execution;
  assert.equal(actions.length, 1, 'one action, not one per command');
  assert.deepEqual(
    actions[0].commands.map((c) => [c.name, c.parameters]),
    [
      ['setTargetTemperature', [58]],
      ['refreshTargetTemperature', []],
    ],
  );
});

test('execute reports an execution that fails once accepted', async () => {
  const executions = [];
  const client = makeFakeClient();
  client.execute = async (label, execution) => executions.push(execution);
  const overkiz = new Overkiz({ createClient: () => client });
  await overkiz.start(CONFIG);
  const failures = [];

  await overkiz.execute('io://1/1', { name: 'on', parameters: [] }, 'label', {
    onFailure: (...args) => failures.push(args),
  });
  await overkiz.execute('io://1/1', { name: 'on', parameters: [] });
  executions[0].emit('update', 'IN_PROGRESS');
  executions[0].emit('update', 'COMPLETED');
  assert.deepEqual(failures, []);
  executions[0].emit('update', 'FAILED', { failureType: 'CMDCANCELLED' });
  executions[0].emit('update', 'TIMED_OUT', null);
  assert.deepEqual(failures, [
    ['FAILED', 'CMDCANCELLED'],
    ['TIMED_OUT', undefined],
  ]);
  // Without a listener, a failure goes nowhere.
  executions[1].emit('update', 'FAILED');
});

test('the account logger is used, and handed to overkiz-client itself', async () => {
  // Three sessions write to one log: a line that does not say which account it
  // belongs to is unusable when a user pastes it in a bug report — and
  // `overkiz-client` writes its own warnings and errors through this logger.
  const lines = [];
  const logger = {
    debug: (line) => lines.push(`debug ${line}`),
    info: (line) => lines.push(`info ${line}`),
    warn: (line) => lines.push(`warn ${line}`),
    error: (line) => lines.push(`error ${line}`),
  };
  const client = makeFakeClient({ devices: { 'io://1/1': makeFakeDevice('io://1/1') } });
  let clientLogger = null;
  const overkiz = new Overkiz({
    logger,
    createClient: (config, injected) => {
      clientLogger = injected;
      return client;
    },
  });

  await overkiz.start(CONFIG);

  assert.equal(clientLogger, logger, 'overkiz-client logs through the account logger');
  assert.deepEqual(lines, [], 'the account reports the connection, not the wrapper');
});

test('the link going up or down is reported once, by the account', async () => {
  const client = makeFakeClient();
  const lines = [];
  const overkiz = new Overkiz({
    createClient: () => client,
    logger: {
      debug: (line) => lines.push(line),
      info: (line) => lines.push(line),
      warn: (line) => lines.push(line),
      error: (line) => lines.push(line),
    },
  });
  const changes = [];
  overkiz.onConnectionChange = (connected) => changes.push(connected);

  await overkiz.start(CONFIG);
  client.listeners.connect();
  client.listeners.disconnect();

  assert.deepEqual(changes, [true, false]);
  assert.deepEqual(
    lines.filter((line) => /connected/i.test(line)),
    [],
    'the wrapper does not log the transition its owner already logs',
  );
});
