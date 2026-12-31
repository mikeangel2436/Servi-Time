/* ==================================================
   SERVITIME 1.0
   Módulo de configuración general
   ================================================== */

/* 01. IMPORTACIONES */

import {
    APP_CONFIG,
    COLLECTIONS,
    DOCUMENTS,
    DEFAULT_SETTINGS,
    STORAGE_KEYS,
    UI_CONFIG
} from "./config.js";

import {
    getSettings,
    saveSettings,
    subscribeDocument,
    getStorageInformation
} from "./database.js";

import {
    getAuthState,
    getCurrentUid
} from "./auth.js";

import {
    byId,
    fillForm,
    isValidTime,
    formatBytes,
    setLocalStorage,
    copyText,
    withLoading
} from "./utils.js";

import {
    applyTheme,
    getTheme,
    getResolvedTheme,
    subscribeTheme,
    showToast,
    confirmAction
} from "./ui.js";

/* 02. ESTADO INTERNO */

const state = {
    initialized: false,
    settings: { ...DEFAULT_SETTINGS },
    unsubscribe: null,
    unsubscribeTheme: null,
    busy: false,
    dirty: false,
    initializationPromise: null
};

/* 03. CONTROL DE ERRORES */

function handleError(error) {
    console.error(
        "[ServiTime] Configuración:",
        error
    );

    showToast(
        error?.message ||
        "No se pudo actualizar la configuración.",
        "error"
    );
}

/* 04. NORMALIZAR PREFERENCIAS */

function normalizeSettings(data = {}) {
    const theme = UI_CONFIG.themes.includes(
        data?.tema
    )
        ? data.tema
        : DEFAULT_SETTINGS.tema;

    const days = Array.isArray(data?.dias)
        ? data.dias
            .map(Number)
            .filter(day =>
                Number.isInteger(day) &&
                day >= 0 &&
                day <= 6
            )
        : [];

    return {
        tema: theme,

        horaEntrada: isValidTime(data?.horaEntrada)
            ? data.horaEntrada
            : "",

        horaSalida: isValidTime(data?.horaSalida)
            ? data.horaSalida
            : "",

        dias: [...new Set(days)].sort(
            (a, b) => a - b
        ),

        recordatorios:
            data?.recordatorios === true
    };
}

/* 05. CONSULTAR CONFIGURACIÓN */

export function getSettingsData() {
    return {
        ...state.settings,

        dias: [...state.settings.dias]
    };
}

export function hasUnsavedSettingsChanges() {
    return state.dirty;
}

/* 06. FORMULARIO */

function getForm() {
    return byId("settingsForm");
}

function getSaveButton() {
    return getForm()?.querySelector(
        'button[type="submit"]'
    );
}

function updateFormState() {
    const form = getForm();

    if (!form) return;

    form.setAttribute(
        "aria-busy",
        String(state.busy)
    );

    for (const element of form.elements) {
        element.disabled = state.busy;
    }
}

/* 07. CONFIGURAR FORMULARIO */

function configureForm() {
    const form = getForm();

    if (!form) return;

    const entry = form.elements.namedItem(
        "horaEntrada"
    );

    const exit = form.elements.namedItem(
        "horaSalida"
    );

    if (entry) {
        entry.type = "time";
        entry.required = false;
    }

    if (exit) {
        exit.type = "time";
        exit.required = false;
    }

    const reminders = form.elements.namedItem(
        "recordatorios"
    );

    if (reminders) {
        reminders.required = false;
    }
}

/* 08. INFORMACIÓN DE SESIÓN */

export function renderSessionInformation() {
    const authState = getAuthState();

    const uid = byId("settingsUid");

    if (uid) {
        uid.textContent =
            getCurrentUid() ||
            "Sin sesión disponible";
    }

    const type = byId("settingsAuthType");

    if (type) {
        type.textContent = authState.anonymous
            ? "Sesión anónima"
            : "Sesión autenticada";
    }

    const connection = byId(
        "settingsConnection"
    );

    if (connection) {
        connection.textContent =
            navigator.onLine
                ? "En línea"
                : "Sin conexión";
    }

    const version = byId("settingsVersion");

    if (version) {
        version.textContent =
            APP_CONFIG.version;
    }

    const theme = byId(
        "settingsResolvedTheme"
    );

    if (theme) {
        theme.textContent =
            getResolvedTheme() === "dark"
                ? "Oscuro"
                : "Claro";
    }
}

/* 09. INFORMACIÓN DE ALMACENAMIENTO */

