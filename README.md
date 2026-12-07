# Wynd Electron Launcher

## Config

### Env

* EL_DISABLE_HDA=1 to disable Hardware acceleration
* EL_CONFIG_PATH see below
* EL_DEBUG to enable debug mode

### Where

* windows: Répertoire de données par utilisateur de l'application, pointant par défaut sur, %APPDATA%/electron-launcher (ex: C:\User\<User>\AppData\Roaming\electron-launcher)
* linux: $XDG_CONFIG_HOME/electron-launcher ou ~/.config/electron-launcher
* macos: ~/Library/Application/electron-launcher

#### Set config path

* by adding command line option --config_path (ex: electron-launcher-1.0.0.AppImage --config_path /home/user)
* by set the environment variable EL_CONFIG_PATH

### Propreties

#### url

* required: true if no embedded front
* allow env: %%_"ENV"_%% (example: %%_APP_URL_%%)
* value: http url or path or nothing
* description:  if enable, the front will not be embedded in a  can be an url or a local path(1)(2). If no url, the app will look into the src/local inside the app ( for embedded front ).

   (1) For relative path (ex: ./remote). The app will look in the config path.

   (2) The folder should have an index.html file

* examples

   <http://localhost:4000>
   ./remote
   /home/toto/remote

#### raw

* required: false
* value: 0/1, false/true
* description:  if enable, the front will not be embedded in an iframe

#### screen

* required: false
* value: 0/1, false/true
* description: choose the screen to display the app. (in case of multiple screen )
* note:  this can be set by adding command line option --screen

#### view

* required: false
* value: iframe/webview
* default: iframe
* description: choose the html element which will contains the app

#### kiosk

* required: false
* value: boolean
* default: true
* description: choose to display in kiosk mode

#### full_screen

* required: false
* value: boolean
* default: true
* description: choose to display in full screen mode

#### frame

* required: false
* value:boolean
* default: false
* description: choose to display in frame mode

#### debug

* required: false
* value:boolean
* default: false
* description: add debug mode (display menu button and browser inspector)

#### clear_cache_on_start

* required: false
* value:boolean
* default: false
* description: clear cache on start

#### border

* required: false
* value:boolean
* default: false
* description: display border

#### title

* required: false
* value:boolean
* default: false
* description: customize title (frame mode)

#### [menu]

* enable
  * required: false
  * value: 0/1, false/true
  * default: 1
  * description:  if enable, it will display the menu bar, click on the lower left corner to make it appears

* email
  * required: false
  * value: string
  * default: false
  * description:  if enable, it will display the menu "support"

* phone
  * required: false
  * value: string
  * default: 1
  * description: if enable, it will display the menu "support"

* password:
  * required: false
  * value: 0/1, false/true
  * default: 0
  * description: if enable, required a password to access SUPPORT, RELOAD, CLOSE on click menu and, inspect mode (CTRL + SHIFT + I)

* logo
  * required: false
  * value: string
  * default: Logo.png
  * description: set logo filename in {AppPath}/assets folder

* button_size:

  * required: false
  * value: integer
  * default: 10
  * description: set the button size

* button_position:

  * required: false
  * value: integer
  * default: 10
  * description: set the button position

#### [wpt]

* enable:
  * required: false
  * value: 0/1, false/true
  * default: false
  * description:  if enable, the app will connect to WPT

* url:
  * required: false
  * allow env: %%_"ENV"_%% (example: %%_WPT_URL_%%)
  * value: string (url)
  * default: <http://localhost:9963>
  * description: url of wpt to connect. Modify it if url has changed

* path:
  * required: false
  * allow env: %%_"ENV"_%% (example: %%_WPT_PATH_%%)
  * value: string (path of WPT folder, index.js or bash/batch)
  * default: null
  * description:  if set the app will create a new process and launch WPT (if the port is already taken it will try to kill the active process before)

  * examples:

    /home/"User"/nodejs/wyndpostools/bashs/start.sh
    /home/"User"/nodejs/wyndpostools/
    /home/"User"/nodejs/wyndpostools/index.js

* cwd:
  * required: false
  * allow env: %%_"ENV"_%% (example: %%_WPT_CWD_%%)
  * value: string (path)
  * default: null
  * description: add node exe to run the process (only work if wpt.path is set)

