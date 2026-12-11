// --- CONSTANTES Y ESTADO ---
const MENU = document.querySelector("#menu");
const ROUTER = document.querySelector("#ruteo");
const ION_ROUTER = document.querySelector("ion-router"); // El que manda en las URLs
const NAV = document.querySelector("ion-nav");
const URL_BASE = "https://goalify.develotion.com/";

function SesionGoalifyActiva() {
    return Boolean(localStorage.getItem("token") && localStorage.getItem("userId"));
}

function LimpiarSesionGoalify() {
    ["token", "userId", "goalify.username"].forEach((key) =>
        localStorage.removeItem(key)
    );
}

function ActualizarSesionHabitos(authenticated, requestPermission = false) {
    window.dispatchEvent(new CustomEvent("goalifySessionChange", {
        detail: { authenticated, requestPermission }
    }));
}

// Pantallas
const HOME = document.querySelector("#pantalla-home");
const REGISTRO = document.querySelector("#pantalla-registro");
const LOGIN = document.querySelector("#pantalla-login");
const VER_EVALUACIONES = document.querySelector("#pantalla-listar-evaluaciones");
const AGREGAR_EVALUACION = document.querySelector("#pantalla-alta-evaluacion");
const FILTRO_EVALUACIONES = document.querySelector("#pantalla-filtro-evaluaciones");
const MAPA = document.querySelector("#pantalla-mapa");
const HABITOS = document.querySelector("#pantalla-habitos");

let objetivosCargados = {};
let mapaL = null;
let loadingElement = null;

// --- INICIO ---
Inicio();

function Inicio() {
    Eventos();
    ArmarMenu();
}

function Eventos() {
    ROUTER.addEventListener("ionRouteDidChange", Navegar);
    document.querySelector("#btnRegistrarse").addEventListener("click", TomarDatosRegistro);
    document.querySelector("#btnLogin").addEventListener("click", TomarDatosLogin);
    document.querySelector("#btnAgregarEvaluacion").addEventListener("click", AgregarEvaluacion);
    document.querySelector("#btnAplicarFiltro").addEventListener("click", FiltrarEvaluaciones);
    document.querySelector("#btnLogOutMenu").addEventListener("click", LogOut);
}

// --- NAVEGACIÓN (CONTROL TOTAL) ---
function Navegar(evt) {
    OcultarPantallas();
    const ruta = evt.detail.to;

    if (ruta === "/habitos" && !SesionGoalifyActiva()) {
        invokeToast("Inicia sesión para acceder a tus hábitos.", "warning");
        ION_ROUTER.push("/login");
        return;
    } else if (ruta === "/" || ruta === "") {
        HOME.style.display = "block";
    } else if (ruta === "/registro") {
        REGISTRO.style.display = "block";
        PoblarSelectPaises();
    } else if (ruta === "/login") {
        LOGIN.style.display = "block";
    } else if (ruta === "/ver-evaluaciones") {
        VER_EVALUACIONES.style.display = "block";
        CargarEvaluaciones();
        ActualizarDashboard();
    } else if (ruta === "/agregar-evaluacion") {
        AGREGAR_EVALUACION.style.display = "block";
        PoblarSelectObjetivos();
    } else if (ruta === "/filtro-evaluaciones") {
        FILTRO_EVALUACIONES.style.display = "block";
        FiltrarEvaluaciones(); 
    } else if (ruta === "/habitos") {
        HABITOS.style.display = "block";
    } else if (ruta === "/mapa") {
        MAPA.style.display = "block";
        ActualizarDashboard();
        setTimeout(() => { CrearMapa(); }, 300);
    }
}

function OcultarPantallas() {
    const pantallas = [HOME, REGISTRO, LOGIN, VER_EVALUACIONES, AGREGAR_EVALUACION, FILTRO_EVALUACIONES, MAPA, HABITOS];
    pantallas.forEach(p => { if(p) p.style.display = "none"; });
}