export async function renderStorageInformation() {
    try {
        const storage =
            await getStorageInformation();

        const usage = byId(
            "settingsStorageUsage"
        );

        if (usage) {
            usage.textContent =
                formatBytes(storage.usage || 0);
        }

        const quota = byId(
            "settingsStorageQuota"
        );

        if (quota) {
            quota.textContent = storage.quota
                ? formatBytes(storage.quota)
                : "No disponible";
        }

        const evidence = byId(
            "settingsEvidenceStorage"
        );

        if (evidence) {
            evidence.textContent =
                formatBytes(
                    storage.evidenceBytes || 0
                );
        }

        const persistent = byId(
            "settingsPersistentStorage"
        );

        if (persistent) {
            persistent.textContent =
                storage.persistent
                    ? "Concedido"
                    : "No concedido";
        }

        return storage;

    } catch (error) {
        console.warn(
            "[ServiTime] Almacenamiento:",
            error
        );

        return null;
    }
}

/* 10. MOSTRAR PREFERENCIAS */

export function renderSettings(force = false) {
    const form = getForm();

    if (!form) return;

    if (state.dirty && !force) {
        return;
    }

    fillForm(form, {
        ...state.settings,

        dias: state.settings.dias.map(String)
    });

    const reminder = form.elements.namedItem(
        "recordatorios"
    );

    if (reminder) {
        reminder.checked =
            state.settings.recordatorios;
    }

    updateFormState();

    renderSessionInformation();
}

/* 11. LEER FORMULARIO */

function readSettingsForm() {
    const form = getForm();

    if (!form) {
        throw new Error(
            "No se encontró el formulario de configuración."
        );
    }

    const data = new FormData(form);

    return {
        tema: String(
            data.get("tema") || "light"
        ),

        horaEntrada: String(
            data.get("horaEntrada") || ""
        ),

        horaSalida: String(
            data.get("horaSalida") || ""
        ),

        dias: data.getAll("dias").map(Number),

        recordatorios: Boolean(
            form.elements.namedItem(
                "recordatorios"
            )?.checked
        )
    };
}

/* 12. VALIDAR CONFIGURACIÓN */

function validateSettings(data) {
    if (!UI_CONFIG.themes.includes(data.tema)) {
        throw new Error(
            "Selecciona un tema válido."
        );
    }

    if (
        data.horaEntrada &&
        !isValidTime(data.horaEntrada)
    ) {
        throw new Error(
            "La hora de entrada no es válida."
        );
    }

    if (
        data.horaSalida &&
        !isValidTime(data.horaSalida)
    ) {
        throw new Error(
            "La hora de salida no es válida."
        );
    }

    if (
        Boolean(data.horaEntrada) !==
        Boolean(data.horaSalida)
    ) {
        throw new Error(
            "Configura ambas horas o deja ambas vacías."
        );
    }

    if (
        data.horaEntrada &&
        data.horaSalida &&
        data.horaSalida <= data.horaEntrada
    ) {
        throw new Error(
            "La hora de salida debe ser posterior a la de entrada."
        );
    }

    if (
        data.dias.some(day =>
            !Number.isInteger(day) ||
            day < 0 ||
            day > 6
        )
    ) {
        throw new Error(
            "Selecciona días de servicio válidos."
        );
    }

    if (data.recordatorios) {
        if (
            !data.horaEntrada ||
            !data.horaSalida
        ) {
            throw new Error(
                "Configura un horario para activar los recordatorios."
            );
        }

        if (!data.dias.length) {
            throw new Error(
                "Selecciona al menos un día de servicio."
            );
        }
    }

    return true;
}

/* 13. CALCULAR HORARIO HABITUAL */

export function getConfiguredSchedule() {
    const settings = state.settings;

    const entry = settings.horaEntrada;
    const exit = settings.horaSalida;

    let dailySeconds = 0;

    if (
        isValidTime(entry) &&
        isValidTime(exit) &&
        exit > entry
    ) {
        const toMinutes = value => {
            const [hours, minutes] =
                value.split(":").map(Number);

            return hours * 60 + minutes;
        };

        dailySeconds =
            (toMinutes(exit) -
            toMinutes(entry)) * 60;
    }

    return {
        horaEntrada: entry,

        horaSalida: exit,

        dias: [...settings.dias],

        diasPorSemana: settings.dias.length,

        segundosDiarios: dailySeconds,

        horasDiarias: dailySeconds / 3600,

        horasSemanales:
            dailySeconds *
            settings.dias.length / 3600,

        recordatorios: settings.recordatorios,

        definido: Boolean(
            dailySeconds &&
            settings.dias.length
        )
    };
}

