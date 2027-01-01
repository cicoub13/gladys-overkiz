// -----------------------------------------------------------------------------
// Overkiz -> Gladys mapping.
//
// Inspired by the Home Assistant `overkiz` component: devices are mapped from
// their Overkiz uiClass / widgetName to Gladys device feature categories, and
// commands are resolved from the commands the device actually supports.
// -----------------------------------------------------------------------------

import {
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
} from '@gladysassistant/integration-sdk';

// Gladys WATER_HEATER_MODE — the one part of the water-heater taxonomy the SDK
// does not mirror (it carries the category and the feature types, not the value
// enumerations). The enumeration is the full generic set; which of its values a
// given appliance offers is declared per feature through `supported_options`,
// never by narrowing the enum.
export const WATER_HEATER_MODE = {
  OFF: 0,
  AUTO: 1,
  ECO: 2,
  BOOST: 3,
  MANUAL: 4,
  AWAY: 5,
  PROGRAM: 6,
};

// Gladys COVER_STATE, which the SDK does not mirror either: the open / stop /
// close buttons, and what a cover displays between two commands.
export const COVER_STATE = {
  CLOSE: -1,
  STOP: 0,
  OPEN: 1,
};

// Gladys AC_MODE, AC_FAN_SPEED and AC_SWING_HORIZONTAL / AC_SWING_VERTICAL:
// the value enumerations of the air-conditioning category, which the SDK does
// not mirror either. The two swing enumerations share their first two values,
// the only ones used here.
export const AC_MODE = {
  AUTO: 0,
  COOLING: 1,
  HEATING: 2,
  DRYING: 3,
  FAN: 4,
};

export const AC_FAN_SPEED = {
  AUTO: 0,
  LOW: 1,
  LOW_MID: 2,
  MID: 3,
  MID_HIGH: 4,
  HIGH: 5,
  QUIET: 6,
  TURBO: 7,
};

export const AC_SWING = {
  OFF: 0,
  SWING: 1,
};

// Overkiz state names (subset of pyoverkiz OverkizState)
export const STATES = {
  CLOSURE: 'core:ClosureState',
  DEPLOYMENT: 'core:DeploymentState',
  PEDESTRIAN_POSITION: 'core:PedestrianPositionState',
  OPEN_CLOSED: 'core:OpenClosedState',
  OPEN_CLOSED_PEDESTRIAN: 'core:OpenClosedPedestrianState',
  OPEN_CLOSED_UNKNOWN: 'core:OpenClosedUnknownState',
  OPEN_CLOSED_PARTIAL: 'core:OpenClosedPartialState',
  MOVING: 'core:MovingState',
  ON_OFF: 'core:OnOffState',
  LIGHT_INTENSITY: 'core:LightIntensityState',
  TEMPERATURE: 'core:TemperatureState',
  RELATIVE_HUMIDITY: 'core:RelativeHumidityState',
  LUMINANCE: 'core:LuminanceState',
  CONTACT: 'core:ContactState',
  OCCUPANCY: 'core:OccupancyState',
  SMOKE: 'core:SmokeState',
  WATER_DETECTION: 'core:WaterDetectionState',
  CO2_CONCENTRATION: 'core:CO2ConcentrationState',
  ELECTRIC_POWER_CONSUMPTION: 'core:ElectricPowerConsumptionState',
  ELECTRIC_ENERGY_CONSUMPTION: 'core:ElectricEnergyConsumptionState',
  BATTERY_LEVEL: 'core:BatteryLevelState',
  BATTERY: 'core:BatteryState',
  BATTERY_DISCRETE_LEVEL: 'core:BatteryDiscreteLevelState',
  SENSOR_DEFECT: 'core:SensorDefectState',
  BATTERY_STATUS: 'internal:BatteryStatusState',
  // Domestic hot water
  DHW_MODE: 'io:DHWModeState',
  DHW_MODE_MODBUSLINK: 'modbuslink:DHWModeState',
  AWAY_MODE_DURATION: 'io:AwayModeDurationState',
  DHW_ABSENCE_MODE: 'io:DHWAbsenceModeState',
  DHW_ABSENCE_MODE_MODBUSLINK: 'modbuslink:DHWAbsenceModeState',
  BOOST_MODE_DURATION: 'core:BoostModeDurationState',
  DHW_BOOST_MODE: 'io:DHWBoostModeState',
  DHW_BOOST_MODE_MODBUSLINK: 'modbuslink:DHWBoostModeState',
  TARGET_TEMPERATURE: 'core:TargetTemperatureState',
  TARGET_DHW_TEMPERATURE: 'core:TargetDHWTemperatureState',
  WATER_TARGET_TEMPERATURE: 'core:WaterTargetTemperatureState',
  MINIMAL_TEMPERATURE_MANUAL_MODE: 'core:MinimalTemperatureManualModeState',
  MINIMAL_TEMPERATURE_MANUAL_MODE_MODBUSLINK: 'modbuslink:MinimalTemperatureManualModeState',
  MAXIMAL_TEMPERATURE_MANUAL_MODE: 'core:MaximalTemperatureManualModeState',
  MAXIMAL_TEMPERATURE_MANUAL_MODE_MODBUSLINK: 'modbuslink:MaximalTemperatureManualModeState',
  MIDDLE_WATER_TEMPERATURE: 'io:MiddleWaterTemperatureState',
  MIDDLE_WATER_TEMPERATURE_MODBUSLINK: 'modbuslink:MiddleWaterTemperatureState',
  DHW_TEMPERATURE: 'core:DHWTemperatureState',
  WATER_TEMPERATURE: 'core:WaterTemperatureState',
  REMAINING_HOT_WATER: 'core:RemainingHotWaterState',
  REMAINING_HOT_WATER_MODBUSLINK: 'modbuslink:RemainingHotWaterState',
  V40_WATER_VOLUME: 'core:V40WaterVolumeEstimationState',
  V40_WATER_VOLUME_MODBUSLINK: 'modbuslink:V40WaterVolumeEstimationState',
  DHW_CAPACITY: 'io:DHWCapacityState',
  DHW_CAPACITY_MODBUSLINK: 'modbuslink:DHWCapacityState',
  HEATING_STATUS: 'core:HeatingStatusState',
  HEATING_STATUS_MODBUSLINK: 'modbuslink:HeatingStatusState',
  // Hitachi air-to-air heat pumps (Hi Kumo, `hlrrwifi` protocol)
  HLRRWIFI_MAIN_OPERATION: 'hlrrwifi:MainOperationState',
  HLRRWIFI_MODE_CHANGE: 'hlrrwifi:ModeChangeState',
  HLRRWIFI_FAN_SPEED: 'hlrrwifi:FanSpeedState',
  HLRRWIFI_SWING: 'hlrrwifi:SwingState',
  HLRRWIFI_LEAVE_HOME: 'hlrrwifi:LeaveHomeState',
  HLRRWIFI_ROOM_TEMPERATURE: 'hlrrwifi:RoomTemperatureState',
};

// Overkiz uiClass values considered as covers (see HA OVERKIZ_DEVICE_TO_PLATFORM)
const COVER_UI_CLASSES = new Set([
  'AdjustableSlatsRollerShutter',
  'Awning',
  'Curtain',
  'ExteriorScreen',
  'ExteriorVenetianBlind',
  'GarageDoor',
  'Gate',
  'Pergola',
  'RollerShutter',
  'Screen',
  'Shutter',
  'SwingingShutter',
  'VenetianBlind',
  'Window',
]);

const IGNORED_UI_CLASSES = new Set(['ProtocolGateway', 'Pod']);

// Gladys always expects an OPEN percentage (100 = fully open). Overkiz reports
// either a closure (100 = fully closed, must be inverted) or a deployment
// (100 = fully deployed, i.e. already an open percentage). Awnings and pergolas
// are deployment-driven, everything else is closure-driven — this mirrors the
// `invert_position` flag of the Home Assistant overkiz component.
const DEPLOYMENT_UI_CLASSES = new Set(['Awning', 'Pergola']);

const CLOSURE_POSITION_SOURCES = [
  { stateName: STATES.CLOSURE, invert: true },
  { stateName: STATES.DEPLOYMENT, invert: false },
  { stateName: STATES.PEDESTRIAN_POSITION, invert: true },
];
const DEPLOYMENT_POSITION_SOURCES = [
  { stateName: STATES.DEPLOYMENT, invert: false },
  { stateName: STATES.CLOSURE, invert: true },
];

// Preset values some devices report instead of a real position. Publishing them
// as a percentage would record a wildly wrong state (108 would clamp to
// "fully closed"), so they are dropped.
const POSITION_MY = 108;
const POSITION_UNKNOWN = 124;
// A motor may report a position 1 or 2 % short of the end it stopped at.
// `core:TargetClosureState` would tell, but many covers do not have it.
const COVER_END_TOLERANCE = 2;

