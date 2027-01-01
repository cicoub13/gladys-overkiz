import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  platformIdFromDeviceUrl,
  mapDeviceFeatures,
  stateToGladysValue,
  buildCommand,
  buildDiscoveredDevice,
  COVER_STATE,
  WATER_HEATER_MODE,
  AC_MODE,
  AC_FAN_SPEED,
  AC_SWING,
} from '../src/mapping.js';
import {
  makeExternalIds,
  makeOverkizDevice as makeDevice,
  makeWaterHeater,
  makeAtlanticModbuslinkWaterHeater,
  makeHitachiAirToAirHeatPump,
  makeHitachiWifiBridge,
} from './helpers.js';

const fakeGladys = { externalIds: makeExternalIds };

test('platformIdFromDeviceUrl builds a stable safe id', () => {
  assert.equal(
    platformIdFromDeviceUrl('io://1234-5678-9012/12345678'),
    'io-1234-5678-9012-12345678',
  );
});

test('a roller shutter maps to position and state features', () => {
  const device = makeDevice({
    uiClass: 'RollerShutter',
    commands: ['open', 'close', 'stop', 'setClosure'],
    states: { 'core:ClosureState': 30 },
  });
  const ids = fakeGladys.externalIds('overkiz', 'x');
  const entries = mapDeviceFeatures(device, ids);
  const keys = entries.map((e) => e.key).sort();
  assert.deepEqual(keys, ['position', 'state']);
  const position = entries.find((e) => e.key === 'position');
  assert.equal(position.gladysFeature.read_only, false);
});

test('a temperature sensor maps to a temperature feature', () => {
  const device = makeDevice({
    uiClass: 'TemperatureSensor',
    states: { 'core:TemperatureState': 21.5 },
  });
  const ids = fakeGladys.externalIds('overkiz', 'x');
  const entries = mapDeviceFeatures(device, ids);
  assert.equal(entries.length, 1);
  assert.equal(entries[0].key, 'temperature');
  assert.equal(entries[0].gladysFeature.read_only, true);
});

test('a pod is ignored', () => {
  const device = makeDevice({ uiClass: 'Pod', states: { 'core:BatteryLevelState': 50 } });
  const ids = fakeGladys.externalIds('overkiz', 'x');
  assert.deepEqual(mapDeviceFeatures(device, ids), []);
});

// Covers and lights used to return before the sensor table, so the battery of a
// solar or WireFree device was mapped for every family EXCEPT the two that
// actually run on one.
test('a battery-powered cover reports its battery alongside its position', () => {
  const device = makeDevice({
    uiClass: 'RollerShutter',
    commands: ['open', 'close', 'stop', 'setClosure'],
    states: { 'core:ClosureState': 30, 'core:BatteryLevelState': 87 },
  });
  const ids = fakeGladys.externalIds('overkiz', 'x');
  const entries = mapDeviceFeatures(device, ids);
  const battery = entries.find((e) => e.key === 'battery');
  assert.ok(entries.some((e) => e.key === 'position'));
  assert.equal(battery.stateName, 'core:BatteryLevelState');
  assert.equal(battery.gladysFeature.category, 'battery');
  assert.equal(battery.gladysFeature.type, 'integer');
  assert.equal(battery.gladysFeature.unit, 'percent');
});

test('a battery-powered light reports its battery alongside its switch', () => {
  const device = makeDevice({
    uiClass: 'Light',
    commands: ['on', 'off'],
    states: { 'core:OnOffState': 'on', 'core:BatteryLevelState': 42 },
  });
  const ids = fakeGladys.externalIds('overkiz', 'x');
  const keys = mapDeviceFeatures(device, ids)
    .map((e) => e.key)
    .sort();
  assert.deepEqual(keys, ['battery', 'binary']);
});

test('a device reporting a battery status gets a low-battery feature', () => {
  const device = makeDevice({
    uiClass: 'RollerShutter',
    commands: ['open', 'close'],
    states: { 'core:BatteryState': 'low' },
  });
  const ids = fakeGladys.externalIds('overkiz', 'x');
  const entry = mapDeviceFeatures(device, ids).find((e) => e.key === 'battery_low');
  assert.equal(entry.stateName, 'core:BatteryState');
  assert.equal(entry.gladysFeature.category, 'battery-low');
  assert.equal(entry.gladysFeature.type, 'binary');
  assert.equal(entry.gladysFeature.read_only, true);
});

// Solar covers — Velux ones especially — report neither a gauge nor any of the
// battery status names the other families use: their only battery signal is a
// discrete level, which used to leave them with no battery feature at all.
test('a solar Velux cover reports its discrete battery level', () => {
  const device = makeDevice({
    uiClass: 'RollerShutter',
    controllableName: 'io:RollerShutterVeluxIOComponent',
    commands: ['open', 'close', 'stop', 'setClosure'],
    states: { 'core:ClosureState': 100, 'core:BatteryDiscreteLevelState': 'good' },
  });
  const ids = fakeGladys.externalIds('overkiz', 'x');
  const entries = mapDeviceFeatures(device, ids);
  const keys = entries.map((e) => e.key).sort();
  assert.deepEqual(keys, ['battery_low', 'position', 'state']);
  const battery = entries.find((e) => e.key === 'battery_low');
  assert.equal(battery.stateName, 'core:BatteryDiscreteLevelState');
  assert.equal(battery.gladysFeature.category, 'battery-low');
  assert.equal(battery.gladysFeature.type, 'binary');
});

test('the sensor defect state wins over the other battery status names', () => {
  const device = makeDevice({
    uiClass: 'OccupancySensor',
    states: {
      'core:BatteryState': 'normal',
      'core:BatteryDiscreteLevelState': 'good',
      'core:SensorDefectState': 'lowBattery',
      'internal:BatteryStatusState': 'full',
    },
  });
  const ids = fakeGladys.externalIds('overkiz', 'x');
  const entries = mapDeviceFeatures(device, ids).filter((e) => e.key === 'battery_low');
  assert.equal(entries.length, 1);
  assert.equal(entries[0].stateName, 'core:SensorDefectState');
});

// The gauge and the warning are two different facts: the threshold is the
// manufacturer's, and no percentage says where they put it.
test('a gauge and a low-battery warning coexist', () => {
  const device = makeDevice({
    uiClass: 'ContactSensor',
    states: { 'core:BatteryLevelState': 15, 'core:SensorDefectState': 'lowBattery' },
  });
  const ids = fakeGladys.externalIds('overkiz', 'x');
  const keys = mapDeviceFeatures(device, ids)
    .map((e) => e.key)
    .sort();
  assert.deepEqual(keys, ['battery', 'battery_low']);
});

const CLOSURE_POSITION = { key: 'position', stateName: 'core:ClosureState', invert: true };
const DEPLOYMENT_POSITION = { key: 'position', stateName: 'core:DeploymentState', invert: false };

test('stateToGladysValue inverts the closure into a Gladys position', () => {
  assert.equal(stateToGladysValue(CLOSURE_POSITION, 100), 0);
  assert.equal(stateToGladysValue(CLOSURE_POSITION, 0), 100);
  assert.equal(stateToGladysValue(CLOSURE_POSITION, 30), 70);
});

test('stateToGladysValue does NOT invert a deployment: 100 = fully deployed = open', () => {
  assert.equal(stateToGladysValue(DEPLOYMENT_POSITION, 100), 100);
  assert.equal(stateToGladysValue(DEPLOYMENT_POSITION, 0), 0);
  assert.equal(stateToGladysValue(DEPLOYMENT_POSITION, 70), 70);
});

test('stateToGladysValue drops the "my" and "unknown" position presets', () => {
  // 108 would otherwise clamp to 0 and be recorded as "fully closed".
  assert.equal(stateToGladysValue(CLOSURE_POSITION, 108), null);
  assert.equal(stateToGladysValue(CLOSURE_POSITION, 124), null);
  assert.equal(stateToGladysValue(DEPLOYMENT_POSITION, 108), null);
});

test('stateToGladysValue maps string states to binary values', () => {
  assert.equal(stateToGladysValue({ key: 'binary' }, 'on'), 1);
  assert.equal(stateToGladysValue({ key: 'binary' }, 'off'), 0);
  assert.equal(stateToGladysValue({ key: 'contact' }, 'open'), 1);
  assert.equal(stateToGladysValue({ key: 'contact' }, 'closed'), 0);
  assert.equal(stateToGladysValue({ key: 'occupancy' }, 'personInside'), 1);
  assert.equal(stateToGladysValue({ key: 'occupancy' }, 'noPersonInside'), 0);
});

