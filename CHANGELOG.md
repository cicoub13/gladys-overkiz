# Changelog

## [Unreleased]

## [1.8.3] - 2027-01-01

### Fixed

- **The state of a cover follows the cover itself.** The open / stop / close
  row only showed the last command sent by Gladys: a shutter opened from Gladys
  then closed from a remote, a wall switch or the Somfy app stayed "Open" next
  to a position of 0 %. It is now read from the position once the cover has
  stopped: open at 100 %, closed at 0 % (give or take 2 %), stopped in between.
  A cover that does not tell when it stops shows as stopped after a short
  delay, slightly longer than the event polling period. Covers without a
  position, such as many garage doors and gates, use the open/closed state they
  report. There is nothing to update in Gladys. One-way motors (RTS, and io
  ones that never say where they are) still show the last command. Scenes
  triggered by this state now also start when the cover is moved outside
  Gladys. As for the other sensors, every state is sent again when the
  integration restarts, which may start these scenes too: tick "Execute only
  when threshold is passed" in the trigger to avoid it.

### Security

- The `ws` WebSocket library is updated to 8.23.4, which fixes two denial of
  service vulnerabilities (GHSA-rx28-c24h-x234, GHSA-w7p6-25gg-jppr).

## [1.8.2] - 2026-12-18

### Fixed

- **The integration reconnects again after a malformed response from the
  Overkiz cloud.** When a reconnection hit the "Parse Error: Missing expected
  CR after response line" error, the integration gave up and stayed offline
  until you clicked "Test the connection". It now retries automatically, like
  for any other cloud outage.

### Changed

- The connection log line now gives the number of supported devices next to
  the total the Overkiz account lists (the box, remotes and sub-sensors
  included), which matches what discovery shows.

### Security

- The Docker image is now based on Alpine 3.25, which fixes the BusyBox and
  OpenSSL vulnerabilities of the previous base image.
- The `ws` WebSocket library is updated to 8.23, which fixes a memory-exhaustion
  denial of service (GHSA-37g9-w4hg-h9qr).
- BusyBox is upgraded in the Docker image, which fixes a heap buffer overflow
  in `wget` (CVE-2026-124747).

## [1.8.1] - 2026-11-30

### Changed

- Maintenance release: dependency and build updates, no functional change.

## [1.8.0] - 2026-11-27

### Added

- **Hitachi air conditioners (Hi Kumo).** They now show up in discovery as
  air conditioners: turn them on and off, pick the mode (auto, cooling,
  heating, drying, fan), the setpoint, the fan speed and the swing, and read
  the room temperature. Several changes sent in a row, such as a scene that
  turns the unit on then picks a mode and a setpoint, are all applied. The
  holiday mode is kept but cannot be changed from Gladys.

## [1.7.1] - 2026-10-28

### Changed

- Maintenance release: dependency and build updates, no functional change.

## [1.7.0] - 2026-10-24

### Added

- **A "My position" button on covers.** Covers that have a "My" favourite
  position (the middle button of a Somfy remote) now show a "My position" push
  button that sends them there. This includes TaHoma Switch shutters and
  screens, which have no dedicated "My" command and reach it through their
  saved favourite. Gladys does not add features to a device that already exists:
  update your covers from the discovery screen to see the button appear.

- **"List the raw devices" also writes the device attributes**, such as the
  favourite positions a cover has saved.

### Fixed

- **No more "Polling error - socket hang up" after a command.** For a few
  seconds after a command the integration polls the cloud every 5 s, and kept
  reusing a connection the cloud had just closed. Each such error paused the
  updates, and the pause doubled at every new error with no limit: after a
  cloud outage, an account could stop receiving updates for hours. Connections
  are no longer reused, and the pause never exceeds one minute.

- **Changes made from a remote or a wall switch are no longer lost after a
  polling error.** Changes that happened while polling failed only showed up
  at the next full refresh, up to 30 minutes later. Device states are now
  read again as soon as polling works again, and that refresh now also covers
  the sub-devices (energy meters, zone thermometers…), which were skipped
  until now.