/* 14. APLICAR PREFERENCIAS LOCALES */

function applyLocalPreferences(settings) {
    applyTheme(settings.tema);

    setLocalStorage(
        STORAGE_KEYS.REMINDERS,
        settings.recordatorios
    );

    renderSessionInformation();
}

/* 15. GUARDAR CONFIGURACIÓN */

export async function saveSettingsForm() {
    if (state.busy) {
        return false;
    }

    const form = getForm();

    if (!form?.reportValidity()) {
        return false;
    }

    try {
        const raw = readSettingsForm();

        validateSettings(raw);

        const data = normalizeSettings(raw);

        if (!navigator.onLine) {
            throw new Error(
                "Necesitas Internet para sincronizar la configuración."
            );
        }

        const button = getSaveButton();

        state.busy = true;

        updateFormState();

        await withLoading(
            button,

            async () => {
                await saveSettings(data);

                state.settings = {
                    ...data
                };

                state.dirty = false;

                applyLocalPreferences(
                    state.settings
                );

                renderSettings(true);

                showToast(
                    "Configuración guardada correctamente.",
                    "success"
                );
            }
        );

        return true;

    } catch (error) {
        handleError(error);

        return false;

    } finally {
        state.busy = false;

        updateFormState();
    }
}

/* 16. CAMBIO DE TEMA INMEDIATO */

function handleThemePreview(event) {
    if (
        event.target.name !== "tema" ||
        state.busy
    ) {
        return;
    }

    const theme = event.target.value;

    if (UI_CONFIG.themes.includes(theme)) {
        /*
           Aplicar vista previa sin persistir
           hasta que se guarde el formulario.
        */

        applyTheme(theme, false);
    }
}

/* 17. DETECTAR CAMBIOS */

function handleInput() {
    if (state.busy) return;

    state.dirty = true;
}

function handleSubmit(event) {
    event.preventDefault();

    saveSettingsForm();
}

/* 18. RESTAURAR CAMBIOS */

function handleReset(event) {
    event.preventDefault();

    if (state.busy) return;

    state.dirty = false;

    applyLocalPreferences(
        state.settings
    );

    renderSettings(true);

    showToast(
        "Se restauraron tus preferencias guardadas.",
        "info"
    );
}

/* 19. RESTABLECER CONFIGURACIÓN */

export async function restoreDefaultSettings() {
    if (state.busy) return false;

    state.busy = true;

    try {
        const accepted = await confirmAction({
            title: "Restablecer configuración",

            message:
                "Se restaurarán el tema, los horarios, los días de servicio y los recordatorios. Tus asistencias, actividades y fotografías no se eliminarán.",

            acceptText: "Restablecer",

            cancelText: "Cancelar",

            danger: true
        });

        if (!accepted) {
            return false;
        }

        if (!navigator.onLine) {
            throw new Error(
                "Necesitas conexión para restablecer la configuración."
            );
        }

        const defaults = normalizeSettings(
            DEFAULT_SETTINGS
        );

        updateFormState();

        await saveSettings(defaults);

        state.settings = defaults;

        state.dirty = false;

        applyLocalPreferences(defaults);

        renderSettings(true);

        showToast(
            "Configuración restablecida.",
            "success"
        );

        return true;

    } catch (error) {
        handleError(error);

        return false;

    } finally {
        state.busy = false;

        updateFormState();
    }
}

/* 20. COPIAR IDENTIFICADOR */

export async function copySessionUid() {
    const uid = getCurrentUid();

    if (!uid) {
        showToast(
            "No hay una sesión disponible.",
            "warning"
        );

        return false;
    }

    try {
        const result = await copyText(uid);

        if (result === false) {
            throw new Error(
                "No se pudo copiar el identificador."
            );
        }

        showToast(
            "Identificador copiado.",
            "success"
        );

        return true;

    } catch (error) {
        handleError(error);

        return false;
    }
}

/* 21. PROTEGER CAMBIOS SIN GUARDAR */

function handleBeforeUnload(event) {
    if (!state.dirty) return;

    event.preventDefault();

    event.returnValue = "";
}

/* 22. SINCRONIZAR TEMA DE LA INTERFAZ */

