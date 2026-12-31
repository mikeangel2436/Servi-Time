/* ==================================================
   SERVITIME 1.0
   Centro de notificaciones y recordatorios
   ================================================== */

/* 01. IMPORTACIONES */

import {
    COLLECTIONS,
    DOCUMENTS,
    NOTIFICATION_TYPES,
    MILESTONES,
    DEFAULT_SETTINGS,
    UI_CONFIG
} from "./config.js";

import {
    getNotifications,
    getAttendances,
    getProfile,
    getSettings,
    getActiveSession,
    calculateAttendanceTotals,
    createNotification,
    createUniqueNotification,
    markNotificationRead,
    markAllNotificationsRead,
    deleteNotification,
    subscribeCollection,
    subscribeDocument
} from "./database.js";

import {
    byId,
    escapeHTML,
    cleanText,
    todayKey,
    getWeekday,
    differenceInDays,
    formatRelativeTime,
    formatDateTime,
    formatHours,
    formatTime,
    timeInputValue
} from "./utils.js";

import {
    icon,
    actionButton,
    showToast,
    confirmDelete,
    renderEmptyState,
    updateNotificationCount,
    navigateTo
} from "./ui.js";

/* 02. ESTADO INTERNO */

const state = {
    initialized: false,
    records: [],
    attendances: [],
    profile: {},
    settings: { ...DEFAULT_SETTINGS },
    session: {},
    subscriptions: [],
    knownIds: new Set(),
    timer: null,
    checking: false,
    busy: false,
    initializationPromise: null
};

/* 03. CONFIGURACIÓN VISUAL */

const TYPE_CONFIG = {
    info: {
        icon: "info",
        color: "blue",
        label: "Información"
    },

    success: {
        icon: "checkCircle",
        color: "green",
        label: "Confirmación"
    },

    warning: {
        icon: "warning",
        color: "orange",
        label: "Advertencia"
    },

    error: {
        icon: "error",
        color: "red",
        label: "Error"
    },

    reminder: {
        icon: "clock",
        color: "blue",
        label: "Recordatorio"
    },

    milestone: {
        icon: "trophy",
        color: "green",
        label: "Logro"
    }
};

/* 04. CONTROL DE ERRORES */

function handleError(error) {
    console.error(
        "[ServiTime] Notificaciones:",
        error
    );

    showToast(
        error?.message ||
        "No se pudo completar la operación.",
        "error"
    );
}

/* 05. CONSULTAR NOTIFICACIONES */

export function getNotificationRecords() {
    return state.records.map(record => ({
        ...record
    }));
}

export function getUnreadNotifications() {
    return state.records.filter(
        record => !record.leida
    );
}

export function getUnreadCount() {
    return getUnreadNotifications().length;
}

/* 06. ACTUALIZAR CONTADOR */

function refreshNotificationCounter() {
    updateNotificationCount(
        getUnreadCount()
    );

    const button = byId(
        "notificationsReadAll"
    );

    if (button) {
        button.disabled =
            getUnreadCount() === 0;
    }
}

/* 07. RENDERIZAR NOTIFICACIÓN */

function renderNotification(record) {
    const config =
        TYPE_CONFIG[record.tipo] ||
        TYPE_CONFIG.info;

    const unread = !record.leida;

    return `
        <article
            class="notification-item
            ${unread ? "unread" : "read"}"
        >

            <div class="record-icon ${config.color}">

                ${icon(config.icon, 24)}

            </div>

            <div class="record-content">

                <div class="flex align-center gap-2">

                    <strong>
                        ${escapeHTML(
                            record.titulo ||
                            "Notificación"
                        )}
                    </strong>

                    ${unread ? `
                        <span class="badge info">
                            Nueva
                        </span>
                    ` : ""}

                </div>

                <p class="pre-wrap">

                    ${escapeHTML(
                        record.mensaje || ""
                    )}

                </p>

                <div class="record-meta">

                    <span>
                        ${escapeHTML(config.label)}
                    </span>

                    <span>
                        ${escapeHTML(
                            record.createdAt
                                ? formatRelativeTime(
                                    record.createdAt
                                )
                                : "Recientemente"
                        )}
                    </span>

                </div>

                ${record.destino ? `
                    <button
                        type="button"
                        class="btn btn-text btn-sm mt-1"
                        data-action="open"
                        data-id="${escapeHTML(record.id)}"
                    >
                        Ir al módulo
                        ${icon("arrowRight", 16)}
                    </button>
                ` : ""}

            </div>

            <div class="record-actions">

                ${unread ? actionButton({
                    action: "read",
                    id: record.id,
                    iconName: "check",
                    label: "Marcar como leída"
                }) : ""}

                ${actionButton({
                    action: "delete",
                    id: record.id,
                    iconName: "trash",
                    label: "Eliminar notificación",
                    danger: true
                })}

            </div>

        </article>
    `;
}

