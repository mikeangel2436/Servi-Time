/* ==================================================
   SERVITIME 1.0
   Controlador principal de la aplicación
   ================================================== */

import {
    APP_CONFIG,
    VIEWS,
    STORAGE_KEYS
} from "./config.js";

import {
    auth,
    configureAuthPersistence,
    signInAnonymously,
    observeConnection,
    getFirebaseErrorMessage
} from "./firebase.js";

/* 01. ESTADO GLOBAL */

const state = {
    initialized: false,
    initializing: false,
    currentView: "inicio",
    modules: new Map(),
    loadingModules: new Map(),
    ui: null,
    unsubscribeConnection: null,
    installPrompt: null,
    eventsBound: false
};

/* 02. REGISTRO DE MÓDULOS */

const MODULES = {

    inicio: {
        load: () => import("./inicio.js"),
        init: "initializeHome"
    },

    checador: {
        load: () => import("./checador.js"),
        init: "initializeClock"
    },

    asistencias: {
        load: () => import("./asistencias.js"),
        init: "initializeAttendances"
    },

    bitacora: {
        load: () => import("./bitacora.js"),
        init: "initializeActivities"
    },

    calendario: {
        load: () => import("./calendario.js"),
        init: "initializeCalendar"
    },

    institucion: {
        load: () => import("./institucion.js"),
        init: "initializeInstitution"
    },

    expediente: {
        load: () => import("./expediente.js"),
        init: "initializeProfile"
    },

    estadisticas: {
        load: () => import("./estadisticas.js"),
        init: "initializeStatistics"
    },

    reportes: {
        load: () => import("./reportes.js"),
        init: "initializeReports"
    },

    evidencias: {
        load: () => import("./evidencias.js"),
        init: "initializeEvidences"
    },

    notificaciones: {
        load: () => import("./notificaciones.js"),
        init: "initializeNotifications"
    },

    configuracion: {
        load: () => import("./configuracion.js"),
        init: "initializeSettings"
    },

    respaldos: {
        load: () => import("./respaldos.js"),
        init: "initializeBackups"
    }

};

/* 03. UTILIDADES */

const byId = id => document.getElementById(id);

function setText(id, value) {
    const element = byId(id);

    if (element) {
        element.textContent = value;
    }
}

function readStorage(key, fallback = "") {
    try {
        return localStorage.getItem(key) || fallback;
    } catch {
        return fallback;
    }
}

function writeStorage(key, value) {
    try {
        localStorage.setItem(key, value);
    } catch (error) {
        console.warn("[ServiTime]", error);
    }
}

/* 04. NOTIFICACIONES */

function notify(message, type = "info") {

    if (typeof state.ui?.showToast === "function") {
        state.ui.showToast(message, type);
        return;
    }

    const container = byId("toastContainer");

    if (!container) {
        console.log(message);
        return;
    }

    const toast = document.createElement("div");

    toast.className = `toast ${type}`;
    toast.setAttribute("role", "status");
    toast.textContent = message;

    container.appendChild(toast);

    setTimeout(() => toast.remove(), 5000);

}

/* 05. PANTALLA DE CARGA */

function showLoader(message) {

    const loader = byId("appLoader");

    if (loader) {
        loader.hidden = false;
    }

    setText("loaderMessage", message);

    const retry = byId("loaderRetry");

    if (retry) {
        retry.hidden = true;
    }

}

function hideLoader() {

    const loader = byId("appLoader");

    if (loader) {
        loader.hidden = true;
    }

}

function showStartupError(error) {

    console.error(
        "[ServiTime] Error de inicialización:",
        error
    );

    const message = getFirebaseErrorMessage(error);

    showLoader(message);

    const retry = byId("loaderRetry");

    if (retry) {
        retry.hidden = false;
    }

}

/* 06. AUTENTICACIÓN ANÓNIMA */

async function initializeAuthentication() {

    await configureAuthPersistence();

    if (typeof auth.authStateReady === "function") {
        await auth.authStateReady();
    }

    if (!auth.currentUser) {
        await signInAnonymously(auth);
    }

    const user = auth.currentUser;

    if (!user) {
        throw new Error(
            "No se pudo establecer la identidad del usuario."
        );
    }

    setText("settingsUid", user.uid);

    return user;

}

/* 07. ESTADO DE CONEXIÓN */

function initializeConnection() {

    state.unsubscribeConnection?.();

    state.unsubscribeConnection = observeConnection(
        connection => {

            const dot = byId("connectionDot");

            if (dot) {

                dot.classList.remove(
                    "online",
                    "offline",
                    "error",
                    "connected"
                );

                dot.classList.add(
                    !connection.online
                        ? "offline"
                        : connection.authenticated
                            ? "online"
                            : "error"
                );

            }

            setText(
                "connectionStatus",

                !connection.online
                    ? "Sin conexión"
                    : connection.authenticated
                        ? "Conectado"
                        : "Conectando"
            );

        }
    );

}

