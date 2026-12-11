const fs = require("node:fs");
const path = require("node:path");
const postcss = require(
  "C:\\Users\\Equipo\\OneDrive\\Escritorio\\TheHabitsApp\\node_modules\\postcss"
);
const selectorParser = require(
  "C:\\Users\\Equipo\\OneDrive\\Escritorio\\TheHabitsApp\\node_modules\\postcss-selector-parser"
);
const esbuild = require(
  "C:\\Users\\Equipo\\OneDrive\\Escritorio\\TheHabitsApp\\node_modules\\esbuild"
);

const root = __dirname;
const target = path.join(root, "..");
const habitsRoot =
  "C:\\Users\\Equipo\\OneDrive\\Escritorio\\TheHabitsApp";
const targetHtmlPath = path.join(target, "www", "index.html");
const habitsHtmlPath = path.join(habitsRoot, "www", "index.html");
const habitsCssPath = path.join(habitsRoot, "www", "assets", "app.css");
const habitsJsPath = path.join(habitsRoot, "app.js");

function scopeStyles(css) {
  const parsed = postcss.parse(css);
  parsed.walkRules((rule) => {
    rule.selector = selectorParser((selectors) => {
      selectors.walk((selector) => {
        if (selector.type !== "selector") {
          return;
        }
        const first = selector.first;
        if (first?.type === "pseudo" && first.value === ":root") {
          first.replaceWith(
            selectorParser.id({ value: "pantalla-habitos" })
          );
          return;
        }
        selector.prepend(
          selectorParser.id({ value: "pantalla-habitos" })
        );
        selector.prepend(selectorParser.combinator({ value: " " }));
      });
    }).processSync(rule.selector);
  });
  return parsed.toString();
}

function inlineFonts(css) {
  return css.replace(
    /url\(["']\.\/fonts\/([^"']+)["']\)/g,
    (_, fileName) => {
      const font = fs.readFileSync(
        path.join(habitsRoot, "assets", "fonts", fileName)
      );
      return `url("data:font/truetype;base64,${font.toString("base64")}")`;
    }
  );
}

function extractHabitsMarkup(html) {
  const mainStart = html.indexOf('<main class="app-shell container">');
  const mainEnd = html.indexOf("</main>", mainStart) + "</main>".length;
  const dialogStart = html.indexOf('<dialog id="activity-dialog"');
  const dialogEnd =
    html.indexOf("</dialog>", dialogStart) + "</dialog>".length;
  if ([mainStart, mainEnd, dialogStart, dialogEnd].some((value) => value < 0)) {
    throw new Error("No se pudo leer el marcado de hábitos.");
  }

  let markup = html.slice(mainStart, mainEnd);
  markup = markup.replace(
    /<script src="\.\.\/app\.js" defer><\/script>/,
    ""
  );
  markup = markup.replace(
    /<nav class="app-switcher"[\s\S]*?<\/nav>/,
    ""
  );
  markup = markup.replace(
    /<div id="habits-view">/,
    '<div id="habits-view">'
  );
  markup = markup.replace(
    /<section id="goalify-view"[\s\S]*?<\/section>\s*<\/main>/,
    "</main>"
  );

  const dialog = html.slice(dialogStart, dialogEnd);
  return `${markup}\n${dialog}`;
}

