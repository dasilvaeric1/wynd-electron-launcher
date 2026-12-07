import React from "react";
import ReactDOM from "react-dom/client";
import { Provider } from "react-redux";

import { Modal, notification } from "antd";

import axios from "axios";

import { Button, Theme, TThemeColorTypes } from "react-antd-cssvars";

import { ICustomWindow } from "../helpers/interface";
import computeTheme from "../helpers/compute_theme";
import { generateDates } from "./helpers/generate";

import { store } from "./store";

import App from "./App";

import {
  setConfigAction,
  setWPTInfosAction,
  setScreensAction,
  setWPTPluginsAction,
  TNextAction,
  wptConnectAction,
  iFrameReadyAction,
  iFrameDisplayAction,
  setAskAction,
  openPinpadAction,
  setAppInfos,
  setReportEnvInfo,
  setToken,
  setReportDates,
  setLoader,
  setToggleMenu,
  wptPluginsStateAction,
  wptPluginsStateUpdateAction,
  setDiagnosticAction,
  setDiagnosticErrorAction,
} from "./store/actions";

import Plugins from "./components/Plugins";
import {
  IAppInfo,
  IEnvInfo,
  IRootState,
  TPluginStatus,
  TWPTPluginState,
} from "./interface";

import "./styles/index.less";
import { setReportMaLineSizeAction } from "./store/actions/report";

const { info, confirm } = Modal;

declare let window: ICustomWindow;

window.store = store;
window.theme = new Theme<TThemeColorTypes>(undefined, computeTheme(store));
window.theme.set("primary-color", window.theme.get("menu-background"), true);

// Diagnostics "Périphériques" : events dont on stocke la réponse brute (ou
// l'échec) dans le slice diagnostics, pour le dashboard.
//
// Au niveau module, et pas dans le handler de réponse : le handler d'ERREUR
// ci-dessous s'en sert aussi, et une requête qui échoue doit alimenter le
// dashboard au même titre qu'une requête qui aboutit.
const DIAGNOSTIC_EVENTS = new Set([
  "fastprinter.defaultprinterdata",
  "fastprinter.printers",
  "fastprinter.printerdata",
  "universalterminal.plugin",
  "universalterminal.isinitialized",
  "lights.devices",
  "lights.test",
]);

window.electronAPI.on("request_wpt.error", (action: string, err: any) => {
  store.dispatch(setAskAction(false));
  // Un échec sur une requête de diagnostic est une DONNÉE, pas seulement une
  // notification : sans ça le dashboard conservait la dernière réponse valide.
  if (DIAGNOSTIC_EVENTS.has(action)) {
    store.dispatch(setDiagnosticErrorAction(action, err));
  }
  // Pas de notif pour les erreurs génériques sans info actionnable (ex. WPT non
  // connecté → message par défaut "Something went INVALID") : c'était du bruit
  // qui s'empilait en haut à droite.
  const code = err?.code;
  if (
    !code ||
    code === "Something went INVALID" ||
    err?.message === "Something went INVALID"
  ) {
    return;
  }
  notification.open({
    message: code,
    type: "error",
    description: err.message,
    duration: 3,
  });
});

window.electronAPI.on("app_infos", (appInfos: IAppInfo) => {
  store.dispatch(setAppInfos(appInfos));
});

window.electronAPI.on("container.request", (action: string) => {
  if (action === "get.state") {
    const state = store.getState();
    // L'etat complet partait sur la console de la page. Il est de toute facon
    // transmis juste apres sur le canal IPC : la trace n'a besoin que de
    // l'action.
    window.log.debug(`[WINDOW CONTAINER] ${action}`);
    window.electronAPI.send("container.response", action, state);
  }
});

// Singleton de la modale "Activate plugins" : le déclencheur (ask=true) est
// rejoué en boucle par le poll/reconnexion WPT → sans garde, des dizaines de
// modales s'empilent tant qu'on reste sur le panneau. On n'en autorise qu'UNE
// ouverte à la fois (et ask=false dès l'ouverture).
let pluginsModal: { destroy: () => void } | null = null;

window.electronAPI.on("request_wpt.done", (action: string, data: any) => {
  const state = store.getState();

  switch (action) {
    case "plugins":
      store.dispatch(setWPTPluginsAction(data));
      if (state.wpt.ask && !pluginsModal) {
        store.dispatch(setAskAction(false));
        pluginsModal = info({
          className: "modal-plugins",
          title: "Activate plugins",
          icon: null,
          autoFocusButton: null,
          centered: true,
          content: <Plugins plugins={data} />,
          onOk: () => {
            pluginsModal?.destroy();
            pluginsModal = null;
          },
        });
      }
      break;
    case "infos":
      store.dispatch(setWPTInfosAction(data));
      break;
    case "fastprinter.defaultprinterdata":
      store.dispatch(setReportMaLineSizeAction(data.maxlinesize));
      break;
    default:
      break;
  }

  if (DIAGNOSTIC_EVENTS.has(action)) {
    store.dispatch(setDiagnosticAction(action, data));
  }
  if (state.wpt.ask) {
    store.dispatch(setAskAction(false));
  }
});