* wait_on_ipc:
  * required: false
  * value: 0/1, false/true
  * default: 1
  * description: To know if wpt is ready, the app wait an ipc signal, if set to false, it will check the stdout of process instead

  * note

   true: .batch, .sh, .js
   false: .js

* keep_listeners:
  * required: false
  * value: 0/1 false/true
  * default: false
  * description: keep listeners on output of wpt process (fix windows crash)

* shell:
  * required: false
  * value: 0/1 false/true
  * default: false
  * description: wpt process will run in another shell

* detached:
  * required: false
  * value: 0/1 false/true
  * default: false
  * description: wpt process will run in a detached process

* connection_timeout:

  * required: false
  * value: integer
  * default: 10
  * description: set the timeout for the connection with wpt

* creation_timeout:

  * required: false
  * value: integer
  * default: 30
  * description: set the timeout for the creation of wpt process

* password:
  * required: false
  * value: 0/1, false/true
  * default: 0
  * description: if enable, required a password to access wpt page

#### [display_plugin_state]

* enable:
  * required: false
  * value: 0/1, false/true
  * default: false
  * description:  if enable, display wpt plugin state( list is defined below)

* _position_right:
  * required: false
  * value: integer
  * default: 20
  * description:  set space between the element and the right border

* _position_top:
  * required: false
  * value: integer
  * default: 20
  * description:  set space between the element and the top border

* _radius:
  * required: false
  * value: integer
  * default: 20
  * description:  set radius borders of the element

* _direction:
  * required: false
  * value: column |row
  * default: column
  * description: display plugin by row or column

* list of plugins :
  * required: false
  * value: string
  * default: false
  * description: name is the prefix event for started, value is the name that will be display

* example

 ```code
 [display_plugin_state]
 enable=1
 balance = Balance
 fastprinter = Printer
 universalterminal = TPE
 rfidupos = Rfid scanner
 ```

Display a line of icons

 ```code
 [display_plugin_state]
 enable=1
 _position_right = 0
 _position_top = 0
 _radius = 0
 _direction = 'column'
 balance =
 fastprinter =
 universalterminal =
 rfidupos =
 ```

#### [http]

* enable:
  * required: false
  * value: 0/1, false/true
  * default: false
  * description: launch intern http server. For proxy usage and API rest request

   <http://localhost:{port}/update/lastest>

* port:

  * required: false
  * value: integer
  * default: null
  * description: set the port to inner http

#### [proxy]

* enable:
  * required: false
  * value: 0/1, false/true
  * default: false
  * description: set proxy in chromium session and in http server if used

* url:
  * required: false
  * value: string (url)
  * default: <http://localhost:9963>
  * description: url of proxy to connect.

#### [update]

* enable:
  * required: false
  * value: 0/1, false/true
  * default: false
  * description: allow update functionnality with [socket] or [http]

* on_start:
  * required: false
  * value: 0/1, false/true
  * default: false
  * description: check update at the launch of the app

#### [log]

* main:
  * required: false
  * value: info, debug, error
  * default: false
  * description: set level of the main log process

* renderer:
  * required: false
  * value: info, debug, error
  * default: false
  * description: set level of the renderer log process

* app:
  * required: false
  * value: info, debug, error
  * default: false
  * description: set level of the app log. If the app is in iframe mode. It can send the log to store

* persist_app:
  * required: false
  * value: 0/1, false/true
  * default: false (disabled if absent)
  * description: write SCO/POS JS logs to the `logs/app/` file (master switch for local file persistence — replaces the legacy NW.js HTTP logserver)

* capture_errors:
  * required: false
  * value: 0/1, false/true
  * default: false (disabled if absent)
  * description: capture uncaught JS errors of the POS (window.onerror + unhandledrejection). Works in `view=webview` and `view=iframe`

* capture_console:
  * required: false
  * value: 0/1, false/true
  * default: false (disabled if absent)
  * description: capture the POS `console.error` / `console.warn`

* capture_network:
  * required: false
  * value: 0/1, false/true
  * default: false (disabled if absent)
  * description: capture failed network requests of the POS (HTTP >= 400 or network error), with truncated bodies, via CDP

