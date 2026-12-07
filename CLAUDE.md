# CLAUDE.md — Wynd Electron Launcher

Guide de travail pour ce repo. Lis-le avant de toucher au code.

## Ce que fait le launcher

Application Electron qui affiche le POS Wynd en plein écran sur les caisses
(Windows en prod). Le POS est chargé soit dans une `<iframe>` soit dans une
`<webview>` (selon `view=` dans `config.ini`). Le launcher gère aussi :

- le **loader** (écran de chargement pendant le bootstrap WPT/HTTP),
- le **menu latéral** Wynd (drawer Ant Design, bouton flottant),
- le **screen-session** : visualisation + contrôle distant de l'écran caisse
  depuis le BO central (voir plus bas — c'est la partie la plus complexe).

## Stack

- Electron **42.11.3** (Node 24 embarqué → `fetch` global dispo, mais le code
  historique du main utilise `axios`, cf `screen_session.js`).
- Renderer : React + **Vite** (`npm run dist` → `RENDERER=container` puis
  `RENDERER=loader`). ⚠️ plus de webpack (l'ancienne mention
  `configs/webpack.config.renderer.*.js` n'existe plus).
- Build : `electron-builder` (Windows portable + NSIS, macOS, Linux AppImage
  + `.deb`).

## Build & lancement

### Dev local (macOS)

```bash
# ⚠️ ELECTRON_RUN_AS_NODE dans l'env force Electron en mode Node pur
# (require('electron') renvoie un string au lieu de l'API). Toujours préfixer :
env -u ELECTRON_RUN_AS_NODE ./node_modules/.bin/electron .
```

Pour tester vite, le plus simple :
- soit `raw=true` dans `config.ini` → la container window charge directement
  l'`url=` (pas de wrapper React, pas de menu) ;
- soit builder les bundles renderer une fois (`npm run dist`, Vite) puis lancer
  electron.

Les bundles renderer sont buildés par Vite en cible **web** (pas
`electron-renderer`) car les windows ont `nodeIntegration: false` +
`contextIsolation: true`.

### Build Windows (prod)

```bash
env -u ELECTRON_RUN_AS_NODE npm run build:win
```
(Le `NODE_OPTIONS=--openssl-legacy-provider` d'antan n'est plus nécessaire
depuis le passage à Vite + Node moderne.)

Sort dans `dist/` : `electron-launcher-<ver>-x64-portable.exe` (le plus utilisé),
+ ia32 + installeurs NSIS. Le portable extrait dans
`%TEMP%\electron-launcher-portable` (nom déterministe → 1er lancement lent,
suivants quasi instantanés). **Vider ce dossier après un nouveau déploiement**
sinon Windows réutilise l'ancien extracted :
```cmd
rmdir /s /q %TEMP%\electron-launcher-portable
```

Vérifier qu'un changement est bien dans le bundle :
```bash
grep -c "<symbole>" dist/win-unpacked/resources/app.asar
```

### Build Linux (Debian 13)

```bash
# ⚠️ Sur Mac Apple Silicon, electron-builder suit l'archi hôte → arm64.
# Toujours forcer --x64 pour une caisse Debian x64.
env -u ELECTRON_RUN_AS_NODE ./node_modules/.bin/electron-builder --linux AppImage --x64 --publish never

# .deb (Debian/Ubuntu) et .rpm (RHEL/Rocky) : pas de dépendance FUSE,
# installables via apt/dnf. Les métadonnées (homepage, maintainer, vendor)
# sont désormais dans package.json → plus aucun override CLI nécessaire.
env -u ELECTRON_RUN_AS_NODE ./node_modules/.bin/electron-builder --linux deb rpm --x64 --publish never
```

⚠️ La cible **rpm** exige `rpmbuild` sur la machine de build (`apt install rpm`
sur Debian, `brew install rpm` sur macOS). Sans lui, fpm échoue sur
« Need executable 'rpmbuild' » — AppImage et .deb sortent quand même.

Les trois formats sont produits par la CI GitLab : job `build:linux`,
**automatique sur tag, manuel sur n'importe quelle branche**. Les artefacts se
téléchargent directement depuis GitLab, sans passer par Nexus (réservé aux
tags, c'est le canal que le control-center consomme).

- **AppImage sur Debian 13 (Trixie)** : nécessite **FUSE 2** (`libfuse.so.2`), non
  fourni par défaut. Sinon `sudo apt install libfuse2t64`, OU lancer avec
  `--appimage-extract-and-run`. → le **`.deb` évite tout ça**.
- Sur une caisse, si erreur de sandbox : lancer avec `--no-sandbox`.
- Logs Linux : `~/.config/electron-launcher/logs/` (équivalent de `%APPDATA%`).

## config.ini (clés importantes)

- `url=` — URL du POS (ou chemin local).
- `raw=true|false` — `true` charge l'url direct dans la container (pas de
  wrapper React/menu). `false` = wrapper React complet.
- `view=iframe|webview` — `webview` est requis si le POS envoie
  `X-Frame-Options: sameorigin` (sinon l'iframe est bloquée). Le webview a son
  propre process.
- `kiosk`, `full_screen`, `frame`, `menu.enable`, etc.
- Section `[customer]` — **écran client** (face public d'une caisse à deux
  écrans). `enable=1` pour l'activer, `url=` la page à afficher (facultative),
  `screen=` l'index de l'écran (facultatif).
  - Sans `screen`, le premier écran qui **n'est pas** celui de la caisse.
  - Sans `url`, la fenêtre affiche l'écran d'attente Octipas
    (`src/local/customer_idle.html`), qui sert aussi de fond pendant le
    chargement et de repli si la page devient injoignable.
  - ⚠️ Contrairement à la clé `screen=` racine, un index introuvable ne
    **retombe pas** sur l'écran 0 : la fenêtre ne s'ouvre pas, et la raison
    s'affiche dans le panneau latéral. Un repli poserait la page client
    par-dessus le POS.
  - Le choix fait depuis le panneau est persisté dans
    `<userData>/customer_display.json` et **gagne sur `config.ini`** — une
    poussée BO réécrit `config.ini` en entier et l'effacerait.
  - Les écrans sont ré-énumérés au branchement à chaud (`display-added`,
    `display-removed`, `display-metrics-changed`). Un écran déjà branché au
    lancement n'émet aucun événement : c'est à ça que sert « Rechercher les
    écrans » dans le panneau.
  - `background=` — fond de la fenêtre, visible **là où la page ne peint
    pas**. Défaut : blanc sous une page distante (ce que met tout
    navigateur), sombre en écran d'attente. Le `/customer-display` du POS
    ne peint pas son fond : sans ce basculement, le sombre transparaissait.
  - ⚠️ **Wayland** : un client n'a pas le droit de positionner ses fenêtres.
    Sans forcer X11, la fenêtre client atterrit sur l'écran de la caisse alors
    que les logs annoncent le bon écran. Le `.desktop` du paquet passe donc
    `--ozone-platform=x11` (sous XWayland les deux écrans forment un seul
    espace X, le placement redevient possible).
    **Le poser dans `[commandline]` de `config.ini` ne marche PAS** : Chromium
    lit ce drapeau avant notre JS, il est accepté, journalisé… et sans effet.
    Mesuré sur Rocky 10 — le process GPU démarrait en `ozone-platform=wayland`.
    Seules voies valides : argv, ou `ELECTRON_OZONE_PLATFORM_HINT`.
    Au démarrage le launcher compare la position obtenue à celle demandée et
    journalise `[CUSTOMER] PLACEMENT IGNORE` si le compositeur l'a ignorée.
- Section `[incident]` — **signalement d'anomalie par le caissier**.
  `enable=0` par defaut : l'entree « Signaler une anomalie » du menu lateral
  n'existe pas tant qu'on ne l'ouvre pas. Le signalement joint les journaux,
  l'etat des peripheriques, la version et le numero de caisse, puis les
  televerse par la meme chaine que les traces (presign/PUT/complete).
  ⚠️ Le refus est verifie **aussi** dans `ipc.js` (`report_incident`) : masquer
  une entree de menu n'est pas fermer un canal — le renderer peut etre un
  bundle plus ancien que la config, et le canal IPC reste joignable.
  Le ZIP joint trois journaux : `main`, `app`, et **`stack`** — ce dernier est
  le `C:\Retail\ANYCOMMERCE\logs\stack-*.log` ecrit par `anycommerce.bat`
  (redemarrages WSL / apiupdater). C'est souvent celui qui manque au support :
  quand WSL ne repart pas, le launcher n'a rien a raconter. Resolu par
  `stackLogDir()` — Windows uniquement, `EL_STACK_LOG_DIR` pour outrepasser.

- Section `[wpt_emulation]` — **le launcher se fait passer pour WPT** (plugin
  `System` seul) sur les caisses **sans WyndPOSTools** dont le POS est servi en
  central (HTTPS). Le POS se connecte à `https://localhost:<port>` (à régler
  dans son `env.json` : `WPT_HOST=https://localhost`, `WPT_PORT=9963`) et y
  obtient `hardwareserial`. Détails dans « Émulation WPT » plus bas.
  - `enable=1`, `port=9963` (défaut), `allowed_origins=` (virgules ; vide =
    origine de `url=`), `hardware_serial=` pour **forcer** le serial.
  - Incompatible avec `[wpt] enable=1` sur le même port : refus au démarrage.

- Section `[zoom]` — `factor` (défaut 0.99) et `level`, appliqués par le
  renderer. **`auto=1`** (off par défaut) : le main calcule le zoom pour que le
  POS voie toujours une taille qu'il supporte (`helpers/zoom_auto.js`).
  - Le POS choisit sa mise en page sur la **seule largeur** (seuils du thème
    1024/1280/1366/1920), chaque tranche suppose une hauteur : 768 / **1024** /
    768 / 1080. Un 13" 1920x1200 à 150 %, fenêtre maximisée avec barre de
    titre = page ~1280x738 → tranche « 1280x1024 » → le pavé de paiement
    déborde, `00` invisible (CHRON-1933). Avec `auto` : zoom 0.937, page
    1366x787.
  - `factor` devient un **plafond**, `auto_min` (défaut 0.67) un plancher. Une
    taille déjà supportée n'est jamais touchée.
  - Appliqué au container **et** au guest webview, recalculé sur `resize`,
    `moved`, `display-metrics-changed` et chaque navigation du guest : le zoom
    Chromium est mémorisé **par origine**, une redirection vers un autre hôte
    repart du zoom par défaut. Vérifié dans un vrai Electron (page du webview
    à 1366x787, media query 1366-1919 active, tenue après changement
    d'origine).
  - En `auto`, le renderer **n'applique plus** `level`/`factor` (sinon il
    écraserait le main selon l'ordre d'arrivée des messages).

- Section `[log]` (niveaux `main`/`renderer`/`app` = `info|debug|error|warn`) +
  capture des logs JS du SCO/POS (voir « Logs & capture SCO » plus bas) :
  - `persist_app=1` — écrit les logs SCO dans `logs/app/` (interrupteur maître fichier).
  - `capture_errors=1` — erreurs JS non catchées du POS (webview **et** iframe).
  - `capture_console=1` — `console.error`/`console.warn` du POS.
  - `capture_network=1` — requêtes réseau en échec du POS (via CDP, corps tronqués).
  - Toutes **off si absentes**. Valeurs `1|0|true|false`.

## Variables d'environnement

| Var | Effet |
|-----|-------|
| `EL_DISABLE_HDA=1` | Désactive l'accélération matérielle |
| `EL_CONFIG_PATH` | Chemin du dossier de config |
| `EL_DEBUG` | Mode debug. `EL_DEBUG=webrtc` affiche la capture window WebRTC + ses DevTools |
| `EL_ENABLE_AUTOSTART=1` | **Opt-in** auto-start au boot Windows (HKCU\Run). Par défaut le launcher **retire** l'entrée Run si un vieux build l'avait posée. |
| `EL_SCREEN_API_KEY` / `EL_SCREEN_BASE_URL` / `EL_SCREEN_SERIAL` | Override de la config screen-session (dev local sans `appsettings.json`). |
| `EL_SCREEN_APPSETTINGS_PATH` | Override du chemin de l'`appsettings.json` du service RetailScheduler. Défaut résolu selon l'OS : Windows `C:\Retail\ANYCOMMERCE\RetailScheduler\appsettings.json`, Linux `/opt/retail-scheduler/appsettings.json`. |
| `EL_SCREEN_REQUIRE_CONSENT=1` | Affiche le popup de consentement caissier. **Par défaut : auto-accept** (télémaintenance non surveillée). |
| `EL_SCREEN_SHOW_INDICATOR=1` | Affiche l'indicateur "Support en observation" côté caisse. **Par défaut : masqué** (session discrète). |
| `EL_USE_WEBRTC=0\|1` | Force/désactive WebRTC sans toucher la DB (sinon suit `session.useWebrtc`). |
| `EL_TRACE=1\|0` | Force/désactive la trace continue (gagne sur l'ordre BO et sur `config.ini`). |
| `EL_TRACE_WS_FRAMES=1` | Mode crise : enregistre les **corps** des trames WebSocket (tronqués 2 Ko). Off par défaut. |
| `EL_TRACE_CHUNK_SECONDS` / `EL_TRACE_SPOOL_MB` / `EL_TRACE_IDLE_PAUSE` / `EL_TRACE_MOUSEMOVE_MS` | Override des paramètres de trace (bornés, cf `helpers/trace_config.js`). |
| `EL_WPT_HARDWARE_SERIAL` | Force le serial renvoyé au POS par l'émulation WPT (gagne sur `[wpt_emulation] hardware_serial`). |
| `EL_STRICT_NAV=1` | Bloque les navigations hors origines autorisées (POS + localhost + file). Par défaut : log-only (cf `helpers/harden_web_contents.js`). |

## Screen-session (`src/main/screen_session.js`)

Visualisation + contrôle distant de l'écran caisse depuis le BO central.

### Flux

1. **Poll** `/api/screen-sessions/pending?caisseSerial=…` toutes les 5s
   (`POLL_INTERVAL_MS`). Auth via api-key lue dans l'`appsettings.json` du
   service RetailScheduler — **chemin résolu selon l'OS** (Windows
   `C:\Retail\…`, Linux `/opt/retail-scheduler/appsettings.json`, cf
   `defaultAppsettingsPath()`), ou via env vars `EL_SCREEN_*`. ⚠️ L'api-key est
   **générée à l'enrôlement** par le central (vide dans la baseline) : la caisse
   doit être enrôlée (service qui tourne) sinon screen-session désactivé.
   Le serial peut être vide dans appsettings → fetch via
   `http://localhost:5088/api/identity` (endpoint du service).
   Le poll envoie aussi `launcherVersion` / `platform` / `uptime` (heartbeat
   → présence + version visibles côté BO).
2. **Consent** : si session pending → popup de consentement caissier
   (`screen_consent.html`). `EL_SCREEN_AUTO_ACCEPT=1` bypass (dev).
3. **Ticket** : POST `/ticket` (api-key) → ticket single-use TTL 30s → WS.
   Aucune creds dans l'URL WS (anti-leak via logs proxy).
4. **Capture** : selon `session.mode` :
   - `window` (défaut) : capture la **BrowserWindow container** via
     `webContents.capturePage()` (le webview enfant est compositionné dedans
     — capturer le webview directement rend du **noir** sur macOS).
   - `screen` : `desktopCapturer.getSources({types:['screen']})` sur l'écran
     `session.screenIndex` (multi-monitor).
   - Transport : **JPEG** sur le WS à 10 fps (`CAPTURE_INTERVAL_MS=100`,
     `JPEG_QUALITY=70`, largeur `CAPTURE_WIDTH=1280`), OU **WebRTC** si
     `session.useWebrtc` (voir plus bas).
5. **Contrôle (input)** : le BO envoie `mouse-move/down/up/click/wheel` +
   `key-tap` (coords normalisées 0-1) sur le WS.
   - `window` : `webContents.sendInputEvent`. **Hit-testing** entre le
     webview POS et les overlays Wynd (bouton menu + drawer Ant Design qui
     portal-mount sous `<body>`, classe `.ant-drawer-open .ant-drawer-content-wrapper`).
     Coords en **px CSS** (`getContentBounds`), PAS px physiques (retina ÷2).
     Clavier : `keyDown+char+keyUp` (le `char` seul ne déclenche pas le
     `keydown` DOM → casse les listeners barcode du POS). Modifiers
     Ctrl/Alt/Cmd → vrais raccourcis ; Shift seul → `char` (majuscule déjà
     résolue par le BO).
   - `screen` : `@nut-tree-fork/nut-js` (input système-wide). **Embarqué**
     (dépendance de prod, ~17 Mo avec `jimp`) : le contrôle distant doit
     marcher sur toutes les caisses. Chargé en *lazy require* au 1er event —
     `getNut()` échoue proprement (1 seul warn) s'il manque. Requiert la
     permission **Accessibilité** macOS (probe au 1er event).
6. **Reconnexion** : sur close WS anormal (≠1000/1008), backoff exponentiel
   1→2→4→8→16s, max 5 essais (re-fetch ticket à chaque fois). Le serveur a
   un grace de 10s côté launcher avant de tuer la session.

### WebRTC (`src/main/webrtc/`)

Transport alternatif au JPEG (÷10 bande passante, ÷4 latence). Opt-in via
le toggle BO (`session.useWebrtc`) ou `EL_USE_WEBRTC=1`.

- `capture_window.js` (main) : crée une **BrowserWindow cachée** qui charge
  `capture.html`. Bridge IPC : route le signaling SDP/ICE entre le renderer
  et le WS relay du central.
- `capture.js` (renderer) : `getUserMedia({chromeMediaSource:'desktop'})` →
  N `RTCPeerConnection` (1 par browser viewer, fan-out). **Race fix** : les
  `want-webrtc` reçus avant que `getUserMedia` résolve sont queue puis flush
  (sinon offer sans track → le BO reste en `<img>`).
- `capture_preload.js` : `contextBridge` (getSourceId, signaling, log).
- **ICE servers** : Cloudflare TURN éphémère, poussé par le central dans le
  payload session (`iceServers`). Sans TURN, échec sur NAT symétrique
  (firewall magasin). Fallback STUN Google.
- Le JPEG reste actif en parallèle → fallback transparent si WebRTC échoue.

### Limites connues

- Mode `window` : les events injectés sur la container **ne traversent pas
  toujours** vers le webview enfant (limite Chromium guest view selon les
  cas). Le hit-testing route au mieux ; pour piloter le POS au-delà, mode
  `screen` + nut.js.
- Raccourcis OS (Alt+Tab, Win+L) inaccessibles en mode `window`.

## Trace continue (`src/main/trace.js`)

Rejouer ce qui s'est passé sur la caisse **sans avoir eu à le demander à
l'avance** — c'est la différence avec `session_recorder.js`, qui doit être
déclenché depuis le BO *pendant* l'incident.

### Flux

```
rrweb (continu)  ─┐
actions Redux    ─┼─→ chunk de X min ─→ ZIP ─→ spool disque ─→ upload FIFO
réseau (méta)    ─┘   (snapshot en tête)      (plafond FIFO)   /api/traces
```

- **Découpage piloté depuis le main**, pas par `checkoutEveryNms`. ⚠️ Le shim
  du bundle rrweb vendoré (`assets/rrweb/recorder.iife.js`) fait
  `record.bind(...)`, ce qui **perd `takeFullSnapshot`**. La rotation est donc
  `stop → take → start` en **un seul `executeJavaScript`** (atomique) : le
  `start` réémet mécaniquement un snapshot complet, donc chaque chunk se rejoue
  seul, sans dépendre de la sémantique du flag `isCheckout`.
- **Pause sur inactivité** (`idle_pause_seconds`, défaut 60 s) — premier levier
  de volume, surtout si le POS anime en permanence (horloge, carrousel). La
  reprise réémet un snapshot complet : **pas de perte de fidélité**. Ne jamais
  remplacer ça par un filtrage d'events, qui laisserait le DOM du replay
  divergent.
- **Écrans tactiles** : `sampling.mousemove` (= `mousemove_ms`, défaut 150)
  gouverne aussi les `touchmove`. `mouseInteraction` reste à `true` — les taps
  sont le signal le plus utile pour comprendre ce que le caissier a fait.
- **Compression au niveau du chunk** (ZIP DEFLATE). ⚠️ Ne **pas** activer
  `packFn` de rrweb : il deflate event par event puis base64, ce qui donne un
  moins bon ratio et empêche le ZIP de recompresser.
- **Spool** = `<userData>/logs/trace/`. `current.ndjson` est le chunk en cours,
  écrit au fil de l'eau (drain 2 s) → un crash ne coûte que le dernier drain,
  et le partiel est finalisé puis uploadé au démarrage suivant
  (`recoverPartial`). Plafond FIFO : les plus anciens sautent d'abord, mais
  **jamais le plus récent** (un plafond trop petit ne doit pas laisser la caisse
  sans rien à diagnostiquer).
- **Upload** : `presign → PUT → complete`, même chaîne que les traces pilotées.
  Le ZIP part **en direct vers le stockage objet**, donc aucun egress central.
  `kind: "continuous"` est porté par `meta` → aucun changement d'API côté
  dashboard.

### Activation

Trois niveaux, précédence **`EL_TRACE*` > ordre BO > `config.ini [trace]`**.
L'ordre distant arrive dans la réponse du poll screen-session (bloc `trace`),
traité **avant** le garde-fou de session pour rester pilotable pendant une visu.

Garde-fous non contournables à distance :
- `allow_remote=0` dans `config.ini` **verrouille** la caisse ;
- les réglages de masquage ne viennent **jamais** du distant ;
- un ordre BO **doit** porter un `until` (ISO), sinon il est refusé → une
  activation oubliée s'éteint d'elle-même.

### Conformité

Un replay d'écran de caisse capture des données client **et** l'activité d'un
salarié. Masquage actif par défaut et non affaiblissable à distance, `until`
obligatoire, rétention côté dashboard. L'information des salariés / la
consultation du CSE relèvent de l'opérateur du parc.

## Émulation WPT (`src/main/helpers/wpt_emulation/`)

Caisses **sans WPT**, POS central en HTTPS. Le POS (`apps/pos-sap` du
monorepo) lit son serial via `@wynd/redux-wps-middleware` :
`system.getHardwareserial()` → `emit('hardwareserial')` sur socket.io, réponse
attendue sous le même nom ; au bout de 60 s sans réponse il affiche
`WPT_CONNECTION_ERROR`. Le middleware n'attend **aucun** état « plugin
démarré » avant d'émettre : un serveur qui répond suffit.

- **Serveur** (`server.js`) : HTTPS + socket.io **4 avec `allowEIO3`** — le
  middleware embarque un client socket.io **2**. Écoute sur `127.0.0.1` seul.
  Route WPT `GET /System/api/hardwareserial` (200 + JSON, 500 `{code,message}`).
  Envoie `version` à la connexion, comme WPT.
- **Origine** vérifiée à la poignée de main (polling **et** websocket) et sur
  la route HTTP. Sans en-tête `Origin` = outil local (un navigateur en envoie
  toujours un en WS/CORS) → accepté. Préflight réseau privé :
  `Access-Control-Allow-Private-Network: true` pour l'origine du POS seule.
- **Événements refusés** : `end`, `restart`, `shutdown`, `chrome.end` (sous WPT
  Linux, `restart`/`shutdown` = reboot/arrêt **machine**). Les autres
  événements System → `<event>.error` `NOT_SUPPORTED` ; ceux des autres
  plugins → ignorés, comme un WPT sans ce plugin.
- **Serial** (`serial.js`), dans l'ordre : `EL_WPT_HARDWARE_SERIAL` >
  `hardware_serial=` > `CaisseSerialNumber` de l'appsettings RetailScheduler >
  `/api/identity` du service > **BIOS** (ce que renvoyait WPT : Win32_BIOS via
  PowerShell — `wmic` a disparu des Windows 11 récents —, sysfs sous Linux).
  Blancs retirés comme le fait le POS. Un serial forcé est journalisé en
  `warn`. ⚠️ Le forçage ne vaut **que pour le POS** : screen-session, fleet et
  trace gardent le serial réel (deux caisses forcées pareil se confondraient
  côté central).
- ⚠️ Linux : `/sys/class/dmi/id/product_serial` est souvent `0400 root` →
  illisible pour le launcher. Sans RetailScheduler, **forcer** le serial.
- **TLS** (`certificate.js`) : auto-signé, généré au 1er lancement dans
  `<userData>/wpt-emulation/`, régénéré à J-30 de l'expiration ou si
  corrompu. `trust_wpt_certificate.js` l'accepte sur `localhost:<port>` /
  `127.0.0.1:<port>` **à l'empreinte**. ⚠️ Sans cela, la règle historique
  « hôte de `wpt.url` » accepterait n'importe quel certificat sur ce port :
  `default_config` pose `wpt.url=localhost:9963` même WPT désactivé.
- **Vérifié en vrai** (Electron 42, page publique HTTPS → localhost) : route et
  websocket OK pour l'origine autorisée, refus pour une autre. Local Network
  Access ne bloque pas avec les permissions par défaut d'Electron — à
  revérifier si un `setPermissionRequestHandler` global est ajouté un jour.
- Limite : le relais écran client de `pos-customer-display-package` passe par
  WPT (`serverTools`) et n'est **pas** émulé. L'écran client du launcher
  (`[customer]`) n'en dépend pas.

## Redémarrer WPT — deux mécanismes selon qui possède le process

`reloadWPT` (`helpers/reload_wpt.js`) branche sur `wpt.process` :

- **Windows** — le launcher a lancé WPT : `killWPT` + `launchWpt`, inchangé.
- **Linux** — WPT est le service systemd `wyndpostools`, lancé sous
  l'utilisateur système `wpt` (`useradd --system --shell /sbin/nologin`). Le
  launcher **ne peut ni le signaler ni le relancer**. Il émet donc `end` sur la
  socket : le plugin System de WPT (`plugins/System/lib/main.js`) appelle
  `endWyndPOSTools()`, qui fait `SIGHUP` puis `exit(2)` (`CMDLinux.js`).
  L'unit pose `Restart=always` / `RestartSec=3` → systemd relance. **Aucun
  privilège requis côté launcher**, donc pas de règle sudoers à poser.

⚠️ **`end`, JAMAIS `restart`.** La même socket expose aussi `restart` et
`shutdown`, et sous Linux ils valent `reboot -f` et `shutdown -f -h now` : ils
redémarrent ou éteignent **la machine**, en force et sans démontage propre.

Trois points de conception :

- `end` n'est pas accusé — WPT meurt avant de pouvoir répondre. Le succès se lit
  donc à la **reconnexion**, pas à une réponse. D'où la surveillance de
  `socket.connected` (coupure *puis* retour) plutôt que des écouteurs
  d'événements : `on_socket.js` fait `removeAllListeners()` à chaque
  reconnexion et emporterait des écouteurs temporaires.
- Si le plugin System n'est pas démarré, `_checkPlugin` échoue et WPT renvoie
  `end.error`. C'est justement le cas d'un WPT malade, celui où le redémarrage
  servirait le plus : l'erreur est explicite, car sans privilèges le launcher
  n'a aucun autre recours.
- `end` est accessible à tout client autorisé par `cors-origins` côté WPT. Liste
  vide = n'importe quelle page ouverte sur la caisse peut redémarrer WPT. Ce
  n'est pas nouveau, mais c'est une raison de plus de renseigner `cors-origins`
  en production.

⚠️ Le rechargement du menu (`case "reload"`) passe `keep_wpt: true` et **ne
doit pas** déclencher ça : recharger la page POS est un geste fréquent et bon
marché, redémarrer la pile périphérique ré-énumère imprimante, tiroir et TPE.

## Logs & capture SCO (`helpers/handle_sco_log.js`, `helpers/capture_js_errors.js`)

Le launcher écrit ses logs (Winston, rotation quotidienne) dans
`<userData>/logs/` : `main/` (process principal), `renderer/` (wrapper React),
`app/` (logs applicatifs SCO/POS). `<userData>` = `%APPDATA%\electron-launcher`
sur Windows, `~/.config/electron-launcher` sur Linux.

Remplace l'ancien logserver HTTP NW.js par les capacités natives Electron. Un
**sink unique** (`handle_sco_log.js`) reçoit tous les logs SCO :
- **fichier** `logs/app/` si `log.persist_app=1` (interrupteur maître) ;
- **relais BO central** (socket WPT) filtré par `central.log` (inchangé).

Trois **sources** opt-in l'alimentent (config `[log]`, off si absentes) :
`capture_errors` (erreurs non catchées), `capture_console` (error/warn),
`capture_network` (échecs réseau via CDP). `capture_js_errors.js` injecte un
hook dans le **main world** de la frame POS (détectée par URL via
`webFrameMain`) et remonte via `console-message` ; marche en `view=webview`
**et** `view=iframe`. Le réseau réutilise `net_capture.js` passé en
**multi-abonnés** (fan-out) pour coexister avec la visu BO sur une seule
attache debugger CDP. ⚠️ Signature `console-message` = nouvelle API Electron ≥37
`(event, details)` (le code gère aussi l'ancienne).

## CI — qualité & sécurité

Quatre jobs dans le stage `quality`, tous en parallèle :

| Job | Bloque quand | Pourquoi ce choix |
|-----|--------------|-------------------|
| `quality` | develop + tag | eslint + jest **avec couverture** (`pnpm test:coverage`) |
| `sonar` | develop + tag | n'apparaît que si `SONAR_TOKEN` est défini |
| `security:deps` | **tag seulement** | `pnpm audit` |
| `security:secrets` | **partout** | `gitleaks` |
| `security:electron` | jamais (informatif) | `electronegativity` — anti-patterns Electron |

Les seuils sont volontairement dissymétriques :

- **`security:deps` ne bloque que sur tag.** Une CVE publiée en amont apparaît
  sans qu'on ait touché au code. Bloquer `develop` ferait échouer le pipeline
  un matin où personne n'a rien changé — c'est ainsi qu'une équipe apprend à
  ignorer un job. Sur un tag, en revanche, on refuse de livrer une version
  vulnérable connue. `--prod` d'abord (ce qui part réellement dans l'asar),
  puis l'audit complet en informatif.
- **`security:secrets` bloque partout.** Un secret n'apparaît jamais tout
  seul : il arrive par un commit, donc il n'y a pas de bruit de fond à
  tolérer. Et une clé poussée est une clé à révoquer, même retirée ensuite.

⚠️ `security:electron` DOIT recevoir `-e <version>`. Sans lui,
electronegativity ne trouve pas de `package.json` sous `src/`, suppose Electron
v0.1.0 et évalue les défauts de cette époque — il signalait en HIGH un
`nodeIntegration` sur une fenêtre qui pose explicitement `sandbox: true`.
Avec la vraie version : 23 constats → 16, plus aucun HIGH.

⚠️ `sonar-project.properties` pointe sur `coverage/lcov.info`. Jest était
configuré avec `coverageReporters: ["json"]` seul : le scan tournait sur une
couverture **vide**. Ne pas retirer `lcov` de la liste.

### Vulnérabilités connues et acceptées

Deux constats modérés, sous le seuil `high` — donc non bloquants :

- **`parseuri` (ReDoS)** via `socket.io-client` : **aucune version corrigée
  n'existe**. Sortir du constat demanderait un saut majeur de
  `socket.io-client`, à valider contre le protocole WPT.
- **`file-type` (boucle infinie sur un parseur ASF)** via `jimp` ←
  `@nut-tree-fork/nut-js` : corrigé en `>=21.3.1`, mais jimp 0.22 attend la
  majeure 16. Un override casserait le contrôle distant, et le launcher ne
  parse jamais de fichier ASF.

## Distribution / built-in update

Le `.exe` est buildé ici. Le **service C# RetailScheduler** gère sa propre
update via le dashboard (`/install/RetailSchedulerService-latest.zip`). Le
launcher Electron n'a pas (encore) d'auto-update intégré côté ce repo.

## Git — push vers les 2 remotes

`origin` est configuré pour pousser vers **github + gitlab** en un seul
`git push origin <branche>` :

```
origin (fetch): https://github.com/dasilvaeric1/wynd-electron-launcher.git
origin (push) : https://github.com/dasilvaeric1/wynd-electron-launcher.git
origin (push) : git@gitlab.wynd.eu:product/common/pocs/electron-launcher.git
```

Branche de travail : `develop`.

## Pièges récurrents

- `ELECTRON_RUN_AS_NODE` dans l'env → `require('electron')` renvoie un string.
  Toujours `env -u ELECTRON_RUN_AS_NODE`.
- Scripts PowerShell (`install-service.ps1` côté service C#) : **ASCII only**.
  PowerShell 5.1 lit les fichiers sans BOM en Windows-1252 → les accents
  cassent le parser (faux `MissingEndCurlyBrace`).
- Capturer le webview directement = noir sur macOS → capturer la container.
- Coords input en px CSS, pas physiques (retina).
- Après build, vider `%TEMP%\electron-launcher-portable` avant de retester.