window.electronAPI.on("conf", (conf: any) => {
  if (conf?.log?.renderer) {
    window.log.setLevel(conf.log.renderer);
  }

  store.dispatch(setConfigAction(conf));

  if (conf.theme) {
    for (const themeKey of Object.keys(conf.theme)) {
      if (window.theme.has(themeKey as TThemeColorTypes)) {
        const colorTheme = conf.theme[themeKey];
        window.theme.set(themeKey as TThemeColorTypes, `#${colorTheme}`, true);
      }
    }
  }

  // En `auto`, le main fixe le zoom (helpers/zoom_auto.js) : l'appliquer ici
  // aussi le ferait osciller au gre de l'ordre d'arrivee des messages.
  if (conf.zoom && !conf.zoom.auto) {
    if (conf.zoom.level) {
      window.electronAPI.setZoomLevel?.(conf.zoom.level);
    }
    if (conf.zoom.factor) {
      window.electronAPI.setZoomFactor?.(conf.zoom.factor);
    }
  }

  if (conf.menu) {
    const menuButton = document.getElementById("el-menu-button");
    if (menuButton && conf.menu.button_size) {
      menuButton.style.width = `${conf.menu.button_size}px`;
      menuButton.style.height = `${conf.menu.button_size}px`;
    }

    if (menuButton && conf.menu.button_position) {
      menuButton.style.bottom = `${conf.menu.button_position}px`;
      menuButton.style.left = `${conf.menu.button_position}px`;
    }
  }
});

window.electronAPI.on("toggle_menu", (toggle: boolean) => {
  store.dispatch(setToggleMenu(toggle));
});

window.electronAPI.on("screens", (screens: any) => {
  store.dispatch(setScreensAction(screens));
});

window.electronAPI.on("ready", (ready: boolean) => {
  store.dispatch(iFrameReadyAction(ready));
});

window.electronAPI.on("wpt_plugin_state.init", (state: TWPTPluginState) => {
  store.dispatch(wptPluginsStateAction(state));
});

window.electronAPI.on(
  "wpt_plugin_state.update",
  (wptprefix: string, status: TPluginStatus) => {
    store.dispatch(wptPluginsStateUpdateAction(wptprefix, status));
  },
);

window.electronAPI.on("wpt_connect", (connected: boolean) => {
  store.dispatch(wptConnectAction(connected));
});

// eslint-disable-next-line @typescript-eslint/no-unused-vars
window.electronAPI.on("ask_password", (action: string, action2: string) => {
  const state: IRootState = store.getState();
  if (state.menu.open) {
    store.dispatch(setToggleMenu(false));
  }
  if (state.conf?.menu.password) {
    store.dispatch(
      openPinpadAction(TNextAction.OPEN_DEV_TOOLS, state.conf?.menu.password),
    );
  } else if (action === "open_dev_tools") {
    // Sans mot de passe, il n'y a rien a demander : on delegue au processus
    // principal, qui ouvre les DevTools du conteneur ET celles de la <webview>
    // (cf main/helpers/open_dev_tools.js).
    //
    // La version precedente cherchait la <webview> dans le DOM et reessayait
    // pendant 5 s. Deux raisons de ne pas la garder : elle abandonnait bien
    // avant que la <webview> existe — elle n'est montee qu'une fois WPT
    // connecte — et la branche entiere etait INATTEIGNABLE des qu'un mot de
    // passe etait configure, c'est-a-dire sur toute caisse de production.
    window.electronAPI.send("main.action", "open_dev_tools");
  }
});

window.electronAPI.on("notification", (notif: any) => {
  if (typeof notif === "string") {
    notification.open({
      message: notif,
      duration: 3,
    });
  } else if (typeof notif === "object") {
    if (notif.confirm) {
      const key = `open${Date.now()}`;

      notification.open({
        className: "notification-ask",
        type: notif.type,
        message: notif.header,
        description: notif.message,
        closeIcon: <div></div>,
        duration: 60,
        key,
        btn: (
          <React.Fragment>
            <Button
              type="primary"
              size="small"
              onClick={() => {
                onCallback(TNextAction.NOTIFICATION, true);
                notification.close(key);
              }}
            >
              YES
            </Button>
            <Button
              type="primary"
              size="small"
              onClick={() => {
                onCallback(TNextAction.NOTIFICATION, false);
                notification.close(key);
              }}
            >
              NO
            </Button>
          </React.Fragment>
        ),
        onClose: () => {
          onCallback(TNextAction.NOTIFICATION, false);
        },
      });
    } else {
      notification.open({
        type: notif.type,
        message: notif.header,
        description: notif.message,
        duration: 3,
      });
    }
  }
});

window.electronAPI.on("menu.action", (action: any) => {
  if (action) {
    const conf = store.getState().conf;
    const display = store.getState().display;
    if (
      conf &&
      conf.menu &&
      conf.menu.password &&
      display.switch === "CONTAINER"
    ) {
      store.dispatch(openPinpadAction(action, conf.menu.password));
    } else {
      onCallback(action);
    }
  }
});