> Note: captured logs go through the same sink as regular SCO logs. To land in the `logs/app/` file they require `persist_app=1`; central relay follows `central.log`.

#### [trace]

Continuous till trace: rrweb screen replay (taps included), network metadata and
Redux actions, split into independently replayable chunks and uploaded as they
close. Unlike the BO-triggered `session_recorder`, the trace already exists
before anyone knows it is needed.

* enable:
  * required: false
  * value: 0/1, false/true
  * default: false (disabled if absent)
  * description: continuous capture master switch

* allow_remote:
  * required: false
  * value: 0/1, false/true
  * default: true (absent = the till stays remotely controllable)
  * description: allow the dashboard to enable the trace remotely. Set to 0 to hard-lock the till — no remote order can then activate it

* chunk_seconds:
  * required: false
  * value: integer, clamped to [30, 1800]
  * default: 300
  * description: chunk duration. Each chunk opens with a full snapshot, so a shorter chunk means proportionally more snapshot volume

* spool_max_mb:
  * required: false
  * value: integer, clamped to [10, 5000]
  * default: 500
  * description: disk budget of the upload spool (`<userData>/logs/trace/`). Oldest chunks are dropped first; the newest finalized chunk is never dropped

* idle_pause_seconds:
  * required: false
  * value: integer, 0 disables
  * default: 60
  * description: pause capture after N seconds without interaction. First volume lever. Resuming re-emits a full snapshot, so there is no fidelity loss

* mousemove_ms:
  * required: false
  * value: integer, clamped to [0, 1000]
  * default: 150
  * description: pointer move sampling. On touch screens this also governs `touchmove`. Taps are never sampled out

* mask_all_inputs:
  * required: false
  * value: 0/1, false/true
  * default: true
  * description: mask the value of every input field in the replay. **Never weakenable from the dashboard**

* mask_text_class:
  * required: false
  * value: string
  * default: el-mask
  * description: elements carrying this class have their text masked. **Never weakenable from the dashboard**

* block_class:
  * required: false
  * value: string
  * default: el-norec
  * description: elements carrying this class are excluded from the replay entirely. **Never weakenable from the dashboard**

* capture_net:
  * required: false
  * value: 0/1, false/true
  * default: true
  * description: include network metadata in the trace (never bodies). Covers HTTP
    requests AND WebSockets — for WS, the lifecycle (created / open / closed with
    close code / error) plus per-chunk frame counters and a per-event-name tally
    for socket.io (`42["name",…]`). Frame payloads are never captured: a chatty
    socket would blow up the chunk, and frames carry customer data

* capture_ws_frames:
  * required: false
  * value: 0/1, false/true
  * default: false (disabled if absent)
  * description: **crisis mode** — also record WebSocket frame *payloads* (truncated to 2 KB, capped at 2000 frames per chunk). Off by default: with a chatty POS this is the heaviest part of the trace, and frames carry business data. Turn it on when the message content itself is what breaks the till (empty field, null value) and a counter tells you nothing. Also settable remotely from the dashboard — a remote order carries a mandatory expiry, so a crisis activation switches itself off

* capture_redux:
  * required: false
  * value: 0/1, false/true
  * default: true
  * description: include Redux actions in the trace — they chapter the replay for non-technical readers

> Activation precedence: `EL_TRACE*` env vars > remote order from the dashboard
> > `config.ini [trace]`. A remote order MUST carry an `until` (ISO date) or it
> is refused, so a forgotten activation switches itself off.

> Compliance: a continuous screen replay of a till captures customer data and
> employee activity. Masking defaults are on, are not remotely weakenable, and
> retention is enforced dashboard-side. Employee information / works council
> consultation is the fleet operator's responsibility.

#### [central]

* enable:
  * required: false
  * value: 0/1, false/true
  * default: false
  * description: allow register to central

* mode:
  * required: false
  * value: AUTO,MANUAL
  * default: AUTO
  * description: if mode auto, the eletron-launcher will register itself. If manual, the app have to send message through parent IPS

 ```javascript

 if (parent) {
 const message = JSON.stringify({
     type: "LOG",
     level: 'INFO',
     payload: "message to send"
    })
 parent.postMessage(message, '*')
 }

 ```