/* 08. FECHA ACTUAL */

function updateCurrentDate() {

    const date = new Intl.DateTimeFormat(
        "es-MX",
        {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric"
        }
    ).format(new Date());

    setText(
        "currentDate",
        date.charAt(0).toUpperCase() + date.slice(1)
    );

}

/* 09. TEMA VISUAL */

function applyTheme(theme) {

    const preference = [
        "light",
        "dark",
        "system"
    ].includes(theme) ? theme : "light";

    const resolved = preference === "system"
        ? window.matchMedia(
            "(prefers-color-scheme: dark)"
        ).matches
            ? "dark"
            : "light"
        : preference;

    document.documentElement.dataset.theme = resolved;

    writeStorage(
        STORAGE_KEYS.THEME,
        preference
    );

    const button = byId("themeToggle");

    if (button) {

        button.setAttribute(
            "aria-label",
            resolved === "dark"
                ? "Activar tema claro"
                : "Activar tema oscuro"
        );

        if (typeof state.ui?.icon === "function") {

            button.innerHTML = state.ui.icon(
                resolved === "dark" ? "sun" : "moon",
                22
            );

        }

    }

}

function toggleTheme() {

    const current =
        document.documentElement.dataset.theme;

    applyTheme(
        current === "dark" ? "light" : "dark"
    );

}

/* 10. ICONOS */

function initializeIcons() {

    if (typeof state.ui?.icon !== "function") {
        return;
    }

    document.querySelectorAll("[data-icon]").forEach(
        element => {

            element.innerHTML = state.ui.icon(
                element.dataset.icon,
                22
            );

        }
    );

}

/* 11. MENÚ LATERAL */

function openSidebar() {

    byId("sidebar")?.classList.add("open");

    document.body.classList.add("sidebar-open");

    const overlay = byId("sidebarOverlay");

    if (overlay) {
        overlay.hidden = false;
    }

    byId("menuToggle")?.setAttribute(
        "aria-expanded",
        "true"
    );

}

function closeSidebar() {

    byId("sidebar")?.classList.remove("open");

    document.body.classList.remove("sidebar-open");

    const overlay = byId("sidebarOverlay");

    if (overlay) {
        overlay.hidden = true;
    }

    byId("menuToggle")?.setAttribute(
        "aria-expanded",
        "false"
    );

}

function toggleSidebar() {

    if (byId("sidebar")?.classList.contains("open")) {
        closeSidebar();
    } else {
        openSidebar();
    }

}

/* 12. CARGA DINÁMICA DE MÓDULOS */

export async function loadModule(view) {

    if (state.modules.has(view)) {
        return state.modules.get(view);
    }

    if (state.loadingModules.has(view)) {
        return state.loadingModules.get(view);
    }

    const definition = MODULES[view];

    if (!definition) {
        return null;
    }

    const promise = (async () => {

        try {

            const module = await definition.load();

            const initialize = module[definition.init];

            if (typeof initialize !== "function") {

                throw new Error(
                    `No se encontró ${definition.init} en ${view}.js`
                );

            }

            await initialize();

            state.modules.set(view, module);

            return module;

        } finally {

            state.loadingModules.delete(view);

        }

    })();

    state.loadingModules.set(view, promise);

    return promise;

}

/* 13. MOSTRAR SECCIÓN */

function displayView(view) {

    document.querySelectorAll(".view").forEach(
        section => {

            const active = section.id === `view-${view}`;

            section.hidden = !active;

            section.classList.toggle("active", active);

        }
    );

    document.querySelectorAll(
        ".nav-item[data-view], .mobile-nav-item[data-view]"
    ).forEach(element => {

        const active = element.dataset.view === view;

        element.classList.toggle("active", active);

        if (active) {
            element.setAttribute("aria-current", "page");
        } else {
            element.removeAttribute("aria-current");
        }

    });

    setText("pageTitle", VIEWS[view] || "ServiTime");

    document.title =
        `${VIEWS[view] || "Inicio"} | ${APP_CONFIG.name}`;

    state.currentView = view;

    writeStorage(STORAGE_KEYS.LAST_VIEW, view);

    closeSidebar();

    window.scrollTo({
        top: 0,
        behavior: "instant"
    });

}

/* 14. NAVEGACIÓN PRINCIPAL */

export async function navigate(view) {

    if (!Object.hasOwn(VIEWS, view)) {
        view = "inicio";
    }

    displayView(view);

    try {

        await loadModule(view);

    } catch (error) {

        console.error(
            `[ServiTime] Error en ${view}:`,
            error
        );

        notify(
            `No se pudo inicializar ${VIEWS[view]}. Revisa la consola.`,
            "warning"
        );

    }

}