test('stateToGladysValue returns null for values it cannot map', () => {
  assert.equal(stateToGladysValue({ key: 'temperature' }, null), null);
  assert.equal(stateToGladysValue({ key: 'temperature' }, undefined), null);
  assert.equal(stateToGladysValue({ key: 'temperature' }, 'unavailable'), null);
  assert.equal(stateToGladysValue({ key: 'temperature' }, { some: 'object' }), null);
  assert.equal(stateToGladysValue({ key: 'temperature' }, '21.5'), 21.5);
});

test('stateToGladysValue reads the four battery status vocabularies', () => {
  const lowBattery = (raw) => stateToGladysValue({ key: 'battery_low' }, raw);
  assert.equal(lowBattery('lowBattery'), 1);
  assert.equal(lowBattery('low'), 1);
  assert.equal(lowBattery('verylow'), 1);
  assert.equal(lowBattery('dead'), 1);
  // The discrete level of the solar covers: good / medium / low / critical.
  assert.equal(lowBattery('critical'), 1);
  assert.equal(lowBattery('good'), 0);
  assert.equal(lowBattery('medium'), 0);
  assert.equal(lowBattery('full'), 0);
  assert.equal(lowBattery('normal'), 0);
  assert.equal(lowBattery('noDefect'), 0);
  // A sensor asking for maintenance is not a sensor running out of battery.
  assert.equal(lowBattery('maintenanceRequired'), 0);
});

test('an unknown battery word publishes nothing rather than "battery fine"', () => {
  assert.equal(stateToGladysValue({ key: 'battery_low' }, 'somethingElse'), null);
  assert.equal(stateToGladysValue({ key: 'battery_low' }, 42), null);
  assert.equal(stateToGladysValue({ key: 'battery_low' }, null), null);
});

test('buildCommand translates the Gladys position to an Overkiz closure', () => {
  const device = makeDevice({ uiClass: 'RollerShutter', commands: ['setClosure'] });
  assert.deepEqual(buildCommand(device, CLOSURE_POSITION, 70), {
    name: 'setClosure',
    parameters: [30],
  });
});

test('buildCommand writes a deployment without inverting it', () => {
  const device = makeDevice({ uiClass: 'Awning', commands: ['setDeployment'] });
  assert.deepEqual(buildCommand(device, DEPLOYMENT_POSITION, 70), {
    name: 'setDeployment',
    parameters: [70],
  });
});

test('an awning reads back exactly the position it was commanded', () => {
  // The regression this guards: commanding 70 % used to report 30 % back.
  const device = makeDevice({
    uiClass: 'Awning',
    commands: ['setDeployment', 'deploy', 'undeploy', 'stop'],
    states: { 'core:DeploymentState': 0 },
  });
  const ids = fakeGladys.externalIds('overkiz', 'x');
  const entry = mapDeviceFeatures(device, ids).find((e) => e.key === 'position');

  const command = buildCommand(device, entry, 70);
  assert.deepEqual(command, { name: 'setDeployment', parameters: [70] });
  // The hub echoes back the deployment it just applied.
  assert.equal(stateToGladysValue(entry, command.parameters[0]), 70);
});

test('buildCommand prefers the command matching the state it reads', () => {
  const device = makeDevice({
    uiClass: 'Awning',
    commands: ['setClosure', 'setDeployment'],
  });
  assert.deepEqual(buildCommand(device, DEPLOYMENT_POSITION, 70), {
    name: 'setDeployment',
    parameters: [70],
  });
  assert.deepEqual(buildCommand(device, CLOSURE_POSITION, 70), {
    name: 'setClosure',
    parameters: [30],
  });
});

test('buildCommand maps the shutter state to open/close/stop', () => {
  const device = makeDevice({ uiClass: 'RollerShutter', commands: ['open', 'close', 'stop'] });
  assert.deepEqual(buildCommand(device, { key: 'state' }, 1), { name: 'open', parameters: [] });
  assert.deepEqual(buildCommand(device, { key: 'state' }, -1), { name: 'close', parameters: [] });
  assert.deepEqual(buildCommand(device, { key: 'state' }, 0), { name: 'stop', parameters: [] });
});

// A TaHoma Switch shutter as a user's dump describes it: `ogp` devices have no
// `my` command, their "My" is the favorite1 alias of `goToAlias`.
const OGP_SHUTTER = {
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
    'core:Technology': 'io2way',
  },
};

test('a cover with a "My" position exposes it as a write-only push button', () => {
  const device = makeDevice(OGP_SHUTTER);
  const ids = fakeGladys.externalIds('overkiz', 'x');
  const entries = mapDeviceFeatures(device, ids);
  assert.deepEqual(entries.map((e) => e.key).sort(), ['my_position', 'position', 'state']);

  const my = entries.find((e) => e.key === 'my_position');
  assert.equal(my.stateName, null);
  assert.equal(my.gladysFeature.category, 'button');
  assert.equal(my.gladysFeature.type, 'push');
  assert.equal(my.gladysFeature.name, 'My position');
  assert.equal(my.gladysFeature.read_only, false);
  assert.equal(my.gladysFeature.has_feedback, false, 'nothing will ever echo back');
});

test('buildCommand sends an ogp cover to its "My" position through alias 1', () => {
  const device = makeDevice(OGP_SHUTTER);
  assert.deepEqual(buildCommand(device, { key: 'my_position' }, 1), {
    name: 'goToAlias',
    parameters: ['1'],
  });
  // An ogp cover that lists no alias at all still gets alias 1, as in Home
  // Assistant.
  const unlisted = makeDevice({ ...OGP_SHUTTER, attributes: {} });
  assert.deepEqual(buildCommand(unlisted, { key: 'my_position' }, 1), {
    name: 'goToAlias',
    parameters: ['1'],
  });
});

test('buildCommand prefers the dedicated my command when the cover has one', () => {
  const io = makeDevice({ uiClass: 'RollerShutter', commands: ['open', 'close', 'stop', 'my'] });
  assert.deepEqual(buildCommand(io, { key: 'my_position' }, 1), { name: 'my', parameters: [] });
  const both = makeDevice({ uiClass: 'RollerShutter', commands: ['my', 'goToAlias'] });
  assert.deepEqual(buildCommand(both, { key: 'my_position' }, 1), { name: 'my', parameters: [] });
});