* log

  * required: false
  * value: info, debug, error
  * default: error
  * description: send log to the central ( filter by log level)

#### [zoom]

* level
  * required: false
  * value: integer
  * default: 1
  * description:  if set, it will set the zoom level of the browser (for issue: zoom  is saved by the browser)

* factor
  * required: false
  * value: integer
  * default: 0.99
  * description: if set, it will set the zoom level factor of the browser (for issue: zoom  is saved by the browser). With `auto`, it is the maximum zoom.

* auto
  * required: false
  * value: 0/1, false/true
  * default: false
  * description: the launcher lowers the zoom just enough for the POS to see a screen size it supports. The POS picks its layout from the page width only, and each width band assumes a minimum height: 1024-1279 → 768, 1280-1365 → 1024, 1366-1919 → 768, 1920+ → 1080. Example: a 13" 1920x1200 laptop at 150 %, maximized window with title bar, gives a 1280x738 page; the POS lays it out as 1280x1024 and the payment keypad overflows. With `auto=1` the zoom becomes 0.937 and the POS sees 1366x787. A supported size is never changed. Recomputed on resize, display/scaling change and navigation. Log line: `[ZOOM] AUTO <w>x<h> -> <zoom> (page <w>x<h>)`.

* auto_min
  * required: false
  * value: number between 0.25 and 1
  * default: 0.67
  * description: lowest zoom `auto` may use. When no supported size is reachable above it, the zoom stays at `factor` and a warning is logged.

#### [report]

* enable:
  * required: false
  * value: 0/1, false/true
  * default: false
  * description: add report menu for X/Z reprt

#### [incident]

* enable:
  * required: false
  * value: 0/1, false/true
  * default: **false** (the menu entry does not exist unless you turn it on)
  * description: cashier-facing "Signaler une anomalie" entry in the Wynd side
    menu. The cashier describes the problem in one sentence and the launcher
    attaches what support would ask for anyway: log tails, device state,
    launcher version and till serial, zipped and uploaded through the same
    presign/PUT/complete chain as traces. Off by default because that is a data
    channel, not just a button — a fleet should opt into it. The main process
    re-checks this flag when it receives the IPC message, so hiding the entry is
    not the only thing standing between a stale renderer and an upload.

#### [emergency]

* enable:
  * required: false
  * value: 0/1, false/true
  * default: false
  * description: add emergency button

#### [commandline]

