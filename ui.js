/* ==================================================
   SERVITIME 1.0
   Administración de interfaz de usuario
   ================================================== */

/* 01. IMPORTACIONES */

import {
    APP_CONFIG,
    VIEWS,
    UI_CONFIG,
    STORAGE_KEYS,
    ATTENDANCE_LABELS,
    SESSION_LABELS
} from "./config.js";

import {
    $,
    $$,
    byId,
    setText,
    escapeHTML,
    formatLongDate,
    formatNumber,
    formatHours,
    formatDuration,
    getInitials,
    clamp,
    getLocalStorage,
    setLocalStorage
} from "./utils.js";

/* 02. ESTADO DE INTERFAZ */

let currentView = APP_CONFIG.defaultView;

let currentTheme = "light";

let initialized = false;

let confirmResolver = null;

let modalCleanup = null;

let previousFocus = null;

let retryHandler = null;

const navigationListeners = new Set();

const themeListeners = new Set();

const systemTheme = window.matchMedia(
    "(prefers-color-scheme: dark)"
);

/* 03. BIBLIOTECA DE ICONOS SVG */

const ICONS = Object.freeze({

    home: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',

    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',

    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',

    clipboard: '<rect x="5" y="4" width="14" height="17" rx="2"/><rect x="9" y="2" width="6" height="4" rx="1"/><path d="m9 13 2 2 4-4"/>',

    book: '<path d="M4 19V5a2 2 0 0 1 2-2h14v18H6a2 2 0 0 1 0-4h14"/>',

    building: '<rect x="5" y="3" width="14" height="18" rx="1"/><path d="M9 7h1m4 0h1M9 11h1m4 0h1M9 15h1m4 0h1M10 21v-3h4v3"/>',

    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>',

    chart: '<path d="M3 3v18h18M7 16v-4m5 4V8m5 8V5"/>',

    file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8m-8 4h8"/>',

    image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8" cy="8" r="2"/><path d="m21 16-6-6L3 21"/>',

    bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-8 12a2 2 0 0 0 4 0"/>',

    settings: '<circle cx="12" cy="12" r="3"/><path d="m10 2-1 3-3 1-3-1-2 4 3 2v3l-3 2 2 4 3-1 3 1 1 2h4l1-2 3-1 3 1 2-4-3-2v-3l3-2-2-4-3 1-3-1-1-3z"/>',

    database: '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14a9 3 0 0 0 18 0V5M3 12a9 3 0 0 0 18 0"/>',

    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',

    more: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',

    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/>',

    moon: '<path d="M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11z"/>',

    plus: '<path d="M12 5v14M5 12h14"/>',

    check: '<path d="m5 12 4 4L19 6"/>',

    checkCircle: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',

    close: '<path d="m6 6 12 12M18 6 6 18"/>',

    search: '<circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/>',

    edit: '<path d="m15 5 4 4M4 20l4-1L21 6l-4-4L4 15z"/>',

    trash: '<path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7"/>',

    play: '<path d="m8 5 12 7-12 7z"/>',

    pause: '<path d="M8 5v14M16 5v14" stroke-width="4"/>',

    stop: '<rect x="6" y="6" width="12" height="12" rx="1"/>',

    download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>',

    upload: '<path d="M12 16V4M7 9l5-5 5 5M4 16v5h16v-5"/>',

    printer: '<path d="M7 8V3h10v5M7 17H3V9h18v8h-4"/><rect x="7" y="14" width="10" height="7"/>',

    left: '<path d="m15 5-7 7 7 7"/>',

    right: '<path d="m9 5 7 7-7 7"/>',

    arrowRight: '<path d="M4 12h16m-6-6 6 6-6 6"/>',

    arrowLeft: '<path d="M20 12H4m6-6-6 6 6 6"/>',

    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10h.01"/>',

    warning: '<path d="m12 3 10 18H2zM12 9v5m0 3h.01"/>',

    error: '<circle cx="12" cy="12" r="9"/><path d="m9 9 6 6m0-6-6 6"/>',

    wifi: '<path d="M2 8a16 16 0 0 1 20 0M5 12a11 11 0 0 1 14 0m-11 4a6 6 0 0 1 8 0M12 20h.01"/>',

    wifiOff: '<path d="m3 3 18 18M2 8a16 16 0 0 1 20 0M5 12a11 11 0 0 1 14 0m-11 4a6 6 0 0 1 8 0M12 20h.01"/>',

    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',

    trophy: '<path d="M8 3h8v8a4 4 0 0 1-8 0zM8 5H3v3a4 4 0 0 0 5 4m8-7h5v3a4 4 0 0 1-5 4M12 15v5m-5 1h10"/>',

    camera: '<rect x="3" y="6" width="18" height="15" rx="2"/><path d="m8 6 2-3h4l2 3"/><circle cx="12" cy="13" r="4"/>',

    folder: '<path d="M3 5h7l2 3h9v13H3z"/>',

    refresh: '<path d="M20 7a9 9 0 1 0 1 8M20 2v6h-6"/>',

    shield: '<path d="m12 2 9 4v6c0 5-5 8-9 10-4-2-9-5-9-10V6z"/><path d="m8 12 3 3 5-6"/>',

    copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V4H4v12h4"/>',

    phone: '<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M10 18h4"/>',

    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 6 9 7 9-7"/>',

    map: '<path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0z"/><circle cx="12" cy="10" r="3"/>',

    coffee: '<path d="M3 8h14v8a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5zM17 9h2a3 3 0 0 1 0 6h-2M7 2v3m5-3v3"/>',

    filter: '<path d="M3 4h18l-7 8v7l-4 2v-9z"/>',

    eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/>',

    archive: '<rect x="3" y="3" width="18" height="5" rx="1"/><path d="M5 8v13h14V8M9 12h6"/>',

    activity: '<path d="M2 12h5l3-8 4 16 3-8h5"/>',

    history: '<path d="M3 12a9 9 0 1 0 3-7L3 8m0-5v5h5M12 7v5l4 2"/>',

    lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V6a4 4 0 0 1 8 0v4"/>',

    monitor: '<rect x="3" y="3" width="18" height="14" rx="2"/><path d="M12 17v4m-5 0h10"/>',

    cloud: '<path d="M6 18a5 5 0 1 1 1-10 7 7 0 0 1 13 3 4 4 0 0 1-1 7z"/>',

    list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>'

});