function ArmarMenu() {
    const hayToken = SesionGoalifyActiva();
    const menuContenedor = document.querySelector("#menu-opciones");
    const btnSalir = document.querySelector("#btnLogOutMenu");
    
    if (hayToken) {
        menuContenedor.innerHTML = `
            <ion-item href="/habitos" onclick="CerrarMenu()"> <ion-icon name="checkbox-outline" slot="start"></ion-icon> Hábitos</ion-item>
            <ion-item href="/ver-evaluaciones" onclick="CerrarMenu()"> <ion-icon name="list" slot="start"></ion-icon> Mi Progreso</ion-item>
            <ion-item href="/agregar-evaluacion" onclick="CerrarMenu()"> <ion-icon name="add-circle" slot="start"></ion-icon> Nueva Meta</ion-item>
            <ion-item href="/mapa" onclick="CerrarMenu()"> <ion-icon name="map" slot="start"></ion-icon> Comunidad</ion-item>
        `;
        btnSalir.style.display = "block";
    } else {
        menuContenedor.innerHTML = `
            <ion-item href="/habitos" onclick="CerrarMenu()"> <ion-icon name="checkbox-outline" slot="start"></ion-icon> Hábitos</ion-item>
            <ion-item href="/registro" onclick="CerrarMenu()">Registro</ion-item>
            <ion-item href="/login" onclick="CerrarMenu()">Login</ion-item>
        `;
        btnSalir.style.display = "none";
    }
}

function CerrarMenu() { MENU.close(); }

// --- USUARIOS ---
async function LogOut(e) {
    // 0. Frenamos cualquier navegación automática
    if (e) {
        e.preventDefault();
        e.stopPropagation();
    }

    // 1. Creamos el cartel
    const alert = document.createElement('ion-alert');
    alert.header = 'Cerrar Sesión';
    alert.message = '¿Estás seguro de que quieres salir?';
    alert.mode = 'ios';
    alert.buttons = [
        {
            text: 'Cancelar',
            role: 'cancel',
            cssClass: 'secondary'
        },
        {
            text: 'Sí, salir',
            role: 'destructive',
            handler: async () => {
                LimpiarSesionGoalify();
                await window.actualizarSesionHabitos?.(false);
                
                if (typeof MENU !== 'undefined' && MENU) {
                    MENU.close();
                }

                // Pequeño delay para que el alert cierre visualmente antes del refresh
                setTimeout(() => {
                    window.location.href = window.location.origin + window.location.pathname;
                }, 100);
            }
        }
    ];

    document.body.appendChild(alert);
    return await alert.present();
}
async function TomarDatosRegistro() {
    const usuario = document.querySelector("#txtRegistroNombre").value;
    const password = document.querySelector("#txtRegistroPassword").value;
    const idPais = document.querySelector("#slcRegistroPais").value;

    if (!usuario || !password || !idPais) return invokeToast("Completa los campos", "warning");

    await PrenderLoading("Registrando...");
    try {
        const response = await fetch(`${URL_BASE}usuarios.php`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ usuario, password, idPais: Number(idPais) })
        });
        if (response.ok) {
            invokeToast("¡Cuenta creada!", "success");
            ION_ROUTER.push("/login");
        } else {
            const data = await response.json();
            invokeToast(data.mensaje || "Error al registrar");
        }
    } catch (e) { invokeToast("Error de conexión"); }
    finally { ApagarLoading(); }
}

async function ConfirmarLogOut() {
    const alert = document.createElement('ion-alert');
    alert.header = 'Cerrar Sesión';
    alert.message = '¿Deseas salir de Goalify?';
    alert.mode = 'ios';
    alert.buttons = [
        {
            text: 'No',
            role: 'cancel',
            cssClass: 'secondary'
        },
        {
            text: 'Sí, salir',
            role: 'destructive',
            handler: async () => {
                LimpiarSesionGoalify();
                await window.actualizarSesionHabitos?.(false);

                if (typeof MENU !== 'undefined' && MENU) {
                    MENU.close();
                }

                // Redirección infalible
                window.location.href = window.location.origin + window.location.pathname;
            }
        }
    ];

    document.body.appendChild(alert);
    return await alert.present();
}