## [1.6.2] - 2026-10-13

### Changed

- Maintenance release: dependency and build updates, no functional change.

## [1.6.1] - 2026-10-13

### Changed

- Maintenance release: dependency and build updates, no functional change.

## 1.6.0

### Fixed

- **A cloud hiccup during a device refresh no longer crashes the integration.**
  Every 30 minutes the client library refreshes the device list on its own and
  never catches a failure of that request: a cloud 5xx or a connection reset at
  that moment ended the process. The failure is now logged and ignored.

- **A stalled Overkiz request can no longer freeze an account.** Requests had no
  deadline: a server that accepted the connection and never answered blocked the
  connection of that account and of every account after it, and could stop
  polling while the status stayed green. Every request now gives up after 30 s
  and is retried like an unreachable cloud.

- **The reconnection delay grows again during a partial outage.** When logins
  worked but the device list did not, the delay was reset to one minute after
  each successful login, so the integration logged in every minute for as long
  as the outage lasted — the way an account gets locked. The delay is now only
  reset once a connection fully succeeds.

- **The integration waits for Gladys when it starts before it.** If Gladys was
  still booting and refused the token, the process exited, and after five exits
  the integration stayed in error. It now logs the refusal and keeps retrying.

- **An unexpected error is logged before the integration restarts.** An error
  nothing handled ended the process with a raw trace outside the integration
  logs. It is now logged with its reason, then the process exits so Gladys
  restarts it cleanly.

## 1.5.3

### Changed

- Maintenance release: integration SDK 0.14.0, and a smaller, hardened Docker
  image (base image pinned by digest, no package manager at runtime, image
  scanned before publishing). No functional change.

## 1.5.2

### Fixed

- **An account that loses its Overkiz session reconnects on its own.** When the
  cloud dropped the session and the immediate retry did not go through — an
  outage, a throttled account — the underlying client stopped its own polling
  timers and never logged in again, so the account went silent until you
  restarted the integration, ran a scan or clicked "Test connection". The status
  said "reconnecting..." while nothing was. The reconnection is now driven by the
  integration itself, with the same backoff used for a failed connection: a
  minute, then doubling up to fifteen. A session that comes back on its own
  cancels the pending attempt, so a plain token renewal still costs no login.

- **One misbehaving device can no longer stop the integration.** A state update
  the mapping choked on raised an error nothing caught, which Node turns into a
  process exit — taking all three accounts down over a single device. Such an
  update is now logged with its device URL and dropped, like an unmappable device
  already was during discovery. A connection status that fails to reach Gladys is
  logged too, instead of vanishing silently.

## 1.5.1

### Fixed

- **Solar Velux covers report their battery.** They publish neither a gauge nor
  any of the three battery status names the mapping knew: their only battery
  signal is a fourth one, `core:BatteryDiscreteLevelState`, which is what the
  Home Assistant overkiz component and the Matterbridge Somfy TaHoma plugin both
  read to tell a battery-powered TaHoma cover from a wired one. It now feeds the
  `battery-low` feature like the other three, its `good` / `medium` / `low` /
  `critical` vocabulary already being covered word for word.

  Gladys does not add features to a device that already exists: update the
  affected covers from the discovery screen to see the warning appear.

## 1.5.0

### Added

- **Store shelves.** The manifest declares the catalog categories the
  integration is listed under: `lighting` (covers, lights, plugs), `climate`
  (water heaters) and `security` (sirens, opening / motion / smoke / leak
  sensors). Without the field the integration only showed up under "All" and in
  search.
- The manifest declares `transports: ["cloud"]`: every server option is an
  Overkiz cloud endpoint, the client never talks to the hub over the LAN.

### Changed

- `@gladysassistant/integration-sdk` 0.9.0 → 0.12.0, the release resynced with
  Gladys 4.86. The `water-heater` category and its six feature types are now
  carried by the SDK, so the local copies of those strings — declared here while
  the SDK lagged behind, and locked by a test — are gone in favour of
  `DEVICE_FEATURE_CATEGORIES.WATER_HEATER` and
  `DEVICE_FEATURE_TYPES.WATER_HEATER`. Same strings, no behaviour change; the
  `WATER_HEATER_MODE` value enumeration stays local, the SDK does not mirror it.