// The states that say whether a cover is open in a word, for those that report
// no percentage (IO garage doors, gates). A word outside this table publishes
// nothing: `unknown` is one of them.
const OPEN_CLOSED_STATES = [
  STATES.OPEN_CLOSED,
  STATES.OPEN_CLOSED_PEDESTRIAN,
  STATES.OPEN_CLOSED_UNKNOWN,
  STATES.OPEN_CLOSED_PARTIAL,
];
const OPEN_CLOSED_WORDS = {
  open: COVER_STATE.OPEN,
  closed: COVER_STATE.CLOSE,
  pedestrian: COVER_STATE.STOP,
  partial: COVER_STATE.STOP,
};

// --- Batteries ---------------------------------------------------------------
// Only a minority of battery-powered devices publish a gauge
// (`core:BatteryLevelState`); the rest answer the same question with a word,
// under four names depending on the protocol — solar covers, Velux ones
// especially, report `core:BatteryDiscreteLevelState` and nothing else.
// `core:SensorDefectState` comes first: it is the only one that tells a low
// battery apart from another sensor defect.
const BATTERY_LOW_STATES = [
  STATES.SENSOR_DEFECT,
  STATES.BATTERY,
  STATES.BATTERY_DISCRETE_LEVEL,
  STATES.BATTERY_STATUS,
];

// The vocabularies those four states draw from. Anything outside both lists is
// published as nothing at all: wrongly reporting "battery fine" is the worse of
// the two silences.
const BATTERY_LOW_VALUES = new Set(['low', 'verylow', 'critical', 'lowbattery', 'dead']);
const BATTERY_OK_VALUES = new Set([
  'full',
  'normal',
  'medium',
  'good',
  'ok',
  'nodefect',
  // A sensor asking for maintenance is not a sensor running out of battery.
  'maintenancerequired',
]);

// --- Water heaters -----------------------------------------------------------
// Overkiz exposes domestic hot water through several incompatible dialects; the
// lists below are ordered candidates and the first one the device actually
// reports (or supports, for commands) wins. This mirrors how the cover branch
// picks its position source.
const WATER_HEATER_UI_CLASS = 'WaterHeatingSystem';

const DHW_MODE_STATES = [STATES.DHW_MODE, STATES.DHW_MODE_MODBUSLINK];
const DHW_ABSENCE_STATES = [
  STATES.AWAY_MODE_DURATION,
  STATES.DHW_ABSENCE_MODE,
  STATES.DHW_ABSENCE_MODE_MODBUSLINK,
];
const DHW_BOOST_STATES = [
  STATES.BOOST_MODE_DURATION,
  STATES.DHW_BOOST_MODE,
  STATES.DHW_BOOST_MODE_MODBUSLINK,
];
// `core:WaterTargetTemperatureState` comes before `core:TargetDHWTemperatureState`
// on purpose: an appliance reporting both only knows how to refresh the former
// (`refreshWaterTargetTemperature`), so reading the latter would leave the
// setpoint stale after a write. Home Assistant reads the same two states in
// this order for these two families.
const DHW_TARGET_TEMPERATURE_STATES = [
  STATES.TARGET_TEMPERATURE,
  STATES.WATER_TARGET_TEMPERATURE,
  STATES.TARGET_DHW_TEMPERATURE,
];
const DHW_WATER_TEMPERATURE_STATES = [
  STATES.MIDDLE_WATER_TEMPERATURE,
  STATES.MIDDLE_WATER_TEMPERATURE_MODBUSLINK,
  STATES.DHW_TEMPERATURE,
  STATES.WATER_TEMPERATURE,
];
const DHW_HEATING_STATES = [STATES.HEATING_STATUS, STATES.HEATING_STATUS_MODBUSLINK];
// Hot water left is a VOLUME on every one of these states, never a percentage:
// `core:RemainingHotWaterState` and `core:V40WaterVolumeEstimationState` are both
// litres — the volume drawable at 40 °C — and Home Assistant declares them as
// such. Reading either as a percentage produced readings like "176 %".
const DHW_REMAINING_HOT_WATER_STATES = [
  STATES.REMAINING_HOT_WATER,
  STATES.REMAINING_HOT_WATER_MODBUSLINK,
  STATES.V40_WATER_VOLUME,
  STATES.V40_WATER_VOLUME_MODBUSLINK,
];
const DHW_CAPACITY_STATES = [STATES.DHW_CAPACITY, STATES.DHW_CAPACITY_MODBUSLINK];
const DHW_MIN_TEMPERATURE_STATES = [
  STATES.MINIMAL_TEMPERATURE_MANUAL_MODE,
  STATES.MINIMAL_TEMPERATURE_MANUAL_MODE_MODBUSLINK,
];
const DHW_MAX_TEMPERATURE_STATES = [
  STATES.MAXIMAL_TEMPERATURE_MANUAL_MODE,
  STATES.MAXIMAL_TEMPERATURE_MANUAL_MODE_MODBUSLINK,
];

const DHW_SET_TEMPERATURE_COMMANDS = [
  'setTargetTemperature',
  'setTargetDHWTemperature',
  'setWaterTargetTemperature',
];

// Overkiz only reports the result of a write once the matching `refreshXxx` has
// run, and the refresh is NOT always the set command with its verb swapped: an
// Atlantic modbuslink tank takes `setTargetDHWTemperature` but only offers
// `refreshWaterTargetTemperature`. Each list is tried in order and the first
// command the device declares wins.
const DHW_REFRESH_MODE_COMMANDS = ['refreshDHWMode'];
const DHW_REFRESH_ABSENCE_COMMANDS = ['refreshAwayModeDuration', 'refreshAbsenceMode'];
const DHW_REFRESH_BOOST_COMMANDS = ['refreshBoostModeDuration', 'refreshBoostMode'];
const DHW_REFRESH_TEMPERATURE_COMMANDS = [
  'refreshTargetTemperature',
  'refreshTargetDHWTemperature',
  'refreshWaterTargetTemperature',
];
// Whether the appliance is heating is what a boost or a mode change is meant to
// alter, so it is asked for alongside them. Nothing else would: the state is
// otherwise only refreshed when the appliance pushes it on its own or by the
// client's own 30-minute sweep, which is long enough to look broken.
const DHW_REFRESH_HEATING_COMMANDS = ['refreshHeatingStatus'];

// Setpoint bounds when the appliance does not report its own range. Home
// Assistant uses the same defaults for this family.
const DHW_DEFAULT_MIN_TEMPERATURE = 50;
const DHW_DEFAULT_MAX_TEMPERATURE = 62;
// V40 capacity fallback, in litres, when the tank does not report its own.
const DHW_DEFAULT_CAPACITY = 300;
// `setBoostModeDuration` counts days, and 7 is the longest these appliances take.
const DHW_BOOST_DURATION_DAYS = 7;

// Overkiz reuses the same three `setDHWMode` values with DIFFERENT meanings
// from one appliance family to the next, so the vocabulary is chosen from the
// dialect of the state the mode is read from.
//
// On `io` tanks `autoMode` is the learning mode and `manualEcoActive` is eco.
// On `modbuslink` ones `autoMode` IS the energy-saving mode — what the Atlantic
// app shows as "Eco+" — and `manualEcoActive` is only ever reported, never
// accepted as a write: sending it does nothing at all. There is no separate
// "auto" to offer there, which is also what Home Assistant exposes.
const DHW_DIALECT_IO = {
  read: {
    manualecoactive: WATER_HEATER_MODE.ECO,
    manualecoinactive: WATER_HEATER_MODE.MANUAL,
    automode: WATER_HEATER_MODE.AUTO,
    off: WATER_HEATER_MODE.OFF,
    stop: WATER_HEATER_MODE.OFF,
  },
  write: {
    [WATER_HEATER_MODE.ECO]: 'manualEcoActive',
    [WATER_HEATER_MODE.MANUAL]: 'manualEcoInactive',
    [WATER_HEATER_MODE.AUTO]: 'autoMode',
  },
  // The modes reachable through `setDHWMode`, in the order they are offered.
  options: [
    { value: WATER_HEATER_MODE.ECO, label: 'Eco' },
    { value: WATER_HEATER_MODE.MANUAL, label: 'Manual' },
    { value: WATER_HEATER_MODE.AUTO, label: 'Auto' },
  ],
};

const DHW_DIALECT_MODBUSLINK = {
  read: {
    automode: WATER_HEATER_MODE.ECO,
    manualecoactive: WATER_HEATER_MODE.ECO,
    manualecoinactive: WATER_HEATER_MODE.MANUAL,
    off: WATER_HEATER_MODE.OFF,
    stop: WATER_HEATER_MODE.OFF,
  },
  write: {
    [WATER_HEATER_MODE.ECO]: 'autoMode',
    [WATER_HEATER_MODE.MANUAL]: 'manualEcoInactive',
  },
  options: [
    { value: WATER_HEATER_MODE.ECO, label: 'Eco' },
    { value: WATER_HEATER_MODE.MANUAL, label: 'Manual' },
  ],
};

function dhwDialect(stateNames) {
  return stateNames.has(STATES.DHW_MODE_MODBUSLINK) ? DHW_DIALECT_MODBUSLINK : DHW_DIALECT_IO;
}