async function TomarDatosLogin() {
    const usuario = document.querySelector("#txtLoginNombre").value;
    const password = document.querySelector("#txtLoginPassword").value;

    if (!usuario || !password) return invokeToast("Ingresa tus datos");

    await PrenderLoading("Entrando...");
    try {
        const response = await fetch(`${URL_BASE}login.php`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ usuario, password })
        });
        const data = await response.json();
        if (response.ok) {
            localStorage.setItem("token", data.token);
            localStorage.setItem("userId", data.id);
            ActualizarSesionHabitos(true, true);
            ArmarMenu();
            ION_ROUTER.push("/ver-evaluaciones");
        } else {
            invokeToast(data.mensaje || "Error de login", "danger");
        }
    } catch (e) { invokeToast("Error de conexión"); }
    finally { ApagarLoading(); }
}

// --- EVALUACIONES ---
async function CargarEvaluaciones() {
    const listaEvaluaciones = document.querySelector("#lista-evaluaciones");
    if (!listaEvaluaciones) return;

    listaEvaluaciones.innerHTML = `
    <div class="eval-card" style="opacity: 0.5; display: flex; align-items: center; padding: 15px; background: white; border-radius: 16px; margin-bottom: 12px;">
        <ion-skeleton-text animated style="width: 40px; height: 40px; border-radius: 50%"></ion-skeleton-text>
        <div style="flex: 1; margin-left: 15px">
            <ion-skeleton-text animated style="width: 60%; height: 15px; margin-bottom: 8px;"></ion-skeleton-text>
            <ion-skeleton-text animated style="width: 40%; height: 10px;"></ion-skeleton-text>
        </div>
    </div>`.repeat(4);

    try {
        if (Object.keys(objetivosCargados).length === 0) await PoblarSelectObjetivos();
        const evaluaciones = await ObtenerEvaluaciones();

        if (!evaluaciones || evaluaciones.length === 0) {
            listaEvaluaciones.innerHTML = `<div style="text-align: center; padding: 40px 20px;"><ion-icon name="file-tray-outline" style="font-size: 64px; color: #ccc;"></ion-icon><p style="color: #888;">No hay registros.</p></div>`;
            return;
        }
        RenderizarCards(evaluaciones, listaEvaluaciones);
    } catch (error) {
        listaEvaluaciones.innerHTML = `<p style="text-align:center; color:red;">${error.message}</p>`;
    }
}

async function AgregarEvaluacion() {
    const token = localStorage.getItem("token");
    const userId = localStorage.getItem("userId");
    const idObjetivo = document.querySelector("#slcObjetivos").value;
    const calificacion = parseInt(document.querySelector("#nmbCalificacion").value);
    const fecha = document.querySelector("#datetimeFechaEvaluacion").value?.split("T")[0];

    if (!idObjetivo || isNaN(calificacion) || !fecha) return invokeToast("Faltan datos", "warning");
    
    await PrenderLoading("Guardando...");
    try {
        const response = await fetch(`${URL_BASE}evaluaciones.php`, {
            method: "POST",
            headers: { "Content-Type": "application/json", "token": token, "iduser": userId },
            body: JSON.stringify({ idObjetivo: Number(idObjetivo), idUsuario: Number(userId), calificacion, fecha })
        });

        if (response.ok) {
            invokeToast("¡Meta guardada!", "success", "checkmark-circle");
            document.querySelector("#nmbCalificacion").value = "";
            ION_ROUTER.push("/ver-evaluaciones"); // <--- VUELVE AL LISTADO
        } else {
            const err = await response.json();
            invokeToast(err.mensaje, "danger");
        }
    } catch (e) { invokeToast("Error al guardar"); }
    finally { ApagarLoading(); }
}

function RenderizarCards(lista, contenedor) {
    let html = "";
    
    // Invertimos la lista para que el último elemento (el más nuevo) sea el primero
    const listaInvertida = [...lista].reverse();

    listaInvertida.forEach(ev => {
        const fechaObj = parseFechaLocal(ev.fecha);
        const fechaFormateada = fechaObj.toLocaleDateString("es-ES");
        const objetivoFull = objetivosCargados[ev.idObjetivo] || "🎯 Objetivo";
        const emoji = objetivoFull.split(" ")[0];
        const nombre = objetivoFull.replace(emoji, "").trim();

        let claseColor = ev.calificacion > 0 ? "card-positive" : (ev.calificacion < 0 ? "card-negative" : "card-neutral");

        html += `
            <div class="eval-card ${claseColor}">
                <div class="eval-icon">${emoji}</div>
                <div class="eval-info">
                    <p class="eval-name">${nombre}</p>
                    <p class="eval-date">${fechaFormateada}</p>
                </div>
                <div class="eval-score">${ev.calificacion}</div>
                <ion-button fill="clear" color="danger" onclick="prepararEliminacion(${ev.id})">
                    <ion-icon name="trash-outline"></ion-icon>
                </ion-button>
            </div>
        `;
    });
    contenedor.innerHTML = html;
}