/* 08. MOSTRAR CENTRO DE NOTIFICACIONES */

export function renderNotifications() {
    refreshNotificationCounter();

    const container = byId(
        "notificationList"
    );

    if (!container) return;

    const records = [...state.records].sort(
        (a, b) =>
            (Number(b.createdAt) || 0) -
            (Number(a.createdAt) || 0)
    );

    if (!records.length) {
        renderEmptyState(container, {
            iconName: "bell",

            title: "Estás al día",

            description:
                "Aquí aparecerán tus recordatorios, avisos y logros del servicio social."
        });

        return;
    }

    container.innerHTML = records
        .map(renderNotification)
        .join("");
}

/* 09. CREAR NOTIFICACIÓN */

export async function sendNotification({
    titulo,
    mensaje,
    tipo = NOTIFICATION_TYPES.INFO,
    destino = "",
    clave = null
}) {
    if (!navigator.onLine) {
        return null;
    }

    const data = {
        titulo: cleanText(titulo, 200),

        mensaje: cleanText(mensaje, 5000),

        tipo: Object.hasOwn(TYPE_CONFIG, tipo)
            ? tipo
            : NOTIFICATION_TYPES.INFO,

        destino: cleanText(destino, 50),

        leida: false
    };

    if (!data.titulo || !data.mensaje) {
        throw new Error(
            "La notificación requiere título y mensaje."
        );
    }

    if (clave) {
        return createUniqueNotification(
            clave,
            data
        );
    }

    return createNotification(data);
}

/* 10. EVITAR NOTIFICACIONES REPETIDAS */

async function sendUniqueNotification(
    key,
    data
) {
    if (state.knownIds.has(key)) {
        return;
    }

    await sendNotification({
        ...data,
        clave: key
    });

    state.knownIds.add(key);
}

/* 11. LOGROS DE SERVICIO SOCIAL */

async function checkMilestones() {
    const totals = calculateAttendanceTotals(
        state.attendances
    );

    for (const milestone of MILESTONES) {
        if (
            totals.approvedSeconds <
            milestone.hours * 3600
        ) {
            continue;
        }

        const key =
            `logro_${milestone.percentage}`;

        const completed =
            milestone.percentage === 100;

        await sendUniqueNotification(key, {
            titulo: milestone.title,

            mensaje: completed
                ? "¡Felicidades! Alcanzaste las 480 horas acreditadas de servicio social."
                : `Alcanzaste el ${milestone.percentage}% de tu servicio social. Ya tienes al menos ${milestone.hours} horas acreditadas.`,

            tipo: NOTIFICATION_TYPES.MILESTONE,

            destino: "estadisticas"
        });
    }
}

/* 12. ASISTENCIAS PENDIENTES */

async function checkPendingAttendances() {
    const totals = calculateAttendanceTotals(
        state.attendances
    );

    if (!totals.pendingCount) return;

    const key =
        `asistencias_pendientes_${todayKey()}`;

    await sendUniqueNotification(key, {
        titulo: "Asistencias pendientes",

        mensaje:
            `Tienes ${totals.pendingCount} asistencia(s) pendientes de acreditar, equivalentes a ${formatHours(totals.pendingSeconds)}.`,

        tipo: NOTIFICATION_TYPES.WARNING,

        destino: "asistencias"
    });
}

/* 13. ALERTAS DE FECHA LÍMITE */

