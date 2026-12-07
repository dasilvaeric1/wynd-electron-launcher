/**
 * zoom_auto — le POS doit toujours voir une taille d'ecran qu'il supporte.
 *
 * Cas d'origine (CHRON-1933) : ecran 13" 1920x1200 a 150 %, fenetre maximisee
 * avec barre de titre → zone POS ~1280x738. Le POS se met en page « 1280x1024 »
 * et la rangee `0 / 00 / .` de l'ecran de paiement sort de l'ecran.
 */

const ecouteursEcran = {};
jest.mock("electron", () => ({
  screen: {
    on: jest.fn((ev, fn) => {
      ecouteursEcran[ev] = fn;
    }),
    removeListener: jest.fn((ev) => {
      delete ecouteursEcran[ev];
    }),
  },
  webContents: { getAllWebContents: jest.fn(() => []) },
}));
jest.mock("../src/main/helpers/electron_log", () => ({
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
  debug: jest.fn(),
}));

const { EventEmitter } = require("node:events");
const { webContents } = require("electron");
const log = require("../src/main/helpers/electron_log");
const { computeAutoZoom, init } = require("../src/main/helpers/zoom_auto");

describe("computeAutoZoom", () => {
  it("ramene la zone 1280x738 dans la tranche 1366x768 avec le moindre retrait", () => {
    const r = computeAutoZoom({ width: 1280, height: 738, plafond: 0.99 });
    expect(r).toEqual({ factor: 0.937, adjusted: true, page: { width: 1366, height: 787 } });
  });

  it("traite 1280x720 et 1280x800 plein ecran", () => {
    expect(computeAutoZoom({ width: 1280, height: 720 }).page).toEqual({ width: 1366, height: 768 });
    expect(computeAutoZoom({ width: 1280, height: 800 }).factor).toBe(0.937);
  });

  it("corrige aussi 1366x768 fenetre (barre de titre + barre des taches)", () => {
    const r = computeAutoZoom({ width: 1366, height: 697 });
    expect(r.adjusted).toBe(true);
    expect(r.page.height).toBeGreaterThanOrEqual(768);
    expect(r.page.width).toBeGreaterThanOrEqual(1366);
    expect(r.page.width).toBeLessThan(1920);
  });

  it.each([
    [1024, 768],
    [1280, 1024],
    [1366, 768],
    [1920, 1080],
    [2560, 1440],
  ])("ne touche jamais une taille supportee (%ix%i)", (width, height) => {
    expect(computeAutoZoom({ width, height, plafond: 1 })).toMatchObject({ factor: 1, adjusted: false });
  });

  it("garde le plafond `factor` quand il suffit", () => {
    expect(computeAutoZoom({ width: 1920, height: 1080, plafond: 0.99 })).toMatchObject({
      factor: 0.99,
      adjusted: false,
    });
  });

  it("ne descend pas sous le plancher et le dit", () => {
    const r = computeAutoZoom({ width: 1280, height: 400, plancher: 0.67 });
    expect(r.factor).toBe(1);
    expect(r.adjusted).toBe(false);
    expect(r.reason).toBe("aucune taille supportee atteignable");
  });

  it("ramene un petit ecran 800x600 en 1024x768 si le plancher le permet", () => {
    expect(computeAutoZoom({ width: 800, height: 600 })).toMatchObject({
      factor: 0.781,
      page: { width: 1024, height: 768 },
    });
  });

  it("borne les reglages aberrants et ignore une mesure invalide", () => {
    expect(computeAutoZoom({ width: 0, height: 738 })).toMatchObject({ factor: 1, reason: "mesure invalide" });
    expect(computeAutoZoom({ width: 1280, height: 738, plafond: -3 }).factor).toBe(0.937);
    expect(computeAutoZoom({ width: 1280, height: 738, plancher: 0.95 }).adjusted).toBe(false);
  });
});