- **Requires Gladys 4.86 or later** (was 4.85). Declaring `categories` and
  claiming compatibility with an older core are mutually exclusive: cores below
  4.86 reject any manifest field they do not know, so the store validator
  enforces the coupling.

## 1.4.0

### Added

- **Up to 3 Overkiz accounts at once.** Overkiz-based brands each keep their own
  account on their own server, so a Somfy hub for the covers and an Atlantic
  Cozytouch account for a Thermor water heater used to be mutually exclusive.
  The Configuration screen now offers two extra account sections; leave them
  empty to keep a single account. Gladys refuses to install the same store
  integration twice (its selector is derived from the repository), so the
  accounts live inside the integration rather than in several instances.
  - The Discovery screen shows the union of every account's devices.
  - The connection status turns red as soon as one configured account fails and
    names it; the others keep working.
  - **Test the connection** and **List the raw devices** cover every account,
    and the dump labels each device with the account it came from.
  - The event polling period stays a single setting, shared by all accounts.
  - Every log line says which account it comes from (`[account 2]` instead of
    the shared `[overkiz]` prefix), the lines `overkiz-client` writes itself
    included, so a pasted log stays readable with three sessions running.

### Changed

- Existing configurations are untouched: account 1 keeps the `server`,
  `username` and `password` keys of earlier versions, and device `external_id`s
  are unchanged — they are derived from the Overkiz device URL, which already
  carries the hub serial number, and never from the account.

### Fixed

- **One unmappable device no longer costs you all the others.** A device the
  mapping could not digest threw out of the whole discovery pass, so a single
  unusual appliance left the integration with nothing at all. It is now logged
  with its device URL, skipped, and every other device is discovered as usual.
- Concurrent state publishes could each clear the 300-per-minute budget check
  before either recorded its own consumption, overshooting the window. Publishes
  are now serialized through a single integration-wide budget.
- A dropped Overkiz link left the session reported as connected until the next
  failed call.

## 1.3.0

Released as 1.3.0, not 1.2.1: the low-battery feature is an addition, and
covers and lights gain features they never had. The 1.2.1 tag was withdrawn.

### Fixed

- **Covers and lights report their battery.** `core:BatteryLevelState` had been
  mapped since the first release, but `mapDeviceFeatures` returned from the
  cover and light branches before ever reaching the sensor table — so the
  battery was read for every device family EXCEPT the two that actually run on
  one. Solar shutters, WireFree blinds and battery-powered lights now expose it
  like any sensor does. Both branches now fall through, as the water heater and
  plug branches already did, so those devices also pick up any other sensor
  state they publish.

  Gladys does not add features to a device that already exists: update the
  affected devices from the discovery screen to see the battery appear.

### Added

- **A low-battery warning for the devices that have no gauge.** Most IO and RTS
  sensors never publish a percentage — they answer the same question with a
  word, under three different state names: `core:SensorDefectState`
  (`lowBattery`), `core:BatteryState` (`low`, `verylow`) and
  `internal:BatteryStatusState`. The first one the device reports feeds a Gladys
  `battery-low` binary feature, which is what the Home Assistant overkiz
  component does with the same states.

  It stands alongside the percentage rather than replacing it: a device
  reporting both gets both, because the warning threshold is the manufacturer's
  and no percentage tells you where they put it. A status word outside the known
  vocabulary publishes nothing at all — wrongly reporting a healthy battery is
  the worse of the two silences.

## 1.2.0

### Added