/* 04. ALIAS DE ICONOS */

const ICON_ALIASES = Object.freeze({

    dashboard: "home",
    inicio: "home",
    timer: "clock",
    checador: "clock",
    asistencias: "clipboard",
    attendance: "clipboard",
    "clipboard-check": "clipboard",
    bitacora: "book",
    "book-open": "book",
    calendario: "calendar",
    institucion: "building",
    "building-2": "building",
    expediente: "user",
    "user-round": "user",
    estadisticas: "chart",
    statistics: "chart",
    "bar-chart": "chart",
    "bar-chart-3": "chart",
    reportes: "file",
    reports: "file",
    "file-text": "file",
    evidencias: "image",
    evidence: "image",
    notificaciones: "bell",
    configuracion: "settings",
    respaldos: "database",
    backup: "database",
    "hard-drive": "database",
    "more-horizontal": "more",
    "ellipsis": "more",
    "check-circle": "checkCircle",
    "check-circle-2": "checkCircle",
    x: "close",
    "x-circle": "error",
    "alert-circle": "error",
    "alert-triangle": "warning",
    "triangle-alert": "warning",
    "chevron-left": "left",
    "chevron-right": "right",
    "arrow-right": "arrowRight",
    "arrow-left": "arrowLeft",
    "refresh-cw": "refresh",
    "shield-check": "shield",
    "wifi-off": "wifiOff",
    "smartphone": "phone",
    "map-pin": "map",
    "log-out": "arrowRight",
    "square": "stop",
    "pencil": "edit",
    "trash-2": "trash",
    "save": "download",
    "circle-check": "checkCircle",
    "calendar-days": "calendar",
    "file-down": "download",
    "folder-open": "folder",
    "cloud-download": "download",
    "cloud-upload": "upload",
    "circle-help": "info",
    "laptop": "monitor"

});

/* 05. GENERAR ICONOS */

export function icon(name, size = 24, className = "") {

    const key = ICON_ALIASES[name] ?? name;

    const content = ICONS[key] ?? ICONS.info;

    const safeSize = clamp(Number(size) || 24, 8, 128);

    return `<svg
        xmlns="http://www.w3.org/2000/svg"
        width="${safeSize}"
        height="${safeSize}"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.8"
        stroke-linecap="round"
        stroke-linejoin="round"
        class="${escapeHTML(className)}"
        aria-hidden="true"
        focusable="false"
    >${content}</svg>`;

}

