/**
 * Zoom automatique du POS (`[zoom] auto=1`).
 *
 * Le POS choisit sa mise en page sur la seule LARGEUR de la page (seuils du
 * theme : 1024 / 1280 / 1366 / 1920), et chaque tranche suppose une hauteur
 * minimale : celle des resolutions supportees (1024x768, 1280x1024,
 * 1366x768, 1920x1080). Une page de 1280 de large mais 738 de haut — un ecran
 * 1920x1200 a 150 %, fenetre maximisee avec sa barre de titre — tombe dans la
 * tranche « 1280x1024 » et le pave de l'ecran de paiement deborde : la rangee
 * `0 / 00 / .` disparait (CHRON-1933).
 *
 * Plutot que d'adapter chaque ecran du POS a des tailles qu'il ne supporte
 * pas (refuse : RTLPOS-9364), le launcher baisse le zoom juste assez pour que
 * la page tombe dans une taille supportee. Une taille deja supportee n'est
 * jamais touchee.
 */

const { screen } = require("electron");
const log = require("./electron_log");
const { getWebviewWebContents } = require("./pos_web_contents");

/** Tranches de largeur du theme POS et hauteur minimale de chacune. */
const BANDES = Object.freeze([
  Object.freeze({ min: 1024, max: 1280, hauteur: 768 }),
  Object.freeze({ min: 1280, max: 1366, hauteur: 1024 }),
  Object.freeze({ min: 1366, max: 1920, hauteur: 768 }),
  Object.freeze({ min: 1920, max: Infinity, hauteur: 1080 }),
]);

/** En dessous, le texte devient illisible : mieux vaut laisser deborder. */
const PLANCHER_DEFAUT = 0.67;
const BORNE_BASSE = 0.25;
const BORNE_HAUTE = 5;
const DELAI_MS = 250;

const estNombre = (n) => typeof n === "number" && Number.isFinite(n);
const borner = (n, bas, haut) => Math.min(haut, Math.max(bas, n));
const arrondiBas = (z) => Math.floor(z * 1000) / 1000;

/** Taille de la page vue par le POS, en px CSS, pour un zoom donne. */
function pageVue(largeur, hauteur, zoom) {
  return {
    width: Math.floor(largeur / zoom),
    height: Math.floor(hauteur / zoom),
  };
}

function estSupportee(page) {
  const bande = BANDES.find((b) => page.width >= b.min && page.width < b.max);
  return !!bande && page.height >= bande.hauteur;
}

/**
 * Plus grand zoom <= plafond pour lequel la page tombe dans une taille
 * supportee.
 *
 * @param {object} p
 * @param {number} p.width  largeur de la zone POS en DIP (zoom 1)
 * @param {number} p.height hauteur de la zone POS en DIP (zoom 1)
 * @param {number} [p.plafond=1]   `[zoom] factor` : jamais depasse
 * @param {number} [p.plancher=0.67] `[zoom] auto_min` : jamais franchi
 * @returns {{factor: number, adjusted: boolean, page: {width:number,height:number}, reason?: string}}
 */
function computeAutoZoom({ width, height, plafond, plancher } = {}) {
  const haut = estNombre(plafond) && plafond > 0 ? borner(plafond, BORNE_BASSE, BORNE_HAUTE) : 1;
  const bas = Math.min(
    haut,
    estNombre(plancher) && plancher > 0 ? borner(plancher, BORNE_BASSE, 1) : PLANCHER_DEFAUT,
  );

  if (!estNombre(width) || !estNombre(height) || width <= 0 || height <= 0) {
    return { factor: haut, adjusted: false, page: null, reason: "mesure invalide" };
  }

  const pageInitiale = pageVue(width, height, haut);
  if (estSupportee(pageInitiale)) {
    return { factor: haut, adjusted: false, page: pageInitiale };
  }

  let meilleur = null;
  for (const bande of BANDES) {
    const zoom = arrondiBas(Math.min(haut, width / bande.min, height / bande.hauteur));
    if (zoom < bas) continue;
    const page = pageVue(width, height, zoom);
    // Reverifie : l'arrondi ou le plafond peuvent faire sortir de la tranche.
    if (!estSupportee(page)) continue;
    if (!meilleur || zoom > meilleur.factor) {
      meilleur = { factor: zoom, adjusted: true, page };
    }
  }

  return (
    meilleur || {
      factor: haut,
      adjusted: false,
      page: pageInitiale,
      reason: "aucune taille supportee atteignable",
    }
  );
}

/**
 * Branche le zoom automatique sur la fenetre caisse. Sans `[zoom] auto`,
 * ne fait rien : le zoom fixe reste applique par le renderer.
 *
 * @returns {() => void} desabonnement
 */
function init(store) {
  const conf = store?.conf?.zoom;
  const win = store?.windows?.container?.current;
  if (!conf?.auto || !win || win.isDestroyed()) return () => {};

  let minuteur = null;
  let dernierJournal = "";

  const appliquer = (raison) => {
    if (win.isDestroyed()) return;
    const { width, height } = win.getContentBounds();
    const r = computeAutoZoom({
      width,
      height,
      plafond: conf.factor,
      plancher: conf.auto_min,
    });

    const container = win.webContents;
    const cibles = [container, getWebviewWebContents(container)].filter(
      (wc) => wc && !wc.isDestroyed(),
    );
    for (const wc of cibles) {
      if (Math.abs(wc.getZoomFactor() - r.factor) > 0.0005) {
        wc.setZoomFactor(r.factor);
      }
    }

    const page = r.page ? `${r.page.width}x${r.page.height}` : "?";
    const ligne = `[ZOOM] AUTO ${width}x${height} -> ${r.factor} (page ${page})`;
    if (ligne !== dernierJournal) {
      dernierJournal = ligne;
      const suite = `${r.reason ? ` ${r.reason}` : ""} [${raison}]`;
      if (r.reason) log.warn(ligne + suite);
      else log.info(ligne + suite);
    }
  };

  const planifier = (raison) => () => {
    clearTimeout(minuteur);
    minuteur = setTimeout(() => appliquer(raison), DELAI_MS);
  };

  const surRedimension = planifier("redimension");
  const surEcran = planifier("ecran");
  const surNavigation = planifier("navigation");

  // Le zoom Chromium est memorise par origine : une navigation vers un autre
  // hote (redirection du gateway) repart du zoom par defaut.
  const guestsSuivis = new WeakSet();
  const brancherGuest = (_e, guest) => {
    if (!guest || guestsSuivis.has(guest)) return;
    guestsSuivis.add(guest);
    guest.on("dom-ready", surNavigation);
    guest.on("did-navigate", surNavigation);
    surNavigation();
  };

  win.on("resize", surRedimension);
  win.on("moved", surRedimension);
  win.webContents.on("did-attach-webview", brancherGuest);
  // Le webview peut deja etre monte (renderer plus rapide que `finish`).
  brancherGuest(null, getWebviewWebContents(win.webContents));
  win.webContents.on("did-finish-load", surNavigation);
  screen.on("display-metrics-changed", surEcran);

  const desabonner = () => {
    clearTimeout(minuteur);
    screen.removeListener("display-metrics-changed", surEcran);
  };
  win.once("closed", desabonner);

  appliquer("demarrage");
  return desabonner;
}

module.exports = { computeAutoZoom, init, BANDES, PLANCHER_DEFAUT };