// --- Hitachi air-to-air heat pumps --------------------------------------------
// The Hi Kumo air conditioners (`hlrrwifi` protocol) take a single command,
// `globalControl`, which sets EVERYTHING at once: power, setpoint, fan speed,
// mode, swing and holiday mode, in that order. Changing one of them means
// sending the others back as they are. The vocabularies below are the ones
// Home Assistant reads and writes for this protocol.
//
// The same widget also exists on the `ovp` protocol, whose `globalControl`
// takes other parameters (an auto/manual flag, and a temperature offset
// instead of a setpoint in auto mode): it is deliberately left unmapped until
// one is captured.
const HITACHI_AIR_TO_AIR_WIDGET = 'HitachiAirToAirHeatPump';
const HITACHI_HLRRWIFI_PREFIX = 'hlrrwifi:';

// Overkiz reports the automatic mode with the direction it is currently
// running in (`autoCooling`, `autoHeating`, sometimes `auto cooling`), but
// only takes a plain `auto` back.
const HITACHI_MODE_READ = {
  auto: AC_MODE.AUTO,
  autocooling: AC_MODE.AUTO,
  autoheating: AC_MODE.AUTO,
  cooling: AC_MODE.COOLING,
  heating: AC_MODE.HEATING,
  dehumidify: AC_MODE.DRYING,
  fan: AC_MODE.FAN,
};
const HITACHI_MODE_WRITE = {
  [AC_MODE.AUTO]: 'auto',
  [AC_MODE.COOLING]: 'cooling',
  [AC_MODE.HEATING]: 'heating',
  [AC_MODE.DRYING]: 'dehumidify',
  [AC_MODE.FAN]: 'fan',
};
const HITACHI_MODE_OPTIONS = [
  { value: AC_MODE.AUTO, label: 'Auto' },
  { value: AC_MODE.COOLING, label: 'Cooling' },
  { value: AC_MODE.HEATING, label: 'Heating' },
  { value: AC_MODE.DRYING, label: 'Drying' },
  { value: AC_MODE.FAN, label: 'Fan' },
];

// `hi`, `med` and `lo` are what the `ovp` sibling reports; read them too
// rather than leave the fan speed empty should this protocol use them.
const HITACHI_FAN_READ = {
  auto: AC_FAN_SPEED.AUTO,
  silent: AC_FAN_SPEED.QUIET,
  low: AC_FAN_SPEED.LOW,
  lo: AC_FAN_SPEED.LOW,
  medium: AC_FAN_SPEED.MID,
  med: AC_FAN_SPEED.MID,
  high: AC_FAN_SPEED.HIGH,
  hi: AC_FAN_SPEED.HIGH,
};
const HITACHI_FAN_WRITE = {
  [AC_FAN_SPEED.AUTO]: 'auto',
  [AC_FAN_SPEED.QUIET]: 'silent',
  [AC_FAN_SPEED.LOW]: 'low',
  [AC_FAN_SPEED.MID]: 'medium',
  [AC_FAN_SPEED.HIGH]: 'high',
};
const HITACHI_FAN_OPTIONS = [
  { value: AC_FAN_SPEED.AUTO, label: 'Auto' },
  { value: AC_FAN_SPEED.QUIET, label: 'Silent' },
  { value: AC_FAN_SPEED.LOW, label: 'Low' },
  { value: AC_FAN_SPEED.MID, label: 'Medium' },
  { value: AC_FAN_SPEED.HIGH, label: 'High' },
];

// One Overkiz state carries both swing axes; Gladys has a feature per axis.
const HITACHI_SWING_AXES = {
  stop: { vertical: false, horizontal: false },
  vertical: { vertical: true, horizontal: false },
  horizontal: { vertical: false, horizontal: true },
  both: { vertical: true, horizontal: true },
};
const HITACHI_SWING_OPTIONS = [
  { value: AC_SWING.OFF, label: 'Off' },
  { value: AC_SWING.SWING, label: 'Swing' },
];

// The setpoint range of these units; they only take whole degrees.
const HITACHI_MIN_TEMPERATURE = 16;
const HITACHI_MAX_TEMPERATURE = 32;

function isHitachiAirToAir(device, commands) {
  return (
    device.definition?.widgetName === HITACHI_AIR_TO_AIR_WIDGET &&
    Boolean(device.controllableName?.startsWith(HITACHI_HLRRWIFI_PREFIX)) &&
    commands.has('globalControl')
  );
}

/** An Overkiz word, lower-cased and without spaces, or null. */
function overkizWord(rawValue) {
  return typeof rawValue === 'string' ? rawValue.replace(/\s+/g, '').toLowerCase() : null;
}

/**
 * `table[key]` for the keys the table itself declares: a word coming from the
 * cloud must not reach `Object.prototype` (`constructor` is lower case too).
 */
function lookup(table, key) {
  return key !== null && Object.hasOwn(table, key) ? table[key] : undefined;
}

function hitachiSwingAxes(device) {
  return lookup(HITACHI_SWING_AXES, overkizWord(device.get(STATES.HLRRWIFI_SWING))) ?? null;
}

function hitachiSwingWord({ vertical, horizontal }) {
  if (vertical) {
    return horizontal ? 'both' : 'vertical';
  }
  return horizontal ? 'horizontal' : 'stop';
}

/**
 * The `globalControl` parameters as the appliance last reported them, sent
 * back word for word, like Home Assistant does: rewriting a word it reported
 * could change a setting nobody touched. The only exception is the automatic
 * mode, reported with its direction but only taken back as `auto`. The
 * fallbacks are Home Assistant's, for a state the appliance does not report.
 */
function hitachiCurrentControl(device) {
  const reported = (stateName, fallback) => device.get(stateName) ?? fallback;
  const mode = overkizWord(device.get(STATES.HLRRWIFI_MODE_CHANGE));
  const rawTemperature = device.get(STATES.TARGET_TEMPERATURE);
  return {
    mainOperation: reported(STATES.HLRRWIFI_MAIN_OPERATION, 'on'),
    // `Number(null)` is 0, which would be sent as a setpoint.
    targetTemperature:
      rawTemperature === null || rawTemperature === undefined
        ? Number.NaN
        : Math.round(Number(rawTemperature)),
    fanSpeed: reported(STATES.HLRRWIFI_FAN_SPEED, 'auto'),
    mode:
      mode === 'autocooling' || mode === 'autoheating'
        ? 'auto'
        : reported(STATES.HLRRWIFI_MODE_CHANGE, 'auto'),
    swing: reported(STATES.HLRRWIFI_SWING, 'stop'),
    // Holiday mode has no Gladys feature: it is only ever sent back as it is.
    leaveHome: reported(STATES.HLRRWIFI_LEAVE_HOME, 'off'),
  };
}

/**
 * The `globalControl` command for a Gladys command on a Hitachi heat pump.
 *
 * It carries `expectedStates`, the one Overkiz state it changes: everything
 * else is sent back as the appliance last reported it, and the cloud only
 * reports the change a polling period later. A scene turning the unit on, then
 * picking a mode, then a setpoint, back to back, would otherwise switch it off
 * again with its second command. The caller records these states on the
 * device as soon as the command is accepted.
 */
function buildHitachiAirToAirCommand(device, key, value) {
  const numeric = Number(value);
  const control = hitachiCurrentControl(device);
  let changed;

  if (key === 'binary') {
    control.mainOperation = numeric === 1 ? 'on' : 'off';
    changed = { name: STATES.HLRRWIFI_MAIN_OPERATION, value: control.mainOperation };
  } else if (key === 'mode') {
    const mode = lookup(HITACHI_MODE_WRITE, numeric);
    if (!mode) {
      return null;
    }
    control.mode = mode;
    changed = { name: STATES.HLRRWIFI_MODE_CHANGE, value: mode };
  } else if (key === 'target_temperature') {
    if (!Number.isFinite(numeric)) {
      return null;
    }
    control.targetTemperature = Math.min(
      HITACHI_MAX_TEMPERATURE,
      Math.max(HITACHI_MIN_TEMPERATURE, Math.round(numeric)),
    );
    changed = { name: STATES.TARGET_TEMPERATURE, value: control.targetTemperature };
  } else if (key === 'fan_speed') {
    const fanSpeed = lookup(HITACHI_FAN_WRITE, numeric);
    if (!fanSpeed) {
      return null;
    }
    control.fanSpeed = fanSpeed;
    changed = { name: STATES.HLRRWIFI_FAN_SPEED, value: fanSpeed };
  } else if (key === 'swing_vertical' || key === 'swing_horizontal') {
    // Only on and off: the fixed positions of the Gladys enumeration do not
    // exist on this protocol.
    if (numeric !== AC_SWING.OFF && numeric !== AC_SWING.SWING) {
      return null;
    }
    const axes = { ...(hitachiSwingAxes(device) ?? HITACHI_SWING_AXES.stop) };
    axes[key === 'swing_vertical' ? 'vertical' : 'horizontal'] = numeric === AC_SWING.SWING;
    control.swing = hitachiSwingWord(axes);
    changed = { name: STATES.HLRRWIFI_SWING, value: control.swing };
  } else {
    return null;
  }

  // `globalControl` refuses a missing parameter, and there is no setpoint to
  // send back if the appliance never reported one.
  if (!Number.isFinite(control.targetTemperature)) {
    return null;
  }
  return {
    name: 'globalControl',
    parameters: [
      control.mainOperation,
      control.targetTemperature,
      control.fanSpeed,
      control.mode,
      control.swing,
      control.leaveHome,
    ],
    expectedStates: [changed],
  };
}

