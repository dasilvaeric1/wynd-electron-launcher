const Ajv = require("ajv").default;
const fs = require("node:fs");
const path = require("node:path");

const CustomError = require("../../../helpers/custom_error");

/**
 * Acces disque tolerants pour les mots-cles AJV.
 *
 * `config.url` et `config.wpt.cwd` viennent de config.ini : rien ne garantit
 * que ce soit une chaine (une section `[wpt.cwd]` donne un objet). `path.join`
 * et `fs.existsSync` levent alors un TypeError QUI REMONTE HORS de la
 * validation : au lieu d'une erreur de config lisible, l'application tombe au
 * demarrage. On considere ces cas comme "chemin inexistant", ce qui rend la
 * vraie erreur de validation.
 */
function pathExists(target) {
  try {
    return fs.existsSync(target);
  } catch (err) {
    return false;
  }
}

function indexExists(dir) {
  try {
    return fs.existsSync(path.join(dir, "index.html"));
  } catch (err) {
    return false;
  }
}

const convertUrl = function checkUrl(url) {
  const aUrl = new URL(url);
  return {
    href: aUrl.href,
    host: aUrl.host,
    hostname: aUrl.hostname,
    port: aUrl.port,
    protocol: aUrl.protocol,
  };
};

function validExist(it, keyword, metaData) {
  const ref = it.instancePath.slice(1).split("/");
  ref.pop();
  const missingElements = checkExist(it.parentData, metaData, ref);
  const valid = missingElements.length === 0;
  const errors = [];
  if (!valid) {
    const params = {
      parentPath: ref.join("."),
      missingElements: missingElements,
    };

    const message = `Missing parameters in ${params.parentPath} if [${params.parentPath}.${it.parentDataProperty}] is set, expected: [${params.missingElements}] to be present`;
    errors.push({
      keyword: `${keyword}`,
      schemaPath: `#/${keyword}`,
      params,
      message: message,
      err: new CustomError(400, CustomError.CODE.MISSING_PARAMETER, message),
    });
  }

  return [valid, errors];
}

function checkExist(parentData, elements, parentPath) {
  let missingElements = [];

  for (let i = 0; i < elements.length; i++) {
    const element = elements[i];
    if (!parentData[element]) {
      missingElements.push([...parentPath, element].join("."));
    }
  }

  return missingElements;
}
// function setData(root, parents, value) {
// 	let parent = root
// 	for (let index = 0; index < parents.length; index++) {
// 		parent = parent[parents[index]];
// 	}
// 	parent = value
// }