/* 15. EVENTOS DE NAVEGACIÓN */

function handleNavigation(event) {

    const target = event.target.closest("[data-view]");

    if (!target) return;

    const view = target.dataset.view;

    if (!Object.hasOwn(VIEWS, view)) return;

    event.preventDefault();

    navigate(view);

}

/* 16. INSTALACIÓN PWA */

function handleInstallPrompt(event) {

    event.preventDefault();

    state.installPrompt = event;

    const button = byId("installButton");

    if (button) {
        button.hidden = false;
    }

}

async function installApplication() {

    if (!state.installPrompt) return;

    try {

        await state.installPrompt.prompt();

        await state.installPrompt.userChoice;

    } catch (error) {

        console.warn("[ServiTime] Instalación:", error);

    } finally {

        state.installPrompt = null;

        const button = byId("installButton");

        if (button) {
            button.hidden = true;
        }

    }

}

function handleAppInstalled() {

    state.installPrompt = null;

    const button = byId("installButton");

    if (button) {
        button.hidden = true;
    }

    notify(
        "ServiTime se instaló correctamente.",
        "success"
    );

}

/* 17. SERVICE WORKER */

async function registerServiceWorker() {

    if (!("serviceWorker" in navigator)) {
        return;
    }

    try {

        const response = await fetch(
            "./sw.js",
            { cache: "no-store" }
        );

        if (!response.ok) return;

        const source = await response.text();

        if (!source.trim()) return;

        await navigator.serviceWorker.register(
            "./sw.js",
            { scope: "./" }
        );

    } catch (error) {

        console.warn(
            "[ServiTime] Service Worker:",
            error
        );

    }

}

/* 18. EVENTOS GLOBALES */

function bindGlobalEvents() {

    if (state.eventsBound) return;

    document.addEventListener(
        "click",
        handleNavigation
    );

    byId("menuToggle")?.addEventListener(
        "click",
        toggleSidebar
    );

    byId("mobileMore")?.addEventListener(
        "click",
        toggleSidebar
    );

    byId("sidebarOverlay")?.addEventListener(
        "click",
        closeSidebar
    );

    byId("themeToggle")?.addEventListener(
        "click",
        toggleTheme
    );

    byId("notificationButton")?.addEventListener(
        "click",
        () => navigate("notificaciones")
    );

    byId("loaderRetry")?.addEventListener(
        "click",
        initializeApp
    );

    byId("installButton")?.addEventListener(
        "click",
        installApplication
    );

    window.addEventListener(
        "beforeinstallprompt",
        handleInstallPrompt
    );

    window.addEventListener(
        "appinstalled",
        handleAppInstalled
    );

    document.addEventListener(
        "keydown",
        event => {

            if (event.key === "Escape") {
                closeSidebar();
            }

        }
    );

    document.addEventListener(
        "visibilitychange",
        () => {

            if (!document.hidden) {
                updateCurrentDate();
            }

        }
    );

    window.matchMedia(
        "(prefers-color-scheme: dark)"
    ).addEventListener("change", () => {

        if (
            readStorage(STORAGE_KEYS.THEME) === "system"
        ) {
            applyTheme("system");
        }

    });

    state.eventsBound = true;

}

/* 19. INICIALIZACIÓN DE INTERFAZ */

async function initializeInterface() {

    state.ui = await import("./ui.js");

    if (typeof state.ui.initializeUI === "function") {
        await state.ui.initializeUI();
    }

    initializeIcons();

    applyTheme(
        readStorage(STORAGE_KEYS.THEME, "light")
    );

    updateCurrentDate();

}

/* 20. INICIALIZACIÓN GENERAL */

export async function initializeApp() {

    if (state.initializing || state.initialized) {
        return;
    }

    state.initializing = true;

    bindGlobalEvents();

    try {

        showLoader("Preparando ServiTime...");

        await initializeInterface();

        showLoader("Conectando con Firebase...");

        await initializeAuthentication();

        initializeConnection();

        showLoader("Preparando tu panel principal...");

        displayView("inicio");

        try {

            await loadModule("inicio");

        } catch (error) {

            console.error(
                "[ServiTime] Error en el panel principal:",
                error
            );

            notify(
                "El panel principal no pudo cargar. Revisa la consola.",
                "warning"
            );

        }

        state.initialized = true;

        hideLoader();

        registerServiceWorker();

        console.info(
            `[ServiTime] Versión ${APP_CONFIG.version} iniciada.`
        );

    } catch (error) {

        showStartupError(error);

    } finally {

        state.initializing = false;

    }

}

/* 21. INICIO AUTOMÁTICO */

if (document.readyState === "loading") {

    document.addEventListener(
        "DOMContentLoaded",
        initializeApp,
        { once: true }
    );

} else {

    initializeApp();

}

/* FIN DEL CONTROLADOR PRINCIPAL SERVITIME */