test('TaHoma Switch screens and awnings get the "My" button too', () => {
  // As a TaHoma Switch reports them: an ogp:Blind screen and an ogp:Awning
  // pergola, both with goToAlias and no `my`.
  const screen = makeDevice({
    deviceURL: 'ogp://2117-8895-9275/13085607',
    uiClass: 'Screen',
    controllableName: 'ogp:Blind',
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
  const awning = makeDevice({
    deviceURL: 'ogp://2117-8895-9275/8456018',
    uiClass: 'Awning',
    controllableName: 'ogp:Awning',
    commands: [
      'deploy',
      'goToAlias',
      'identify',
      'rollOut',
      'rollUp',
      'saveAlias',
      'setDeployment',
      'setName',
      'setRollingOut',
      'stop',
      'undeploy',
    ],
    states: { 'core:DeploymentState': 0 },
    attributes: {
      'core:SupportedAliases': [
        { id: '1', type: 'favorite1', features: ['rollUpRollOutPosition'] },
      ],
    },
  });
  const ids = fakeGladys.externalIds('overkiz', 'x');
  for (const device of [screen, awning]) {
    assert.ok(
      mapDeviceFeatures(device, ids).some((e) => e.key === 'my_position'),
      device.controllableName,
    );
    assert.deepEqual(buildCommand(device, { key: 'my_position' }, 1), {
      name: 'goToAlias',
      parameters: ['1'],
    });
  }
});

test('buildCommand uses the favourite alias that core:SupportedAliases lists', () => {
  const device = makeDevice({
    ...OGP_SHUTTER,
    attributes: {
      'core:SupportedAliases': [
        { id: '55305', type: 'partial', features: ['openClosePosition'] },
        { id: '1', type: 'favorite1', features: ['openClosePosition'] },
        { id: 3, type: 'favorite1', features: ['openClosePosition', 'tiltPosition'] },
        { id: '4', type: 'favorite1', features: ['tiltPosition', 'openClosePosition'] },
      ],
    },
  });
  // The most featured favourite, the first one on a tie, sent as a string.
  assert.deepEqual(buildCommand(device, { key: 'my_position' }, 1), {
    name: 'goToAlias',
    parameters: ['3'],
  });
});

test('goToAlias without a favourite alias gives no "My" button', () => {
  const ids = fakeGladys.externalIds('overkiz', 'x');
  // A Velux IO window opener as the cloud describes it: goToAlias, but its only
  // alias is a ventilation one.
  const velux = makeDevice({
    uiClass: 'Window',
    controllableName: 'io:WindowOpenerVeluxIOComponent',
    commands: ['open', 'close', 'stop', 'setClosure', 'goToAlias', 'saveAlias'],
    attributes: {
      'core:SupportedAliases': [
        { id: '55299', type: 'ventilation', features: ['openClosePosition'] },
      ],
    },
  });
  // Without an alias list, only ogp covers are trusted with alias 1, and not
  // gates or garage doors.
  const ioAwning = makeDevice({
    uiClass: 'Awning',
    controllableName: 'io:DynamicAwningIOComponent',
    commands: ['deploy', 'undeploy', 'stop', 'setDeployment', 'goToAlias'],
  });
  const ogpGate = makeDevice({
    uiClass: 'Gate',
    controllableName: 'ogp:Gate',
    commands: ['open', 'close', 'stop', 'goToAlias'],
  });
  for (const device of [velux, ioAwning, ogpGate]) {
    assert.ok(
      !mapDeviceFeatures(device, ids).some((e) => e.key === 'my_position'),
      device.controllableName,
    );
    assert.equal(buildCommand(device, { key: 'my_position' }, 1), null, device.controllableName);
  }
});

test('the "My" button only moves the cover on a press', () => {
  const device = makeDevice(OGP_SHUTTER);
  for (const value of [0, -1, 'abc', null]) {
    assert.equal(buildCommand(device, { key: 'my_position' }, value), null, String(value));
  }
});

test('stop never falls back to my, which would move a cover at rest', () => {
  const device = makeDevice({ uiClass: 'RollerShutter', commands: ['open', 'close', 'my'] });
  assert.equal(buildCommand(device, { key: 'state' }, 0), null);
});

test('a cover without a "My" command gets no "My" button', () => {
  const device = makeDevice({
    uiClass: 'RollerShutter',
    commands: ['open', 'close', 'stop', 'setClosure'],
  });
  const ids = fakeGladys.externalIds('overkiz', 'x');
  assert.ok(!mapDeviceFeatures(device, ids).some((e) => e.key === 'my_position'));
  assert.equal(buildCommand(device, { key: 'my_position' }, 1), null);
});

test('an RTS garage door (single cycle command) still maps to a state feature', () => {
  // RTS garage door openers expose one toggle command, like the lone button
  // of their physical remote — no separate open/close commands.
  const device = makeDevice({
    uiClass: 'GarageDoor',
    commands: ['cycle'],
    states: { 'core:ClosureState': 100 },
  });
  const ids = fakeGladys.externalIds('overkiz', 'x');
  const entries = mapDeviceFeatures(device, ids);
  const keys = entries.map((e) => e.key).sort();
  assert.deepEqual(keys, ['position', 'state']);
});

test('buildCommand maps open and close to the same cycle command for RTS garage doors', () => {
  const device = makeDevice({ uiClass: 'GarageDoor', commands: ['cycle'] });
  assert.deepEqual(buildCommand(device, { key: 'state' }, 1), { name: 'cycle', parameters: [] });
  assert.deepEqual(buildCommand(device, { key: 'state' }, -1), { name: 'cycle', parameters: [] });
});

test('buildCommand maps binary values to on/off', () => {
  const device = makeDevice({ uiClass: 'OnOff', commands: ['on', 'off'] });
  assert.deepEqual(buildCommand(device, { key: 'binary' }, 1), { name: 'on', parameters: [] });
  assert.deepEqual(buildCommand(device, { key: 'binary' }, 0), { name: 'off', parameters: [] });
});

test('buildCommand returns null when the device supports no matching command', () => {
  const readOnly = makeDevice({ uiClass: 'RollerShutter', commands: [] });
  assert.equal(buildCommand(readOnly, CLOSURE_POSITION, 70), null);
  assert.equal(buildCommand(readOnly, { key: 'state' }, 1), null);
  assert.equal(buildCommand(readOnly, { key: 'binary' }, 1), null);
  assert.equal(buildCommand(readOnly, { key: 'brightness' }, 50), null);
  assert.equal(buildCommand(readOnly, { key: 'temperature' }, 20), null);
});

test('an awning maps its position to the deployment state', () => {
  const device = makeDevice({
    uiClass: 'Awning',
    commands: ['deploy', 'undeploy', 'setDeployment'],
    states: { 'core:DeploymentState': 40 },
  });
  const ids = fakeGladys.externalIds('overkiz', 'x');
  const position = mapDeviceFeatures(device, ids).find((e) => e.key === 'position');
  assert.equal(position.stateName, 'core:DeploymentState');
  assert.equal(position.invert, false);
});

test('a roller shutter keeps the inverted closure convention', () => {
  const device = makeDevice({
    uiClass: 'RollerShutter',
    commands: ['setClosure'],
    states: { 'core:ClosureState': 40 },
  });
  const ids = fakeGladys.externalIds('overkiz', 'x');
  const position = mapDeviceFeatures(device, ids).find((e) => e.key === 'position');
  assert.equal(position.stateName, 'core:ClosureState');
  assert.equal(position.invert, true);
});

test('feature names are readable and do not repeat the device label', () => {
  // Gladys shows features under their device: prefixing produced names like
  // "Test device co2" — untranslated, technical and unbounded in length.
  const device = makeDevice({
    uiClass: 'OnOff',
    label: 'A very long device label that would blow past any name limit',
    commands: ['on', 'off'],
    states: { 'core:OnOffState': 'on', 'core:ElectricPowerConsumptionState': 120 },
  });
  const ids = fakeGladys.externalIds('overkiz', 'x');
  const names = mapDeviceFeatures(device, ids).map((e) => e.gladysFeature.name);

  assert.deepEqual(names, ['On/Off', 'Power']);
  for (const name of names) {
    assert.ok(!name.includes(device.label), 'the device label is not repeated');
    assert.ok(name.length <= 60);
  }
});

// --- Cover state ---------------------------------------------------------------

/** The `state` entry of a cover, and what it reads from the given states. */
function coverState({ states, ...device }) {
  const cover = makeDevice({ commands: ['open', 'close', 'stop'], ...device, states });
  const ids = fakeGladys.externalIds('overkiz', 'x');
  const entry = mapDeviceFeatures(cover, ids).find((e) => e.key === 'state');
  return { entry, read: (values = states) => entry.derive(makeDevice({ states: values })) };
}

test('the cover state constants match the Gladys taxonomy', () => {
  assert.deepEqual(COVER_STATE, { CLOSE: -1, STOP: 0, OPEN: 1 });
});

test('the state of a shutter is read from its closure', () => {
  const { entry, read } = coverState({
    uiClass: 'RollerShutter',
    states: { 'core:ClosureState': 100, 'core:OpenClosedState': 'closed' },
  });
  assert.deepEqual(entry.watchedStates, ['core:ClosureState', 'core:MovingState']);

  assert.equal(read({ 'core:ClosureState': 100 }), COVER_STATE.CLOSE);
  assert.equal(read({ 'core:ClosureState': 0 }), COVER_STATE.OPEN);
  // Some motors stop 1 or 2 % short of the end.
  assert.equal(read({ 'core:ClosureState': 2 }), COVER_STATE.OPEN);
  assert.equal(read({ 'core:ClosureState': 3 }), COVER_STATE.STOP);
  assert.equal(read({ 'core:ClosureState': 97 }), COVER_STATE.STOP);
  assert.equal(read({ 'core:ClosureState': 98 }), COVER_STATE.CLOSE);
  assert.equal(
    read({ 'core:ClosureState': 40, 'core:OpenClosedState': 'open' }),
    COVER_STATE.STOP,
    'the state agrees with the position shown next to it',
  );
});

test('the state of an awning is read from its deployment, not inverted', () => {
  const { entry, read } = coverState({
    uiClass: 'Awning',
    commands: ['deploy', 'undeploy', 'setDeployment'],
    states: { 'core:DeploymentState': 0 },
  });
  assert.deepEqual(entry.watchedStates, ['core:DeploymentState', 'core:MovingState']);
  assert.equal(read({ 'core:DeploymentState': 0 }), COVER_STATE.CLOSE);
  assert.equal(read({ 'core:DeploymentState': 100 }), COVER_STATE.OPEN);
});

test('the state of a garage door without a position is read from its open/closed state', () => {
  const { entry, read } = coverState({
    uiClass: 'GarageDoor',
    controllableName: 'io:DynamicGarageDoor',
    states: { 'core:OpenClosedState': 'closed' },
  });
  assert.deepEqual(entry.watchedStates, ['core:OpenClosedState', 'core:MovingState']);
  assert.equal(read({ 'core:OpenClosedState': 'closed' }), COVER_STATE.CLOSE);
  assert.equal(read({ 'core:OpenClosedState': 'open' }), COVER_STATE.OPEN);
  for (const value of ['unknown', 'constructor', '', null, 3]) {
    assert.equal(read({ 'core:OpenClosedState': value }), null, String(value));
  }
});

test('the pedestrian position of a gate does not tell its state', () => {
  const { entry, read } = coverState({
    uiClass: 'Gate',
    states: { 'core:PedestrianPositionState': 80, 'core:OpenClosedPedestrianState': 'closed' },
  });
  assert.deepEqual(entry.watchedStates, ['core:OpenClosedPedestrianState', 'core:MovingState']);
  assert.equal(read(), COVER_STATE.CLOSE);
  assert.equal(read({ 'core:OpenClosedPedestrianState': 'pedestrian' }), COVER_STATE.STOP);

  const alone = coverState({ uiClass: 'Gate', states: { 'core:PedestrianPositionState': 80 } });
  assert.equal(alone.entry.derive, undefined);
});

// As one-way io motors ("Uno") and blinds resting on their "My" position report
// themselves: `open`, although their last target was fully closed.
test('a preset instead of a position tells nothing, whatever the open/closed state says', () => {
  const { read } = coverState({
    uiClass: 'RollerShutter',
    controllableName: 'io:RollerShutterUnoIOComponent',
    states: { 'core:ClosureState': 124, 'core:OpenClosedState': 'open' },
  });
  for (const preset of [108, 124, '124']) {
    assert.equal(read({ 'core:ClosureState': preset, 'core:OpenClosedState': 'open' }), null);
  }
});

test('a moving cover has no state until it stops', () => {
  const { read } = coverState({
    uiClass: 'RollerShutter',
    states: { 'core:ClosureState': 100, 'core:MovingState': false },
  });
  // The events of the cloud carry every value as a string.
  for (const moving of [true, 'true']) {
    assert.equal(read({ 'core:ClosureState': 100, 'core:MovingState': moving }), null);
    assert.equal(read({ 'core:ClosureState': 40, 'core:MovingState': moving }), null);
  }
  for (const moving of [false, 'false']) {
    assert.equal(
      read({ 'core:ClosureState': '100', 'core:MovingState': moving }),
      COVER_STATE.CLOSE,
    );
  }
});

test('a cover that reports nothing keeps a write-only state', () => {
  const silent = coverState({ uiClass: 'RollerShutter', states: {} });
  // RTS is one-way: what the cloud holds is not a report from the motor.
  const rts = coverState({
    uiClass: 'GarageDoor',
    controllableName: 'rts:GarageDoor4TRTSComponent',
    commands: ['cycle'],
    states: { 'core:ClosureState': 100, 'core:OpenClosedState': 'closed' },
  });
  for (const { entry } of [silent, rts]) {
    assert.equal(entry.derive, undefined);
    assert.equal(entry.watchedStates, undefined);
    assert.equal(entry.stateName, null);
  }
});

test('the cover state lets Gladys save the commands, feedback or not', () => {
  for (const states of [{}, { 'core:ClosureState': 0 }]) {
    const { entry } = coverState({ uiClass: 'RollerShutter', states });
    assert.equal(entry.gladysFeature.has_feedback, false);
  }
});

test('buildDiscoveredDevice returns null for unsupported devices', () => {
  const device = makeDevice({ uiClass: 'ProtocolGateway' });
  assert.equal(buildDiscoveredDevice(fakeGladys, device), null);
});

test('buildDiscoveredDevice builds a full discovery payload', () => {
  const device = makeDevice({
    uiClass: 'Light',
    commands: ['on', 'off', 'setIntensity'],
    states: { 'core:OnOffState': 'on', 'core:LightIntensityState': 80 },
  });
  const mapped = buildDiscoveredDevice(fakeGladys, device);
  assert.ok(mapped);
  assert.equal(mapped.device.name, 'Test device');
  assert.equal(mapped.device.features.length, 2);
  assert.deepEqual(mapped.device.params, [
    { name: 'DEVICE_URL', value: 'io://1234-5678-9012/12345678' },
  ]);
});

// --- Water heaters -----------------------------------------------------------

test('the water-heater constants match the Gladys taxonomy', () => {
  // The category and the feature types now come from the SDK; the mode values
  // are still declared locally, so nothing else would catch a typo there before
  // Gladys rejects the whole discovery with a 400.
  assert.deepEqual(WATER_HEATER_MODE, {
    OFF: 0,
    AUTO: 1,
    ECO: 2,
    BOOST: 3,
    MANUAL: 4,
    AWAY: 5,
    PROGRAM: 6,
  });
});

test('an Atlantic water heater maps to the water-heater category', () => {
  const ids = fakeGladys.externalIds('overkiz', 'x');
  const entries = mapDeviceFeatures(makeWaterHeater(), ids);

  assert.deepEqual(
    entries.map((e) => e.key),
    ['mode', 'boost', 'target_temperature', 'remaining_hot_water', 'heating', 'water_temperature'],
  );

  const byKey = Object.fromEntries(entries.map((e) => [e.key, e.gladysFeature]));
  assert.equal(byKey.mode.category, 'water-heater');
  assert.equal(byKey.mode.type, 'mode');
  assert.equal(byKey.boost.type, 'boost');
  assert.equal(byKey.heating.type, 'heating');
  assert.equal(byKey.remaining_hot_water.type, 'remaining-hot-water');
  assert.equal(byKey.target_temperature.type, 'target-temperature');

  // The water temperature is a temperature measurement like any other, so it
  // stays out of the water-heater category (Gladys taxonomy rule).
  assert.equal(byKey.water_temperature.category, 'temperature-sensor');
  assert.equal(byKey.water_temperature.type, 'decimal');

  // Commands answer slowly: the appliance's own report is what Gladys trusts.
  for (const key of ['mode', 'boost', 'target_temperature']) {
    assert.equal(byKey[key].read_only, false);
    assert.equal(byKey[key].has_feedback, true);
  }
  assert.equal(byKey.heating.read_only, true);
  assert.equal(byKey.remaining_hot_water.read_only, true);
});

test('the mode declares only the modes the appliance can actually reach', () => {
  const ids = fakeGladys.externalIds('overkiz', 'x');
  const mode = mapDeviceFeatures(makeWaterHeater(), ids).find((e) => e.key === 'mode');

  assert.deepEqual(mode.gladysFeature.supported_options, [
    { value: 2, label: 'Eco', sort_order: 0 },
    { value: 4, label: 'Manual', sort_order: 1 },
    { value: 1, label: 'Auto', sort_order: 2 },
    { value: 5, label: 'Away', sort_order: 3 },
  ]);
  // BOOST is deliberately absent: this appliance reports its boost as a
  // duration of its own, and one function must never get two controls.
  assert.ok(!mode.gladysFeature.supported_options.some((o) => o.value === 3));
  assert.equal(mode.gladysFeature.min, 0);
  assert.equal(mode.gladysFeature.max, 6, 'the enum is published whole');
});

test('a water heater with no mode command publishes a read-only mode', () => {
  const device = makeWaterHeater({ commands: [] });
  const ids = fakeGladys.externalIds('overkiz', 'x');
  const mode = mapDeviceFeatures(device, ids).find((e) => e.key === 'mode');

  assert.equal(mode.gladysFeature.read_only, true);
  assert.equal(mode.gladysFeature.supported_options, undefined);
});

test('the setpoint takes its range from the appliance, then from the defaults', () => {
  const ids = fakeGladys.externalIds('overkiz', 'x');

  const reported = mapDeviceFeatures(makeWaterHeater(), ids).find(
    (e) => e.key === 'target_temperature',
  );
  assert.equal(reported.gladysFeature.min, 50);
  assert.equal(reported.gladysFeature.max, 62);
  assert.equal(reported.gladysFeature.unit, 'celsius');

  const silent = makeWaterHeater({
    states: { 'core:TargetDHWTemperatureState': 55 },
    commands: ['setTargetDHWTemperature'],
  });
  const fallback = mapDeviceFeatures(silent, ids).find((e) => e.key === 'target_temperature');
  assert.equal(fallback.stateName, 'core:TargetDHWTemperatureState');
  assert.equal(fallback.gladysFeature.min, 50);
  assert.equal(fallback.gladysFeature.max, 62);
});

test('remaining hot water is a volume in litres, never a percentage', () => {
  // The regression this guards: a tester saw "176 %". `core:RemainingHotWaterState`
  // is not a ratio — it is the volume drawable at 40 °C, in litres, which is
  // how Home Assistant declares it too. 176 was 176 litres.
  const ids = fakeGladys.externalIds('overkiz', 'x');

  const reported = mapDeviceFeatures(makeWaterHeater(), ids).find(
    (e) => e.key === 'remaining_hot_water',
  );
  assert.equal(reported.stateName, 'core:RemainingHotWaterState');
  assert.equal(reported.gladysFeature.unit, 'liter');

  const litres = makeWaterHeater({
    commands: [],
    states: {
      'core:V40WaterVolumeEstimationState': 180,
      'io:DHWCapacityState': 270,
    },
  });
  const volume = mapDeviceFeatures(litres, ids).find((e) => e.key === 'remaining_hot_water');
  assert.equal(volume.stateName, 'core:V40WaterVolumeEstimationState', 'the V40 volume also fits');
  assert.equal(volume.gladysFeature.unit, 'liter');
  assert.equal(volume.gladysFeature.max, 270, 'max carries the tank capacity');

  const noCapacity = makeWaterHeater({
    commands: [],
    states: { 'core:V40WaterVolumeEstimationState': 180 },
  });
  const defaulted = mapDeviceFeatures(noCapacity, ids).find((e) => e.key === 'remaining_hot_water');
  assert.equal(defaulted.gladysFeature.max, 300);
});

test('the mode is derived from the DHW mode and the absence flag together', () => {
  const ids = fakeGladys.externalIds('overkiz', 'x');
  const mode = mapDeviceFeatures(makeWaterHeater(), ids).find((e) => e.key === 'mode');

  assert.equal(mode.stateName, null, 'no single state feeds it');
  assert.deepEqual(mode.watchedStates, ['io:DHWModeState', 'io:AwayModeDurationState']);

  const derive = (states) => mode.derive(makeWaterHeater({ states }));
  assert.equal(derive({ 'io:DHWModeState': 'manualEcoActive' }), 2, 'eco');
  assert.equal(derive({ 'io:DHWModeState': 'manualEcoInactive' }), 4, 'manual');
  assert.equal(derive({ 'io:DHWModeState': 'autoMode' }), 1, 'auto');

  // Absence is a flag of its own and wins over the DHW mode, exactly as the
  // appliance presents it. It is reported as a duration in days, or `always`.
  assert.equal(derive({ 'io:DHWModeState': 'autoMode', 'io:AwayModeDurationState': '3' }), 5);
  assert.equal(derive({ 'io:DHWModeState': 'autoMode', 'io:AwayModeDurationState': 'always' }), 5);
  assert.equal(derive({ 'io:DHWModeState': 'autoMode', 'io:AwayModeDurationState': '0' }), 1);

  // Rather than publish a mode the appliance is not in.
  assert.equal(derive({ 'io:DHWModeState': 'someVendorMode' }), null);
  assert.equal(derive({}), null);
});

test('stateToGladysValue reads a boost from its remaining duration', () => {
  const boost = { key: 'boost' };
  assert.equal(stateToGladysValue(boost, 7), 1);
  assert.equal(stateToGladysValue(boost, 0), 0);
  assert.equal(stateToGladysValue(boost, 'on'), 1);
  assert.equal(stateToGladysValue(boost, 'off'), 0);
  // `prog` is the value the appliance reports once the mode has been set
  // through its start/end dates: it is RUNNING, not merely scheduled. Home
  // Assistant reads `on` and `prog` alike on the boost and absence states.
  assert.equal(stateToGladysValue(boost, 'prog'), 1);
  assert.equal(stateToGladysValue(boost, null), null, 'an absent state publishes nothing');
});

test('buildCommand selects a mode after clearing boost and absence', () => {
  const device = makeWaterHeater();
  const mode = { key: 'mode' };
  const reset = {
    name: 'setCurrentOperatingMode',
    parameters: [{ relaunch: 'off', absence: 'off' }],
  };

  assert.deepEqual(buildCommand(device, mode, 2), [
    reset,
    { name: 'setDHWMode', parameters: ['manualEcoActive'] },
    // Eco carries its own setpoint, so the one Gladys shows must be re-read.
    { name: 'refreshTargetTemperature', parameters: [] },
  ]);
  assert.deepEqual(buildCommand(device, mode, 4), [
    reset,
    { name: 'setDHWMode', parameters: ['manualEcoInactive'] },
    { name: 'refreshTargetTemperature', parameters: [] },
  ]);
  assert.deepEqual(buildCommand(device, mode, 1), [
    reset,
    { name: 'setDHWMode', parameters: ['autoMode'] },
  ]);
  assert.deepEqual(buildCommand(device, mode, 5), [
    { name: 'setCurrentOperatingMode', parameters: [{ relaunch: 'off', absence: 'on' }] },
    { name: 'refreshAwayModeDuration', parameters: [] },
  ]);
});

test('buildCommand starts and cancels a boost', () => {
  const device = makeWaterHeater();
  const boost = { key: 'boost' };

  assert.deepEqual(buildCommand(device, boost, 1), [
    { name: 'setBoostModeDuration', parameters: [7] },
    { name: 'setCurrentOperatingMode', parameters: [{ relaunch: 'on', absence: 'off' }] },
    { name: 'refreshBoostModeDuration', parameters: [] },
  ]);
  // Cancelling does not re-arm the duration.
  assert.deepEqual(buildCommand(device, boost, 0), [
    { name: 'setCurrentOperatingMode', parameters: [{ relaunch: 'off', absence: 'off' }] },
    { name: 'refreshBoostModeDuration', parameters: [] },
  ]);

  const withBoostMode = makeWaterHeater({ commands: ['setBoostMode', 'refreshBoostMode'] });
  assert.deepEqual(buildCommand(withBoostMode, boost, 1), [
    { name: 'setBoostMode', parameters: ['on'] },
    { name: 'refreshBoostMode', parameters: [] },
  ]);
});

test('buildCommand writes the setpoint and asks for it back', () => {
  const device = makeWaterHeater();
  assert.deepEqual(buildCommand(device, { key: 'target_temperature' }, 58), [
    { name: 'setTargetTemperature', parameters: [58] },
    { name: 'refreshTargetTemperature', parameters: [] },
  ]);
});

test('a refresh is only sent when the appliance declares it', () => {
  // Overkiz rejects the WHOLE action when one of its commands is unknown to
  // the device, so an undeclared refresh would break the write it follows.
  const device = makeWaterHeater({
    commands: ['setDHWMode', 'setTargetTemperature', 'setCurrentOperatingMode'],
  });
  assert.deepEqual(buildCommand(device, { key: 'target_temperature' }, 58), [
    { name: 'setTargetTemperature', parameters: [58] },
  ]);
  assert.deepEqual(buildCommand(device, { key: 'mode' }, 5), [
    { name: 'setCurrentOperatingMode', parameters: [{ relaunch: 'off', absence: 'on' }] },
  ]);
});

test('buildCommand falls back to the standalone absence command', () => {
  const device = makeWaterHeater({ commands: ['setAbsenceMode'] });
  assert.deepEqual(buildCommand(device, { key: 'mode' }, 5), [
    { name: 'setAbsenceMode', parameters: ['on'] },
  ]);
});

test('buildCommand returns null for a water heater command the appliance lacks', () => {
  const readOnly = makeWaterHeater({ commands: [] });
  assert.equal(buildCommand(readOnly, { key: 'mode' }, 2), null);
  assert.equal(buildCommand(readOnly, { key: 'mode' }, 5), null);
  assert.equal(buildCommand(readOnly, { key: 'boost' }, 1), null);
  assert.equal(buildCommand(readOnly, { key: 'target_temperature' }, 58), null);
  // A mode the appliance has no `setDHWMode` value for.
  const full = makeWaterHeater();
  assert.equal(buildCommand(full, { key: 'mode' }, 6), null, 'program is not reachable');
  assert.equal(buildCommand(full, { key: 'target_temperature' }, 'hot'), null);
});

test('a sensor-only water heater exposes only what it reports', () => {
  const device = makeWaterHeater({
    commands: [],
    states: { 'io:MiddleWaterTemperatureState': 51 },
  });
  const ids = fakeGladys.externalIds('overkiz', 'x');
  const entries = mapDeviceFeatures(device, ids);

  assert.deepEqual(
    entries.map((e) => e.key),
    ['water_temperature'],
  );
  assert.equal(entries[0].gladysFeature.read_only, true);
});

test('a water heater still maps the energy it reports', () => {
  // The branch deliberately falls through to the sensor table.
  const device = makeWaterHeater({
    commands: [],
    states: {
      'io:MiddleWaterTemperatureState': 51,
      'core:ElectricEnergyConsumptionState': 12345,
    },
  });
  const ids = fakeGladys.externalIds('overkiz', 'x');
  const keys = mapDeviceFeatures(device, ids).map((e) => e.key);

  assert.deepEqual(keys, ['water_temperature', 'energy']);
});

test('buildDiscoveredDevice publishes a water heater with its supported options', () => {
  const mapped = buildDiscoveredDevice(fakeGladys, makeWaterHeater());
  assert.ok(mapped);
  assert.equal(mapped.device.name, 'Water heater');
  const mode = mapped.device.features.find((f) => f.type === 'mode');
  assert.equal(mode.category, 'water-heater');
  assert.equal(mode.supported_options.length, 4);
});

test('the setpoint bounds ignore a state reported as null', () => {
  // `Number(null)` is 0, which would otherwise become a bound of its own and
  // let the user ask for 0 °C.
  const device = makeWaterHeater({
    commands: ['setTargetTemperature'],
    states: {
      'core:TargetTemperatureState': 54,
      'core:MinimalTemperatureManualModeState': null,
      'modbuslink:MaximalTemperatureManualModeState': 65,
    },
  });
  const ids = fakeGladys.externalIds('overkiz', 'x');
  const setpoint = mapDeviceFeatures(device, ids).find((e) => e.key === 'target_temperature');

  assert.equal(setpoint.gladysFeature.min, 50, 'falls back rather than to 0');
  assert.equal(setpoint.gladysFeature.max, 65, 'the modbuslink variant is read too');
});

// --- A real appliance --------------------------------------------------------

test('a real Atlantic LINEO maps to the six water-heater features', () => {
  const device = makeAtlanticModbuslinkWaterHeater();
  const ids = fakeGladys.externalIds('overkiz', 'x');
  const entries = mapDeviceFeatures(device, ids);
  const read = (key) => {
    const entry = entries.find((e) => e.key === key);
    return entry.derive
      ? entry.derive(device)
      : stateToGladysValue(entry, device.get(entry.stateName));
  };

  assert.deepEqual(
    entries.map((e) => e.key),
    ['mode', 'boost', 'target_temperature', 'remaining_hot_water', 'heating', 'water_temperature'],
  );

  // Every candidate list has to reach past its `io:` first entry here.
  const bySource = Object.fromEntries(entries.map((e) => [e.key, e.stateName]));
  assert.equal(bySource.boost, 'modbuslink:DHWBoostModeState');
  // It reports `core:TargetDHWTemperatureState` too, but only knows how to
  // refresh this one — reading the other would go stale after a write.
  assert.equal(bySource.target_temperature, 'core:WaterTargetTemperatureState');
  assert.equal(bySource.water_temperature, 'modbuslink:MiddleWaterTemperatureState');
  assert.equal(bySource.remaining_hot_water, 'core:RemainingHotWaterState');

  // `autoMode` is this family's energy-saving mode, not a separate "auto".
  assert.equal(read('mode'), 2, 'autoMode reads as eco here, absence off');
  assert.equal(read('boost'), 0);
  assert.equal(read('target_temperature'), 55);
  assert.equal(read('remaining_hot_water'), 42);
  assert.equal(read('heating'), 0);
  assert.equal(read('water_temperature'), 41.6);

  const setpoint = entries.find((e) => e.key === 'target_temperature').gladysFeature;
  assert.equal(setpoint.min, 50);
  assert.equal(setpoint.max, 70, 'the appliance range, not the 62 default');

  // Litres drawable at 40 °C, bounded by the tank capacity the appliance
  // reports — not a percentage, whatever the state name suggests.
  const hotWater = entries.find((e) => e.key === 'remaining_hot_water').gladysFeature;
  assert.equal(hotWater.unit, 'liter');
  assert.equal(hotWater.max, 80, 'modbuslink:DHWCapacityState');

  // No `setCurrentOperatingMode` on this appliance, yet away is reachable
  // through `setAbsenceMode`, so it must still be offered.
  const mode = entries.find((e) => e.key === 'mode').gladysFeature;
  // Eco, Manual, Away — no separate "Auto": this family has no third DHW mode,
  // and offering one would send a value the appliance silently ignores.
  assert.deepEqual(
    mode.supported_options.map((o) => o.value),
    [2, 4, 5],
  );
});

test('a real Atlantic LINEO gets a refresh it actually declares', () => {
  // The regression this guards: the refresh used to be the set command with
  // its verb swapped, so this appliance got `refreshTargetDHWTemperature` —
  // which it does not have — and therefore no refresh at all. The written
  // value then only came back on the next 30-minute poll.
  const device = makeAtlanticModbuslinkWaterHeater();

  assert.deepEqual(buildCommand(device, { key: 'target_temperature' }, 58), [
    { name: 'setTargetDHWTemperature', parameters: [58] },
    { name: 'refreshWaterTargetTemperature', parameters: [] },
  ]);
  // Away is a mode value, not a control of its own, so every other mode has to
  // leave it — otherwise the appliance stays away and the pick does nothing.
  assert.deepEqual(buildCommand(device, { key: 'mode' }, 2), [
    { name: 'setAbsenceMode', parameters: ['off'] },
    { name: 'setDHWMode', parameters: ['autoMode'] },
    { name: 'refreshDHWMode', parameters: [] },
    { name: 'refreshWaterTargetTemperature', parameters: [] },
    { name: 'refreshHeatingStatus', parameters: [] },
  ]);
  assert.deepEqual(buildCommand(device, { key: 'mode' }, 4), [
    { name: 'setAbsenceMode', parameters: ['off'] },
    { name: 'setDHWMode', parameters: ['manualEcoInactive'] },
    { name: 'refreshDHWMode', parameters: [] },
    { name: 'refreshWaterTargetTemperature', parameters: [] },
    { name: 'refreshHeatingStatus', parameters: [] },
  ]);
  // Whether the appliance is heating is what a boost is FOR, so it is asked
  // for too — nothing else would refresh it for up to half an hour.
  assert.deepEqual(buildCommand(device, { key: 'boost' }, 1), [
    { name: 'setBoostMode', parameters: ['on'] },
    { name: 'refreshBoostMode', parameters: [] },
    { name: 'refreshHeatingStatus', parameters: [] },
  ]);
});

test('the away mode is read from the appliance absence switch', () => {
  const device = makeAtlanticModbuslinkWaterHeater({
    states: { 'modbuslink:DHWModeState': 'autoMode', 'modbuslink:DHWAbsenceModeState': 'on' },
  });
  const ids = fakeGladys.externalIds('overkiz', 'x');
  const mode = mapDeviceFeatures(device, ids).find((e) => e.key === 'mode');

  assert.deepEqual(mode.watchedStates, [
    'modbuslink:DHWModeState',
    'modbuslink:DHWAbsenceModeState',
  ]);
  assert.equal(mode.derive(device), 5, 'away wins over the DHW mode');
});

test('away mode is written as a date range on a modbuslink appliance', () => {
  // The regression this guards: `setAbsenceMode('on')` alone does nothing at
  // all on these tanks, so picking "Away" in Gladys looked ignored. They want
  // a start date, an end date and the value `prog` — and the state they then
  // report is `prog`, which must read back as away, not as off.
  const device = makeAtlanticModbuslinkWaterHeater();
  const now = () => new Date(2026, 7, 7, 14, 30, 15);
  const date = { month: 8, hour: 14, year: 2026, weekday: 4, day: 7, minute: 30, second: 15 };

  assert.deepEqual(buildCommand(device, { key: 'mode' }, 5, now), [
    { name: 'setDateTime', parameters: [date] },
    { name: 'setAbsenceStartDate', parameters: [date] },
    { name: 'setAbsenceEndDate', parameters: [{ ...date, year: 2027 }] },
    { name: 'setAbsenceMode', parameters: ['prog'] },
    { name: 'refreshAbsenceMode', parameters: [] },
    { name: 'refreshHeatingStatus', parameters: [] },
  ]);

  const away = makeAtlanticModbuslinkWaterHeater({
    states: { 'modbuslink:DHWModeState': 'autoMode', 'modbuslink:DHWAbsenceModeState': 'prog' },
  });
  const ids = fakeGladys.externalIds('overkiz', 'x');
  const mode = mapDeviceFeatures(away, ids).find((e) => e.key === 'mode');
  assert.equal(mode.derive(away), 5, '`prog` is away, not off');
});

test('an appliance without the date commands still takes a plain away flag', () => {
  const device = makeAtlanticModbuslinkWaterHeater({
    commands: ['setDHWMode', 'setAbsenceMode'],
  });
  assert.deepEqual(buildCommand(device, { key: 'mode' }, 5), [
    { name: 'setAbsenceMode', parameters: ['on'] },
  ]);
});

test('the heating status understands the word the appliance uses', () => {
  // `core:HeatingStatusState` says `heating`, not `on`, on these tanks. It used
  // to fall through as unmappable, and an unmappable value publishes nothing —
  // so "Heating" stayed empty however long the appliance ran.
  const heating = { key: 'heating' };
  assert.equal(stateToGladysValue(heating, 'heating'), 1);
  assert.equal(stateToGladysValue(heating, 'on'), 1);
  assert.equal(stateToGladysValue(heating, 'off'), 0);
  assert.equal(stateToGladysValue(heating, null), null, 'an absent state still says nothing');
});

test('the two appliance families do not share a setDHWMode vocabulary', () => {
  // The regression this guards, reported from a real tank: picking Auto put the
  // appliance in Eco+, and picking Eco did nothing at all. `setDHWMode` takes
  // the same three words on both families with different meanings — on
  // modbuslink, `autoMode` IS eco and `manualEcoActive` is never accepted.
  const modbuslink = makeAtlanticModbuslinkWaterHeater();
  const io = makeWaterHeater();
  const ids = fakeGladys.externalIds('overkiz', 'x');
  const command = (device, mode) => {
    const built = buildCommand(device, { key: 'mode' }, mode);
    return built && built.find((c) => c.name === 'setDHWMode')?.parameters[0];
  };
  const derive = (device, value) => {
    const states = { ...Object.fromEntries(device.states.map((s) => [s.name, s.value])) };
    const modeState = device.states.find((s) => s.name.endsWith('DHWModeState')).name;
    const variant = device.deviceURL.startsWith('modbuslink')
      ? makeAtlanticModbuslinkWaterHeater({ states: { ...states, [modeState]: value } })
      : makeWaterHeater({ states: { ...states, [modeState]: value } });
    return mapDeviceFeatures(variant, ids)
      .find((e) => e.key === 'mode')
      .derive(variant);
  };

  assert.equal(command(modbuslink, WATER_HEATER_MODE.ECO), 'autoMode');
  assert.equal(command(modbuslink, WATER_HEATER_MODE.MANUAL), 'manualEcoInactive');
  assert.equal(command(modbuslink, WATER_HEATER_MODE.AUTO), null, 'not offered, not writable');
  assert.equal(derive(modbuslink, 'autoMode'), WATER_HEATER_MODE.ECO);
  assert.equal(
    derive(modbuslink, 'manualEcoActive'),
    WATER_HEATER_MODE.ECO,
    'reported, not written',
  );
  assert.equal(derive(modbuslink, 'manualEcoInactive'), WATER_HEATER_MODE.MANUAL);

  assert.equal(command(io, WATER_HEATER_MODE.ECO), 'manualEcoActive');
  assert.equal(command(io, WATER_HEATER_MODE.MANUAL), 'manualEcoInactive');
  assert.equal(command(io, WATER_HEATER_MODE.AUTO), 'autoMode');
  assert.equal(derive(io, 'autoMode'), WATER_HEATER_MODE.AUTO);
  assert.equal(derive(io, 'manualEcoActive'), WATER_HEATER_MODE.ECO);
});

// --- Hitachi air-to-air heat pumps ------------------------------------------

/** Read a mapped feature the way the account does. */
function readFeature(entries, device, key) {
  const entry = entries.find((e) => e.key === key);
  return entry.derive
    ? entry.derive(device)
    : stateToGladysValue(entry, device.get(entry.stateName));
}

/** The command for a Gladys value on one feature of a Hitachi heat pump. */
function hitachiCommand(device, key, value) {
  const ids = fakeGladys.externalIds('overkiz', 'x');
  const entry = mapDeviceFeatures(device, ids).find((e) => e.key === key);
  return buildCommand(device, entry, value);
}

test('the air-conditioning constants match the Gladys taxonomy', () => {
  assert.deepEqual(AC_MODE, { AUTO: 0, COOLING: 1, HEATING: 2, DRYING: 3, FAN: 4 });
  assert.deepEqual(AC_FAN_SPEED, {
    AUTO: 0,
    LOW: 1,
    LOW_MID: 2,
    MID: 3,
    MID_HIGH: 4,
    HIGH: 5,
    QUIET: 6,
    TURBO: 7,
  });
  assert.deepEqual(AC_SWING, { OFF: 0, SWING: 1 });
});

test('a real Hitachi air conditioner maps to the air-conditioning category', () => {
  const device = makeHitachiAirToAirHeatPump();
  const ids = fakeGladys.externalIds('overkiz', 'x');
  const entries = mapDeviceFeatures(device, ids);

  assert.deepEqual(
    entries.map((e) => e.key),
    [
      'binary',
      'mode',
      'target_temperature',
      'fan_speed',
      'swing_vertical',
      'swing_horizontal',
      'temperature',
    ],
  );
  const byKey = Object.fromEntries(entries.map((e) => [e.key, e.gladysFeature]));
  assert.deepEqual(
    Object.fromEntries(entries.map((e) => [e.key, [byKey[e.key].category, byKey[e.key].type]])),
    {
      binary: ['air-conditioning', 'binary'],
      mode: ['air-conditioning', 'mode'],
      target_temperature: ['air-conditioning', 'target-temperature'],
      fan_speed: ['air-conditioning', 'fan-speed'],
      swing_vertical: ['air-conditioning', 'swing-vertical'],
      swing_horizontal: ['air-conditioning', 'swing-horizontal'],
      // The room temperature is a measurement like any other.
      temperature: ['temperature-sensor', 'decimal'],
    },
  );
  for (const key of ['binary', 'mode', 'target_temperature', 'fan_speed', 'swing_vertical']) {
    assert.equal(byKey[key].read_only, false, `${key} is writable`);
  }
  assert.equal(byKey.temperature.read_only, true);
  assert.equal(byKey.target_temperature.min, 16);
  assert.equal(byKey.target_temperature.max, 32);
  assert.equal(byKey.target_temperature.step, 1, 'the unit only takes whole degrees');
  assert.deepEqual(
    byKey.mode.supported_options.map((o) => o.value),
    [0, 1, 2, 3, 4],
  );
  // No low-mid, mid-high or turbo on this protocol.
  assert.deepEqual(
    byKey.fan_speed.supported_options.map((o) => o.label),
    ['Auto', 'Silent', 'Low', 'Medium', 'High'],
  );
  assert.deepEqual(
    byKey.swing_vertical.supported_options.map((o) => o.value),
    [0, 1],
  );

  // Off, in automatic mode (reported as `autoCooling`), 25 °C asked, 12 °C in the room.
  assert.equal(readFeature(entries, device, 'binary'), 0);
  assert.equal(readFeature(entries, device, 'mode'), AC_MODE.AUTO);
  assert.equal(readFeature(entries, device, 'target_temperature'), 25);
  assert.equal(readFeature(entries, device, 'fan_speed'), AC_FAN_SPEED.AUTO);
  assert.equal(readFeature(entries, device, 'swing_vertical'), AC_SWING.OFF);
  assert.equal(readFeature(entries, device, 'swing_horizontal'), AC_SWING.OFF);
  assert.equal(readFeature(entries, device, 'temperature'), 12);
});

test('the Wi-Fi bridge of a Hitachi air conditioner is not a device', () => {
  assert.equal(buildDiscoveredDevice(fakeGladys, makeHitachiWifiBridge()), null);
});

test('a Hitachi air conditioner reads every mode word Overkiz uses', () => {
  const ids = fakeGladys.externalIds('overkiz', 'x');
  const modeOf = (word) => {
    const device = makeHitachiAirToAirHeatPump();
    device.updateStates([{ name: 'hlrrwifi:ModeChangeState', value: word }]);
    return readFeature(mapDeviceFeatures(device, ids), device, 'mode');
  };

  assert.equal(modeOf('autoHeating'), AC_MODE.AUTO);
  assert.equal(modeOf('auto cooling'), AC_MODE.AUTO, 'spaced, as some units report it');
  assert.equal(modeOf('auto'), AC_MODE.AUTO);
  assert.equal(modeOf('cooling'), AC_MODE.COOLING);
  assert.equal(modeOf('Heating'), AC_MODE.HEATING);
  assert.equal(modeOf('dehumidify'), AC_MODE.DRYING);
  assert.equal(modeOf('fan'), AC_MODE.FAN);
  // Staying silent beats publishing a mode the unit is not in.
  assert.equal(modeOf('circulator'), null);
  assert.equal(modeOf('constructor'), null, 'a word never reaches Object.prototype');
  assert.equal(modeOf(null), null);
});

test('a Hitachi air conditioner splits its swing into the two Gladys axes', () => {
  const ids = fakeGladys.externalIds('overkiz', 'x');
  const swingOf = (word) => {
    const device = makeHitachiAirToAirHeatPump();
    device.updateStates([{ name: 'hlrrwifi:SwingState', value: word }]);
    const entries = mapDeviceFeatures(device, ids);
    return [
      readFeature(entries, device, 'swing_vertical'),
      readFeature(entries, device, 'swing_horizontal'),
    ];
  };

  assert.deepEqual(swingOf('stop'), [0, 0]);
  assert.deepEqual(swingOf('vertical'), [1, 0]);
  assert.deepEqual(swingOf('horizontal'), [0, 1]);
  assert.deepEqual(swingOf('both'), [1, 1]);
  assert.deepEqual(swingOf('sideways'), [null, null]);
});

test('a Hitachi air conditioner without a swing state offers no swing control', () => {
  const device = makeHitachiAirToAirHeatPump();
  device.states = device.states.filter((s) => s.name !== 'hlrrwifi:SwingState');
  const ids = fakeGladys.externalIds('overkiz', 'x');
  const keys = mapDeviceFeatures(device, ids).map((e) => e.key);

  assert.ok(!keys.includes('swing_vertical'));
  assert.ok(!keys.includes('swing_horizontal'));
});

test('a Hitachi command sends every other parameter back as the unit reports it', () => {
  const device = makeHitachiAirToAirHeatPump();

  // power, setpoint, fan, mode, swing, holiday — `autoCooling` goes back as
  // `auto`, the only automatic mode the command takes.
  assert.deepEqual(hitachiCommand(device, 'binary', 1), {
    name: 'globalControl',
    parameters: ['on', 25, 'auto', 'auto', 'stop', 'off'],
    expectedStates: [{ name: 'hlrrwifi:MainOperationState', value: 'on' }],
  });
  // A mode change leaves the unit off, as the Gladys power feature says.
  assert.deepEqual(hitachiCommand(device, 'mode', AC_MODE.COOLING).parameters, [
    'off',
    25,
    'auto',
    'cooling',
    'stop',
    'off',
  ]);
  assert.deepEqual(hitachiCommand(device, 'mode', AC_MODE.DRYING).parameters[3], 'dehumidify');
  assert.deepEqual(hitachiCommand(device, 'fan_speed', AC_FAN_SPEED.QUIET).parameters[2], 'silent');
  assert.deepEqual(hitachiCommand(device, 'target_temperature', 21).parameters[1], 21);

  // Holiday mode has no Gladys feature, but must survive every command.
  device.updateStates([{ name: 'hlrrwifi:LeaveHomeState', value: 'on' }]);
  assert.equal(hitachiCommand(device, 'binary', 0).parameters[5], 'on');
});

test('a Hitachi setpoint is a whole degree within the unit range', () => {
  const device = makeHitachiAirToAirHeatPump();

  assert.equal(hitachiCommand(device, 'target_temperature', 22.6).parameters[1], 23);
  assert.equal(hitachiCommand(device, 'target_temperature', 40).parameters[1], 32);
  assert.equal(hitachiCommand(device, 'target_temperature', 5).parameters[1], 16);
  assert.equal(hitachiCommand(device, 'target_temperature', 'warm'), null);
});

test('a Hitachi swing command keeps the other axis as it is', () => {
  const device = makeHitachiAirToAirHeatPump();
  const swing = (key, value) => hitachiCommand(device, key, value)?.parameters[4] ?? null;

  assert.equal(swing('swing_vertical', AC_SWING.SWING), 'vertical');
  device.updateStates([{ name: 'hlrrwifi:SwingState', value: 'vertical' }]);
  assert.equal(swing('swing_horizontal', AC_SWING.SWING), 'both');
  device.updateStates([{ name: 'hlrrwifi:SwingState', value: 'both' }]);
  assert.equal(swing('swing_vertical', AC_SWING.OFF), 'horizontal');
  device.updateStates([{ name: 'hlrrwifi:SwingState', value: 'horizontal' }]);
  assert.equal(swing('swing_horizontal', AC_SWING.OFF), 'stop');
  // The fixed positions of the Gladys enumeration do not exist here.
  assert.equal(swing('swing_vertical', 2), null);
});

test('a Hitachi command refuses what the unit cannot take', () => {
  const device = makeHitachiAirToAirHeatPump();

  assert.equal(hitachiCommand(device, 'mode', 7), null);
  assert.equal(hitachiCommand(device, 'fan_speed', AC_FAN_SPEED.TURBO), null);
  // Read-only: Gladys never commands it, and `globalControl` has no slot for it.
  assert.equal(hitachiCommand(device, 'temperature', 20), null);

  // Without a reported setpoint there is nothing to send back, and the
  // command refuses a missing parameter.
  device.states = device.states.filter((s) => s.name !== 'core:TargetTemperatureState');
  assert.equal(hitachiCommand(device, 'binary', 1), null);
});

test('a Hitachi command sends the reported words back as they are', () => {
  const device = makeHitachiAirToAirHeatPump({
    states: {
      'hlrrwifi:MainOperationState': 'on',
      'hlrrwifi:ModeChangeState': 'mystery',
      'hlrrwifi:FanSpeedState': 'hi',
      'core:TargetTemperatureState': 24.4,
    },
  });

  // Rewriting a word the unit reported could change a setting nobody touched.
  // Swing and holiday mode are not reported here: Home Assistant's fallbacks.
  assert.deepEqual(hitachiCommand(device, 'binary', 1).parameters, [
    'on',
    24,
    'hi',
    'mystery',
    'stop',
    'off',
  ]);

  device.updateStates([
    { name: 'hlrrwifi:SwingState', value: 'sideways' },
    { name: 'hlrrwifi:LeaveHomeState', value: 'prog' },
  ]);
  assert.deepEqual(hitachiCommand(device, 'binary', 0).parameters, [
    'off',
    24,
    'hi',
    'mystery',
    'sideways',
    'prog',
  ]);
  // A swing word it cannot read still lets one axis be switched on.
  assert.equal(hitachiCommand(device, 'swing_vertical', AC_SWING.SWING).parameters[4], 'vertical');
});

test('a Hitachi heat pump on the ovp protocol is not mapped yet', () => {
  // Same widget, but its `globalControl` takes other parameters: sending it
  // the hlrrwifi ones would fail, or worse, set something else.
  const device = makeHitachiAirToAirHeatPump({
    deviceURL: 'ovp://0000-1111-2222/1',
    controllableName: 'ovp:HLinkMainController',
    states: { 'ovp:MainOperationState': 'off', 'core:TargetTemperatureState': 25 },
  });

  assert.equal(buildDiscoveredDevice(fakeGladys, device), null);
});