async function ObtenerEvaluaciones() {
    const response = await fetch(`${URL_BASE}evaluaciones.php?idUsuario=${localStorage.getItem("userId")}`, {
        headers: {
            "Content-Type": "application/json",
            "token": localStorage.getItem("token"),
            "iduser": localStorage.getItem("userId")
        }
    });
    const data = await response.json();
    return data.evaluaciones || [];
}

async function prepararEliminacion(id) {
    const alert = document.createElement('ion-alert');
    alert.header = '¿Eliminar?';
    alert.message = 'Se borrará permanentemente.';
    alert.mode = 'ios';
    alert.buttons = [
        { text: 'No', role: 'cancel' },
        { text: 'Eliminar', role: 'destructive', handler: () => EjecutarEliminacion(id) }
    ];
    document.body.appendChild(alert);
    alert.present();
}

async function EjecutarEliminacion(id) {
    await PrenderLoading("Borrando...");
    try {
        const response = await fetch(`${URL_BASE}evaluaciones.php?idEvaluacion=${id}`, {
            method: "DELETE",
            headers: {
                "Content-Type": "application/json",
                "token": localStorage.getItem("token"),
                "iduser": localStorage.getItem("userId")
            }
        });
        if (response.ok) {
            invokeToast("Eliminado", "success");
            CargarEvaluaciones();
            ActualizarDashboard();
        }
    } catch (e) { invokeToast("Error al borrar"); }
    finally { ApagarLoading(); }
}

// --- DASHBOARD ---
async function ActualizarDashboard() {
    const userId = localStorage.getItem("userId");
    const token = localStorage.getItem("token");
    if (!token) return;

    try {
        const response = await fetch(`${URL_BASE}evaluaciones.php?idUsuario=${userId}`, {
            headers: {
                "Content-Type": "application/json",
                "token": token,
                "iduser": userId
            }
        });
        const data = await response.json();
        const lista = data.evaluaciones || [];

        const promedio = lista.length > 0 ? (lista.reduce((a, b) => a + b.calificacion, 0) / lista.length).toFixed(1) : "--";
        const hoyStr = new Date().toISOString().split("T")[0];
        const hoyEv = lista.find(ev => ev.fecha === hoyStr);

        document.querySelectorAll("#puntajeGlobalListar, #puntajeGlobalMapa").forEach(el => el.textContent = promedio);
        document.querySelectorAll("#puntajeDiarioListar, #puntajeDiarioMapa").forEach(el => el.textContent = hoyEv ? hoyEv.calificacion : "--");
    } catch (e) { console.warn("Dashboard offline"); }
}

async function FiltrarEvaluaciones() {
    const rango = document.querySelector("#slcRangoFechas").value;
    const listaFiltro = document.querySelector("#lista-evaluaciones-filtradas");
    if (!listaFiltro) return;

    await PrenderLoading("Filtrando...");
    try {
        const evaluaciones = await ObtenerEvaluaciones();
        const hoy = new Date();
        hoy.setHours(0, 0, 0, 0);

        let filtradas = evaluaciones.filter(ev => {
            if (rango === "todo") return true;
            const fechaEv = parseFechaLocal(ev.fecha);
            const diferenciaDias = (hoy - fechaEv) / (1000 * 60 * 60 * 24);
            return rango === "semana" ? diferenciaDias <= 7 : diferenciaDias <= 30;
        });

        document.querySelector("#txtResumenFiltro").textContent = `Resultados: ${filtradas.length}`;
        RenderizarCards(filtradas, listaFiltro);
    } catch (e) { invokeToast("Error filtros"); }
    finally { ApagarLoading(); }
}