function handleExternalThemeChange() {
    renderSessionInformation();

    if (state.busy || state.dirty) {
        return;
    }

    const theme = getTheme();

    if (!UI_CONFIG.themes.includes(theme)) {
        return;
    }

    const form = getForm();

    const input = form?.elements.namedItem(
        "tema"
    );

    if (input) {
        input.value = theme;
    }
}

/* 23. EVENTOS DE CONEXIÓN */

function handleConnection() {
    renderSessionInformation();
}

function handleVisibility() {
    if (!document.hidden) {
        renderSessionInformation();

        renderStorageInformation();
    }
}

/* 24. EVENTOS DEL MÓDULO */

function bindEvents() {
    const form = getForm();

    form?.addEventListener(
        "submit",
        handleSubmit
    );

    form?.addEventListener(
        "input",
        handleInput
    );

    form?.addEventListener(
        "change",
        handleInput
    );

    form?.addEventListener(
        "change",
        handleThemePreview
    );

    form?.addEventListener(
        "reset",
        handleReset
    );

    byId("settingsReset")
        ?.addEventListener(
            "click",
            restoreDefaultSettings
        );

    byId("settingsCopyUid")
        ?.addEventListener(
            "click",
            copySessionUid
        );

    window.addEventListener(
        "beforeunload",
        handleBeforeUnload
    );

    window.addEventListener(
        "online",
        handleConnection
    );

    window.addEventListener(
        "offline",
        handleConnection
    );

    document.addEventListener(
        "visibilitychange",
        handleVisibility
    );

    state.unsubscribeTheme = subscribeTheme(
        handleExternalThemeChange
    );
}

function unbindEvents() {
    const form = getForm();

    form?.removeEventListener(
        "submit",
        handleSubmit
    );

    form?.removeEventListener(
        "input",
        handleInput
    );

    form?.removeEventListener(
        "change",
        handleInput
    );

    form?.removeEventListener(
        "change",
        handleThemePreview
    );

    form?.removeEventListener(
        "reset",
        handleReset
    );

    byId("settingsReset")
        ?.removeEventListener(
            "click",
            restoreDefaultSettings
        );

    byId("settingsCopyUid")
        ?.removeEventListener(
            "click",
            copySessionUid
        );

    window.removeEventListener(
        "beforeunload",
        handleBeforeUnload
    );

    window.removeEventListener(
        "online",
        handleConnection
    );

    window.removeEventListener(
        "offline",
        handleConnection
    );

    document.removeEventListener(
        "visibilitychange",
        handleVisibility
    );

    state.unsubscribeTheme?.();

    state.unsubscribeTheme = null;
}

/* 25. SINCRONIZACIÓN CON FIREBASE */

function subscribeSettings() {
    state.unsubscribe?.();

    state.unsubscribe = subscribeDocument(
        COLLECTIONS.SETTINGS,

        DOCUMENTS.SETTINGS,

        data => {
            state.settings = normalizeSettings(
                data ?? DEFAULT_SETTINGS
            );

            if (
                !state.dirty &&
                !state.busy
            ) {
                applyLocalPreferences(
                    state.settings
                );

                renderSettings();
            }
        },

        handleError
    );
}

/* 26. ACTUALIZACIÓN MANUAL */

export async function refreshSettings() {
    const data = await getSettings();

    state.settings = normalizeSettings(
        data ?? DEFAULT_SETTINGS
    );

    if (!state.dirty) {
        applyLocalPreferences(
            state.settings
        );

        renderSettings();
    }

    await renderStorageInformation();

    return getSettingsData();
}

/* 27. INICIALIZACIÓN */

export function initializeSettings() {
    if (state.initialized) {
        renderSettings();

        renderStorageInformation();

        return Promise.resolve(true);
    }

    if (state.initializationPromise) {
        return state.initializationPromise;
    }

    state.initializationPromise = (async () => {
        try {
            configureForm();

            await refreshSettings();

            bindEvents();

            subscribeSettings();

            state.initialized = true;

            return true;

        } catch (error) {
            unbindEvents();

            state.unsubscribe?.();

            state.unsubscribe = null;

            state.initialized = false;

            throw error;

        } finally {
            state.initializationPromise = null;
        }
    })();

    return state.initializationPromise;
}

/* 28. LIBERAR RECURSOS */

export function disposeSettings() {
    unbindEvents();

    state.unsubscribe?.();

    state.unsubscribe = null;

    state.initialized = false;
    state.busy = false;
    state.dirty = false;

    state.settings = {
        ...DEFAULT_SETTINGS
    };
}

/* FIN DEL MÓDULO DE CONFIGURACIÓN SERVITIME */