- **Water heaters (`WaterHeatingSystem`) are mapped to Gladys.** Operating mode
  (eco, manual, auto, away), boost, hot water setpoint, hot water left, heating
  status and water temperature. Atlantic / Thermor / Sauter tanks are the family
  this was built and tested against; other families get whatever they report,
  without their vendor-specific commands.
  - **Requires Gladys 4.85 or later**, which introduces the `water-heater`
    device feature category (GladysAssistant/Gladys#2771). That PR is merged,
    but no Gladys release carries it yet — master is still 4.84.4 — so
    `gladys_version` is a forecast of the next minor. Confirm it against the
    release that actually ships the category before publishing.
  - The Gladys mode for a holiday period is `AWAY` (value 5). The appliance
    calls the same thing "absence", which is why the Overkiz side of the
    mapping keeps that word — `io:DHWAbsenceModeState`, `setAbsenceMode` and
    the `absence` key of `setCurrentOperatingMode`.
  - These appliances present eco and absence as two independent switches rather
    than as a selector. They are folded into the single Gladys `mode` feature,
    which declares the values it can actually reach through `supported_options`.
    Boost stays a feature of its own, because the appliance reports it natively
    as a separate duration and one function must never get two controls.
  - The water temperature and the electrical consumption are published as
    `temperature-sensor` and `energy-sensor` features rather than as
    water-heater types, which is what the Gladys taxonomy asks for and what
    plugs the appliance into the energy pipeline.
- **A "List the raw devices" action.** It writes the raw Overkiz description of
  every device (uiClass, widget, states, commands) to the integration logs — the
  only way to map an appliance exposed through a vendor-specific dialect. The
  dump carries the hub serial number, and the action says so.
- A Gladys command can now travel as an ordered list of Overkiz commands inside
  a single action. Water heaters need it: Overkiz only reports the result of a
  write once the matching `refreshXxx` has been sent, and switching mode means
  leaving boost and absence behind first.
- A Gladys feature can now be computed from SEVERAL Overkiz states at once
  (`watchedStates` + `derive`), which is how the water heater mode reads the DHW
  mode and the absence flag together.

### Fixed

- **"Heating" is asked for after a boost or a mode change.** Its value was
  correct, but nothing ever requested it: the appliance declares
  `refreshHeatingStatus` and it was never sent, so whether the tank is heating
  only moved when the appliance volunteered it or on the client's 30-minute
  sweep — long enough, right after starting a boost, to look stuck at idle.

- **Hot water left is published in litres, not as a percentage.** A tester saw
  "176 %". `core:RemainingHotWaterState` and `core:V40WaterVolumeEstimationState`
  are both volumes — the litres drawable at 40 °C — whatever the first state
  name suggests, and Home Assistant declares both as such. The feature now
  carries `liter` with the tank capacity as its maximum, so 176 reads as the
  176 litres it always was.

- **The mode vocabulary now follows the appliance family.** `setDHWMode` takes
  the same three words on `io` and `modbuslink` tanks with different meanings,
  and the `io` reading was being applied to both. On a `modbuslink` tank
  `autoMode` IS the energy-saving mode — the one the Atlantic app shows as
  "Eco+" — and `manualEcoActive` is only ever reported, never accepted as a
  write. Picking "Auto" therefore landed on Eco+, and picking "Eco" did nothing
  at all. Those tanks now offer Eco, Manual and Away only: they have no third
  DHW mode, and offering one sent a value the appliance silently ignored.

- **Selecting the "Away" mode no longer does nothing on Atlantic modbuslink
  tanks.** These appliances ignore a plain `setAbsenceMode('on')`: they want a
  start date, an end date and the value `prog`. The write now sends the same
  sequence as the Home Assistant overkiz component — `setDateTime`,
  `setAbsenceStartDate`, `setAbsenceEndDate` a year out, then
  `setAbsenceMode('prog')` — in a single Overkiz action.
- **`prog` is read as running, not as off.** It is what these appliances report
  once absence (or a scheduled boost) is active, and it was being read as
  inactive, so away could never appear on even once it had been set.
- **Picking any other mode now leaves the away mode.** Away is a mode value in
  Gladys rather than a control of its own, so selecting Eco, Manual or Auto has
  to clear it — otherwise the appliance stayed away and the chosen mode never
  took effect.
- **"Heating" no longer stays empty.** `core:HeatingStatusState` says `heating`
  on these appliances, not `on`; an unmapped value publishes nothing, so the
  feature never received a single state.
- **The setpoint is read from the state the appliance can refresh.** A tank
  reporting both `core:WaterTargetTemperatureState` and
  `core:TargetDHWTemperatureState` only offers `refreshWaterTargetTemperature`,
  so the former is now preferred — reading the latter left the setpoint stale
  after a write.

- **A device created from the Discovery screen no longer stays empty.** States
  published before the user creates the device are accepted by the host API and
  silently dropped — it has no feature to attach them to yet — but they were
  still recorded as published, so the deduplication skipped them afterwards. The
  device then filled in only as each of its states happened to change, which for
  a water heater mode, setpoint or boost can be days. `onDeviceCreated`,
  `onDeviceUpdated` and `onDeviceDeleted` are now wired: creating or updating a
  device forgets what it believed published and republishes that device.
  This affected every device type, not just water heaters.
- **Water heater writes are acknowledged again on appliances whose refresh
  command is not named after the set command.** The refresh used to be derived
  mechanically (`setXxx` → `refreshXxx`), so an Atlantic modbuslink tank — which
  takes `setTargetDHWTemperature` but only offers `refreshWaterTargetTemperature`
  — got no refresh at all, and `setDHWMode` / `setAbsenceMode` got none either.
  The written value then only came back on the next 30-minute poll. Refreshes
  are now picked from an ordered candidate list, still restricted to the
  commands the device declares.
- **RTS garage door openers now get open/close commands.** These only expose a
  single `cycle` command (like the lone button on their physical remote), which
  wasn't recognized, so only a read-only position was created.
- **"Test the connection" no longer reports success after a failure.** The wrapper
  marked itself connected before the first API call, so a refused password
  answered `Connection OK, 0 supported device(s) found.` while the status badge
  said the opposite.
- **Awnings and pergolas report the position they were commanded.** `core:DeploymentState`
  (100 = fully deployed = open) was inverted like a closure on read but not on
  write, so commanding 70 % reported 30 % back. Position sources now follow the
  Home Assistant convention per `uiClass`.
- **The `108` ("my position") and `124` ("unknown position") presets are no longer
  published as a position.** They used to clamp to 0 and be recorded as "fully
  closed".
- **States are no longer lost when a publish fails.** Values were remembered
  before being accepted by Gladys, so a rate-limited or failed batch was skipped
  forever by the deduplication. They are now recorded only after the host API
  accepts them, and a failed batch is replayed a minute later.
- Connection failures report their actual cause (refused credentials, locked
  account, unreachable cloud) instead of always blaming the credentials —
  `overkiz-client` rejects with plain strings, which hid the real error.
- `polling_period` is clamped to its declared 10–300 s bounds. An emptied field
  arrived as `''`, which became `0` and silently disabled event polling.
- The `uuid` override moved from `^9.0.1` to `^11.1.1`: the previous pin held a
  version affected by GHSA-w5hq-g745-h8pq. Production dependencies now audit
  clean, and the generated UUIDs are unchanged.

### Added

- Automatic reconnection with exponential backoff (60 s → 15 min) — for transient
  failures only. Refused credentials and locked accounts are never retried, as
  insisting is what locks an Overkiz account harder.
- The 300 states/minute host limit is respected: publishing pauses instead of
  being rejected on a large first scan.
- Commands echo their new value immediately, instead of leaving the UI stale
  until the next polling cycle.

### Changed

- A Gladys WebSocket reconnection reuses the existing Overkiz session instead of
  re-authenticating every time.
- Feature names are readable and no longer prefixed with the device label
  (`Power` instead of `Living room power`).
- The orchestration moved from `index.js` to `src/handlers.js` with injected
  collaborators; `index.js` is now wiring only. Test coverage went from one
  module to the whole `src/` tree.
- The docs and manifest now state what is _not_ supported (heating, hot water,
  locks, alarms), so Cozytouch and Hi Kumo owners know what to expect.

## 1.0.1

- Add cover image.

## 1.0.0

- Initial release.
