# Changelog

All notable changes to this project will be documented in this file.

## [2.12.X]

### [Unreleased]

- **feat(zoom): zoom automatique, `[zoom] auto=1`.** Le launcher baisse le
  zoom juste assez pour que le POS voie une taille d'ecran qu'il supporte. Cas
  d'origine (CHRON-1933) : 13" 1920x1200 a 150 %, fenetre maximisee → page
  1280x738, mise en page « 1280x1024 », rangee `0 / 00 / .` du paiement hors
  ecran. Avec `auto` : zoom 0.937, page 1366x787. `factor` devient un plafond,
  `auto_min` (defaut 0.67) un plancher ; une taille supportee n'est jamais
  touchee. Desactive par defaut.

### [2.12.0]

- **feat(wpt): le launcher emule le plugin `System` de WyndPOSTools.** Pour
  les caisses SANS WPT dont le POS est servi en central (HTTPS) : le launcher
  repond a `hardwareserial` sur `https://localhost:<port>` (route socket.io et
  `GET /System/api/hardwareserial`). Cote POS, pointer `WPT_HOST` /
  `WPT_PORT` du `env.json` dessus. Section `[wpt_emulation]` de `config.ini`
  (`enable`, `port`, `allowed_origins`, `hardware_serial`), desactivee par
  defaut.
  - Serial : `EL_WPT_HARDWARE_SERIAL` > `hardware_serial=` > appsettings du
    RetailScheduler > `/api/identity` > BIOS. Le forcage ne vaut que pour le
    POS.
  - Ecoute sur `127.0.0.1` seul, origine du POS verifiee, `end` / `restart` /
    `shutdown` refuses.
  - Certificat auto-signe genere au premier lancement, accepte a
    l'empreinte. Effet de bord corrige : la regle « hote de `wpt.url` »
    acceptait jusqu'ici n'importe quel certificat sur `localhost:9963`, y
    compris WPT desactive.
  - Limite : le relais ecran client de `pos-customer-display-package`
    (`SOCKET_HOST` / `SOCKET_PORT`) n'est pas emule.

## [2.11.X]

### [2.11.1]

- **fix(launch): la console d'`anycommerce.bat` ne peut plus etre figee par un
  clic.** Elle s'ouvre a l'ouverture de session, devant la caissiere : une
  selection (mode « edition rapide » de Windows) suspendait `control_center.ps1`,
  le Retail Scheduler restait en maintenance (taches et commandes a distance
  suspendues) et la caisse apparaissait hors ligne (53R1198977, 28/09/2026,
  1 h 40). Le .bat se relance desormais dans une console reduite et y coupe
  l'edition rapide (`no_quickedit.ps1`, facultatif : absent, la caisse demarre
  comme avant).

### [2.11.0]

- **feat(launch): `start.ps1`, lanceur de caisse avec ecran de chargement, A
  L'ESSAI.** Livre A COTE d'`anycommerce.bat`, qui reste le lancement par
  defaut : rien ne change tant qu'on ne l'active pas. Meme sequence que le .bat
  (WSL si configure, launcher, apiupdater), mais :
  - un ecran de chargement « Octipas POS » s'affiche en 1 a 2 s (WinForms), a
    la place de ~25 s d'ecran vide ou de console, et s'efface quand la fenetre
    du launcher apparait ;
  - aucune console : `control_center.ps1` tourne cache, sortie dans
    `logs\stack-AAAAMMJJ.log`. Plus de clic qui fige la caisse (QuickEdit) et
    laisse le Retail Scheduler en maintenance ;
  - un launcher deja ouvert n'est plus tue : il revient au premier plan ;
  - les durees sont journalisees (`launcher lance a`, `visible a`, `termine en`)
    pour comparer avec l'ancien lancement ;
  - sans WinForms, repli sans ecran ; si rien n'a lance le launcher, lancement
    de secours.
- feat(launch): `create-test-shortcut.ps1` pose un raccourci d'essai sur le
  bureau, ou echange le lancement a l'ouverture de session (`-Startup` :
  `ChapsPOS.lnk` renomme, jamais supprime), reversible (`-Restore`).

## [2.10.X]

### [2.10.0]

- **feat(incident): « Signaler une anomalie » est desormais FERME par defaut.**
  ⚠️ Changement de comportement : apres mise a jour, l'entree DISPARAIT du menu
  lateral tant que `[incident] enable=1` n'est pas pose dans config.ini. Le
  signalement zippe les journaux, l'etat des peripheriques, la version et le
  numero de caisse puis les televerse : c'est un canal de donnees, un parc doit
  choisir de l'ouvrir. Le refus est verifie aussi cote main (ipc.js), masquer
  une entree n'etant pas fermer un canal.

- feat(incident): le signalement joint un TROISIEME journal, `stack`, lu dans
  `C:\Retail\ANYCOMMERCE\logs\stack-*.log`. C'est souvent celui qui manque
  au support : quand WSL ne repart pas, le launcher n'a rien a raconter.
  `EL_STACK_LOG_DIR` pour outrepasser le chemin.

- feat(launch): anycommerce.bat journalise les redemarrages WSL et apiupdater
  dans `C:\Retail\ANYCOMMERCE\logs\stack-AAAAMMJJ.log`, rotation forfiles
  sur 14 jours. Leur sortie partait jusqu'ici dans une console qui se referme.

- feat: prise en charge du cas SCO dans anycommerce.bat (Thierry Lestideau).

- fix(launch): retablit `nul` dans anycommerce.bat. `$null` est du PowerShell ;
  en batch il ne jette rien et CREE un fichier nomme `$null` a chaque lancement.