describe("init", () => {
  const fauxWebContents = (type, zoom = 1) =>
    Object.assign(new EventEmitter(), {
      id: Math.floor(Math.random() * 1e6),
      zoom,
      isDestroyed: () => false,
      getType: () => type,
      getZoomFactor() {
        return this.zoom;
      },
      setZoomFactor: jest.fn(function (z) {
        this.zoom = z;
      }),
    });

  const fausseFenetre = (width, height) => {
    const win = new EventEmitter();
    win.bounds = { x: 0, y: 0, width, height };
    win.isDestroyed = () => false;
    win.getContentBounds = () => win.bounds;
    win.webContents = fauxWebContents("window", 0.99);
    return win;
  };

  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
  });
  afterEach(() => jest.useRealTimers());

  it("ne fait rien sans [zoom] auto", () => {
    const win = fausseFenetre(1280, 738);
    init({ conf: { zoom: { factor: 0.99 } }, windows: { container: { current: win } } });
    expect(win.webContents.setZoomFactor).not.toHaveBeenCalled();
  });

  it("zoome la fenetre et le webview POS, puis suit les redimensionnements", () => {
    const win = fausseFenetre(1280, 738);
    const guest = fauxWebContents("webview");
    guest.hostWebContents = win.webContents;
    webContents.getAllWebContents.mockReturnValue([win.webContents, guest]);

    const stop = init({
      conf: { zoom: { auto: true, factor: 0.99 } },
      windows: { container: { current: win } },
    });

    expect(win.webContents.zoom).toBe(0.937);
    expect(guest.zoom).toBe(0.937);
    expect(log.info).toHaveBeenCalledWith(expect.stringContaining("[ZOOM] AUTO 1280x738 -> 0.937 (page 1366x787)"));

    win.bounds = { x: 0, y: 0, width: 1920, height: 1080 };
    win.emit("resize");
    jest.advanceTimersByTime(300);
    expect(win.webContents.zoom).toBe(0.99);

    stop();
  });

  it("reapplique au webview attache et a chaque navigation", () => {
    const win = fausseFenetre(1280, 738);
    webContents.getAllWebContents.mockReturnValue([win.webContents]);
    init({ conf: { zoom: { auto: 1 } }, windows: { container: { current: win } } });

    const guest = fauxWebContents("webview");
    guest.hostWebContents = win.webContents;
    webContents.getAllWebContents.mockReturnValue([win.webContents, guest]);
    win.webContents.emit("did-attach-webview", {}, guest);
    jest.advanceTimersByTime(300);
    expect(guest.zoom).toBe(0.937);

    // Changement d'origine : Chromium repart du zoom par defaut.
    guest.zoom = 1;
    guest.emit("did-navigate");
    jest.advanceTimersByTime(300);
    expect(guest.zoom).toBe(0.937);
  });

  it("suit aussi les navigations d'un webview deja monte avant init", () => {
    const win = fausseFenetre(1280, 738);
    const guest = fauxWebContents("webview");
    guest.hostWebContents = win.webContents;
    webContents.getAllWebContents.mockReturnValue([win.webContents, guest]);
    init({ conf: { zoom: { auto: true } }, windows: { container: { current: win } } });
    expect(guest.zoom).toBe(0.937);

    guest.zoom = 1;
    guest.emit("did-navigate");
    jest.advanceTimersByTime(300);
    expect(guest.zoom).toBe(0.937);
    expect(guest.listenerCount("did-navigate")).toBe(1);
  });

  it("suit un changement d'echelle Windows et se desabonne a la fermeture", () => {
    const win = fausseFenetre(1280, 738);
    webContents.getAllWebContents.mockReturnValue([win.webContents]);
    init({ conf: { zoom: { auto: true } }, windows: { container: { current: win } } });

    win.bounds = { x: 0, y: 0, width: 1536, height: 922 }; // 125 %
    ecouteursEcran["display-metrics-changed"]();
    jest.advanceTimersByTime(300);
    expect(win.webContents.zoom).toBe(1);

    win.emit("closed");
    expect(ecouteursEcran["display-metrics-changed"]).toBeUndefined();
  });
});