export function renderIcons(root = document) {

    $$("[data-icon]", root).forEach(element => {

        const name = element.dataset.icon;

        const size = Number(element.dataset.iconSize) || 22;

        element.innerHTML = icon(name, size);

    });

}

export function setIcon(target, name, size = 22) {

    const element = typeof target === "string"

        ? byId(target)

        : target;

    if (element) {

        element.innerHTML = icon(name, size);

    }

}

/* 06. NAVEGACIÓN */

export function getCurrentView() {

    return currentView;

}

export function navigateTo(
    view,
    { persist = true, scroll = true } = {}
) {

    if (!Object.hasOwn(VIEWS, view)) {

        view = APP_CONFIG.defaultView;

    }

    const target = byId(`view-${view}`);

    if (!target) {

        return false;

    }

    const previousView = currentView;

    $$(".view").forEach(section => {

        const active = section.id === `view-${view}`;

        section.hidden = !active;

        section.classList.toggle("active", active);

    });

    $$(".nav-item[data-view], .mobile-nav-item[data-view]")

        .forEach(button => {

            const active = button.dataset.view === view;

            button.classList.toggle("active", active);

            if (active) {

                button.setAttribute("aria-current", "page");

            } else {

                button.removeAttribute("aria-current");

            }

        });

    currentView = view;

    setText("pageTitle", VIEWS[view]);

    document.title = `${VIEWS[view]} | ${APP_CONFIG.name}`;

    if (persist) {

        setLocalStorage(STORAGE_KEYS.LAST_VIEW, view);

    }

    closeSidebar();

    if (scroll) {

        window.scrollTo({

            top: 0,

            behavior: "instant"

        });

    }

    for (const listener of navigationListeners) {

        try {

            Promise.resolve(

                listener(view, previousView)

            ).catch(error => {

                console.error(error);

                showToast(
                    "No se pudo actualizar esta sección.",
                    "error"
                );

            });

        } catch (error) {

            console.error(error);

        }

    }

    return true;

}

export function subscribeNavigation(listener) {

    if (typeof listener !== "function") {

        throw new TypeError(
            "El observador debe ser una función."
        );

    }

    navigationListeners.add(listener);

    return () => navigationListeners.delete(listener);

}

/* 07. MENÚ LATERAL */