// --- MAPA ---
function CrearMapa() {
    if (mapaL) mapaL.remove();
    mapaL = L.map('map', { zoomControl: false }).setView([-34.89, -56.15], 2);
    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', {
        attribution: 'Tiles &copy; Esri',
        maxZoom: 20
    }).addTo(mapaL);
    CargarMarcadores();
}

async function CargarMarcadores() {
    try {
        const [resP, resU] = await Promise.all([
            fetch(`${URL_BASE}paises.php`),
            fetch(`${URL_BASE}usuariosPorPais.php`, {
                headers: {
                    "Content-Type": "application/json",
                    "iduser": localStorage.getItem("userId"),
                    "token": localStorage.getItem("token")
                }
            })
        ]);
        const paisesInfo = (await resP.json()).paises;
        const usuariosPais = (await resU.json()).paises;

        usuariosPais.forEach(up => {
            const p = paisesInfo.find(
                info => String(info.id) === String(up.id)
            );
            const coordinates = p
                ? [Number(p.latitude), Number(p.longitude)]
                : null;
            if (
                coordinates &&
                coordinates.every(Number.isFinite)
            ) {
                const cantidad = Number(up.cantidadDeUsuarios) || 0;
                const marker = L.marker(coordinates, {
                    icon: L.divIcon({
                        className: "user-count-marker",
                        html: `<span>${cantidad}</span>`,
                        iconSize: [38, 38],
                        iconAnchor: [19, 19],
                        popupAnchor: [0, -20]
                    })
                }).addTo(mapaL);
                marker.on('click', () => {
                    document.querySelector("#sheet-country-name").textContent =
                        p?.name || up.nombre || "País";
                    document.querySelector("#sheet-user-count").textContent = `${cantidad} Usuarios`;
                    document.querySelector("#country-details-sheet").classList.add("active");
                });
            }
        });
        setTimeout(() => mapaL.invalidateSize(), 200);
    } catch (e) { console.error("Mapa offline"); }
}

function cerrarPanelMapa() { document.querySelector("#country-details-sheet").classList.remove("active"); }

// --- UTILS ---
async function PoblarSelectPaises() {
    const res = await fetch(`${URL_BASE}paises.php`);
    const data = await res.json();
    const select = document.querySelector("#slcRegistroPais");
    if(select) select.innerHTML = data.paises.map(p => `<ion-select-option value="${p.id}">${p.name}</ion-select-option>`).join("");
}

async function PoblarSelectObjetivos() {
    const res = await fetch(`${URL_BASE}objetivos.php`, {
        headers: {
            "Content-Type": "application/json",
            "token": localStorage.getItem("token"),
            "iduser": localStorage.getItem("userId")
        }
    });
    const data = await res.json();
    const select = document.querySelector("#slcObjetivos");
    if (!select) return;
    select.innerHTML = data.objetivos.map(o => {
        const nombre = `${decodeHtml(o.emoji)} ${o.nombre}`;
        objetivosCargados[o.id] = nombre;
        return `<ion-select-option value="${o.id}">${nombre}</ion-select-option>`;
    }).join("");
}

function decodeHtml(html) {
    const txt = document.createElement("textarea");
    txt.innerHTML = html;
    return txt.value;
}

function parseFechaLocal(s) {
    const p = s.split("-");
    return new Date(p[0], p[1] - 1, p[2]);
}

// --- INTERFAZ UNIFICADA (SIN DUPLICADOS) ---
async function PrenderLoading(mensaje) {
    if (loadingElement) return;
    loadingElement = document.createElement('ion-loading');
    loadingElement.message = mensaje;
    loadingElement.mode = "ios";
    document.body.appendChild(loadingElement);
    return await loadingElement.present();
}

async function ApagarLoading() {
    if (loadingElement) {
        await loadingElement.dismiss();
        loadingElement = null;
    }
}

async function invokeToast(message, color = "dark", icon = "information-circle-outline") {
    const toast = document.createElement("ion-toast");
    toast.message = message;
    toast.duration = 2000;
    toast.color = color;
    toast.mode = "ios";
    toast.icon = icon;
    toast.position = "top";
    document.body.appendChild(toast);
    return toast.present();
}