window.electronAPI.send("ready", "main");

const sendChildAction = (event: string, ...data: any) => {
  window.electronAPI.send("child.action", event, ...data);
};

const reloadAndClearCache = (clearSession: boolean) => {
  if (clearSession) {
    localStorage.clear();
    sessionStorage.clear();
  }
  window.electronAPI.send("main.action", "reload", clearSession);
};

const onCallback = (action: TNextAction, ...data: any) => {
  const state = store.getState();
  switch (action) {
    case TNextAction.EMERGENCY:
      window.electronAPI.send("main.action", "emergency");
      break;
    case TNextAction.CLOSE:
      window.electronAPI.send("main.action", "close");
      break;
    case TNextAction.SCHEDULER_RUN:
      window.electronAPI.send("scheduler.run", data[0]);
      break;
    case TNextAction.RELOAD:
      const modal = confirm({
        // className: 'emergency-modal',
        title: "reload the application",
        mask: true,
        content: "Do you want to clear the cache ?",
        centered: true,
        okText: "YES",
        cancelButtonProps: {
          type: "link",
        },
        cancelText: "NO",
        onOk() {
          modal.destroy();
          window.log.info("[WINDOW CONTAINER] Click emergency OK");
          store.dispatch(iFrameReadyAction(false));
          reloadAndClearCache(true);
        },
        onCancel() {
          modal.destroy();
          window.log.info("[WINDOW CONTAINER] Click emergency Cancel");
          store.dispatch(iFrameReadyAction(false));
          reloadAndClearCache(false);
        },
      });

      break;
    case TNextAction.NOTIFICATION:
      window.electronAPI.send("main.action", "notification", data[0]);
      break;
    case TNextAction.REQUEST_WPT:
      if (data && data.length > 0) {
        const keyMessage: string = data.shift();
        // ask=true SEULEMENT pour "plugins" (clic explicite sur le picto, via
        // Menu.tsx). Les autres requêtes WPT (infos, fastprinter, devices…)
        // sont automatiques et NE doivent PAS ouvrir la modale d'activation.
        store.dispatch(setAskAction(keyMessage === "plugins"));
        window.electronAPI.send("request_wpt", keyMessage, ...data);
      }
      break;
    case TNextAction.REPORT:
      const api_key = Object.keys(sessionStorage).find((key) => {
        return key.indexOf("StorageCache_") === 0;
      });

      if (api_key) {
        let token = sessionStorage.getItem(api_key);
        if (typeof token === "string") {
          try {
            token = JSON.parse(token);
          } catch (e) {
            // L'entree StorageCache_ est ecrite par le POS : si elle n'est pas
            // du JSON, ce n'est pas un jeton exploitable. On n'en pousse pas un
            // faux dans le store — jusqu'ici l'exception cassait l'action.
            window.log.warn(
              `[WINDOW CONTAINER] cache d'API illisible (${api_key}): ${
                (e as Error).message
              }`,
            );
            token = null;
          }
        }
        if (Array.isArray(token)) {
          token = token[0];
        }
        const urlParsed = api_key.slice("StorageCache_".length);
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const url = new URL(urlParsed);

        if (token) {
          store.dispatch(setToken(token));
        }

        store.dispatch(setLoader(true));
        window.electronAPI.send(
          "request_wpt",
          "fastprinter.defaultprinterdata",
        );
        axios
          .get<IEnvInfo>(`http://localhost:${state.conf?.http.port}/env.json`)
          .then((response) => {
            store.dispatch(setReportEnvInfo(response.data as IEnvInfo));

            const [startDate, endDate] = generateDates();

            store.dispatch(setReportDates(startDate, endDate));

            if (state.display.ready) {
              store.dispatch(iFrameDisplayAction("REPORT"));
              store.dispatch(setToggleMenu(false));
            }
          })
          .catch((err) => {
            notification.open({
              message: err.message,
              description: err.message,
              duration: 3,
            });
          })
          .finally(() => {
            store.dispatch(setLoader(false));
          });
      } else {
        notification.open({
          message: "API_KEY_NOT_FOUND",
          description: "api key not found",
          duration: 3,
        });
      }

      break;
    case TNextAction.WPT_STATUS:
      if (state.display.ready) {
        store.dispatch(
          iFrameDisplayAction(
            state.display.switch === "CONTAINER" ? "WPT" : "CONTAINER",
          ),
        );
      }
      break;
    case TNextAction.OPEN_DEV_TOOLS:
      window.electronAPI.send("main.action", "open_dev_tools");
      break;
    default:
      break;
  }
};

window.electronAPI.on("ask_reload", (cleaCache: boolean) => {
  reloadAndClearCache(cleaCache);
});

const root = ReactDOM.createRoot(
  document.getElementById("electron-launcher-root") as HTMLElement,
);

root.render(
  <React.Fragment>
    <Provider store={store}>
      <App onCallback={onCallback} sendChildAction={sendChildAction} />
    </Provider>
  </React.Fragment>,
);

// win.fullscreen = true

// process.on('SIGTERM', () => {
// 	closeApp(win, child)
// })