/**
 * Build a stable, [a-z0-9-] safe platform id from an Overkiz deviceURL
 * (e.g. `io://1234-5678-9012/12345678` -> `io-1234-5678-9012-12345678`).
 */
export function platformIdFromDeviceUrl(deviceUrl) {
  return deviceUrl
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// Human-readable feature names. Gladys already displays a feature under its
// device, so the device label must NOT be repeated here (it produced names like
// "Living room co2", untranslated and unbounded in length).
const FEATURE_NAMES = {
  position: 'Position',
  state: 'State',
  binary: 'On/Off',
  brightness: 'Brightness',
  temperature: 'Temperature',
  humidity: 'Humidity',
  luminance: 'Luminance',
  contact: 'Opening',
  occupancy: 'Motion',
  smoke: 'Smoke',
  water: 'Water leak',
  co2: 'CO2',
  power: 'Power',
  energy: 'Energy',
  battery: 'Battery',
  battery_low: 'Low battery',
  my_position: 'My position',
  mode: 'Mode',
  boost: 'Boost',
  target_temperature: 'Target temperature',
  remaining_hot_water: 'Available hot water',
  heating: 'Heating',
  water_temperature: 'Water temperature',
  fan_speed: 'Fan speed',
  swing_vertical: 'Vertical swing',
  swing_horizontal: 'Horizontal swing',
};

function feature(ids, key, overrides) {
  return {
    external_id: ids.feature(key),
    name: FEATURE_NAMES[key] ?? key,
    read_only: true,
    has_feedback: true,
    keep_history: true,
    ...overrides,
  };
}

/**
 * Is an Overkiz "is this mode running" state active?
 *
 * The same question is answered in three shapes depending on the state: a plain
 * `on`/`off`, the literal `always`, or a remaining duration in days — which is
 * a STRING for `io:AwayModeDurationState` and a number for
 * `core:BoostModeDurationState`.
 */
function isDhwFlagActive(rawValue) {
  if (rawValue === null || rawValue === undefined) {
    return false;
  }
  if (typeof rawValue === 'boolean') {
    return rawValue;
  }
  if (typeof rawValue === 'number') {
    return rawValue > 0;
  }
  const lowered = String(rawValue).trim().toLowerCase();
  // `prog` counts as RUNNING, not as "merely scheduled": it is the value the
  // appliance reports once absence has been set through its start/end dates,
  // and the Home Assistant overkiz component reads `on` and `prog` alike on
  // both `modbuslink:DHWAbsenceModeState` and `modbuslink:DHWBoostModeState`.
  if (lowered === 'always' || lowered === 'on' || lowered === 'prog') {
    return true;
  }
  if (lowered === 'off') {
    return false;
  }
  const asNumber = Number(lowered);
  return Number.isFinite(asNumber) && asNumber > 0;
}

/**
 * Read the water heater mode from the appliance, which spreads it over two
 * states: absence is a flag of its own and wins over the DHW mode, exactly as
 * the appliance's own interface presents it.
 *
 * Returns null when the reported mode is unknown: staying silent beats
 * publishing a mode the appliance is not in.
 */
function deriveWaterHeaterMode(device, { modeStateName, absenceStateName, dialect }) {
  if (absenceStateName && isDhwFlagActive(device.get(absenceStateName))) {
    return WATER_HEATER_MODE.AWAY;
  }
  if (!modeStateName) {
    return null;
  }
  const rawValue = device.get(modeStateName);
  if (typeof rawValue !== 'string') {
    return null;
  }
  const mode = dialect.read[rawValue.trim().toLowerCase()];
  return mode === undefined ? null : mode;
}

function firstNumber(stateValues, stateNames, fallback) {
  for (const stateName of stateNames) {
    const rawValue = stateValues.get(stateName);
    // `Number(null)` is 0, which would silently become a bound of its own.
    if (rawValue === null || rawValue === undefined) {
      continue;
    }
    const value = Number(rawValue);
    if (Number.isFinite(value)) {
      return value;
    }
  }
  return fallback;
}

/**
 * Append the first refresh command the device actually declares.
 *
 * Only a declared command may be sent: Overkiz rejects the WHOLE action when
 * one of its commands is unknown to the device, which would take the write
 * down with the refresh. Appending none is the safe outcome — the state then
 * lands on the next event poll instead of immediately.
 */
function pushRefresh(commandList, commands, candidates) {
  const name = candidates.find((candidate) => commands.has(candidate));
  if (name) {
    commandList.push({ name, parameters: [] });
  }
}

/**
 * Build the water heater features of a `WaterHeatingSystem` device.
 *
 * The appliances of this family present absence and eco as independent
 * switches rather than as a selector; they are folded into the single Gladys
 * `mode` feature, which declares the values it can actually reach through
 * `supported_options`. Boost stays a feature of its own because the appliance
 * reports it natively as a separate duration — mapping it BOTH as a mode value
 * and as the `boost` type would give two controls over one state.
 */
function mapWaterHeaterFeatures(ids, commands, states, stateValues) {
  const entries = [];
  const find = (candidates) => candidates.find((stateName) => states.has(stateName)) ?? null;

  const modeStateName = find(DHW_MODE_STATES);
  const absenceStateName = find(DHW_ABSENCE_STATES);
  const dialect = dhwDialect(states);
  const canSetOperatingMode = commands.has('setCurrentOperatingMode');
  const canSetAbsence = canSetOperatingMode || commands.has('setAbsenceMode');

  const supportedOptions = [];
  if (commands.has('setDHWMode')) {
    supportedOptions.push(...dialect.options);
  }
  if (canSetAbsence) {
    // Gladys calls this mode "away"; the appliance calls the same thing
    // "absence", which is why the Overkiz side below keeps that word.
    supportedOptions.push({ value: WATER_HEATER_MODE.AWAY, label: 'Away' });
  }

  if (modeStateName || supportedOptions.length > 0) {
    entries.push({
      key: 'mode',
      stateName: null,
      watchedStates: [modeStateName, absenceStateName].filter(Boolean),
      derive: (device) =>
        deriveWaterHeaterMode(device, { modeStateName, absenceStateName, dialect }),
      gladysFeature: feature(ids, 'mode', {
        category: DEVICE_FEATURE_CATEGORIES.WATER_HEATER,
        type: DEVICE_FEATURE_TYPES.WATER_HEATER.MODE,
        min: WATER_HEATER_MODE.OFF,
        max: WATER_HEATER_MODE.PROGRAM,
        read_only: supportedOptions.length === 0,
        ...(supportedOptions.length > 0
          ? {
              supported_options: supportedOptions.map((option, index) => ({
                ...option,
                sort_order: index,
              })),
            }
          : {}),
      }),
    });
  }

  const boostStateName = find(DHW_BOOST_STATES);
  const canSetBoost =
    commands.has('setBoostMode') || commands.has('setBoostModeDuration') || canSetOperatingMode;
  if (boostStateName || canSetBoost) {
    entries.push({
      key: 'boost',
      stateName: boostStateName,
      gladysFeature: feature(ids, 'boost', {
        category: DEVICE_FEATURE_CATEGORIES.WATER_HEATER,
        type: DEVICE_FEATURE_TYPES.WATER_HEATER.BOOST,
        min: 0,
        max: 1,
        read_only: !canSetBoost,
      }),
    });
  }

  const targetStateName = find(DHW_TARGET_TEMPERATURE_STATES);
  const canSetTemperature = DHW_SET_TEMPERATURE_COMMANDS.some((name) => commands.has(name));
  if (targetStateName || canSetTemperature) {
    entries.push({
      key: 'target_temperature',
      stateName: targetStateName,
      gladysFeature: feature(ids, 'target_temperature', {
        category: DEVICE_FEATURE_CATEGORIES.WATER_HEATER,
        type: DEVICE_FEATURE_TYPES.WATER_HEATER.TARGET_TEMPERATURE,
        unit: DEVICE_FEATURE_UNITS.CELSIUS,
        min: firstNumber(stateValues, DHW_MIN_TEMPERATURE_STATES, DHW_DEFAULT_MIN_TEMPERATURE),
        max: firstNumber(stateValues, DHW_MAX_TEMPERATURE_STATES, DHW_DEFAULT_MAX_TEMPERATURE),
        read_only: !canSetTemperature,
      }),
    });
  }

  // Hot water left: the volume the appliance can still draw at 40 °C.
  const remainingHotWaterStateName = find(DHW_REMAINING_HOT_WATER_STATES);
  if (remainingHotWaterStateName) {
    entries.push({
      key: 'remaining_hot_water',
      stateName: remainingHotWaterStateName,
      gladysFeature: feature(ids, 'remaining_hot_water', {
        category: DEVICE_FEATURE_CATEGORIES.WATER_HEATER,
        type: DEVICE_FEATURE_TYPES.WATER_HEATER.REMAINING_HOT_WATER,
        unit: DEVICE_FEATURE_UNITS.LITER,
        min: 0,
        max: firstNumber(stateValues, DHW_CAPACITY_STATES, DHW_DEFAULT_CAPACITY),
      }),
    });
  }

  const heatingStateName = find(DHW_HEATING_STATES);
  if (heatingStateName) {
    entries.push({
      key: 'heating',
      stateName: heatingStateName,
      gladysFeature: feature(ids, 'heating', {
        category: DEVICE_FEATURE_CATEGORIES.WATER_HEATER,
        type: DEVICE_FEATURE_TYPES.WATER_HEATER.HEATING,
        min: 0,
        max: 1,
      }),
    });
  }

  // The water temperature is a temperature measurement like any other, so it
  // stays a `temperature-sensor` feature rather than becoming a water-heater
  // type — which is also what plugs it into the rest of Gladys.
  const waterTemperatureStateName = find(DHW_WATER_TEMPERATURE_STATES);
  if (waterTemperatureStateName) {
    entries.push({
      key: 'water_temperature',
      stateName: waterTemperatureStateName,
      gladysFeature: feature(ids, 'water_temperature', {
        category: DEVICE_FEATURE_CATEGORIES.TEMPERATURE_SENSOR,
        type: DEVICE_FEATURE_TYPES.SENSOR.DECIMAL,
        unit: DEVICE_FEATURE_UNITS.CELSIUS,
        min: 0,
        max: 100,
      }),
    });
  }

  return entries;
}

/**
 * Build the air-conditioning features of a Hitachi air-to-air heat pump.
 *
 * Every control goes through `globalControl`, which the appliance always
 * offers, so they are all writable. Swing is split into the two Gladys axes
 * only when the appliance reports it: Home Assistant offers no swing control
 * without the state either.
 */
function mapHitachiAirToAirFeatures(ids, states) {
  const entries = [
    {
      key: 'binary',
      stateName: STATES.HLRRWIFI_MAIN_OPERATION,
      gladysFeature: feature(ids, 'binary', {
        category: DEVICE_FEATURE_CATEGORIES.AIR_CONDITIONING,
        type: DEVICE_FEATURE_TYPES.AIR_CONDITIONING.BINARY,
        min: 0,
        max: 1,
        read_only: false,
      }),
    },
    {
      key: 'mode',
      stateName: null,
      watchedStates: [STATES.HLRRWIFI_MODE_CHANGE],
      derive: (device) =>
        lookup(HITACHI_MODE_READ, overkizWord(device.get(STATES.HLRRWIFI_MODE_CHANGE))) ?? null,
      gladysFeature: feature(ids, 'mode', {
        category: DEVICE_FEATURE_CATEGORIES.AIR_CONDITIONING,
        type: DEVICE_FEATURE_TYPES.AIR_CONDITIONING.MODE,
        min: AC_MODE.AUTO,
        max: AC_MODE.FAN,
        read_only: false,
        supported_options: HITACHI_MODE_OPTIONS.map((option, index) => ({
          ...option,
          sort_order: index,
        })),
      }),
    },
    {
      key: 'target_temperature',
      stateName: STATES.TARGET_TEMPERATURE,
      gladysFeature: feature(ids, 'target_temperature', {
        category: DEVICE_FEATURE_CATEGORIES.AIR_CONDITIONING,
        type: DEVICE_FEATURE_TYPES.AIR_CONDITIONING.TARGET_TEMPERATURE,
        unit: DEVICE_FEATURE_UNITS.CELSIUS,
        min: HITACHI_MIN_TEMPERATURE,
        max: HITACHI_MAX_TEMPERATURE,
        step: 1,
        read_only: false,
      }),
    },
    {
      key: 'fan_speed',
      stateName: null,
      watchedStates: [STATES.HLRRWIFI_FAN_SPEED],
      derive: (device) =>
        lookup(HITACHI_FAN_READ, overkizWord(device.get(STATES.HLRRWIFI_FAN_SPEED))) ?? null,
      gladysFeature: feature(ids, 'fan_speed', {
        category: DEVICE_FEATURE_CATEGORIES.AIR_CONDITIONING,
        type: DEVICE_FEATURE_TYPES.AIR_CONDITIONING.FAN_SPEED,
        min: AC_FAN_SPEED.AUTO,
        max: AC_FAN_SPEED.TURBO,
        read_only: false,
        supported_options: HITACHI_FAN_OPTIONS.map((option, index) => ({
          ...option,
          sort_order: index,
        })),
      }),
    },
  ];

  if (states.has(STATES.HLRRWIFI_SWING)) {
    for (const [key, axis, type] of [
      ['swing_vertical', 'vertical', DEVICE_FEATURE_TYPES.AIR_CONDITIONING.SWING_VERTICAL],
      ['swing_horizontal', 'horizontal', DEVICE_FEATURE_TYPES.AIR_CONDITIONING.SWING_HORIZONTAL],
    ]) {
      entries.push({
        key,
        stateName: null,
        watchedStates: [STATES.HLRRWIFI_SWING],
        derive: (device) => {
          const axes = hitachiSwingAxes(device);
          if (!axes) {
            return null;
          }
          return axes[axis] ? AC_SWING.SWING : AC_SWING.OFF;
        },
        gladysFeature: feature(ids, key, {
          category: DEVICE_FEATURE_CATEGORIES.AIR_CONDITIONING,
          type,
          min: AC_SWING.OFF,
          max: AC_SWING.SWING,
          read_only: false,
          supported_options: HITACHI_SWING_OPTIONS.map((option, index) => ({
            ...option,
            sort_order: index,
          })),
        }),
      });
    }
  }

  // The room temperature measured by the indoor unit: a temperature like any
  // other, so a `temperature-sensor` feature rather than an air-conditioning one.
  if (states.has(STATES.HLRRWIFI_ROOM_TEMPERATURE)) {
    entries.push({
      key: 'temperature',
      stateName: STATES.HLRRWIFI_ROOM_TEMPERATURE,
      gladysFeature: feature(ids, 'temperature', {
        category: DEVICE_FEATURE_CATEGORIES.TEMPERATURE_SENSOR,
        type: DEVICE_FEATURE_TYPES.SENSOR.DECIMAL,
        unit: DEVICE_FEATURE_UNITS.CELSIUS,
        min: -100,
        max: 200,
      }),
    });
  }

  return entries;
}

// Covers whose `goToAlias` is not trusted without the alias list: the aliases
// of a gate or a garage door are "pedestrian" or "ventilation" ones, never a
// favourite (as the `core:SupportedNodeDefinitions` of a TaHoma Switch RTS
// bridge lists them).
const MY_ALIAS_EXCLUDED_UI_CLASSES = new Set(['GarageDoor', 'Gate']);

function attributeValue(device, name) {
  return (device.attributes ?? []).find((a) => a.name === name)?.value;
}

/**
 * The command that sends a cover to its "My" position, or null when it has none.
 *
 * "My" is the favourite position stored in the motor, the middle button of a
 * Somfy remote. IO and RTS motors take `my`. Others, such as the `ogp` devices
 * of a TaHoma Switch, only take `goToAlias`, which Overkiz also offers on
 * devices whose aliases are something else (the only alias of a Velux IO
 * window opener is a "ventilation" one). So `goToAlias` is used only with the
 * `favorite1` alias that `core:SupportedAliases` lists: the most featured one,
 * the first on a tie, as the Somfy app picks it. Without that list, only an
 * `ogp` cover is trusted with alias 1, as in the Home Assistant overkiz
 * component.
 */
function myPositionCommand(device, commands) {
  if (commands.has('my')) {
    return { name: 'my', parameters: [] };
  }
  if (!commands.has('goToAlias')) {
    return null;
  }
  const aliases = attributeValue(device, 'core:SupportedAliases');
  if (Array.isArray(aliases)) {
    let favourite = null;
    for (const alias of aliases) {
      if (alias?.type !== 'favorite1' || alias.id === null || alias.id === undefined) {
        continue;
      }
      if (!favourite || (alias.features?.length ?? 0) > (favourite.features?.length ?? 0)) {
        favourite = alias;
      }
    }
    // Overkiz declares the goToAlias parameter as a string.
    return favourite ? { name: 'goToAlias', parameters: [String(favourite.id)] } : null;
  }
  const isOgp = device.controllableName?.startsWith('ogp:');
  if (isOgp && !MY_ALIAS_EXCLUDED_UI_CLASSES.has(device.definition?.uiClass)) {
    return { name: 'goToAlias', parameters: ['1'] };
  }
  return null;
}

/**
 * The Overkiz state that tells whether a cover is open, or null when none does.
 *
 * RTS motors are one-way: whatever the cloud holds about them is not a report,
 * and the last command remains the best guess.
 */
function coverFeedback(device, states, positionSource) {
  if (device.controllableName?.startsWith('rts:')) {
    return null;
  }
  // The pedestrian position of a gate says nothing about it being shut.
  if (positionSource && positionSource.stateName !== STATES.PEDESTRIAN_POSITION) {
    return positionSource;
  }
  // Only without a position: next to a preset (108, 124), Overkiz says `open`
  // even for a shutter whose last target was fully closed.
  const stateName = OPEN_CLOSED_STATES.find((name) => states.has(name));
  return stateName ? { stateName, isWord: true } : null;
}

/**
 * The Gladys state of a cover: open, closed, or stopped anywhere in between.
 *
 * Returns null when the cover does not say, and while it moves: it is then
 * neither stopped nor where its last position says. The end of the move is a
 * state change of its own. Setups carry a boolean there, events a string.
 */
function deriveCoverState(device, { stateName, invert, isWord }) {
  if (String(device.get(STATES.MOVING)).toLowerCase() === 'true') {
    return null;
  }
  const rawValue = device.get(stateName);
  if (isWord) {
    return lookup(OPEN_CLOSED_WORDS, overkizWord(rawValue)) ?? null;
  }
  const percent = stateToGladysValue({ key: 'position', invert }, rawValue);
  if (percent === null) {
    return null;
  }
  if (percent >= 100 - COVER_END_TOLERANCE) {
    return COVER_STATE.OPEN;
  }
  return percent <= COVER_END_TOLERANCE ? COVER_STATE.CLOSE : COVER_STATE.STOP;
}

/**
 * Build the Gladys features of an Overkiz device.
 *
 * Returns a list of `{ gladysFeature, stateName, key }` entries: `stateName`
 * is the Overkiz state that feeds the feature (null for write-only features),
 * and `key` identifies the feature for command routing in `buildCommand`.
 *
 * A feature whose value comes from SEVERAL Overkiz states instead carries
 * `watchedStates` (the states that must trigger a recomputation) and `derive`
 * (which reads them back from the device), leaving `stateName` null.
 */
export function mapDeviceFeatures(device, ids) {
  const entries = [];
  const uiClass = device.definition?.uiClass;
  const commands = new Set((device.definition?.commands ?? []).map((c) => c.commandName));
  const stateValues = new Map((device.states ?? []).map((s) => [s.name, s.value]));
  const states = new Set(stateValues.keys());

  if (IGNORED_UI_CLASSES.has(uiClass)) {
    return entries;
  }

  // --- Covers -----------------------------------------------------------------
  if (COVER_UI_CLASSES.has(uiClass)) {
    const sources = DEPLOYMENT_UI_CLASSES.has(uiClass)
      ? DEPLOYMENT_POSITION_SOURCES
      : CLOSURE_POSITION_SOURCES;
    const source = sources.find((s) => states.has(s.stateName));
    const canSetPosition =
      commands.has('setClosure') || commands.has('setDeployment') || commands.has('setPosition');
    if (source || canSetPosition) {
      entries.push({
        key: 'position',
        stateName: source?.stateName ?? null,
        invert: source?.invert ?? true,
        gladysFeature: feature(ids, 'position', {
          category: DEVICE_FEATURE_CATEGORIES.SHUTTER,
          type: DEVICE_FEATURE_TYPES.SHUTTER.POSITION,
          unit: DEVICE_FEATURE_UNITS.PERCENT,
          min: 0,
          max: 100,
          read_only: !canSetPosition,
        }),
      });
    }
    const canOpenClose =
      (commands.has('open') && commands.has('close')) ||
      (commands.has('up') && commands.has('down')) ||
      (commands.has('deploy') && commands.has('undeploy')) ||
      // RTS garage door openers only expose a single toggle command, like the
      // lone button on their physical remote: open and close both cycle it.
      commands.has('cycle');
    if (canOpenClose) {
      const feedback = coverFeedback(device, states, source);
      entries.push({
        key: 'state',
        stateName: null,
        // Overkiz reports no open/close/stop state: it is read from the
        // position, or the cover moved from a remote would keep showing the
        // last command sent by Gladys.
        ...(feedback && {
          watchedStates: [feedback.stateName, STATES.MOVING],
          derive: (cover) => deriveCoverState(cover, feedback),
        }),
        gladysFeature: feature(ids, 'state', {
          category: DEVICE_FEATURE_CATEGORIES.SHUTTER,
          type: DEVICE_FEATURE_TYPES.SHUTTER.STATE,
          min: -1,
          max: 1,
          read_only: false,
          keep_history: false,
          // Even on a cover that reports back: Gladys then saves the commands
          // itself, as it does on the devices already created, which keep the
          // value they were created with.
          has_feedback: false,
        }),
      });
    }
    if (myPositionCommand(device, commands)) {
      entries.push({
        key: 'my_position',
        stateName: null,
        gladysFeature: feature(ids, 'my_position', {
          category: DEVICE_FEATURE_CATEGORIES.BUTTON,
          type: DEVICE_FEATURE_TYPES.BUTTON.PUSH,
          min: 0,
          max: 1,
          read_only: false,
          keep_history: false,
          // Write-only: Overkiz never reports that a cover sits on its "My".
          has_feedback: false,
        }),
      });
    }
    // fall through: solar and WireFree covers also report a battery below
  }

  // --- Lights -----------------------------------------------------------------
  if (uiClass === 'Light') {
    if (states.has(STATES.ON_OFF) || (commands.has('on') && commands.has('off'))) {
      entries.push({
        key: 'binary',
        stateName: states.has(STATES.ON_OFF) ? STATES.ON_OFF : null,
        gladysFeature: feature(ids, 'binary', {
          category: DEVICE_FEATURE_CATEGORIES.LIGHT,
          type: DEVICE_FEATURE_TYPES.LIGHT.BINARY,
          min: 0,
          max: 1,
          read_only: !(commands.has('on') && commands.has('off')),
        }),
      });
    }
    if (states.has(STATES.LIGHT_INTENSITY) || commands.has('setIntensity')) {
      entries.push({
        key: 'brightness',
        stateName: states.has(STATES.LIGHT_INTENSITY) ? STATES.LIGHT_INTENSITY : null,
        gladysFeature: feature(ids, 'brightness', {
          category: DEVICE_FEATURE_CATEGORIES.LIGHT,
          type: DEVICE_FEATURE_TYPES.LIGHT.BRIGHTNESS,
          unit: DEVICE_FEATURE_UNITS.PERCENT,
          min: 0,
          max: 100,
          read_only: !commands.has('setIntensity'),
        }),
      });
    }
    // fall through: battery-powered lights also report a battery below
  }

  // --- Water heaters --------------------------------------------------------------
  if (uiClass === WATER_HEATER_UI_CLASS) {
    entries.push(...mapWaterHeaterFeatures(ids, commands, states, stateValues));
    // fall through: these appliances also report energy and battery below
  }

  // --- Air conditioners ---------------------------------------------------------
  if (isHitachiAirToAir(device, commands)) {
    entries.push(...mapHitachiAirToAirFeatures(ids, states));
    // fall through: nothing below matches today, but a later energy state would
  }

  // --- Switches / plugs / sirens ------------------------------------------------
  if (
    (uiClass === 'OnOff' || uiClass === 'SwimmingPool' || uiClass === 'Siren') &&
    (states.has(STATES.ON_OFF) || (commands.has('on') && commands.has('off')))
  ) {
    entries.push({
      key: 'binary',
      stateName: states.has(STATES.ON_OFF) ? STATES.ON_OFF : null,
      gladysFeature: feature(ids, 'binary', {
        category:
          uiClass === 'Siren' ? DEVICE_FEATURE_CATEGORIES.SIREN : DEVICE_FEATURE_CATEGORIES.SWITCH,
        type:
          uiClass === 'Siren'
            ? DEVICE_FEATURE_TYPES.SIREN.BINARY
            : DEVICE_FEATURE_TYPES.SWITCH.BINARY,
        min: 0,
        max: 1,
        read_only: !(commands.has('on') && commands.has('off')),
      }),
    });
    // fall through: plugs often also expose power/energy sensors below
  }

  // --- Sensors ------------------------------------------------------------------
  const sensorMap = [
    {
      stateName: STATES.TEMPERATURE,
      key: 'temperature',
      category: DEVICE_FEATURE_CATEGORIES.TEMPERATURE_SENSOR,
      type: DEVICE_FEATURE_TYPES.SENSOR.DECIMAL,
      unit: DEVICE_FEATURE_UNITS.CELSIUS,
      min: -100,
      max: 200,
    },
    {
      stateName: STATES.RELATIVE_HUMIDITY,
      key: 'humidity',
      category: DEVICE_FEATURE_CATEGORIES.HUMIDITY_SENSOR,
      type: DEVICE_FEATURE_TYPES.SENSOR.DECIMAL,
      unit: DEVICE_FEATURE_UNITS.PERCENT,
      min: 0,
      max: 100,
    },
    {
      stateName: STATES.LUMINANCE,
      key: 'luminance',
      category: DEVICE_FEATURE_CATEGORIES.LIGHT_SENSOR,
      type: DEVICE_FEATURE_TYPES.SENSOR.DECIMAL,
      unit: DEVICE_FEATURE_UNITS.LUX,
      min: 0,
      max: 150000,
    },
    {
      stateName: STATES.CONTACT,
      key: 'contact',
      category: DEVICE_FEATURE_CATEGORIES.OPENING_SENSOR,
      type: DEVICE_FEATURE_TYPES.SENSOR.BINARY,
      min: 0,
      max: 1,
    },
    {
      stateName: STATES.OCCUPANCY,
      key: 'occupancy',
      category: DEVICE_FEATURE_CATEGORIES.MOTION_SENSOR,
      type: DEVICE_FEATURE_TYPES.SENSOR.BINARY,
      min: 0,
      max: 1,
    },
    {
      stateName: STATES.SMOKE,
      key: 'smoke',
      category: DEVICE_FEATURE_CATEGORIES.SMOKE_SENSOR,
      type: DEVICE_FEATURE_TYPES.SENSOR.BINARY,
      min: 0,
      max: 1,
    },
    {
      stateName: STATES.WATER_DETECTION,
      key: 'water',
      category: DEVICE_FEATURE_CATEGORIES.LEAK_SENSOR,
      type: DEVICE_FEATURE_TYPES.SENSOR.BINARY,
      min: 0,
      max: 1,
    },
    {
      stateName: STATES.CO2_CONCENTRATION,
      key: 'co2',
      category: DEVICE_FEATURE_CATEGORIES.CO2_SENSOR,
      type: DEVICE_FEATURE_TYPES.SENSOR.DECIMAL,
      unit: DEVICE_FEATURE_UNITS.PPM,
      min: 0,
      max: 10000,
    },
    {
      stateName: STATES.ELECTRIC_POWER_CONSUMPTION,
      key: 'power',
      category: DEVICE_FEATURE_CATEGORIES.ENERGY_SENSOR,
      type: DEVICE_FEATURE_TYPES.ENERGY_SENSOR.POWER,
      unit: DEVICE_FEATURE_UNITS.WATT,
      min: 0,
      max: 100000,
    },
    {
      stateName: STATES.ELECTRIC_ENERGY_CONSUMPTION,
      key: 'energy',
      category: DEVICE_FEATURE_CATEGORIES.ENERGY_SENSOR,
      type: DEVICE_FEATURE_TYPES.ENERGY_SENSOR.INDEX,
      unit: DEVICE_FEATURE_UNITS.WATT_HOUR,
      min: 0,
      max: 10000000000,
    },
    {
      stateName: STATES.BATTERY_LEVEL,
      key: 'battery',
      category: DEVICE_FEATURE_CATEGORIES.BATTERY,
      type: DEVICE_FEATURE_TYPES.BATTERY.INTEGER,
      unit: DEVICE_FEATURE_UNITS.PERCENT,
      min: 0,
      max: 100,
    },
  ];

  for (const sensor of sensorMap) {
    if (states.has(sensor.stateName) && !entries.some((e) => e.key === sensor.key)) {
      entries.push({
        key: sensor.key,
        stateName: sensor.stateName,
        gladysFeature: feature(ids, sensor.key, {
          category: sensor.category,
          type: sensor.type,
          unit: sensor.unit,
          min: sensor.min,
          max: sensor.max,
        }),
      });
    }
  }

  // A low-battery warning cannot be a `sensorMap` row: that table carries one
  // state name per feature, whereas the warning is read from the first of four
  // candidates the device happens to publish. It stands alongside the gauge
  // rather than replacing it — the threshold is the manufacturer's, and no
  // percentage tells you where they put it.
  const batteryLowStateName = BATTERY_LOW_STATES.find((stateName) => states.has(stateName));
  if (batteryLowStateName) {
    entries.push({
      key: 'battery_low',
      stateName: batteryLowStateName,
      gladysFeature: feature(ids, 'battery_low', {
        category: DEVICE_FEATURE_CATEGORIES.BATTERY_LOW,
        type: DEVICE_FEATURE_TYPES.BATTERY_LOW.BINARY,
        min: 0,
        max: 1,
      }),
    });
  }

  return entries;
}

/**
 * Convert a raw Overkiz state value to the numeric value expected by Gladys.
 * Returns null when the value cannot be mapped (and must not be published).
 *
 * @param {{ key: string, invert?: boolean }} entry feature entry from `mapDeviceFeatures`
 * @param {unknown} rawValue
 */
export function stateToGladysValue(entry, rawValue) {
  const { key, invert = true } = entry;
  if (rawValue === null || rawValue === undefined) {
    return null;
  }
  // A boost is reported either as an on/off flag or as a remaining duration in
  // days, so it cannot go through the generic numeric path below.
  if (key === 'boost') {
    return isDhwFlagActive(rawValue) ? 1 : 0;
  }
  // `core:HeatingStatusState` says `heating` on some appliances, not `on`, and
  // an unmapped string publishes nothing at all — which left "Heating" empty
  // for good. Home Assistant reads the same two words and treats anything else
  // as idle; there is no meaningful third state for "is it heating".
  if (key === 'heating') {
    if (typeof rawValue !== 'string') {
      return null;
    }
    const lowered = rawValue.trim().toLowerCase();
    return lowered === 'on' || lowered === 'heating' ? 1 : 0;
  }
  // `core:SensorDefectState`, `core:BatteryState`, `core:BatteryDiscreteLevelState`
  // and `internal:BatteryStatusState` all answer "is this battery running out",
  // each with its own words.
  if (key === 'battery_low') {
    if (typeof rawValue !== 'string') {
      return null;
    }
    const lowered = rawValue.trim().toLowerCase();
    if (BATTERY_LOW_VALUES.has(lowered)) {
      return 1;
    }
    return BATTERY_OK_VALUES.has(lowered) ? 0 : null;
  }
  if (typeof rawValue === 'string') {
    const lowered = rawValue.toLowerCase();
    // Values of the mapped binary states only (OnOff, Contact, Occupancy,
    // Smoke, WaterDetection).
    const binaryMap = {
      on: 1,
      off: 0,
      open: 1,
      opened: 1,
      closed: 0,
      close: 0,
      detected: 1,
      notdetected: 0,
      personinside: 1,
      nopersoninside: 0,
    };
    if (lowered in binaryMap) {
      return binaryMap[lowered];
    }
    const asNumber = Number(rawValue);
    if (!Number.isNaN(asNumber)) {
      rawValue = asNumber;
    } else {
      return null;
    }
  }
  if (typeof rawValue === 'boolean') {
    return rawValue ? 1 : 0;
  }
  if (typeof rawValue !== 'number') {
    return null;
  }
  if (key === 'position') {
    if (rawValue === POSITION_MY || rawValue === POSITION_UNKNOWN) {
      return null; // a preset, not a position: stay silent rather than lie
    }
    return Math.max(0, Math.min(100, invert ? 100 - rawValue : rawValue));
  }
  return rawValue;
}

/**
 * The Overkiz date shape used by the absence commands, taken from the
 * appliance's own `core:AbsenceStartDateState`.
 *
 * `weekday` follows the Python convention Home Assistant writes (Monday = 0),
 * not JavaScript's (Sunday = 0) — the appliance appears to ignore the field,
 * but there is no reason to send a different number than the reference does.
 */
function overkizDate(date, yearOffset = 0) {
  return {
    month: date.getMonth() + 1,
    hour: date.getHours(),
    year: date.getFullYear() + yearOffset,
    weekday: (date.getDay() + 6) % 7,
    day: date.getDate(),
    minute: date.getMinutes(),
    second: date.getSeconds(),
  };
}

/**
 * Commands that put the appliance into — or take it out of — its away mode.
 *
 * Two dialects. The `io` appliances carry absence as a flag of the
 * `setCurrentOperatingMode` dictionary. The `modbuslink` ones instead expect a
 * start date, an end date and the value `prog`: `setAbsenceMode('on')` alone
 * does nothing at all, which is why selecting "Away" appeared to be ignored.
 * The date sequence mirrors the Home Assistant overkiz component, except that
 * everything travels in ONE Overkiz action here — the reference has to spread
 * it over several executions and works around the resulting rate limiting.
 */
function buildWaterHeaterAwayCommands(commands, on, now) {
  if (commands.has('setCurrentOperatingMode')) {
    return [
      {
        name: 'setCurrentOperatingMode',
        parameters: [{ relaunch: 'off', absence: on ? 'on' : 'off' }],
      },
    ];
  }
  if (!commands.has('setAbsenceMode')) {
    return [];
  }
  if (!on) {
    return [{ name: 'setAbsenceMode', parameters: ['off'] }];
  }
  const commandList = [];
  const date = now();
  // The start and end dates have to agree with the appliance's own clock, so
  // the reference sets that clock first.
  if (commands.has('setDateTime')) {
    commandList.push({ name: 'setDateTime', parameters: [overkizDate(date)] });
  }
  if (commands.has('setAbsenceStartDate') && commands.has('setAbsenceEndDate')) {
    commandList.push({ name: 'setAbsenceStartDate', parameters: [overkizDate(date)] });
    // Away until further notice: a year out, cancelled by leaving the mode.
    commandList.push({ name: 'setAbsenceEndDate', parameters: [overkizDate(date, 1)] });
    commandList.push({ name: 'setAbsenceMode', parameters: ['prog'] });
    return commandList;
  }
  // No date commands: the appliance takes a plain flag.
  commandList.push({ name: 'setAbsenceMode', parameters: ['on'] });
  return commandList;
}

/**
 * Commands to reach a Gladys water heater mode.
 *
 * Away is a mode value here, not a control of its own, so selecting any OTHER
 * mode has to leave it — otherwise the appliance stays away and the mode the
 * user picked never takes effect.
 */
function buildWaterHeaterModeCommands(commands, mode, now, dialect) {
  const commandList = [];

  if (mode === WATER_HEATER_MODE.AWAY) {
    const away = buildWaterHeaterAwayCommands(commands, true, now);
    if (away.length === 0) {
      return null;
    }
    commandList.push(...away);
    pushRefresh(commandList, commands, DHW_REFRESH_ABSENCE_COMMANDS);
    pushRefresh(commandList, commands, DHW_REFRESH_HEATING_COMMANDS);
    return commandList;
  }

  const overkizMode = dialect.write[mode];
  if (!overkizMode || !commands.has('setDHWMode')) {
    return null;
  }
  if (!commands.has('setCurrentOperatingMode')) {
    // Leave away behind; the `setCurrentOperatingMode` dialect below does it
    // as part of its own reset.
    commandList.push(...buildWaterHeaterAwayCommands(commands, false, now));
  }
  if (commands.has('setCurrentOperatingMode')) {
    commandList.push({
      name: 'setCurrentOperatingMode',
      parameters: [{ relaunch: 'off', absence: 'off' }],
    });
  }
  commandList.push({ name: 'setDHWMode', parameters: [overkizMode] });
  pushRefresh(commandList, commands, DHW_REFRESH_MODE_COMMANDS);
  // Eco and manual each carry their own setpoint, so the one Gladys displays
  // has to be asked for again; auto leaves it alone.
  if (mode !== WATER_HEATER_MODE.AUTO) {
    pushRefresh(commandList, commands, DHW_REFRESH_TEMPERATURE_COMMANDS);
  }
  pushRefresh(commandList, commands, DHW_REFRESH_HEATING_COMMANDS);
  return commandList;
}

/**
 * Commands to start or cancel a boost. Gladys never expires it: the appliance
 * ends the cycle on its own and reports it back.
 */
function buildWaterHeaterBoostCommands(commands, on) {
  if (commands.has('setBoostMode')) {
    const commandList = [{ name: 'setBoostMode', parameters: [on ? 'on' : 'off'] }];
    pushRefresh(commandList, commands, DHW_REFRESH_BOOST_COMMANDS);
    pushRefresh(commandList, commands, DHW_REFRESH_HEATING_COMMANDS);
    return commandList;
  }

  const commandList = [];
  if (on && commands.has('setBoostModeDuration')) {
    commandList.push({ name: 'setBoostModeDuration', parameters: [DHW_BOOST_DURATION_DAYS] });
  }
  if (commands.has('setCurrentOperatingMode')) {
    commandList.push({
      name: 'setCurrentOperatingMode',
      parameters: [{ relaunch: on ? 'on' : 'off', absence: 'off' }],
    });
  }
  if (commandList.length === 0) {
    return null;
  }
  pushRefresh(commandList, commands, DHW_REFRESH_BOOST_COMMANDS);
  pushRefresh(commandList, commands, DHW_REFRESH_HEATING_COMMANDS);
  return commandList;
}

/**
 * Build the Overkiz command(s) to run for a Gladys command on a feature.
 * Returns `{ name, parameters }`, an ORDERED list of them, or null when no
 * command applies.
 *
 * Water heaters need the list: Overkiz only reports the result of a write once
 * the matching `refreshXxx` command has been sent, and switching mode on these
 * appliances means leaving boost and absence behind first.
 *
 * A single command may also carry `expectedStates`, the Overkiz states it
 * changes, for the caller to record on the device once it is accepted (Hitachi
 * heat pumps: see `buildHitachiAirToAirCommand`). Only `name` and `parameters`
 * reach Overkiz.
 *
 * @param {object} device the Overkiz device
 * @param {{ key: string, stateName: string | null }} entry feature entry from `mapDeviceFeatures`
 * @param {number} value the value Gladys asks for
 * @param {() => Date} [now] injectable clock: the away mode is written as a
 *   start and an end date, which tests must be able to pin down
 */
export function buildCommand(device, entry, value, now = () => new Date()) {
  const commands = new Set((device.definition?.commands ?? []).map((c) => c.commandName));
  const { key } = entry;

  // First: its feature keys are the same words as those of the lights and the
  // water heaters, with a command of its own behind every one of them.
  if (isHitachiAirToAir(device, commands)) {
    return buildHitachiAirToAirCommand(device, key, value);
  }

  if (key === 'mode') {
    const stateNames = new Set((device.states ?? []).map((s) => s.name));
    return buildWaterHeaterModeCommands(commands, Number(value), now, dhwDialect(stateNames));
  }

  if (key === 'boost') {
    return buildWaterHeaterBoostCommands(commands, Number(value) === 1);
  }

  if (key === 'target_temperature') {
    const temperature = Number(value);
    if (!Number.isFinite(temperature)) {
      return null;
    }
    const name = DHW_SET_TEMPERATURE_COMMANDS.find((candidate) => commands.has(candidate));
    if (!name) {
      return null;
    }
    const commandList = [{ name, parameters: [temperature] }];
    // Prefer the refresh matching the command just sent, then any the device
    // does offer — they track the same setpoint on these appliances.
    pushRefresh(commandList, commands, [
      `refresh${name.slice('set'.length)}`,
      ...DHW_REFRESH_TEMPERATURE_COMMANDS,
    ]);
    return commandList;
  }

  if (key === 'position') {
    const open = Math.max(0, Math.min(100, Number(value)));
    if (!Number.isFinite(open)) {
      return null;
    }
    const closure = 100 - open;
    // Prefer the command that speaks the same language as the state we read the
    // position from, so what we write and what we read back agree.
    const preferDeployment = entry.stateName === STATES.DEPLOYMENT;
    if (preferDeployment && commands.has('setDeployment')) {
      return { name: 'setDeployment', parameters: [open] };
    }
    if (commands.has('setClosure')) {
      return { name: 'setClosure', parameters: [closure] };
    }
    if (commands.has('setDeployment')) {
      return { name: 'setDeployment', parameters: [open] };
    }
    if (commands.has('setPosition')) {
      return { name: 'setPosition', parameters: [closure] };
    }
    return null;
  }

  if (key === 'my_position') {
    // A push button presses with 1. Anything else (a 0 from a scene, a stray
    // value) must not move the cover.
    return Number(value) === 1 ? myPositionCommand(device, commands) : null;
  }

  if (key === 'state') {
    const numeric = Number(value);
    if (numeric === 0) {
      // Never fall back to `my`: on a cover that is not moving it drives to
      // the favourite position, the opposite of a stop.
      return commands.has('stop') ? { name: 'stop', parameters: [] } : null;
    }
    if (numeric === 1) {
      for (const name of ['open', 'up', 'deploy', 'cycle']) {
        if (commands.has(name)) {
          return { name, parameters: [] };
        }
      }
      return null;
    }
    for (const name of ['close', 'down', 'undeploy', 'cycle']) {
      if (commands.has(name)) {
        return { name, parameters: [] };
      }
    }
    return null;
  }

  if (key === 'binary') {
    const name = Number(value) === 1 ? 'on' : 'off';
    return commands.has(name) ? { name, parameters: [] } : null;
  }

  if (key === 'brightness') {
    return commands.has('setIntensity')
      ? { name: 'setIntensity', parameters: [Number(value)] }
      : null;
  }

  return null;
}

/**
 * Build the Gladys discovery payload for an Overkiz device.
 * Returns null when the device maps to no feature.
 */
export function buildDiscoveredDevice(gladys, device) {
  const platformId = platformIdFromDeviceUrl(device.deviceURL);
  const ids = gladys.externalIds('overkiz', platformId);
  const entries = mapDeviceFeatures(device, ids);
  if (entries.length === 0) {
    return null;
  }
  return {
    device: {
      name: device.label?.slice(0, 60) || 'Overkiz device',
      external_id: ids.device,
      model: [device.definition?.widgetName, device.controllableName]
        .filter(Boolean)
        .join(' - ')
        .slice(0, 255),
      should_poll: false,
      features: entries.map((e) => e.gladysFeature),
      params: [{ name: 'DEVICE_URL', value: device.deviceURL }],
    },
    entries,
  };
}