async function checkDeadline() {
    const deadline =
        state.profile.fechaLimite;

    if (!deadline) return;

    const totals = calculateAttendanceTotals(
        state.attendances
    );

    if (totals.completed) return;

    const remainingDays = differenceInDays(
        todayKey(),
        deadline
    );

    if (!Number.isFinite(remainingDays)) {
        return;
    }

    const dateId = deadline.replaceAll("-", "");

    if (remainingDays < 0) {
        await sendUniqueNotification(
            `vencimiento_${dateId}`,
            {
                titulo: "Fecha límite vencida",

                mensaje:
                    `La fecha límite de tu servicio social ya pasó. Todavía tienes ${formatHours(totals.remainingSeconds)} pendientes de acreditar.`,

                tipo: NOTIFICATION_TYPES.ERROR,

                destino: "expediente"
            }
        );

        return;
    }

    const thresholds = [
        0,
        1,
        3,
        7,
        15,
        30
    ];

    const threshold = thresholds.find(
        value => remainingDays <= value
    );

    if (threshold === undefined) return;

    await sendUniqueNotification(
        `fecha_limite_${dateId}_${threshold}`,
        {
            titulo: remainingDays === 0
                ? "Hoy vence tu servicio social"
                : "Fecha límite próxima",

            mensaje: remainingDays === 0
                ? `Hoy es tu fecha límite. Revisa las ${formatHours(totals.remainingSeconds)} restantes.`
                : `Faltan ${remainingDays} día(s) para tu fecha límite. Consulta tu avance y organiza tus próximas jornadas.`,

            tipo: NOTIFICATION_TYPES.WARNING,

            destino: "estadisticas"
        }
    );
}

/* 14. HORARIOS DE SERVICIO */

function timeToMinutes(value) {
    if (
        typeof value !== "string" ||
        !/^\d{2}:\d{2}$/.test(value)
    ) {
        return null;
    }

    const [hours, minutes] =
        value.split(":").map(Number);

    if (
        hours > 23 ||
        minutes > 59
    ) {
        return null;
    }

    return hours * 60 + minutes;
}

/* 15. RECORDATORIOS DE JORNADA */

async function checkSchedule() {
    if (!state.settings.recordatorios) {
        return;
    }

    const today = todayKey();

    const weekday = getWeekday(today);

    const days = Array.isArray(
        state.settings.dias
    )
        ? state.settings.dias.map(Number)
        : [];

    if (!days.includes(weekday)) {
        return;
    }

    const now = timeToMinutes(
        timeInputValue(Date.now())
    );

    const entry = timeToMinutes(
        state.settings.horaEntrada
    );

    const exit = timeToMinutes(
        state.settings.horaSalida
    );

    if (now === null) return;

    const active = [
        "running",
        "paused"
    ].includes(state.session.estado);

    const registeredToday =
        state.attendances.some(
            record => record.fecha === today
        );

    if (
        entry !== null &&
        now >= entry &&
        now <= entry + 60 &&
        !active &&
        !registeredToday
    ) {
        await sendUniqueNotification(
            `entrada_${today}`,
            {
                titulo: "Hora de iniciar tu servicio",

                mensaje:
                    "Tu horario de entrada ha llegado. Recuerda registrar el inicio de tu jornada.",

                tipo: NOTIFICATION_TYPES.REMINDER,

                destino: "checador"
            }
        );
    }

    if (
        exit !== null &&
        now >= exit &&
        active
    ) {
        await sendUniqueNotification(
            `salida_${today}`,
            {
                titulo: "Recuerda finalizar tu jornada",

                mensaje:
                    "Tu horario de salida ha llegado y tienes una jornada activa en el checador.",

                tipo: NOTIFICATION_TYPES.REMINDER,

                destino: "checador"
            }
        );
    }
}

/* 16. JORNADAS PROLONGADAS */

async function checkActiveSession() {
    if (
        !["running", "paused"].includes(
            state.session.estado
        )
    ) {
        return;
    }

    const entry = Number(
        state.session.entrada
    );

    if (!entry || !Number.isFinite(entry)) {
        return;
    }

    const elapsed =
        (Date.now() - entry) / 3600000;

    if (elapsed < 12) return;

    await sendUniqueNotification(
        `jornada_prolongada_${entry}`,
        {
            titulo: "Jornada prolongada",

            mensaje:
                "Tu jornada lleva más de 12 horas abierta. Verifica que no hayas olvidado registrar tu salida.",

            tipo: NOTIFICATION_TYPES.WARNING,

            destino: "checador"
        }
    );
}