function buildHabitsScript() {
  let source = fs.readFileSync(habitsJsPath, "utf8");
  source = source.replace(
    /import \{ initializeGoalify \} from "\.\/goalify\.mjs";\r?\n/,
    ""
  );
  source = source.replace(/\s+initializeGoalify\(\);\r?\n/, "");
  source = source.replace(
    "async function syncNotifications(requestPermission) {",
    `function hasGoalifySession() {
  return Boolean(
    localStorage.getItem("token") && localStorage.getItem("userId")
  );
}

async function cancelHabitNotifications() {
  if (!Capacitor.isNativePlatform()) {
    return;
  }
  const pending = await LocalNotifications.getPending();
  if (pending.notifications.length > 0) {
    await LocalNotifications.cancel({
      notifications: pending.notifications.map(({ id }) => ({ id })),
    });
  }
  await clearDeliveredReminderNotifications();
}

async function updateHabitNotificationsForSession(
  authenticated,
  requestPermission = false
) {
  if (!authenticated || !hasGoalifySession()) {
    await cancelHabitNotifications();
    return;
  }
  await syncNotifications(requestPermission);
}

async function syncNotifications(requestPermission) {`
  );
  source = source.replace(
    "async function applyWidgetActions() {",
    `async function applyWidgetActions() {
  if (!hasGoalifySession()) {
    return;
  }`
  );
  source = source.replace(
    "async function initialize() {",
    `async function initialize() {`
  );
  source = source.replace(
    "  if (Capacitor.isNativePlatform()) {",
    `  window.actualizarSesionHabitos = updateHabitNotificationsForSession;
  window.addEventListener("goalifySessionChange", (event) => {
    void updateHabitNotificationsForSession(
      event.detail.authenticated,
      event.detail.requestPermission
    ).catch(showError);
  });

  if (Capacitor.isNativePlatform()) {`
  );
  source = source.replace(
    "      await syncNotifications(false);",
    "      await updateHabitNotificationsForSession(hasGoalifySession());"
  );
  source = source.replace(
    "            await syncNotifications(false);",
    "            await updateHabitNotificationsForSession(hasGoalifySession());"
  );
  source = source.replace(
    "          void clearDeliveredReminderNotifications().then(() => syncNotifications(false)).catch(showError);",
    "          void clearDeliveredReminderNotifications().then(() => updateHabitNotificationsForSession(hasGoalifySession())).catch(showError);"
  );
  const result = esbuild.buildSync({
    stdin: {
      contents: source,
      resolveDir: habitsRoot,
      sourcefile: "app.js",
      loader: "js",
    },
    bundle: true,
    platform: "browser",
    target: "es2020",
    format: "iife",
    write: false,
  });
  return result.outputFiles[0].text;
}

function addHabitsPage(html, markup) {
  if (html.includes('<page-habitos class="ion-page" id="pantalla-habitos"')) {
    return html;
  }
  const page = `
      <page-habitos class="ion-page" id="pantalla-habitos" style="display: none">
        <ion-header class="ion-no-border">
          <ion-toolbar color="primary">
            <ion-buttons slot="start">
              <ion-menu-button></ion-menu-button>
            </ion-buttons>
            <ion-title>Hábitos</ion-title>
            <ion-buttons slot="end">
              <ion-button id="add-activity" color="light">
                <ion-icon slot="start" name="add-circle-outline"></ion-icon>
                Nueva actividad
              </ion-button>
            </ion-buttons>
          </ion-toolbar>
        </ion-header>
        <ion-content>
          ${markup}
        </ion-content>
      </page-habitos>`;
  return html.replace(
    "      <ion-alert-controller></ion-alert-controller>",
    `${page}\n      <ion-alert-controller></ion-alert-controller>`
  );
}

function addRoute(html) {
  if (html.includes('url="/habitos"')) {
    return html;
  }
  return html.replace(
    '        <ion-route url="/login" component="page-login"></ion-route>',
    '        <ion-route url="/login" component="page-login"></ion-route>\n        <ion-route url="/habitos" component="page-habitos"></ion-route>'
  );
}

function addSessionCleanup(html) {
  html = html.replace(
    'const URL_BASE = "https://goalify.develotion.com/";',
    `const URL_BASE = "https://goalify.develotion.com/";

function LimpiarSesionGoalify() {
    ["token", "userId", "goalify.username"].forEach((key) =>
        localStorage.removeItem(key)
    );
}`
  );
  return html.replace(/localStorage\.clear\(\);/g, "LimpiarSesionGoalify();");
}

