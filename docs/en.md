# Overkiz integration for Gladys Assistant

## Overview

Control your Overkiz-based devices from Gladys Assistant: Somfy TaHoma, TaHoma Switch, Connexoon, Atlantic Cozytouch, Rexel Energeasy Connect, Hitachi Hi Kumo and Bouygues Flexom hubs are supported through the Overkiz cloud API.

### What it does

- **Covers**: roller shutters, awnings, screens, venetian blinds, curtains, pergolas, garage doors, gates and windows — open, close, stop, set the position and send to their "My" favourite position.
- **Lights**: on/off and brightness.
- **Switches and plugs**: on/off.
- **Sensors**: temperature, humidity, luminance, contact (opening), occupancy (motion), smoke, water leak, CO2 and electric power/energy.
- **Battery**: every device that reports one, covers and lights included. Devices with a gauge get a battery level in percent; those that only report a status — most IO and RTS sensors — get a "low battery" indicator instead.
- **Water heaters**: operating mode (eco, manual, auto, away), boost, hot water setpoint, hot water left (in litres drawable at 40 °C), whether the appliance is heating, and the water temperature.
- **Hitachi air conditioners** (Hi Kumo): on/off, mode (auto, cooling, heating, drying, fan), setpoint, fan speed, vertical and horizontal swing, and the room temperature.

Device states are refreshed in near real time through the Overkiz event API, so a shutter moved from a physical remote is reflected in Gladys within seconds.

The state of a cover follows its actual position: open at 100 %, closed at 0 % (give or take 2 %), stopped in between. It is updated once the cover has stopped moving; covers that do not tell when they stop show as stopped after a short delay, slightly longer than the event polling period. Garage doors and gates that report no position show open or closed. One-way motors (RTS, and io ones that never say where they are) report nothing back: Gladys shows the last command it sent, whatever was done from a remote.

### Not supported yet

- **Heating**: radiators, underfloor heating and heat pumps (`HeatingSystem`) are not mapped to Gladys devices yet. **Atlantic Cozytouch**, **Thermor**, **Sauter** and **Hitachi Hi Kumo** hubs do connect and their water heaters are supported, but their heating devices will not show up in discovery yet. Hitachi air conditioners are the exception.
- **Hitachi air conditioners**: the holiday mode is kept as it is but cannot be changed from Gladys. Units that Overkiz drives through the `ovp` protocol instead of `hlrrwifi` are not mapped yet: use the **List the raw devices** action and share its output if yours does not show up.
- **Water heaters other than Atlantic / Thermor / Sauter** are mapped for what they report, but their vendor-specific commands (Hitachi Hi Kumo in particular) are not wired yet: expect the sensors to work and some controls to be missing.
- **Locks, alarms and ventilation** (`DoorLock`, `Alarm`, `AirFlow`).
- On metering plugs and modules, Overkiz often publishes the power reading on a separate **sub-device**: it then appears as its own device in discovery, carrying the same name as its parent.

## Prerequisites

- **Gladys 4.86 or later.**
- An Overkiz-based hub (Somfy TaHoma, TaHoma Switch, Connexoon, Cozytouch...) already set up with the vendor's app.
- The email and password of your vendor account (the same credentials you use in the TaHoma / Cozytouch app).
- Internet access from the Gladys machine: the integration talks to the Overkiz cloud API.

## Configuration

1. Install the integration from the Gladys store.
2. Open the **Configuration** tab.
3. Pick the **Server** matching your hub (Somfy Europe for TaHoma / TaHoma Switch / Connexoon in Europe).
4. Enter your account **email** and **password**, then save.
5. Use the **Test the connection** button to verify the credentials.
6. Open the **Discovery** tab, run a scan, and create the devices you want in Gladys.

### Several Overkiz accounts

Overkiz powers hubs from several brands, and each brand keeps its own account on its own server. If
you own more than one — a Somfy hub for your covers and an Atlantic Cozytouch account for a Thermor
water heater, say — fill in the **Overkiz account 2** section (and 3 if needed) with its own server,
email and password. The three accounts run side by side and their devices show up in the same
Discovery list.

To stop using an account, clear its **email** and save. Avoid picking the blank entry in the
**Server** list: it is not a valid value and the save is rejected.

The **event polling period** is a single setting shared by every account.

## Troubleshooting

The integration logs are available in Gladys, from the **Configuration** tab of the integration, alongside the supervision controls (start, stop, restart…).

- **Connection failed**: double-check the server selection and your credentials by logging into the vendor's app. Somfy may temporarily lock the account after too many failed attempts.
- **Only one of my accounts connects**: the connection status turns red as soon as one configured account fails, and names the one at fault — the others keep working normally. **Test the connection** reports each account separately.
- **A second account's devices disappeared from Discovery**: an account that is momentarily disconnected stops offering its devices there; the ones you already created in Gladys are untouched, and the rest come back on the next connection.
- **A device is missing**: only device types listed above are supported. Run a new scan from the Discovery tab after adding a device to your hub. If your device should be supported but is not, use the **List the raw devices** action: it writes what Overkiz says about each of your devices to the integration logs, which is what a mapping needs. The dump carries your hub serial number — anonymize it before sharing.
- **States seem stale**: the event polling period can be lowered in the Configuration tab (10 s minimum). Keep in mind the Overkiz cloud rate-limits aggressive polling.
- **My water heater offers fewer modes than the appliance does**: only the modes your appliance actually exposes are offered. A boost is a control of its own rather than a mode, because that is how these appliances report it.