const addKeyWord = function (confPath) {
  this.ajv.addKeyword({
    keyword: "local",
    modifying: true,
    validate: function validate(metaData, data, parentSchema, it) {
      if (!data) {
        const localPath = path.join(
          __dirname,
          "..",
          "..",
          "..",
          "..",
          "src",
          "local",
        );
        if (indexExists(localPath)) {
          it.rootData.url = {
            href: localPath,
            host: "",
            hostname: "",
            port: "",
            protocol: "file",
          };
          return true;
        }
        const params = {
          ref: data,
        };
        const message = `Missing required parameter config.url`;
        validate.errors = [
          {
            keyword: "local",
            schemaPath: "#/url_local",
            params,
            message,
            err: new CustomError(
              400,
              CustomError.CODE.MISSING_MANDATORY_PARAMETER,
              message,
              ["url"],
            ),
          },
        ];
        return false;
      }

      try {
        const url = convertUrl(data);
        it.rootData.url = url;
        return true;
      } catch (err) {
        let remotePath = path.isAbsolute(data)
          ? data
          : path.join(confPath, data);

        if (data === "%%_APP_URL_%%") {
          const params = {
            ref: data,
          };

          const message = `${err.message} '${data}' in config.url path`;

          const ce = new CustomError(
            400,
            CustomError.CODE.INVALID_PARAMETER_VALUE,
            message,
            ["url"],
          );

          validate.errors = [
            {
              keyword: "local",
              schemaPath: "#/url_local",
              params,
              message,
              err: ce,
            },
          ];
          return false;
        }
        if (indexExists(remotePath)) {
          it.rootData.url = {
            href: remotePath,
            host: "",
            hostname: "",
            port: "",
            protocol: "file",
          };
          return true;
        } else if (!data.startsWith("http")) {
          const params = {
            ref: data,
          };
          const message = `Missing ${remotePath}/index.html in config.url path`;
          validate.errors = [
            {
              keyword: "local",
              schemaPath: "#/url_local",
              params,
              message,
              err: new CustomError(
                400,
                CustomError.CODE.INVALID_PARAMETER_VALUE,
                message,
                ["url"],
              ),
            },
          ];
          return false;
        }

        const params = {
          ref: data,
        };
        const message = `${err.message} ${data} in config.url path `;
        validate.errors = [
          {
            keyword: "local",
            schemaPath: "#/url_local",
            params,
            message,
            err: new CustomError(400, err.code, message, ["url"]),
          },
        ];
        return false;
      }
    },
    errors: true,
    metaSchema: {
      type: "boolean",
    },
  });

  this.ajv.addKeyword({
    keyword: "replace_env",
    modifying: true,
    validate: function validate(metaData, data, parentSchema, it) {
      const envRegex = new RegExp(/%%_(.+)_%%/);
      const result = envRegex.exec(data);

      if (result && result[1]) {
        if (process.env[result[1]] && it.parentData[it.parentDataProperty]) {
          it.parentData[it.parentDataProperty] = process.env[result[1]];
        } else {
          const ref = it.instancePath.slice(1).replace(/\//, ".");
          const params = {
            ref: ref,
            value: data,
          };

          const message = `Unknown env variable ${result[1]} for config.${ref}`;

          const ce = new CustomError(
            400,
            CustomError.CODE.INVALID_PARAMETER_VALUE,
            message,
            [it.parentDataProperty],
          );

          validate.errors = [
            {
              keyword: "replace_env",
              schemaPath: `#/${ref}`,
              params,
              message,
              err: ce,
            },
          ];
          return false;
        }
      }

      return true;
    },
    errors: true,
    metaSchema: {
      type: "boolean",
    },
  });

  this.ajv.addKeyword({
    keyword: "check_url",
    modifying: true,
    validate: function validate(metaData, data, parentSchema, it) {
      if (data) {
        try {
          const url = convertUrl(data);
          it.parentData[it.parentDataProperty] = url;
          return true;
        } catch (err) {
          return false;
        }
      }
      return true;
    },
    errors: true,
    metaSchema: {
      type: "boolean",
    },
  });

  this.ajv.addKeyword({
    keyword: "file_exist",
    modifying: true,
    validate: function validate(metaData, data, parentSchema, it) {
      if (!data) {
        return true;
      }

      if (pathExists(data)) {
        return true;
      }
      const params = {
        ref: data,
      };
      const message = `file ${data} does not exist. config.wpt.cwd`;
      validate.errors = [
        {
          keyword: "local",
          schemaPath: "#/wpt_cwd",
          params,
          message,
          err: new CustomError(
            400,
            CustomError.CODE.INVALID_PARAMETER_VALUE,
            message,
            ["wpt.cwd"],
          ),
        },
      ];
      return false;
    },
    errors: true,
    metaSchema: {
      type: "boolean",
    },
  });

  this.ajv.addKeyword({
    keyword: "conflict",
    modifying: true,
    validate: function validate(metaData, data, parentSchema, it) {
      // if enable is false, dependance is not needed
      let valid = true;
      const errors = [];
      const ref = it.instancePath.slice(1).replace(/\//, ".");
      let parentKey = "";
      if (ref.includes(".")) {
        parentKey = ref.split(".")[0] + ".";
      }

      if (metaData && Array.isArray(metaData) && data) {
        for (let i = 0; i < metaData.length; i++) {
          const element = metaData[i];
          if (it.parentData[element.name]) {
            let actualValue = it.parentData[element.name];
            if (
              actualValue === "1" ||
              actualValue === 1 ||
              actualValue === "true"
            ) {
              actualValue = true;
            } else if (
              actualValue === "0" ||
              actualValue === 0 ||
              actualValue === "false"
            ) {
              actualValue = false;
            }
            if (element.value === actualValue) {
              valid = false;
              const message = `Invalid config conflict. If [${ref}] is true, expect [${parentKey}${element.name}] to be ${!element.value}`;
              errors.push({
                keyword: `${ref}`,
                schemaPath: `#/${ref}`,
                message: message,
                err: new CustomError(
                  400,
                  CustomError.CODE.INVALID_PARAMETER_VALUE,
                  message,
                ),
              });
            }
          }
        }
      }

      // const [valid, errors] = validExist(it, 'must_exist', metaData.keys)
      if (!valid) {
        validate.errors = errors;
      }
      return valid;
    },
    errors: true,
    metaSchema: {
      type: "array",
      items: {
        type: "object",
      },
    },
  });

  this.ajv.addKeyword({
    keyword: "must_exist",
    modifying: true,
    validate: function validate(metaData, data, parentSchema, it) {
      // if enable is false, dependance is not needed
      if (data === false) {
        for (let i = 0; i < metaData.keys.length; i++) {
          const key = metaData.keys[i];
          if (!metaData.keep) {
            it.parentData[key] = null;
          }
        }
        return true;
      }

      const [valid, errors] = validExist(it, "must_exist", metaData.keys);
      if (!valid) {
        validate.errors = errors;
      }
      return valid;
    },
    errors: true,
    metaSchema: {
      type: "object",
      properties: {
        keep: {
          type: "boolean",
        },
        keys: {
          type: "array",
          items: {
            type: "string",
          },
        },
      },
    },
  });

  this.ajv.addKeyword({
    keyword: "must_be_enable",
    modifying: true,
    validate: function validate(metaData, data, parentSchema, it) {
      const errors = [];

      const ref = it.instancePath.slice(1).replace(/\//, ".");
      if (data === true) {
        for (let i = 0; i < metaData.length; i++) {
          const key = metaData[i];
          if (it.rootData[key] === undefined) {
            const message = `Missing parameter [${key}] in config. If [${ref}] is true, expect [${key}] to be present`;
            errors.push({
              keyword: `${ref}`,
              schemaPath: `#/${ref}`,
              message: message,
              err: new CustomError(
                400,
                CustomError.CODE.MISSING_PARAMETER,
                message,
              ),
            });
          } else if (it.rootData[key].enable === undefined) {
            const message = `Missing parameter [${key}.enable] in config. If [${ref}] is true, expect [${key}.enable] to be present`;
            errors.push({
              keyword: `${ref}`,
              schemaPath: `#/${ref}`,
              message: message,
              err: new CustomError(
                400,
                CustomError.CODE.MISSING_PARAMETER,
                message,
              ),
            });
          } else if (it.rootData[key].enable !== true) {
            const message = `Invalid config dependance. If [${ref}] is true, expect [${key}.enable] set to true`;
            errors.push({
              keyword: `${ref}`,
              schemaPath: `#/${ref}`,
              message: message,
              err: new CustomError(
                400,
                CustomError.CODE.INVALID_PARAMETER_VALUE,
                message,
              ),
            });
          }
        }
        if (errors.length > 0) {
          validate.errors = errors;
          return false;
        }
      }
      return true;
    },
    errors: true,
    metaSchema: {
      type: "array",
      items: {
        type: "string",
      },
    },
  });

  this.ajv.addKeyword({
    keyword: "depend_on",
    modifying: true,
    validate: function validate(metaData, data, parentSchema, it) {
      if (data === null) {
        return true;
      }
      if (data === false) {
        for (let i = 0; i < metaData.length; i++) {
          const key = metaData[i];
          it.parentData[key] = null;
        }
        return true;
      }
      const [valid, errors] = validExist(it, "depend_on", metaData);
      if (!valid) {
        validate.errors = errors;
      }
      return valid;
    },
    errors: true,
    metaSchema: {
      type: "array",
      items: {
        type: "string",
      },
    },
  });

  this.ajv.addKeyword({
    keyword: "coerce_boolean",
    modifying: true,
    validate: function validate(metaData, data, parentSchema, it) {
      const ref = it.instancePath.slice(1).replace(/\//, ".");
      const params = {
        ref: ref,
        value: data,
      };
      if (typeof data === "boolean") {
        return true;
      }
      if (data === "0" || data === "1") {
        it.parentData[it.parentDataProperty] = Boolean(+data);
        return true;
      }
      if (data === "false") {
        it.parentData[it.parentDataProperty] = false;
        return true;
      }
      if (data === "true") {
        it.parentData[it.parentDataProperty] = true;
        return true;
      }

      const message = `${params.ref} incorrect value, expected: [0, 1, true, false], get: ${params.value}`;
      validate.errors = [
        {
          keyword: "coerce_boolean",
          schemaPath: "#/coerce_boolean",
          params,
          message: message,
          err: new CustomError(
            400,
            CustomError.CODE.INVALID_FORMAT_PARAMETER,
            message,
          ),
        },
      ];
      return false;
    },

    errors: true,
    metaSchema: {
      type: "boolean",
    },
  });
};

const schema = {
  type: "object",
  properties: {
    url: {
      allOf: [
        {
          replace_env: true,
        },
        {
          local: true,
        },
      ],
    },
    screen: {
      type: "integer",
    },
    raw: {
      allOf: [
        {
          coerce_boolean: true,
        },
      ],
    },
    kiosk: {
      allOf: [
        {
          coerce_boolean: true,
        },
      ],
    },
    full_screen: {
      allOf: [
        {
          coerce_boolean: true,
        },
      ],
    },
    debug: {
      allOf: [
        {
          coerce_boolean: true,
        },
      ],
    },
    clear_cache_on_start: {
      allOf: [
        {
          coerce_boolean: true,
        },
      ],
    },
    frame: {
      allOf: [
        {
          coerce_boolean: true,
        },
      ],
    },
    border: {
      allOf: [
        {
          coerce_boolean: true,
        },
      ],
    },
    title: {
      type: ["string", "null"],
    },
    view: {
      enum: ["iframe", "webview"],
      default: "iframe",
    },
    zoom: {
      type: "object",
      properties: {
        level: {
          type: ["integer", "null"],
        },
        factor: {
          type: ["number", "null"],
        },
        // Zoom calcule par le launcher pour que le POS voie toujours une
        // taille d'ecran qu'il supporte (cf helpers/zoom_auto.js). `factor`
        // devient alors un plafond.
        auto: {
          allOf: [
            {
              coerce_boolean: true,
            },
          ],
        },
        // Zoom minimal du mode auto : en dessous, le texte devient illisible.
        auto_min: {
          type: ["number", "null"],
          minimum: 0.25,
          maximum: 1,
        },
      },
      additionalProperties: false,
    },
    wpt: {
      type: "object",
      properties: {
        enable: {
          allOf: [
            {
              coerce_boolean: true,
            },
          ],
        },
        path: {
          type: ["string", "null"],
          replace_env: true,
        },
        cwd: {
          allOf: [
            {
              replace_env: true,
            },
            {
              depend_on: ["path"],
              file_exist: true,
            },
          ],
        },
        url: {
          type: "string",
          allOf: [
            {
              replace_env: true,
            },
            {
              check_url: true,
            },
          ],
        },
        password: {
          type: ["string", "null"],
        },
        wait_on_ipc: {
          allOf: [
            {
              coerce_boolean: true,
            },
            {
              must_exist: {
                keep: true,
                keys: ["path"],
              },
            },
            {
              conflict: [
                { name: "detached", value: true },
                { name: "shell", value: true },
              ],
            },
          ],
        },
        keep_listeners: {
          allOf: [
            {
              coerce_boolean: true,
            },
            {
              must_exist: {
                keep: true,
                keys: ["path"],
              },
            },
          ],
        },
        detached: {
          allOf: [
            {
              coerce_boolean: true,
            },
            {
              must_exist: {
                keep: true,
                keys: ["path"],
              },
            },
          ],
        },
        shell: {
          allOf: [
            {
              coerce_boolean: true,
            },
            {
              must_exist: {
                keep: true,
                keys: ["path"],
              },
            },
          ],
        },
        connection_timeout: {
          type: "integer",
        },
        creation_timeout: {
          type: "integer",
        },
      },
      required: ["enable"],
      additionalProperties: false,
    },
    display_plugin_state: {
      type: "object",
      properties: {
        enable: {
          allOf: [
            {
              coerce_boolean: true,
            },
            {
              must_be_enable: ["wpt"],
            },
          ],
        },
        _position_right: {
          type: "integer",
        },
        _position_top: {
          type: "integer",
        },
        _radius: {
          type: "integer",
        },
        _direction: {
          enum: ["row", "column"],
        },
      },
      required: ["enable"],
      additionalProperties: true,
    },
    central: {
      type: "object",
      properties: {
        enable: {
          allOf: [
            {
              coerce_boolean: true,
            },
            {
              must_be_enable: ["wpt"],
            },
          ],
        },
        mode: {
          enum: ["AUTO", "MANUAL"],
        },
        log: {
          enum: ["debug", "info", "error"],
          default: "error",
        },
      },
      required: ["enable"],
      additionalProperties: false,
    },
    report: {
      type: "object",
      properties: {
        enable: {
          allOf: [
            {
              coerce_boolean: true,
            },
          ],
        },
      },
      required: ["enable"],
      additionalProperties: false,
    },
    // Signalement d'anomalie par le caissier. DESACTIVE par defaut : le
    // signalement joint les journaux, l'etat des peripheriques et le numero de
    // caisse, et les televerse. Un parc doit pouvoir choisir d'ouvrir ce canal,
    // pas le subir parce qu'il est livre actif.
    incident: {
      type: "object",
      properties: {
        enable: {
          allOf: [
            {
              coerce_boolean: true,
            },
          ],
        },
      },
      required: ["enable"],
      additionalProperties: false,
    },

    // Emulation du plugin System de WPT par le launcher : sert
    // `hardwareserial` au POS sur https://localhost:<port> quand aucun WPT
    // ne tourne sur la caisse. Cf helpers/wpt_emulation.
    wpt_emulation: {
      type: "object",
      properties: {
        enable: {
          allOf: [
            {
              coerce_boolean: true,
            },
          ],
        },
        port: {
          type: ["integer", "null"],
          minimum: 1,
          maximum: 65535,
        },
        // Forcage du serial renvoye au POS (le reste du launcher garde le
        // serial reel). Vide = serial resolu (service, puis BIOS).
        hardware_serial: {
          type: ["string", "null"],
        },
        // Origines autorisees, separees par des virgules. Vide = origine de
        // la cle `url` racine.
        allowed_origins: {
          type: ["string", "null"],
        },
      },
      required: ["enable"],
      additionalProperties: false,
    },

    // Ecran client : page face public d'une caisse a deux ecrans.
    // Aucune valeur par defaut pour `url` — on n'invente pas une page a
    // montrer a un client. Sans url, l'ecran client reste simplement inactif.
    customer: {
      type: "object",
      properties: {
        enable: {
          allOf: [
            {
              coerce_boolean: true,
            },
          ],
        },
        url: {
          type: ["string", "null"],
        },
        // Index d'ecran, comme la cle `screen` racine. Absent = premier ecran
        // qui n'est pas celui de la caisse, ce qui couvre le cas courant a
        // deux ecrans sans rien avoir a regler.
        screen: {
          type: ["integer", "null"],
        },
        // Fond de la fenetre, visible la ou la page ne peint pas. Defaut
        // blanc sous une page distante (cf customer_window), sombre en
        // ecran d'attente.
        background: {
          type: ["string", "null"],
        },
      },
      additionalProperties: false,
    },
    menu: {
      type: "object",
      properties: {
        enable: {
          allOf: [
            {
              coerce_boolean: true,
            },
          ],
        },
        email: {
          type: ["string", "null"],
        },
        phone_number: {
          type: ["string", "null"],
        },
        password: {
          type: ["string", "null"],
        },
        logo: {
          type: ["string", "null"],
        },
        button_size: {
          type: "integer",
        },
        button_position: {
          type: "integer",
        },
      },
      required: ["enable"],
      additionalProperties: false,
    },
    emergency: {
      type: "object",
      properties: {
        enable: {
          allOf: [
            {
              coerce_boolean: true,
            },
          ],
        },
      },
      required: ["enable"],
      additionalProperties: false,
    },
    update: {
      type: "object",
      properties: {
        enable: {
          allOf: [
            {
              coerce_boolean: true,
            },
          ],
        },
        on_start: {
          type: "string",
          allOf: [
            {
              coerce_boolean: true,
            },
          ],
        },
      },
      required: ["enable"],
      additionalProperties: false,
    },
    http: {
      type: "object",
      properties: {
        enable: {
          allOf: [
            {
              coerce_boolean: true,
            },
            {
              depend_on: ["port"],
            },
          ],
        },
        port: {
          type: ["integer", "null"],
        },
        static: {
          type: ["string", "null"],
        },
      },
      required: ["enable"],
      additionalProperties: false,
    },
    publish: {
      type: "object",
      properties: {
        provider: {
          enum: ["github", "generic", "custom"],
          default: "github",
        },
        url: {
          type: "string",
        },
        owner: {
          type: "string",
        },
        repo: {
          type: "string",
        },
        token: {
          type: "string",
        },
      },
      required: ["provider"],
      additionalProperties: false,
    },
    log: {
      type: "object",
      properties: {
        main: {
          enum: ["info", "debug", "error", "warn"],
          default: "info",
        },
        renderer: {
          enum: ["info", "debug", "error", "warn"],
          default: "info",
        },
        app: {
          enum: ["info", "debug", "error", "warn"],
          default: "info",
        },
        // Persistance fichier locale des logs SCO/POS (logs/app/).
        // Off par défaut si absent. Remplace le logserver HTTP NW.js.
        persist_app: {
          allOf: [
            {
              coerce_boolean: true,
            },
          ],
        },
        // Capture des erreurs JS non catchées du POS en webview.
        // Off par défaut si absent.
        capture_errors: {
          allOf: [
            {
              coerce_boolean: true,
            },
          ],
        },
        // Capture des console.error / console.warn du POS en webview.
        // Off par défaut si absent.
        capture_console: {
          allOf: [
            {
              coerce_boolean: true,
            },
          ],
        },
        // Capture des requêtes réseau en échec du POS (via net_capture/CDP).
        // Off par défaut si absent.
        capture_network: {
          allOf: [
            {
              coerce_boolean: true,
            },
          ],
        },
      },
    },
    // Trace continue de la caisse (rrweb + reseau + Redux) — voir
    // helpers/trace_config.js pour la precedence env > BO distant > config.ini.
    trace: {
      type: "object",
      properties: {
        // Capture continue. Off par defaut si absent.
        enable: {
          allOf: [
            {
              coerce_boolean: true,
            },
          ],
        },
        // Autorise l'activation a distance depuis le dashboard. Absent = true
        // (la caisse reste pilotable) ; poser 0 la verrouille en dur.
        allow_remote: {
          allOf: [
            {
              coerce_boolean: true,
            },
          ],
        },
        // Duree d'un chunk. Borne a [30, 1800] par trace_config.
        chunk_seconds: {
          type: "integer",
        },
        // Plafond disque du spool. Borne a [10, 5000].
        spool_max_mb: {
          type: "integer",
        },
        // Pause apres N secondes sans interaction (0 = jamais).
        idle_pause_seconds: {
          type: "integer",
        },
        // Echantillonnage des mouvements pointeur/touch, en ms.
        mousemove_ms: {
          type: "integer",
        },
        // --- Masquage : jamais modifiable a distance ---------------------
        mask_all_inputs: {
          allOf: [
            {
              coerce_boolean: true,
            },
          ],
        },
        mask_text_class: {
          type: "string",
        },
        block_class: {
          type: "string",
        },
        capture_net: {
          allOf: [
            {
              coerce_boolean: true,
            },
          ],
        },
        capture_redux: {
          allOf: [
            {
              coerce_boolean: true,
            },
          ],
        },
      },
    },
    theme: {
      type: "object",
      properties: {},
      additionalProperties: true,
    },
    commandline: {
      type: "object",
      properties: {},
      additionalProperties: true,
    },
    proxy: {
      type: "object",
      properties: {
        enable: {
          allOf: [
            {
              coerce_boolean: true,
            },
            {
              must_exist: {
                keep: false,
                keys: ["url"],
              },
            },
          ],
        },
        url: {
          allOf: [
            {
              check_url: true,
            },
          ],
        },
      },
      additionalProperties: false,
    },
  },
  // required: ["url"],
  additionalProperties: true,
};

class Validation {
  constructor(confPath) {
    this.ajv = new Ajv({ coerceTypes: true });
    this.confPath = confPath;
    addKeyWord.bind(this)(confPath);
    this.schema = schema;
    this.validate = this.validate.bind(this);
    this.convertUrl = this.convertUrl.bind(this);
  }

  validate(data) {
    return [this.ajv.validate(this.schema, data), this.ajv.errors];
  }

  convertUrl(url) {
    return convertUrl(url);
  }
}

module.exports = Validation;