function addNavigation(html) {
  html = html.replace(
    /const HABITOS = document\.querySelector\("#pantalla-habitos"\);\r?\nconst HABITOS = document\.querySelector\("#pantalla-habitos"\);/,
    'const HABITOS = document.querySelector("#pantalla-habitos");'
  );
  if (!html.includes('const HABITOS = document.querySelector("#pantalla-habitos");')) {
    html = html.replace(
      "const MAPA = document.querySelector(\"#pantalla-mapa\");",
      'const MAPA = document.querySelector("#pantalla-mapa");\nconst HABITOS = document.querySelector("#pantalla-habitos");'
    );
  }
  if (!html.includes('ruta === "/habitos"')) {
    html = html.replace(
      '    } else if (ruta === "/mapa") {\n        MAPA.style.display = "block";',
      '    } else if (ruta === "/habitos") {\n        HABITOS.style.display = "block";\n    } else if (ruta === "/mapa") {\n        MAPA.style.display = "block";'
    );
  }
  if (!html.includes("MAPA, HABITOS]")) {
    html = html.replace(
      "const pantallas = [HOME, REGISTRO, LOGIN, VER_EVALUACIONES, AGREGAR_EVALUACION, FILTRO_EVALUACIONES, MAPA];",
      "const pantallas = [HOME, REGISTRO, LOGIN, VER_EVALUACIONES, AGREGAR_EVALUACION, FILTRO_EVALUACIONES, MAPA, HABITOS];"
    );
  }
  return html;
}

function inlineHabitsAssets(html, markup) {
  const logoPath = path.join(target, "www", "img", "logo.png");
  const logo = fs.readFileSync(logoPath).toString("base64");
  markup = markup.replace(
    'src="./assets/goalify-logo.png"',
    `src="data:image/png;base64,${logo}"`
  );
  return { html, markup };
}

function replaceBlockedTileProvider(html) {
  return html.replaceAll(
    "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}"
  ).replaceAll(
    "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png",
    "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}"
  );
}

function addMapApiContentType(html) {
  return html.replace(
    'fetch(`${URL_BASE}usuariosPorPais.php`, { headers: { "iduser": localStorage.getItem("userId"), "token": localStorage.getItem("token") }})',
    `fetch(\`\${URL_BASE}usuariosPorPais.php\`, {
                headers: {
                    "Content-Type": "application/json",
                    "iduser": localStorage.getItem("userId"),
                    "token": localStorage.getItem("token")
                }
            })`
  );
}

let html = fs.readFileSync(targetHtmlPath, "utf8");
let habitsMarkup = extractHabitsMarkup(fs.readFileSync(habitsHtmlPath, "utf8"));
({ html, markup: habitsMarkup } = inlineHabitsAssets(html, habitsMarkup));

const habitsCss = inlineFonts(fs.readFileSync(habitsCssPath, "utf8"));
const scopedCss = scopeStyles(habitsCss);
if (!html.includes('@charset "UTF-8";')) {
  html = html.replace(
    "    </style>",
    `${scopedCss}\n\n      #pantalla-habitos {\n        --background: #ffffff;\n        background: #ffffff;\n      }\n\n      #pantalla-habitos ion-content {\n        --background: #ffffff;\n      }\n\n      #pantalla-habitos .app-shell {\n        width: 100%;\n        margin: 0 auto;\n          }

    .user-count-marker {
      border: 0;
      background: transparent;
    }

    .user-count-marker span {
      display: grid;
      width: 38px;
      height: 38px;
      place-items: center;
      border: 3px solid #ffffff;
      border-radius: 50%;
      background: #08cdc2;
      box-shadow: 0 4px 14px rgba(9, 26, 46, 0.35);
      color: #091a2e;
      font-family: "DM Sans", sans-serif;
      font-size: 0.82rem;
      font-weight: 800;
    }\n    </style>`
  );
}

html = addRoute(html);
html = addHabitsPage(html, habitsMarkup);
html = addSessionCleanup(html);
html = addNavigation(html);
html = replaceBlockedTileProvider(html);
html = addMapApiContentType(html);

const goalifyScript = fs.readFileSync(
  path.join(target, "www", "js", "codigo.js"),
  "utf8"
);
const habitsScript = buildHabitsScript();
const appEnd = html.indexOf("    </ion-app>");
if (appEnd < 0) {
  throw new Error("No se encontró el cierre de ion-app.");
}
const appEndLength = "    </ion-app>".length;
html =
  html.slice(0, appEnd + appEndLength) +
  `\n\n    <script>\n${goalifyScript}\n    </script>\n    <script>\n${habitsScript}\n    </script>\n  </body>\n</html>\n`;

fs.writeFileSync(targetHtmlPath, html);