- **fix(wpt): redemarrage de WPT enfin possible sous Linux.** WPT y est le
  service systemd `wyndpostools`, lance sous l'utilisateur systeme `wpt` : le
  launcher ne possede aucun process a tuer. Il emet desormais `end` sur la
  socket (plugin System -> SIGHUP + exit(2)), et `Restart=always` relance.
  Aucun privilege requis. Le succes se lit a la reconnexion, plafond 20 s.
  ⚠️ `end` et JAMAIS `restart` : ce dernier vaut `reboot -f` cote WPT.

- fix(wpt): `reloadWPT` ne resout plus quand ses deux branches echouent. Le BO
  recevait `END` sur un redemarrage qui n'avait pas eu lieu.

- ci: gates qualite et securite — `sonar` (sur la couverture REELLE : jest
  n'emettait pas de lcov, le scan tournait sur une couverture vide),
  `security:deps` (pnpm audit, bloquant sur tag), `security:secrets` (gitleaks,
  bloquant partout) et `security:electron` (electronegativity, informatif).

## [2.9.X]

### [2.9.3]

- ci(linux): les paquets Linux (.rpm, .deb, SHA256SUMS) sont publies sur
  Nexus `product/electron_linux/<version>/` a chaque tag de release, apres
  `smoke:linux`. Le dashboard les y lit pour provisionner les caisses Rocky.

- chore(sonar): notes A en securite et fiabilite (lot de corrections et
  modernisation de syntaxe : chainage optionnel, prefixe `node:`).

- fix(quit): WyndPOSTools survivait au launcher apres un dialogue d'erreur.

  Pour ecrire le store dans le journal, `dialog_err.js` remplacait les handles
  vivants par la chaine `'...'` — dans le store lui-meme, partage avec tout le
  processus principal — puis appelait `app.quit()`. `before-quit` faisait alors
  `killWPT` sur cette chaine, echouait en « child.once is not a function », et
  le catch avalait l'erreur. Le processus WPT n'etait donc jamais tue : le port
  9963 restait pris, et le demarrage suivant devait le force-killer via netstat.
  Le socket, mis a `null` au passage, n'etait pas ferme non plus.

  Une COPIE serialisable part desormais au journal, le store vivant n'est plus
  touche. La projection couvre aussi l'ecran client, ajoute bien apres cet
  assainissement manuel et jamais repris : c'est lui qui rendait le store
  non serialisable, donc l'etat illisible dans le journal au moment ou on en a
  le plus besoin.

### [2.9.2]

- fix(ssl): le certificat auto-signe de WPT accepte pour son seul hote.

  2.9.1 avait rendu `ignore-certificate-errors` a la caisse pour la depanner,
  mais ce drapeau desarme la validation TLS du processus ENTIER — POS distant
  compris. `helpers/trust_wpt_certificate.js` la remplace par une exception
  ciblee : seul l'hote declare dans `wpt.url` voit son certificat accepte,
  tout le reste reste verifie, et chaque refus est journalise.

  Le drapeau n'est pas rebloque pour autant : des sites servent aussi leur POS
  avec un certificat interne et en dependent aujourd'hui. Le rebloquer une
  fois le parc en >= 2.9.2 reste une ligne a ajouter dans
  `commandline_switches.js`.

- fix(devtools): la console de la page POS s'ouvre enfin.

  Ctrl+Shift+I n'ouvrait que les DevTools du conteneur React, ou le trafic de
  la page POS n'apparait pas : la <webview> a son propre webContents. Le
  support d'un magasin ne pouvait donc obtenir ni la console ni l'onglet
  reseau du POS, qui est ce qu'on demande en premier sur un incident.

  Trois defauts se combinaient : le raccourci envoyait un canal
  (`open_dev_tools`) absent a la fois de la liste blanche du preload et des
  ecouteurs du renderer ; dans `index.tsx`, `if (menu.password) … else if
  (view === "webview")` rendait la branche webview inatteignable des qu'un mot
  de passe etait configure, c'est-a-dire sur toute caisse de production ; et
  le retour du pinpad n'ouvrait que la fenetre conteneur.

  Tout passe desormais par le processus principal
  (`helpers/open_dev_tools.js`), qui atteint le guest directement. Une demande
  faite avant que la <webview> existe — elle n'est montee qu'une fois WPT
  connecte — est retenue puis servie a son attachement, au lieu d'expirer au
  bout de 5 s. En `debug=1`, les DevTools du POS s'ouvrent d'office, assez tot
  pour capturer le trafic de chargement.

### [2.9.1]

- fix(ssl): rétablit `ignore-certificate-errors` et fiabilise la sonde WPT au
  demarrage.

  Le durcissement de 2.8.2 avait ajoute ce drapeau a la liste des switches
  bloques sans rien poser en contrepartie. Or c'est lui qui permettait a
  Chromium d'accepter le certificat auto-signe de WyndPOSTools cote webview :
  la liaison POS <-> materiel etait coupee sur les caisses concernees.

  La sonde `axios.options()` d'`initialize.js` verifiait de son cote le
  certificat : quand un WPT tournait deja, elle echouait en
  `UNABLE_TO_VERIFY_LEAF_SIGNATURE` et le launcher force-killait un processus
  parfaitement sain. Elle utilise desormais un agent permissif.

- fix(screens): ordre stable des ecrans, l'ecran principal d'abord.

  `getAllDisplays()` ne garantit aucun ordre : sur une caisse Dell avec ecran
  externe, il dependait de l'instant du branchement. « Ecran 0 » designait
  donc la dalle un jour et l'ecran externe le lendemain, a configuration
  identique — le POS partait sur le petit ecran, et l'afficheur client
  subissait le symptome miroir. Aucune migration de configuration necessaire.

- feat(diag): panneau de diagnostic remanie et type.

### [2.9.0]

- perf(build): l'application packagee perd 40 % de son poids.

  Le renderer est bundle par Vite depuis le passage a Vite : antd, React,
  redux et les jeux d'icones etaient donc embarques DEUX fois — une fois
  bundles, une fois en node_modules brut. L'asar pesait 160 Mo, dont ~140 que
  le process main ne require jamais. S'y ajoutaient 13 Mo de sourcemaps et la
  cinquantaine de locales de Chromium.

  Mesure sur un portable Windows reel : `.exe` 100 -> 85 Mo, dossier extrait
  dans `%TEMP%` 540 -> 356 Mo, app.asar 160 -> 25 Mo. C'est autant de
  decompression en moins au premier lancement, qui est le point de douleur sur
  les caisses a vieux processeur.

- perf(loader): le bundle du loader passe de 1946 a 157 Ko, et n'est plus
  charge deux fois.

  `react-antd-cssvars` faisait un `require('antd')` nu en CommonJS : Vite ne
  pouvait rien tree-shaker et embarquait antd en entier — avec `moment`, un
  date-picker et un carrousel — dans un ecran qui affiche trois composants.
  antd est retire du loader ; le container le garde.

  Par ailleurs `assets/index.html` referencait deja le bundle et les preloads
  le reinjectaient sur DOMContentLoaded : 1,9 Mo de JS etaient parses et
  executes DEUX fois a chaque demarrage, cote container comme cote loader.
  Reliquat de l'epoque webpack/dev-server.

- fix(loader): la progression ne ment plus, et les erreurs s'affichent enfin.

  Trois defauts de fond. Le composant rendait depuis un `useRef` : trois
  handlers sur cinq ne declenchaient aucun rendu, donc la barre de
  telechargement d'une mise a jour ne bougeait jamais. Le canal `error` etait
  whitelaste dans le preload mais AUCUN emetteur ne l'utilisait — le handler
  React etait du code mort, et toute erreur de bootstrap passait par une
  dialog Windows en anglais a bouton unique qui tuait l'application. Enfin le
  total etait code en dur a 10 alors que le nombre d'etapes depend de la
  config : la barre plafonnait a 90 % puis sautait.

  Desormais : reducteur pur teste, plan calcule depuis la config reelle, et
  ecran d'echec DANS le loader avec Reessayer / Voir les journaux / Quitter.
  Un WPT muet au boot ne laisse plus la caisse morte.

- fix(wpt): connexion HTTPS reparee sur Electron 42.

  Node >= 22 — donc Electron 42, qui embarque Node 24 — expose un `WebSocket`
  GLOBAL, celui d'undici, et engine.io-client le prefere au module `ws`. Or
  undici n'accepte AUCUNE option TLS : le `rejectUnauthorized: false` deja
  present etait ignore, et tout WPT en HTTPS a certificat auto-signe echouait
  en « websocket error » puis timeout. `forceNode: true` ramene le chemin
  `ws`. Regression apportee par la montee en Electron 42.

  Le launcher ecoute aussi `infos.error` / `plugins.error` / `version.error`,
  pour remonter le refus de WPT au lieu d'attendre l'expiration du delai.

- feat(pkg): paquets Linux `.deb` et `.rpm`, valides sur Rocky Linux 10.2.

  `libXScrnSaver` est retire : zero occurrence dans le binaire et les .so
  livrees, et il n'existe QUE dans EPEL sur Rocky 10 — il imposait un depot
  tiers pour rien. `alsa-lib` et `mesa-libgbm` sont ajoutes : le binaire les
  charge reellement, mais fpm desactive la generation automatique des
  `Requires` et la liste ecrite a la main ne les couvrait pas.

  Installation verifiee avec `dnf --disablerepo=epel` : un seul paquet, aucune
  dependance tierce.

- feat(ui): pinpad tactile, liaison centrale visible, signalement d'anomalie.

  Le pinpad ne permettait aucune correction (le « C » effacait tout et
  verrouillait les touches des la longueur atteinte), ignorait le clavier
  physique de la caisse, et offrait des cibles de ~40 px la ou le tactile en
  demande 56. Grille 4x3 avec retour arriere, touches de 72 px, clavier
  accepte, libelles en francais.

  Le panneau lateral affiche l'etat de la liaison avec le dashboard central —
  le heartbeat existait deja dans le poll screen-session, il n'etait jamais
  remonte a l'ecran. Et un caissier peut signaler une anomalie : le launcher y
  joint journaux, etat des peripheriques et version, via la meme chaine
  d'upload que les traces.

- ci: garde-fous qualite et builds a la demande.

  Nouveau stage `quality` (eslint + 206 tests), bloquant sur `develop` et sur
  les tags. Job `smoke:linux` qui installe le `.deb` produit et LANCE le
  binaire sous xvfb : electron-builder omet silencieusement des transitives de
  l'arbre pnpm, et le symptome n'apparait qu'au lancement du paquet — trois
  plantages en production avaient deja ete decouverts ainsi.

  Les builds Windows et Linux deviennent declenchables a la main sur
  n'importe quelle branche. Toute la chaine passe sur Node 24, celui
  qu'embarque reellement Electron 42.

## [2.8.X]

### [2.8.8]

- feat(trace): mode crise — capture des CORPS de trames WebSocket, opt-in.

  La 2.8.7 ne retenait que le cycle de vie et des compteurs, en partant du
  principe que les charges utiles etaient du bruit. C'est faux dans le cas qui
  compte : quand c'est le CONTENU d'un message qui fait planter la caisse
  (champ vide, valeur nulle, format inattendu), un compteur ne montre rien.

  `capture_ws_frames=1` enregistre donc les trames elles-memes, tronquees a
  2 Ko, avec leur sens (`in`/`out`) et leur nom d'event socket.io.

  Trois garde-fous, parce que c'est le poste de volume le plus lourd de la
  trace et qu'il porte des donnees metier :
  - OFF par defaut ;
  - plafond SEPARE de 2000 trames par chunk, pour que le flot de trames ne
    chasse pas du buffer le cycle de vie et les compteurs, qu'on regarde en
    premier ;
  - activable a distance, mais un ordre BO porte une echeance obligatoire :
    une activation de crise s'eteint d'elle-meme, et `allow_remote=0` la
    verrouille comme le reste.

  L'activation est journalisee en warn cote launcher, pour qu'une caisse en
  capture de contenu ne passe pas inapercue dans les logs.

### [2.8.7]

- feat(trace): capture les WebSockets, actives par defaut avec `capture_net`.

  Les WS n'utilisent PAS la famille d'events CDP des requetes HTTP : ni
  `requestWillBeSent` ni `responseReceived` ne les voient. Tout le trafic temps
  reel du POS (socket.io, relais central) etait donc absent de la trace, alors
  que c'est souvent lui qui explique une caisse figee — on n'y voyait que du
  XHR/fetch. Le repli `webRequest` ne sauvait rien : il est musele des que le
  CDP est attache, et ne verrait de toute facon que la poignee de main.

  Sont enregistres le CYCLE DE VIE (`created`, `open` avec statut, `closed`
  avec code et duree, `error`) et des COMPTEURS — jamais les charges utiles.
  Une socket bavarde emet des centaines de trames par minute : les conserver
  ferait exploser le volume du chunk, et les trames transportent des donnees
  metier.

  Des trames socket.io on extrait le seul NOM de l'event (`42["nom",…]`), d'ou
  un decompte par flux : savoir que `priceUpdate` a defile 340 fois pendant que
  `cartSync` n'est jamais passe est exactement ce qui identifie un blocage, et
  un nom d'event n'est pas une donnee personnelle.

  Une socket de caisse restant ouverte des heures, ses compteurs sont releves
  A CHAQUE FERMETURE DE CHUNK puis remis a zero : sans ca, son activite
  n'apparaitrait qu'a la deconnexion, donc souvent jamais. Chaque chunk porte
  ainsi SON trafic, et une chute devient visible sur la frise du dashboard.

### [2.8.6]

- fix(trace): le dashboard affichait « 0 ms » sur toutes les traces. L'uploader
  envoyait un `durationMs` code en dur a 0 et un `stoppedAt` egal a l'heure
  d'UPLOAD, alors que les bornes reelles du chunk etaient deja ecrites dans son
  `meta.json` a la fermeture. L'uploader relit ce meta et transmet `startedAt`,
  `stoppedAt` et `durationMs` reels au `/complete`.
- feat(trace): ajoute `sessionId` et `seq` aux metadonnees de chunk.

  Un chunk est une unite de TRANSPORT, dimensionnee pour resister aux coupures
  reseau — pas une unite de lecture. Sur une vacation de 8 h en chunks de 5 min,
  le dashboard affichait une centaine de lignes pour une seule journee de
  caisse, sans moyen de savoir lesquelles appartenaient a la meme session.

  `sessionId` identifie le RUN de launcher : tous les chunks d'un meme
  demarrage le partagent, ce qui permet de les regrouper et d'afficher une
  plage « de … a … ». `seq` donne l'ordre, et rend surtout les TROUS visibles
  (chunk perdu, plafond de spool atteint) : sans lui, un replay ampute
  passerait inapercu.

  Chaque chunk commençant deja par `Meta` + `FullSnapshot`, le dashboard peut
  les concatener dans l'ordre `seq` pour rejouer une session entiere en continu.

### [2.8.5]

- fix(pkg): ajoute `fs.realpath` et `inflight`, deux dependances de `glob@7`
  qu'electron-builder omettait du bundle — le launcher packagé mourait au
  demarrage sur `Cannot find module 'fs.realpath'` (chaine ipc.js ->
  initialize.js -> create_http.js -> glob). Meme mecanique que les 8
  dependances transitives ajoutees a la main en juin (dont `path-is-absolute`,
  deja une dep de glob@7) : le paquet est bien installe, mais l'arbre calcule
  par electron-builder ne le retient pas.
- test(pkg): `scripts/smoke_packaged.sh` (`pnpm smoke:packaged`) — construit
  l'app packagée pour la plateforme hote, LA LANCE reellement, et echoue en
  nommant le module manquant.

  Ces omissions ne sont visibles NI par `pnpm test`, NI par `pnpm dist`, NI par
  le build lui-meme : uniquement au lancement du binaire. Trois plantages en
  production ont ete decouverts ainsi coup sur coup (string-width, strip-ansi,
  fs.realpath), chacun coutant un aller-retour jusqu'a une caisse. Le bug
  n'etant pas lie a Windows mais a l'arbre de dependances, un build macOS ou
  Linux lance en local le reproduit a l'identique — d'ou ce script, a passer
  avant chaque tag.

  Un balayage statique complementaire du bundle confirme qu'aucun `require` sur
  un chemin execute ne reste non resolu.

### [2.8.4]

- fix(pkg): supprime `yargs`, et avec lui la cause des plantages au demarrage
  du build Windows. Le correctif 2.8.3 (copie des modules via
  `extraResources`) etait une rustine structurellement incomplete : un module
  pose HORS de l'asar ne voit pas le `node_modules` qui est DEDANS, donc
  `string-width` chargeait bien depuis `resources/node_modules/` mais ne
  trouvait plus `strip-ansi`, reste dans l'asar. Il aurait fallu y recopier
  toute la cloture transitive (`strip-ansi`, `ansi-regex`, `color-convert`,
  `color-name`…), avec un maillon oublie a chaque tentative.

  `yargs` ne servait qu'a lire trois options (`--config_path`, `--screen`,
  `--url`). `helpers/parse_argv.js` les lit desormais, et tout le sous-arbre
  (`cliui`, `string-width`, `wrap-ansi`, `strip-ansi`, `emoji-regex`,
  `is-fullwidth-code-point`, `ansi-styles`) sort du bundle — verifie sur un
  build reel : aucun de ces paquets n'est plus dans l'app.asar. Le
  contournement `extraResources` est retire (`./assets/**`, qui porte le
  bundle rrweb de la trace, est conserve).

  Au passage, le launcher ne depend plus d'une *release candidate* de 2021
  (`yargs@17.0.0-candidate.13`).

  Le parseur accepte les memes formes que yargs ici (`--opt=val`, `--opt val`,
  alias courts) et laisse passer les switches Chromium sans les consommer —
  16 tests couvrent les chemins Windows `C:\`, les URL contenant des `=`, et
  les pieges `--urls` / `--screenshot` qui ne doivent pas etre confondus avec
  `--url` / `--screen`.

### [2.8.3]

- fix(pkg): le build Windows plantait au demarrage sur
  `Cannot find module 'string-width'`, des la ligne 8 de index.js (require de
  yargs). Cinq modules etaient absents de l'app.asar : `string-width`,
  `wrap-ansi`, et leurs sous-deps `emoji-regex`, `is-fullwidth-code-point`,
  `ansi-styles`.

  Cause : `@isaacs/cliui` (tire par glob) declare des ALIAS npm
  (`string-width-cjs: npm:string-width@^4.2.0`). `string-width@4.2.3` existe
  donc a deux chemins — `node_modules/string-width` et
  `node_modules/string-width-cjs`, dont le package.json porte le meme nom et la
  meme version. electron-builder indexe par nom@version, trouve deux chemins
  pour une meme cle, et l'annonce avant d'omettre le paquet :

      unresolved duplicate dependency references  ["string-width@4.2.3", …]
      cannot find path for dependency             ["string-width@4.2.3", …]

  Ce n'est ni pnpm ni les `overrides` : verifie en les retirant (aucun effet),
  et en passant `shamefully-hoist=false` (aucun effet non plus). Declarer les
  paquets en `dependencies` ne change rien, et les globs `node_modules/**` dans
  `build.files` sont ignores — electron-builder gere node_modules par son arbre
  calcule, les patterns ne peuvent qu'exclure.

  Correctif : les cinq modules sont copies via `extraResources` dans
  `resources/node_modules/`. Node, en resolvant depuis l'interieur de l'asar,
  remonte l'arborescence et les y trouve. Verifie sur un build reel :
  `require.resolve('string-width', {paths: ['<app.asar>/src/main']})` renvoie
  desormais `resources/node_modules/string-width/index.js`.

  ATTENTION : `extraResources` contenait deja `./assets/**` (dont le bundle
  rrweb de la trace). Les entrees sont AJOUTEES, jamais substituees — ecraser
  cette liste casserait le recorder en production.

### [2.8.2]

- fix(security): le scaffold de production livrait
  `[commandline] ignore-certificate-errors=true`, qui desactive la validation
  des certificats TLS pour tout le process Electron — POS compris. N'importe
  quel proxy ou reseau magasin hostile pouvait intercepter le trafic de la
  caisse sans que rien ne le signale. La section est retiree du scaffold, et un
  nouveau helper `commandline_switches.js` ferme les deux chemins de retour :
  `removeUnsafeSwitches` retire `ignore-certificate-errors` /
  `ignore-ssl-errors` s'ils arrivent par la ligne de commande (variantes de
  prefixe et de casse tolerees), `applyConfiguredSwitches` les refuse s'ils
  reviennent par un `config.ini` d'un ancien deploiement.
- refactor(screen): la resolution du chemin de l'`appsettings.json` passe dans
  `helpers/screen_config_path.js`, testable sans demarrer Electron. Corrige au
  passage un cas concret : un `EL_SCREEN_APPSETTINGS_PATH` en chemin Windows
  herite d'une config de caisse Windows etait pris au mot sur Linux, ou il ne
  peut pas exister — screen-session restait desactive sans raison lisible.
  L'override n'est retenu que s'il est plausible sur la plateforme courante.

### [2.8.1]

Trois defauts trouves en faisant tourner la trace sur un vrai POS (staging
OctiPOS), invisibles en test unitaire.

- fix(trace): la capture reseau n'attrapait RIEN. `startCapture` attachait le
  CDP au webContents disponible a cet instant — la container — alors qu'en
  `view=webview` la webview POS est montee ~2 s plus tard et porte tout le
  trafic. Le recorder, lui, se re-installait bien sur la bonne cible. Et comme
  container et webview partagent la session, le repli `webRequest` etait
  musele par la garde anti-doublon de `net_capture` : ni CDP ni fallback.
  L'attache suit desormais la cible du recorder (callback `onTarget`), qui est
  le seul point connaissant le webContents effectif — y compris apres un reload
  du POS. Mesure avant/apres sur le meme POS : 0 puis 67 requetes captees.
- fix(trace): une seule URL `data:image/svg+xml` emise par react-dom pesait
  12,6 Ko dans `network.json`, soit plus de la moitie du chunk compresse. Les
  schemas qui ne traversent pas le reseau (`data:`, `blob:`, `javascript:`,
  `about:`) sont ecartes, et les URL sont bornees a 512 o. `network.json` passe
  de 12,6 Ko pour 1 entree a 14,7 Ko pour 67.
- fix(trace): `redux.json` etait un tableau nu alors que `session_recorder`
  ecrit `{initial, events, diag}` — le lecteur du dashboard aurait casse sur
  les traces continues, malgre le commentaire affirmant le contraire. Meme
  enveloppe des deux cotes desormais (`initial` reste vide sur une trace
  continue).
- Le log `capture démarrée` porte l'id du webContents cible, pour distinguer
  d'un coup d'oeil l'install container de l'install webview.

Debit mesure sur ce POS, pause d'inactivite desactivee : ~95 Ko/min
(1017 events rrweb + 46 actions Redux -> 64 Ko zippes sur 40 s).

### [2.8.0]

- feat(trace): trace continue de la caisse — rrweb (rejouer l'ecran, taps
  compris), metadonnees reseau et actions Redux, decoupee en chunks
  independamment rejouables et uploadee au fil de l'eau vers le dashboard.
  Repond au besoin « la caisse a eu un souci et on ne sait pas ce qui a ete
  fait » : la trace existe AVANT qu'on sache qu'on en a besoin, contrairement
  au `session_recorder` qui doit etre declenche depuis le BO pendant
  l'incident.

  - Decoupage pilote depuis le main (`stop → take → start`) et non par
    `checkoutEveryNms` : le shim du bundle rrweb vendore fait `record.bind()`,
    ce qui perd `takeFullSnapshot`. Chaque chunk commence donc par un snapshot
    complet par construction et se rejoue seul.
  - Pause sur inactivite (`idle_pause_seconds`, defaut 60 s) : premier levier
    de volume. La reprise reemet un snapshot complet, donc aucune perte de
    fidelite (contrairement a un filtrage d'events, qui laisserait le DOM du
    replay divergent).
  - Reglages ecrans tactiles : `mousemove_ms` (defaut 150) gouverne aussi les
    `touchmove` ; `mouseInteraction` jamais echantillonne (les taps sont le
    signal le plus utile). `slimDOMOptions: all`, `inlineImages: false`,
    `collectFonts: false`, `recordCanvas: false`.
  - Compression au niveau du chunk (ZIP DEFLATE) et non `packFn` event par
    event : meilleur ratio, et le ZIP ne peut pas recompresser du base64 deja
    deflate.
  - Spool disque (`<userData>/logs/trace/`) avec plafond FIFO
    (`spool_max_mb`, defaut 500) : c'est le tampon de panne reseau. Les chunks
    les plus anciens sont jetes en premier, mais JAMAIS le plus recent — un
    plafond mal regle ne doit pas laisser la caisse sans rien a diagnostiquer.
  - Chunk en cours ecrit en NDJSON au fil de l'eau (drain 2 s) : un crash ne
    coute que le dernier drain, et le partiel est finalise puis uploade au
    demarrage suivant.
  - Upload FIFO avec backoff (1→60 s) reutilisant la chaine existante
    `presign → PUT → complete`. Le ZIP part en direct vers le stockage objet,
    donc aucun egress central. Aucun changement d'API requis cote dashboard
    (le `kind: "continuous"` est porte par `meta`).
  - Activation a trois niveaux, precedence `EL_TRACE*` > ordre BO >
    `config.ini [trace]`. Garde-fous non contournables a distance :
    `allow_remote=0` verrouille la caisse, les reglages de masquage ne viennent
    jamais du distant, et un ordre BO DOIT porter un `until` (une activation
    oubliee s'eteint d'elle-meme).
- fix(screen): le poll `/pending` n'est plus coupe court pendant une session
  ecran active. Le heartbeat et les ordres pousses par le BO (tunnel WPT,
  trace) restaient geles toute la duree d'une visu ; le garde-fou de session
  est desormais applique juste avant le traitement de la session elle-meme.

## [2.7.X]

### [2.7.1]

- feat(screen): le chemin de l'`appsettings.json` du service RetailScheduler est
  désormais résolu selon l'OS (Windows `C:\Retail\…`, Linux
  `/opt/retail-scheduler/appsettings.json`) au lieu d'être codé en dur Windows.
  Débloque la prise en main à distance sur Debian sans
  `EL_SCREEN_APPSETTINGS_PATH` explicite.

### [2.7.0]

- feat(log): capture des logs JS du SCO/POS vers `logs/app/` via les capacités
  natives Electron (remplace le logserver HTTP NW.js). Sink unique
  (`handle_sco_log.js`) : persistance fichier opt-in `log.persist_app` + relais
  central inchangé. Trois sources opt-in (off par défaut) : `capture_errors`
  (erreurs non catchées), `capture_console` (error/warn), `capture_network`
  (échecs réseau via CDP). Fonctionne en `view=webview` ET `view=iframe`
  (détection frame POS + injection `webFrameMain`). `net_capture` passé en
  multi-abonnés pour coexister avec la visu BO. Fix signature `console-message`
  Electron 42.

## [2.6.X]

### [2.6.16]

- fix(central): re-arm du retry d'enrôlement après `register.error` (typo
  `central` → `centralState`) — la caisse restait orange jusqu'à un restart WPT.

### [2.6.15]

- fix(rec): shim Redux INLINE dans le preload (plus de readFileSync, qui ratait
  en packagé asar = cause du tap absent, installed:false). + statut preload
  expose via contextBridge (__elReduxPreloadStatus) lu dans le diag redux.json.

### [2.6.14]

- chore(rec): diagnostic Redux embarqué dans redux.json (champ diag: installed,
  composeType, stores, bufLen, href) pour debug sans console DevTools.

### [2.6.13]

- fix(rec): retire l'extension REDUX_DEVTOOLS de l'install debug. Cassée dans ce
  contexte Electron (prepareInjection.js → `sendMessage` undefined) et en conflit
  avec notre tap Redux (elle écrasait/n'installait pas proprement
  `__REDUX_DEVTOOLS_EXTENSION_COMPOSE__`). Le mode debug se comporte désormais
  comme la prod côté Redux → notre shim est seul à fournir le hook. React
  DevTools conservé.

### [2.6.12]

- fix(rec): le tap Redux ne s'installait jamais sur la caisse (`__elReduxInstalled`
  undefined). Cause : le shim était injecté via un `<script>` DOM inline, refusé
  par la CSP de la page POS (script-src sans unsafe-inline) — violation CSP non
  catchable. On l'exécute désormais dans le main world via
  `webFrame.executeJavaScript` (non soumis à la CSP), avec résolution de chemin
  robuste (fallback `process.resourcesPath`) et logs `[el-redux-tap]`.

### [2.6.11]

- feat(rec): capture du state Redux dans le bundle de trace. Au démarrage de
  l'enregistrement, un snapshot de `window.__elReduxState` (baseline) est lu en
  best-effort et stocké dans `reduxInitial`. À chaque tick du drain, le buffer
  `window.__elRedux` (actions/diffs) est vidé et accumulé dans `redux`. À
  l'arrêt, `redux.json` est écrit dans le zip avec la structure
  `{ initial, events }`. Garde-fou : auto-stop si `redux.length > 20000`
  (cohérent avec le cap rrweb existant).

### [2.6.10]

- fix(rec): le recorder ne renvoyait jamais de `recorder-status` (ni recording,
  ni uploading, ni ready) et n'uploadait rien. Cause : le callback `onStatus`
  appelait `sendNet`, un `const` scopé au bloc `if (!activeSession.netStarted)`,
  invisible depuis le closure `ws.on('message')` → `ReferenceError` avalé par le
  try/catch à chaque changement d'état. `onStatus` envoie désormais directement
  sur `activeSession.ws`. (Bug introduit en 2.6.9.)

### [2.6.9]

- feat(rec): session recorder (rrweb) controllable from the BO over the
  screen-session WS. New control messages: `recorder-start` (resolves the POS
  webContents and starts rrweb capture) and `recorder-stop` (stops and uploads).
  Net events are buffered into the recorder via `sessionRecorder.addNet()`.
  Re-injection on POS page reload via `did-finish-load` on the webview wc
  (bound once in the late-mount setTimeout). Auto-stop with upload triggered
  in `stopSession()` before session teardown. Status callbacks forwarded to BO
  as `recorder-status` messages over the same WS.

### [2.6.8]

- fix(net): plus de doublons dans le panneau Réseau du BO. CDP (détail complet,
  scopé au webContents) et le fallback webRequest (métadonnées, scopé à la
  SESSION entière) tournaient en parallèle : quand le CDP d'une webview échoue,
  le fallback s'attachait sur la session partagée et re-captait tout le trafic
  déjà capté en détail → 1 ligne pleine (CDP) + 1 ligne quasi vide (webRequest)
  par requête, non fusionnables (id CDP string ≠ id webRequest entier). On
  musele desormais le webRequest sur toute session deja couverte par un CDP
  (garde au moment de l'event pour gerer l'ordre d'attache).

### [2.6.7]

- fix(egress): ne plus lancer la boucle de capture JPEG (10 fps) quand WebRTC
  est actif. Elle relayait les frames a travers Railway EN PARALLELE du flux
  WebRTC (P2P/TURN) -> double flux + egress Railway massif (~0.5 Mo/s/session,
  ~55 Go/15j observe). JPEG = fallback uniquement quand WebRTC off.

### [2.6.6]

- fix(launch): anycommerce.bat — `cd` vers local-stack-maintenance remonté avant
  le 1er appel `control_center.ps1 -restart wsl` (sinon chemin relatif KO →
  "L'argument control_center.ps1 n'existe pas"). `> null` → `> nul`.

### [2.6.5]

- fix(screen): "Object has been destroyed" looping on close — the overlay-bounds
  refresher (setInterval 1.5s) accessed w.webContents after the window was
  destroyed without going through stopSession; the .catch() didn't cover the
  synchronous throw. Now guards isDestroyed() and self-clears.

### [2.6.4]

- net capture: also emit statusText, mimeType, response size and request
  duration (ms) from CDP timings → richer detail + HAR export in the BO

### [2.6.3]

- net capture: switch to CDP (webContents.debugger + Network domain) to capture
  request/response headers and bodies for XHR/Fetch calls (bodies capped 32 KB,
  binary skipped), with webRequest fallback (metadata-only) when the debugger
  cannot attach → no regression on the request list
- BO Réseau panel: expandable rows showing sent/received headers and bodies

## [1.19.X]

### [1.19.0]

- add self.close nodeIPC command
- add container.state socket request

## [1.18.X]

### [1.18.1]

- fix wpt/restart undefined version
- fix register status update on wpt kill
- add register retry

### [1.18.0]

- change config request
- add config and logs paths to central register

## [1.17.X]

### [1.17.3]

- fix plugin state when reload
- fix plugin state with wpt disconnection
- add customization of plugin state

### [1.17.2]

- fix plugin status
- add more icons

### [1.17.1]

- fix plugin status
- add more icons

### [1.17.0]

- add display plugin
- add logs path on central register

## [1.16.X]

### [1.16.0]

- add clear cache on start parameter

## [1.15.X]

### [1.15.0]

- enable .exe for wpt

## [1.14.X]

### [1.14.2]

- fix loader message (wpt creation)
- add wpt to register if wpt.path is set
- add REDUX_DEV_TOOLS (available on debug mode)
- rework and fix on central request routes

### [1.14.1]

- add EL_DISABLE_HDA(=1) to disable hardware acceleration

### [1.14.0]

- remove ipc to socketio client

## [1.13.X]

### [1.13.4]

- fix validation conflict when value is false

### [1.13.3]

- fix tray icon path access when packaged
- fix node ipc no connecting to api updater

### [1.13.2]

- add node-ipc log
- wait wpt connect if enable to diplay iframe/webview(app)
- config validation: check wait on ipc conflict with detached or shell

### [1.13.1]

- change node-ipc to a safe fork
- change git hub publish CI

### [1.13.0]

- add ipc communication with api updater
- remove pinpad popup  when clicking on wpt icon to return in the main page
- enable env variable in config

## [1.12.X]

### [1.12.0]

- add pin code for wpt icon conf -> wpt.password
- add ctrl+shift+R to reload + clear cache
- on reload the http server will not be restart (destroy and created) -> no conf.http will be take into account
- on reload the wpt server will not be restart (destroy and created) -> no conf.wpt will be take into account
- fix log message (only single parameters now)

## [1.11.X]

### [1.11.5]

- add timeout in http close on reload

### [1.11.4]

- temporary remove http close on reload

### [1.11.3]

- fix wpt central communication (wpt > 1.22.6)

### [1.11.2]

- fix err code
- fix loader
- fix wpt connection (front menu)

### [1.11.1]

- fix err code
- loader progress
- add title instead of name

### [1.11.0]

- add solid border option
- add menu button size and position parameters (menu.button_size && menu.button_position)
- add color to menu button on debug mode
- add ctrl + m to show menu
- change frameless to frame
- fix frame parameter not correctly converted in boolean

### [1.10.2]

- add debug mode
- fix loader for init reload, update

### [1.10.1]

- fix antd items Menu

### [1.10.0]

- upgrade node to 16.16.0
- upgrade electron to 21.0.1
- upgrade react, antd
- upgrade fastify
- add ci workflow on develop push
- fix ci issue with nodejs and electron conflict version

## [1.9.X]

### [1.9.2]

- maximize app if not frameless

### [1.9.1]

### [1.9.0]

- fix default config keep_listener
- add fullscreen params
- add kiosk params
- add frameless params

## [1.8.X]

### [1.8.1]

- add commandline log

### [1.8.0]

- add default config generation
- add wpt timeout parameters (see: README)

## [1.7.X]

### [1.7.1]

- fix clear-cache: webframe undefined
- fix anycommerce icon
- fix windows icon

### [1.7.0]

- change default log menu and windows icons
- add logo customization
- add check central plugin
- add clear cache on reload
- re add delay to close the app on emergency
- rework central.message (update, notification, config.get, config.set, config.wpt.set, reload)
- fix multiple central.register
- fix socket leak memory on wpt reload

## [1.6.X]

### [1.6.11]

- add portable version

### [1.6.10]

- prevent wpt to be killed before sending message (emergency)
- remove delay to close the app on emergency

### [1.6.9]

- fix reload notification request
- add focus on iframe
- add delay to close the app on emergency (case where wpt process has been created by electron launcher)

### [1.6.8]

- add allowPrerelease params into update

### [1.6.7]

- re-fix emergency not sending close crashdrawer on WPT
- change log format and add console for front page

### [1.6.6]

- fix emergency not sending close crashdrawer on WPT

### [1.6.5]

- add publish in config

### [1.6.4]

- add 32 bits version (CI)

### [1.6.0]

- change log and add daily rotation

## [1.5.X]

### [1.5.7]

- fix wpt.cwd can be undefined (config validation)

### [1.5.6]

- fix remove auto add index.html on front part. ( only add if path is a file ) \[regression\]
- close menu if password modal is opened

### [1.5.5]

- add EL_CONFIG_PATH to set the config path
- add more wpt options

### [1.5.4]

- fix wpt process shutting down on Windows. ( add wpt.keep_listeners = 1 in config.init)

### [1.5.3]

- remove auto add index.html on front part. ( only add if path is a file )

### [1.5.2]

- fix plugins
- reload do not close dev tools if opened (Ctrl + shift + I)

### [1.5.1]

- remove strict keys on config
- enhance error on config
- fix remove wpt.path with wait on ipc set to false
- auto remove wait on ipc with .bat file

### [1.5.0]

- add central register
- add central request (update, notification, reload)
- add send log to central
- remove config.socket

## [1.4.X]

### [1.4.2]

- fix href url proxy

### [1.4.1]

- add proxy with local server

### [1.4.0]

- add proxy config
- add command line config
- nsis install per machine

## [1.3.X]

### [1.3.10]

- catch errors of embedded app in iframe and log it in app.log

### [1.3.9]

- add wpt.wait_on_ipc in config  ( disable it for old wpt version )
- fix missing non required property in config.ini to crash the app

### [1.3.8]

- disable start after install (nsis)
- failed auto update on launch will not block the app
- add container focus on show
- work more clear logs (when error)
- add app log (see: README)
- add Config description