* required: false
* description: list of commandline to set (see: <https://www.electronjs.org/docs/latest/api/command-line-switches>)

#### [publish]

* provider:
  * required: true
  * value: github, generic, custom
  * default: github
  * description: add publisher provider

* url:
  * required: true
  * value: github, generic, custom
  * default: github
  * description: add publisher url (depend on provider)

#### [theme]

* required: false
* values : hex (without # character at the begining)
* description: can change the color
* list

   "primary-color",
   "secondary-color",
   "danger-color",
   "success-color",
   "warning-color",
   "description-color",
   "disable-color",
   "border-color",
   "primary-color-hover",
   "secondary-color-hover",
   "danger-color-hover",
   "primary-color-background",
   "secondary-color-background",
   "danger-color-background",
   "success-color-background",
   "warning-color-background",
   "text-color",
   "text-color-inv",
   "disable-background",
   "background-hover",
   "background-selected",
   "table-head-text-color",
   "table-head-background",
   "table-head-background-hover",
   "table-head-background-selected",
   "table-head-background-selected-hover",
   "menu-background",
   "submenu-background",
   "menu-text-color",
   "box-shadow-color"

* examples

   [theme]
   primary-color = 474747
   menu-background = 474747

### Removed properties

#### [socket]

* enable:
  * required: false
  * value: 0/1, false/true
  * default: false
  * description: allow message from wpt (and from central)
  * note : wpt must be enable

     @wel/update
     @wel/reload
     @wel/notification

### example

```code
  url = <http://localhost:7000/>
  screen = 0
  raw = 0

  [wpt]
  enable = 1
  path = /home/toto/nodejs/wyndpostools

  [zoom]
  level = 1
  factor = 0.99

  [menu]
  enable = 1
  email = support@wynd.eu
  phone_number = +33 (0)1.76.44.03.53
  password = 1111

  [emergency]
  enable = 0

  [update]
  enable = 1
  on_start = 1

  [central]
  enable = 0
  mode = AUTO
  log = error

  [http]
  enable = 1
  port = 7000

  [report]
  enable = 1

  [log]
  main = info
  renderer = info
  app = info

  [theme]
  primary-color = 474747
  menu-background = 474747
```

## url mode

 Serveur http | container | url | dossier externe | dossier local
--------------|-----------|------|---|---|
ON | static | proxy | iframe/file(1) | iframe/file(1)
OFF | file | url | iframe/file(1) | iframe/file(1)

(1): Depend if the container is activate/desactivate (see raw property)
 container | dossier externe | dossier local
--------------|-----------|---|
ON  | iframe | iframe
OFF | file | file

## Update

### auto update

* config pre-requis

  [update]
  enable = 1
  on_start = 1

 if update.on_start is set, the application will check update when starting the application

### By http

* prerequisite config

  [update]
  enable = 1
  [http]
  enable = 1
  port = 7000

 you can ask for an update by requesting the route <http://localhost:{port}/update/latest>

### By socket

* prerequisite config

  [update]
  enable = 1
  [wpt]
  enable = 1
  [central]
  enable = 1

* with CDM

  job url socket://{APP}/update

## App functionality

### Log

description: Only work if conf.raw = 0
An app can send log to be store in #APP_DATA#/electron-launcher/logs/app.log

```javascript
if (parent) {
 const message = JSON.stringify({
   type: "LOG",
   level: 'INFO', // DEBUG, INFO, ERROR
   payload: 'message to log'
 })
 parent.postMessage(message, '*')
}
```

## Screen-session (vue & contrôle distant de l'écran caisse)

Module `src/main/screen_session.js` (+ `src/main/webrtc/`). Permet au BO
central de voir et piloter l'écran d'une caisse à distance.
**Voir [CLAUDE.md](./CLAUDE.md) pour l'architecture détaillée.**

### Comportement par défaut

* **Consentement caissier : désactivé** (auto-accept). Télémaintenance non
  surveillée de matériel d'entreprise — comportement RMM standard. Active le
  popup de consentement avec `EL_SCREEN_REQUIRE_CONSENT=1`.
* **Indicateur "Support en observation" : masqué**. La session est discrète.
  Affiche-le avec `EL_SCREEN_SHOW_INDICATOR=1`.

⚠️ L'information des salariés (charte, signalétique) relève de l'opérateur du
parc.

### Activation côté caisse

Le module lit l'api-key + base URL + serial depuis l'`appsettings.json` du
service C# RetailScheduler. En dev local (sans ce fichier), surcharger via
env vars :

```bash
env -u ELECTRON_RUN_AS_NODE \
  EL_SCREEN_API_KEY=fk_xxx \
  EL_SCREEN_BASE_URL=https://dashboard-api.example.com \
  EL_SCREEN_SERIAL=53R1124914 \
  ./node_modules/.bin/electron .
```

### Modes de capture

* **window** (défaut) : capture la fenêtre POS (`webContents.capturePage`).
  Aucune permission OS. Contrôle via `sendInputEvent` + hit-testing
  panneau Wynd / webview.
* **screen** : capture l'écran entier (`desktopCapturer`, écran
  `screenIndex`). Contrôle via nut.js (système-wide, requiert
  `@nut-tree-fork/nut-js` installé + permission Accessibilité macOS).

### Transport

* **JPEG / WebSocket** (défaut) — 10 fps, ~80-250 KB/s par session.
* **WebRTC** (opt-in, toggle BO ou `EL_USE_WEBRTC=1`) — H.264/VP8, ÷10
  bande passante, ÷4 latence. ICE servers Cloudflare TURN poussés par le
  central. Fallback JPEG transparent si le handshake échoue.

### Debug

```bash
EL_DEBUG=webrtc <launcher>   # affiche la capture window WebRTC + DevTools
```

Logs : `%APPDATA%/electron-launcher/logs/` (lignes `[SCREEN]` / `[WEBRTC]`).