/* 17. EJECUTAR COMPROBACIONES */

export async function checkNotifications() {
    if (
        state.checking ||
        !navigator.onLine
    ) {
        return;
    }

    state.checking = true;

    try {
        await checkMilestones();

        await checkPendingAttendances();

        await checkDeadline();

        await checkSchedule();

        await checkActiveSession();

    } catch (error) {
        console.warn(
            "[ServiTime] Comprobación de avisos:",
            error
        );

    } finally {
        state.checking = false;
    }
}

/* 18. MARCAR COMO LEÍDA */

export async function readNotification(id) {
    const record = state.records.find(
        item => item.id === id
    );

    if (!record || record.leida) {
        return;
    }

    try {
        await markNotificationRead(id);

    } catch (error) {
        handleError(error);
    }
}

/* 19. MARCAR TODAS COMO LEÍDAS */

export async function readAllNotifications() {
    if (
        state.busy ||
        !getUnreadCount()
    ) {
        return;
    }

    state.busy = true;

    try {
        if (!navigator.onLine) {
            throw new Error(
                "Necesitas conexión para actualizar las notificaciones."
            );
        }

        await markAllNotificationsRead();

        showToast(
            "Todas las notificaciones se marcaron como leídas.",
            "success"
        );

    } catch (error) {
        handleError(error);

    } finally {
        state.busy = false;
    }
}

/* 20. ELIMINAR NOTIFICACIÓN */

export async function removeNotification(id) {
    if (state.busy) return;

    const record = state.records.find(
        item => item.id === id
    );

    if (!record) return;

    state.busy = true;

    try {
        const accepted = await confirmDelete(
            "¿Deseas eliminar esta notificación?"
        );

        if (!accepted) return;

        if (!navigator.onLine) {
            throw new Error(
                "Necesitas conexión para eliminar notificaciones."
            );
        }

        /*
           Los avisos automáticos se ocultan en lugar
           de eliminar su identificador permanente.

           Esto evita que un logro eliminado vuelva
           a aparecer en la próxima comprobación.
        */

        if (
            /^(logro_|asistencias_pendientes_|fecha_limite_|vencimiento_|entrada_|salida_|jornada_prolongada_)/.test(id)
        ) {
            const { editDocument } =
                await import("./database.js");

            await editDocument(
                COLLECTIONS.NOTIFICATIONS,
                id,
                {
                    oculta: true,
                    leida: true
                }
            );

        } else {
            await deleteNotification(id);
        }

        showToast(
            "Notificación eliminada.",
            "success"
        );

    } catch (error) {
        handleError(error);

    } finally {
        state.busy = false;
    }
}

/* 21. ACCIONES DEL CENTRO */

async function handleNotificationClick(event) {
    const button = event.target.closest(
        "[data-action][data-id]"
    );

    if (!button) return;

    const id = button.dataset.id;

    const record = state.records.find(
        item => item.id === id
    );

    if (!record) return;

    switch (button.dataset.action) {
        case "read":
            await readNotification(id);
            break;

        case "delete":
            await removeNotification(id);
            break;

        case "open":
            if (navigator.onLine) {
                await readNotification(id);
            }

            if (record.destino) {
                navigateTo(record.destino);
            }

            break;
    }
}

/* 22. EVENTOS */

function handleVisibility() {
    if (!document.hidden) {
        checkNotifications();
    }
}

function handleOnline() {
    checkNotifications();
}

function bindEvents() {
    byId("notificationsReadAll")
        ?.addEventListener(
            "click",
            readAllNotifications
        );

    byId("notificationList")
        ?.addEventListener(
            "click",
            handleNotificationClick
        );

    document.addEventListener(
        "visibilitychange",
        handleVisibility
    );

    window.addEventListener(
        "online",
        handleOnline
    );
}

function unbindEvents() {
    byId("notificationsReadAll")
        ?.removeEventListener(
            "click",
            readAllNotifications
        );

    byId("notificationList")
        ?.removeEventListener(
            "click",
            handleNotificationClick
        );

    document.removeEventListener(
        "visibilitychange",
        handleVisibility
    );

    window.removeEventListener(
        "online",
        handleOnline
    );
}