export function openSidebar() {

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

export function closeSidebar() {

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

export function toggleSidebar() {

    const open = byId("sidebar")?.classList.contains("open");

    if (open) {

        closeSidebar();

    } else {

        openSidebar();

    }

}

/* 08. ADMINISTRACIÓN DE TEMAS */

export function getTheme() {

    return currentTheme;

}

export function getResolvedTheme() {

    return currentTheme === "system"

        ? systemTheme.matches ? "dark" : "light"

        : currentTheme;

}

export function applyTheme(theme, persist = true) {

    if (!UI_CONFIG.themes.includes(theme)) {

        theme = "light";

    }

    currentTheme = theme;

    const resolved = getResolvedTheme();

    document.documentElement.dataset.theme = resolved;

    document.documentElement.style.colorScheme = resolved;

    const button = byId("themeToggle");

    if (button) {

        const dark = resolved === "dark";

        button.innerHTML = icon(

            dark ? "sun" : "moon",

            22

        );

        button.setAttribute(

            "aria-label",

            dark ? "Activar modo claro" : "Activar modo oscuro"

        );

        button.title = dark ? "Modo claro" : "Modo oscuro";

    }

    const meta = $('meta[name="theme-color"]');

    if (meta) {

        meta.content = resolved === "dark"

            ? "#0f172a"

            : "#064e3b";

    }

    if (persist) {

        setLocalStorage(STORAGE_KEYS.THEME, theme);

    }

    for (const listener of themeListeners) {

        try {

            listener(theme, resolved);

        } catch (error) {

            console.error(error);

        }

    }

    return resolved;

}

export function toggleTheme() {

    return applyTheme(

        getResolvedTheme() === "dark"

            ? "light"

            : "dark"

    );

}

export function subscribeTheme(listener) {

    themeListeners.add(listener);

    return () => themeListeners.delete(listener);

}

/* 09. ENCABEZADO */

export function updateHeader(profile = {}, institution = {}) {

    const name = String(

        profile.nombre || APP_CONFIG.defaultName

    ).trim() || APP_CONFIG.defaultName;

    setText("profileName", name);

    setText("profileAvatar", getInitials(name));

    setText("welcomeName", name.split(/\s+/)[0]);

    setText(

        "welcomeInstitution",

        institution.nombre || "Institución sin definir"

    );

    updateCurrentDate();

}

export function updateCurrentDate() {

    setText("currentDate", formatLongDate());

}

/* 10. ESTADO DE CONEXIÓN */

export function updateConnectionStatus(state = {}) {

    const dot = byId("connectionDot");

    const online = state.online ?? navigator.onLine;

    const authenticated = state.authenticated ?? false;

    let status = "offline";

    let message = "Sin conexión";

    if (online && authenticated) {

        status = "online";

        message = "En línea";

    } else if (online) {

        status = "connecting";

        message = "Conectando";

    }

    if (state.error) {

        status = "error";

        message = "Error de conexión";

    }

    if (dot) {

        dot.classList.remove(

            "online",

            "connected",

            "offline",

            "connecting",

            "error"

        );

        dot.classList.add(status);

    }

    setText("connectionStatus", message);

}

/* 11. NOTIFICACIONES EMERGENTES */

export function showToast(

    message,

    type = "info",

    title = ""

) {

    const container = byId("toastContainer");

    if (!container) {

        console.log(message);

        return null;

    }

    const types = {

        success: {

            title: "Operación exitosa",

            icon: "checkCircle"

        },

        error: {

            title: "Ocurrió un error",

            icon: "error"

        },

        warning: {

            title: "Atención",

            icon: "warning"

        },

        info: {

            title: "Información",

            icon: "info"

        }

    };

    const safeType = Object.hasOwn(types, type)

        ? type

        : "info";

    const config = types[safeType];

    const toast = document.createElement("div");

    toast.className = `toast ${safeType}`;

    toast.setAttribute(

        "role",

        safeType === "error" ? "alert" : "status"

    );

    toast.innerHTML = `

        <span class="toast-icon">

            ${icon(config.icon, 22)}

        </span>

        <div class="toast-content">

            <div class="toast-title">

                ${escapeHTML(title || config.title)}

            </div>

            <div class="toast-message">

                ${escapeHTML(message)}

            </div>

        </div>

        <button
            type="button"
            class="toast-close"
            aria-label="Cerrar notificación"
        >

            ${icon("close", 18)}

        </button>

    `;

    container.appendChild(toast);

    while (container.children.length > 5) {

        container.firstElementChild.remove();

    }

    let timeout;

    const remove = () => {

        clearTimeout(timeout);

        toast.remove();

    };

    toast.querySelector(".toast-close")

        .addEventListener("click", remove);

    timeout = setTimeout(

        remove,

        safeType === "error"

            ? UI_CONFIG.errorToastDuration

            : UI_CONFIG.toastDuration

    );

    return remove;

}

export const toast = {

    success: message => showToast(message, "success"),

    error: message => showToast(message, "error"),

    warning: message => showToast(message, "warning"),

    info: message => showToast(message, "info")

};

/* 12. VENTANAS MODALES */

function displayDialog(dialog) {

    if (!dialog) {

        return;

    }

    dialog.hidden = false;

    if (typeof dialog.showModal === "function") {

        if (!dialog.open) {

            dialog.showModal();

        }

    } else {

        dialog.classList.add("open");

        dialog.setAttribute("aria-modal", "true");

        dialog.setAttribute("role", "dialog");

    }

}

function hideDialog(dialog) {

    if (!dialog) {

        return;

    }

    if (

        typeof dialog.close === "function" &&

        dialog.open

    ) {

        dialog.close();

    }

    dialog.classList.remove("open");

    dialog.hidden = true;

}

export function openModal({

    title = "",

    body = "",

    footer = "",

    large = false,

    onOpen = null,

    onClose = null

} = {}) {

    const modal = byId("appModal");

    if (!modal) {

        throw new Error(
            "La ventana modal no está disponible."
        );

    }

    if (modal.open || modal.classList.contains("open")) {

        closeModal();

    }

    previousFocus = document.activeElement;

    modalCleanup = onClose;

    setText("modalTitle", title);

    const bodyElement = byId("modalBody");

    const footerElement = byId("modalFooter");

    if (bodyElement) {

        bodyElement.replaceChildren();

        if (body instanceof Node) {

            bodyElement.appendChild(body);

        } else {

            bodyElement.innerHTML = String(body);

        }

    }

    if (footerElement) {

        footerElement.replaceChildren();

        if (footer instanceof Node) {

            footerElement.appendChild(footer);

        } else {

            footerElement.innerHTML = String(footer);

        }

        footerElement.hidden = !footer;

    }

    modal.classList.toggle("modal-large", large);

    renderIcons(modal);

    displayDialog(modal);

    if (typeof onOpen === "function") {

        onOpen(modal);

    }

    return modal;

}

export function closeModal() {

    const modal = byId("appModal");

    hideDialog(modal);

    if (typeof modalCleanup === "function") {

        const cleanup = modalCleanup;

        modalCleanup = null;

        try {

            cleanup();

        } catch (error) {

            console.error(error);

        }

    }

    if (previousFocus?.isConnected) {

        previousFocus.focus();

    }

    previousFocus = null;

}

/* 13. CONFIRMACIONES */

export function confirmAction({

    title = "Confirmar operación",

    message = "¿Deseas continuar?",

    acceptText = "Confirmar",

    cancelText = "Cancelar",

    danger = false

} = {}) {

    const modal = byId("confirmModal");

    if (!modal) {

        return Promise.resolve(false);

    }

    if (confirmResolver) {

        resolveConfirmation(false);

    }

    setText("confirmTitle", title);

    setText("confirmMessage", message);

    setText("confirmAccept", acceptText);

    setText("confirmCancel", cancelText);

    const button = byId("confirmAccept");

    if (button) {

        button.classList.remove(

            "btn-primary",

            "btn-danger"

        );

        button.classList.add(

            danger ? "btn-danger" : "btn-primary"

        );

    }

    return new Promise(resolve => {

        confirmResolver = resolve;

        displayDialog(modal);

    });

}

function resolveConfirmation(accepted) {

    const resolve = confirmResolver;

    confirmResolver = null;

    hideDialog(byId("confirmModal"));

    if (resolve) {

        resolve(Boolean(accepted));

    }

}

export function confirmDelete(

    message = "Esta acción no se puede deshacer."

) {

    return confirmAction({

        title: "Eliminar registro",

        message,

        acceptText: "Eliminar",

        danger: true

    });

}

/* 14. ESTADOS DE CARGA */

export function showLoader(

    message = "Preparando ServiTime..."

) {

    const loader = byId("appLoader");

    if (loader) {

        loader.hidden = false;

    }

    setText("loaderMessage", message);

    const retry = byId("loaderRetry");

    if (retry) {

        retry.hidden = true;

    }

    retryHandler = null;

}

export function updateLoader(message) {

    setText("loaderMessage", message);

}

export function hideLoader() {

    const loader = byId("appLoader");

    if (loader) {

        loader.hidden = true;

    }

    retryHandler = null;

}

export function showLoaderError(message, retry = null) {

    const loader = byId("appLoader");

    if (loader) {

        loader.hidden = false;

    }

    setText("loaderMessage", message);

    retryHandler = typeof retry === "function"

        ? retry

        : null;

    const button = byId("loaderRetry");

    if (button) {

        button.hidden = !retryHandler;

    }

}

/* 15. ESTADOS VACÍOS */

export function emptyState({

    iconName = "folder",

    title = "Sin registros",

    description = "Todavía no hay información para mostrar.",

    actionLabel = "",

    actionId = ""

} = {}) {

    return `

        <div class="empty-state">

            <div class="empty-state-icon">

                ${icon(iconName, 36)}

            </div>

            <strong>${escapeHTML(title)}</strong>

            <p>${escapeHTML(description)}</p>

            ${actionLabel && actionId ? `

                <button
                    type="button"
                    class="btn btn-primary btn-sm"
                    id="${escapeHTML(actionId)}"
                >

                    ${icon("plus", 16)}

                    ${escapeHTML(actionLabel)}

                </button>

            ` : ""}

        </div>

    `;

}

export function renderEmptyState(target, options = {}) {

    const element = typeof target === "string"

        ? byId(target)

        : target;

    if (element) {

        element.innerHTML = emptyState(options);

    }

}

export function renderLoadingState(

    target,

    message = "Cargando información..."

) {

    const element = typeof target === "string"

        ? byId(target)

        : target;

    if (element) {

        element.innerHTML = `

            <div class="empty-state" role="status">

                <span class="spinner-small"></span>

                <p>${escapeHTML(message)}</p>

            </div>

        `;

    }

}

export function renderErrorState(target, message) {

    const element = typeof target === "string"

        ? byId(target)

        : target;

    if (element) {

        element.innerHTML = emptyState({

            iconName: "warning",

            title: "No se pudo cargar la información",

            description: message

        });

    }

}

/* 16. ETIQUETAS DE ESTADO */

export function attendanceBadge(status) {

    const classes = {

        approved: "success",

        pending: "warning",

        rejected: "danger"

    };

    const label = ATTENDANCE_LABELS[status] ??

        "Desconocido";

    return `

        <span class="badge ${classes[status] ?? "info"}">

            ${escapeHTML(label)}

        </span>

    `;

}

export function sessionBadge(status) {

    const classes = {

        idle: "info",

        running: "active",

        paused: "paused",

        completed: "approved"

    };

    return `

        <span class="status-badge ${classes[status] ?? "info"}">

            ${escapeHTML(SESSION_LABELS[status] ?? "Sin jornada")}

        </span>

    `;

}

export function updateSessionBadge(target, status) {

    const element = typeof target === "string"

        ? byId(target)

        : target;

    if (!element) {

        return;

    }

    const classes = {

        idle: "info",

        running: "active",

        paused: "paused",

        completed: "approved"

    };

    element.className = `status-badge ${classes[status] ?? "info"}`;

    element.textContent = SESSION_LABELS[status] ??

        "Sin jornada";

}

/* 17. BARRAS DE PROGRESO */

export function updateProgress(

    trackId,

    fillId,

    percentage

) {

    const progress = clamp(

        Number(percentage) || 0,

        0,

        100

    );

    const track = byId(trackId);

    const fill = byId(fillId);

    if (track) {

        track.setAttribute("role", "progressbar");

        track.setAttribute("aria-valuemin", "0");

        track.setAttribute("aria-valuemax", "100");

        track.setAttribute(

            "aria-valuenow",

            String(Math.round(progress * 100) / 100)

        );

    }

    if (fill) {

        fill.style.width = `${progress}%`;

    }

}

/* 18. CONTADOR DE NOTIFICACIONES */

export function updateNotificationCount(count = 0) {

    const total = Math.max(

        0,

        Math.floor(Number(count) || 0)

    );

    const counter = byId("navNotificationCount");

    const dot = byId("notificationDot");

    if (counter) {

        counter.hidden = total === 0;

        counter.textContent = total > 99 ? "99+" : total;

    }

    if (dot) {

        dot.hidden = total === 0;

    }

    byId("notificationButton")?.setAttribute(

        "aria-label",

        total

            ? `Notificaciones: ${total} sin leer`

            : "Notificaciones"

    );

}

/* 19. TARJETAS ESTADÍSTICAS */

export function statCard({

    label,

    value,

    iconName = "chart",

    color = "green",

    description = ""

}) {

    const safeColor = [

        "green", "orange", "blue", "purple"

    ].includes(color) ? color : "green";

    return `

        <article class="stat-card">

            <div class="stat-icon ${safeColor}">

                ${icon(iconName, 24)}

            </div>

            <div class="stat-content">

                <span class="text-muted">

                    ${escapeHTML(label)}

                </span>

                <strong class="stat-value">

                    ${escapeHTML(value)}

                </strong>

                ${description ? `

                    <small class="text-muted">

                        ${escapeHTML(description)}

                    </small>

                ` : ""}

            </div>

        </article>

    `;

}

/* 20. GRÁFICAS DE BARRAS */

export function renderBarChart(

    target,

    records = [],

    { max = null, unit = "h" } = {}

) {

    const element = typeof target === "string"

        ? byId(target)

        : target;

    if (!element) {

        return;

    }

    if (!records.length) {

        renderEmptyState(element, {

            iconName: "chart",

            title: "Sin datos",

            description: "Registra asistencias para generar la gráfica."

        });

        return;

    }

    const values = records.map(record => ({

        label: String(record.label ?? ""),

        value: Math.max(0, Number(record.value) || 0)

    }));

    const maximum = Math.max(

        1,

        Number(max) || 0,

        ...values.map(record => record.value)

    );

    element.innerHTML = `

        <div class="bar-chart">

            ${values.map(record => {

                const percentage = clamp(

                    record.value / maximum * 100,

                    0,

                    100

                );

                return `

                    <div class="bar-column">

                        <span class="bar-value">

                            ${formatNumber(record.value)} ${escapeHTML(unit)}

                        </span>

                        <div class="bar-track">

                            <div
                                class="chart-bar"
                                style="height:${percentage}%"
                                title="${escapeHTML(record.label)}: ${formatNumber(record.value)} ${escapeHTML(unit)}"
                            ></div>

                        </div>

                        <span class="bar-label">

                            ${escapeHTML(record.label)}

                        </span>

                    </div>

                `;

            }).join("")}

        </div>

    `;

}

/* 21. GRÁFICAS DE DISTRIBUCIÓN */

export function renderDonutChart(

    target,

    records = [],

    { centerLabel = "Total", centerValue = "" } = {}

) {

    const element = typeof target === "string"

        ? byId(target)

        : target;

    if (!element) {

        return;

    }

    const colors = [

        "#10b981",

        "#f59e0b",

        "#ef4444",

        "#3b82f6",

        "#8b5cf6"

    ];

    const items = records.map((record, index) => ({

        label: String(record.label ?? ""),

        value: Math.max(0, Number(record.value) || 0),

        color: /^#[0-9a-fA-F]{6}$/.test(record.color ?? "")

            ? record.color

            : colors[index % colors.length]

    }));

    const total = items.reduce(

        (sum, item) => sum + item.value,

        0

    );

    let position = 0;

    const segments = [];

    if (total > 0) {

        for (const item of items) {

            const start = position;

            position += item.value / total * 100;

            segments.push(

                `${item.color} ${start}% ${position}%`

            );

        }

    }

    const background = total

        ? `conic-gradient(${segments.join(",")})`

        : "#94a3b8";

    element.innerHTML = `

        <div
            class="donut-chart"
            style="background:${background}"
        >

            <div class="donut-center">

                <strong>

                    ${escapeHTML(centerValue || formatNumber(total))}

                </strong>

                <small>${escapeHTML(centerLabel)}</small>

            </div>

        </div>

        <div class="distribution-list">

            ${items.map(item => `

                <div class="distribution-row">

                    <span class="flex align-center gap-2">

                        <span
                            class="legend-dot"
                            style="background:${item.color}"
                        ></span>

                        ${escapeHTML(item.label)}

                    </span>

                    <strong>${formatNumber(item.value)}</strong>

                </div>

            `).join("")}

        </div>

    `;

}

/* 22. BOTONES DE ACCIONES */

export function actionButton({

    action,

    id = "",

    iconName,

    label,

    danger = false

}) {

    return `

        <button
            type="button"
            class="icon-button ${danger ? "danger" : ""}"
            data-action="${escapeHTML(action)}"
            data-id="${escapeHTML(id)}"
            title="${escapeHTML(label)}"
            aria-label="${escapeHTML(label)}"
        >

            ${icon(iconName, 18)}

        </button>

    `;

}

/* 23. PAGINACIÓN */

export function paginate(

    records,

    page = 1,

    pageSize = UI_CONFIG.attendancePageSize

) {

    const size = Math.max(

        1,

        Math.floor(Number(pageSize) || 15)

    );

    const total = records.length;

    const totalPages = Math.max(

        1,

        Math.ceil(total / size)

    );

    const currentPage = clamp(

        Math.floor(Number(page) || 1),

        1,

        totalPages

    );

    const start = (currentPage - 1) * size;

    return {

        items: records.slice(start, start + size),

        page: currentPage,

        pageSize: size,

        total,

        totalPages,

        from: total ? start + 1 : 0,

        to: Math.min(start + size, total)

    };

}

export function paginationHTML(data) {

    return `

        <div class="table-footer">

            <span class="text-muted text-small">

                ${data.from}–${data.to} de ${data.total} registros

            </span>

            <div class="pagination">

                <button
                    type="button"
                    class="icon-button"
                    data-page="${data.page - 1}"
                    aria-label="Página anterior"
                    ${data.page <= 1 ? "disabled" : ""}
                >

                    ${icon("left", 18)}

                </button>

                <span>

                    ${data.page} / ${data.totalPages}

                </span>

                <button
                    type="button"
                    class="icon-button"
                    data-page="${data.page + 1}"
                    aria-label="Página siguiente"
                    ${data.page >= data.totalPages ? "disabled" : ""}
                >

                    ${icon("right", 18)}

                </button>

            </div>

        </div>

    `;

}

/* 24. ALERTAS INTEGRADAS */

export function alertHTML(message, type = "info") {

    const allowed = [

        "info", "success", "warning", "danger"

    ];

    const safeType = allowed.includes(type)

        ? type

        : "info";

    const names = {

        info: "info",

        success: "checkCircle",

        warning: "warning",

        danger: "error"

    };

    return `

        <div class="alert alert-${safeType}">

            ${icon(names[safeType], 20)}

            <span>${escapeHTML(message)}</span>

        </div>

    `;

}

/* 25. MENÚ MÓVIL ADICIONAL */

export function openMobileMenu() {

    openSidebar();

}

/* 26. EVENTOS GLOBALES */

function bindGlobalEvents() {

    document.addEventListener("click", event => {

        const navigation = event.target.closest("[data-view]");

        if (navigation && !navigation.disabled) {

            event.preventDefault();

            navigateTo(navigation.dataset.view);

        }

        const closeButton = event.target.closest(

            "[data-close-modal]"

        );

        if (closeButton) {

            closeModal();

        }

    });

    byId("menuToggle")?.addEventListener(

        "click",

        toggleSidebar

    );

    byId("sidebarOverlay")?.addEventListener(

        "click",

        closeSidebar

    );

    byId("mobileMore")?.addEventListener(

        "click",

        openMobileMenu

    );

    byId("themeToggle")?.addEventListener(

        "click",

        toggleTheme

    );

    byId("notificationButton")?.addEventListener(

        "click",

        () => navigateTo("notificaciones")

    );

    byId("modalClose")?.addEventListener(

        "click",

        closeModal

    );

    byId("confirmCancel")?.addEventListener(

        "click",

        () => resolveConfirmation(false)

    );

    byId("confirmAccept")?.addEventListener(

        "click",

        () => resolveConfirmation(true)

    );

    byId("appModal")?.addEventListener(

        "cancel",

        event => {

            event.preventDefault();

            closeModal();

        }

    );

    byId("confirmModal")?.addEventListener(

        "cancel",

        event => {

            event.preventDefault();

            resolveConfirmation(false);

        }

    );

    byId("appModal")?.addEventListener(

        "click",

        event => {

            if (event.target === event.currentTarget) {

                const rect = event.currentTarget

                    .getBoundingClientRect();

                if (

                    event.clientX < rect.left ||

                    event.clientX > rect.right ||

                    event.clientY < rect.top ||

                    event.clientY > rect.bottom

                ) {

                    closeModal();

                }

            }

        }

    );

    byId("loaderRetry")?.addEventListener(

        "click",

        async () => {

            if (!retryHandler) {

                return;

            }

            const retry = retryHandler;

            try {

                await retry();

            } catch (error) {

                showLoaderError(

                    error.message || "No se pudo conectar.",

                    retry

                );

            }

        }

    );

    systemTheme.addEventListener("change", () => {

        if (currentTheme === "system") {

            applyTheme("system", false);

        }

    });

    window.addEventListener("resize", () => {

        if (window.innerWidth > UI_CONFIG.mobileBreakpoint) {

            closeSidebar();

        }

    });

    document.addEventListener("keydown", event => {

        if (event.key === "Escape") {

            closeSidebar();

        }

    });

}

/* 27. INICIALIZACIÓN DE LA INTERFAZ */

export function initializeUI({

    restoreView = true

} = {}) {

    if (initialized) {

        return currentView;

    }

    renderIcons();

    const savedTheme = getLocalStorage(

        STORAGE_KEYS.THEME,

        "light"

    );

    applyTheme(savedTheme, false);

    bindGlobalEvents();

    updateCurrentDate();

    updateConnectionStatus({

        online: navigator.onLine,

        authenticated: false

    });

    const savedView = restoreView

        ? getLocalStorage(

            STORAGE_KEYS.LAST_VIEW,

            APP_CONFIG.defaultView

        )

        : APP_CONFIG.defaultView;

    navigateTo(savedView, {

        persist: false,

        scroll: false

    });

    initialized = true;

    return currentView;

}

/* FIN DE LA INTERFAZ SERVITIME */