/* 23. TEMPORIZADOR DE RECORDATORIOS */

function startNotificationTimer() {
    stopNotificationTimer();

    state.timer = setInterval(
        checkNotifications,
        UI_CONFIG.reminderInterval
    );
}

function stopNotificationTimer() {
    if (state.timer !== null) {
        clearInterval(state.timer);

        state.timer = null;
    }
}

/* 24. RECIBIR NOTIFICACIONES */

function receiveNotifications(records) {
    for (const record of records) {
        state.knownIds.add(record.id);
    }

    state.records = records.filter(
        record => !record.oculta
    );

    renderNotifications();
}

/* 25. SINCRONIZACIÓN EN TIEMPO REAL */

function unsubscribeNotifications() {
    for (const unsubscribe of state.subscriptions) {
        unsubscribe();
    }

    state.subscriptions = [];
}

function subscribeNotifications() {
    unsubscribeNotifications();

    state.subscriptions.push(
        subscribeCollection(
            COLLECTIONS.NOTIFICATIONS,

            receiveNotifications,

            {
                orderBy: "createdAt",
                direction: "desc"
            },

            handleError
        )
    );

    state.subscriptions.push(
        subscribeCollection(
            COLLECTIONS.ATTENDANCES,

            records => {
                state.attendances = records;

                checkNotifications();
            },

            {},

            handleError
        )
    );

    state.subscriptions.push(
        subscribeDocument(
            COLLECTIONS.PROFILE,

            DOCUMENTS.PROFILE,

            profile => {
                state.profile = profile ?? {};

                checkNotifications();
            },

            handleError
        )
    );

    state.subscriptions.push(
        subscribeDocument(
            COLLECTIONS.SETTINGS,

            DOCUMENTS.SETTINGS,

            settings => {
                state.settings = {
                    ...DEFAULT_SETTINGS,
                    ...(settings ?? {})
                };

                checkNotifications();
            },

            handleError
        )
    );

    state.subscriptions.push(
        subscribeDocument(
            COLLECTIONS.SESSIONS,

            DOCUMENTS.ACTIVE_SESSION,

            session => {
                state.session = session ?? {};

                checkNotifications();
            },

            handleError
        )
    );
}

/* 26. ACTUALIZAR INFORMACIÓN */

export async function refreshNotifications() {
    const [
        notifications,
        attendances,
        profile,
        settings,
        session
    ] = await Promise.all([
        getNotifications(),
        getAttendances(),
        getProfile(),
        getSettings(),
        getActiveSession()
    ]);

    state.attendances = attendances;

    state.profile = profile ?? {};

    state.settings = {
        ...DEFAULT_SETTINGS,
        ...(settings ?? {})
    };

    state.session = session ?? {};

    receiveNotifications(notifications);

    return getNotificationRecords();
}

/* 27. INICIALIZACIÓN */

export function initializeNotifications() {
    if (state.initialized) {
        renderNotifications();

        return Promise.resolve(true);
    }

    if (state.initializationPromise) {
        return state.initializationPromise;
    }

    state.initializationPromise = (async () => {
        try {
            await refreshNotifications();

            bindEvents();

            subscribeNotifications();

            startNotificationTimer();

            state.initialized = true;

            await checkNotifications();

            return true;

        } catch (error) {
            unbindEvents();

            unsubscribeNotifications();

            stopNotificationTimer();

            state.initialized = false;

            throw error;

        } finally {
            state.initializationPromise = null;
        }
    })();

    return state.initializationPromise;
}

/* 28. LIBERAR RECURSOS */

export function disposeNotifications() {
    unbindEvents();

    unsubscribeNotifications();

    stopNotificationTimer();

    state.initialized = false;
    state.checking = false;
    state.busy = false;

    state.records = [];
    state.attendances = [];
    state.profile = {};
    state.session = {};

    state.settings = {
        ...DEFAULT_SETTINGS
    };

    state.knownIds.clear();

    updateNotificationCount(0);
}

/* FIN DEL CENTRO DE NOTIFICACIONES SERVITIME */