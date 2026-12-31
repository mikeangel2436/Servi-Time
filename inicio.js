/* ==================================================
   SERVITIME 1.0
   Módulo de inicio y panel principal
   ================================================== */

/* 01. IMPORTACIONES */

import {
    APP_CONFIG,
    SERVICE_CONFIG,
    COLLECTIONS,
    DOCUMENTS,
    DEFAULT_PROFILE,
    DEFAULT_INSTITUTION,
    DEFAULT_SESSION,
    ATTENDANCE_STATUS,
    SESSION_STATUS,
    UI_CONFIG
} from "./config.js";

import {
    getProfile,
    getInstitution,
    getAttendances,
    getActivities,
    getActiveSession,
    calculateAttendanceTotals,
    subscribeCollection,
    subscribeDocument
} from "./database.js";

import {
    byId,
    setText,
    escapeHTML,
    formatNumber,
    formatHours,
    formatTimer,
    formatDuration,
    formatShortDate,
    formatRelativeTime,
    formatTime,
    calculateLiveSession,
    getWeekRange,
    getDatesBetween,
    todayKey,
    getWeekday
} from "./utils.js";

import {
    icon,
    navigateTo,
    updateHeader,
    updateProgress,
    updateSessionBadge,
    renderBarChart,
    renderEmptyState,
    renderLoadingState,
    attendanceBadge,
    showToast
} from "./ui.js";

/* 02. ESTADO DEL MÓDULO */

const state = {

    initialized: false,

    profile: { ...DEFAULT_PROFILE },

    institution: { ...DEFAULT_INSTITUTION },

    session: { ...DEFAULT_SESSION },

    attendances: [],

    activities: [],

    subscriptions: [],

    timer: null,

    lastDate: null,

    initializationPromise: null

};

/* 03. CONSTANTES */

const WEEK_LABELS = [

    "Dom",

    "Lun",

    "Mar",

    "Mié",

    "Jue",

    "Vie",

    "Sáb"

];

/* 04. CONTROL DE ERRORES */

function handleError(error) {

    console.error(

        "[ServiTime] Error en el módulo de inicio:",

        error

    );

    showToast(

        "No se pudo actualizar el panel de inicio.",

        "error"

    );

}

/* 05. INFORMACIÓN DEL USUARIO */

function renderWelcome() {

    updateHeader(

        state.profile,

        state.institution

    );

}

/* 06. PROGRESO GENERAL */

function renderProgress(totals) {

    setText(

        "homeApprovedHours",

        formatNumber(totals.approvedHours)

    );

    setText(

        "homePercentage",

        `${formatNumber(totals.percentage)}%`

    );

    updateProgress(

        "homeProgress",

        "homeProgressFill",

        totals.percentage

    );

    const progress = byId("homeProgress");

    if (progress) {

        progress.setAttribute(

            "aria-label",

            "Progreso del servicio social"

        );

        progress.setAttribute(

            "aria-valuetext",

            `${formatNumber(totals.approvedHours)} de ${SERVICE_CONFIG.requiredHours} horas acreditadas`

        );

    }

}

/* 07. TARJETAS DE RESUMEN */

function renderSummary(totals) {

    setText(

        "homeRegisteredHours",

        formatHours(totals.registeredSeconds)

    );

    setText(

        "homeRemainingHours",

        formatHours(totals.remainingSeconds)

    );

    setText(

        "homeValidatedHours",

        formatHours(totals.approvedSeconds)

    );

    setText(

        "homeAttendanceCount",

        formatNumber(totals.attendanceCount, 0)

    );

}

/* 08. ESTADO DE JORNADA */

function renderSession() {

    const session = state.session;

    const status = session.estado ??

        SESSION_STATUS.IDLE;

    updateSessionBadge(

        "homeSessionStatus",

        status

    );

    const button = byId("homeStartButton");

    if (button) {

        let label = "Iniciar jornada";

        let iconName = "play";

        if (status === SESSION_STATUS.RUNNING) {

            label = "Ver jornada activa";

            iconName = "clock";

        } else if (status === SESSION_STATUS.PAUSED) {

            label = "Ver jornada en descanso";

            iconName = "coffee";

        }

        button.innerHTML = `

            ${icon(iconName, 20)}

            <span>${escapeHTML(label)}</span>

        `;

        button.disabled = false;

    }

    renderTimer();

}

/* 09. CRONÓMETRO */

function renderTimer() {

    const seconds = calculateLiveSession(

        state.session

    );

    setText(

        "homeTimer",

        formatTimer(seconds)

    );

}

function startTimer() {

    stopTimer();

    renderTimer();

    state.timer = window.setInterval(() => {

        renderTimer();

        const currentDate = todayKey();

        if (state.lastDate !== currentDate) {

            state.lastDate = currentDate;

            renderWeeklyChart();

            renderWelcome();

        }

    }, UI_CONFIG.timerInterval);

}

function stopTimer() {

    if (state.timer !== null) {

        window.clearInterval(state.timer);

        state.timer = null;

    }

}

/* 10. HORAS DE LA SEMANA */

export function getWeeklyHours(

    records = state.attendances,

    date = todayKey()

) {

    const range = getWeekRange(date);

    const dates = getDatesBetween(

        range.start,

        range.end

    );

    return dates.map(day => {

        const dailyRecords = records.filter(record =>

            record.fecha === day &&

            record.estado === ATTENDANCE_STATUS.APPROVED

        );

        const seconds = dailyRecords.reduce(

            (total, record) => {

                const value = Number(record.segundos);

                return total + (

                    Number.isFinite(value) && value > 0

                        ? value

                        : 0

                );

            },

            0

        );

        return {

            date: day,

            label: WEEK_LABELS[getWeekday(day)],

            value: seconds / 3600,

            seconds,

            today: day === todayKey()

        };

    });

}

/* 11. GRÁFICA SEMANAL */

function renderWeeklyChart() {

    const records = getWeeklyHours();

    renderBarChart(

        "homeWeeklyChart",

        records,

        {

            max: 8,

            unit: "h"

        }

    );

    const chart = byId("homeWeeklyChart");

    if (chart) {

        chart.setAttribute(

            "aria-label",

            "Horas acreditadas durante la semana actual"

        );

    }

}

/* 12. ACTIVIDAD RECIENTE */

function buildRecentActivity() {

    const attendanceItems = state.attendances.map(record => ({

        id: record.id,

        type: "attendance",

        iconName: "clipboard",

        title: record.origen === "manual"

            ? "Asistencia manual"

            : "Jornada registrada",

        description: record.actividad ||

            record.observaciones ||

            "Registro de servicio social",

        date: record.fecha,

        timestamp: Number(record.createdAt) ||

            Number(record.salida) ||

            0,

        seconds: Number(record.segundos) || 0,

        status: record.estado

    }));

    const activityItems = state.activities.map(record => ({

        id: record.id,

        type: "activity",

        iconName: "book",

        title: record.titulo ||

            "Actividad de bitácora",

        description: record.descripcion ||

            record.actividad ||

            "",

        date: record.fecha,

        timestamp: Number(record.createdAt) || 0

    }));

    return [

        ...attendanceItems,

        ...activityItems

    ]

        .sort((a, b) => {

            return b.timestamp - a.timestamp ||

                String(b.date ?? "").localeCompare(

                    String(a.date ?? "")

                );

        })

        .slice(0, UI_CONFIG.recentActivityLimit);

}

/* 13. RENDERIZAR ACTIVIDAD RECIENTE */

function renderRecentActivity() {

    const container = byId("homeRecentActivity");

    if (!container) {

        return;

    }

    const records = buildRecentActivity();

    if (!records.length) {

        renderEmptyState(container, {

            iconName: "history",

            title: "Aún no hay actividad",

            description:

                "Tus asistencias y actividades aparecerán aquí."

        });

        return;

    }

    container.innerHTML = records.map(record => `

        <article class="activity-item">

            <div class="activity-icon">

                ${icon(record.iconName, 21)}

            </div>

            <div class="activity-content">

                <strong>

                    ${escapeHTML(record.title)}

                </strong>

                <p class="text-muted truncate">

                    ${escapeHTML(record.description)}

                </p>

                <div class="activity-meta">

                    <span>

                        ${escapeHTML(

                            formatShortDate(record.date ?? null)

                        )}

                    </span>

                    ${record.type === "attendance" ? `

                        <span>

                            ${escapeHTML(

                                formatDuration(record.seconds)

                            )}

                        </span>

                    ` : ""}

                </div>

            </div>

            <div class="record-actions">

                ${record.type === "attendance"

                    ? attendanceBadge(record.status)

                    : `<span class="badge info">Bitácora</span>`

                }

            </div>

        </article>

    `).join("");

}

/* 14. ACTUALIZACIÓN DE ASISTENCIAS */

function renderAttendanceData() {

    const totals = calculateAttendanceTotals(

        state.attendances

    );

    renderProgress(totals);

    renderSummary(totals);

    renderWeeklyChart();

    renderRecentActivity();

}

/* 15. RENDERIZAR PANEL COMPLETO */

export function renderHome() {

    renderWelcome();

    renderAttendanceData();

    renderSession();

}

/* 16. INFORMACIÓN EN TIEMPO REAL */

function subscribeHomeData() {

    unsubscribeHomeData();

    const profileSubscription = subscribeDocument(

        COLLECTIONS.PROFILE,

        DOCUMENTS.PROFILE,

        profile => {

            state.profile = {

                ...DEFAULT_PROFILE,

                ...(profile ?? {})

            };

            renderWelcome();

        },

        handleError

    );

    state.subscriptions.push(profileSubscription);

    const institutionSubscription = subscribeDocument(

        COLLECTIONS.INSTITUTION,

        DOCUMENTS.INSTITUTION,

        institution => {

            state.institution = {

                ...DEFAULT_INSTITUTION,

                ...(institution ?? {})

            };

            renderWelcome();

        },

        handleError

    );

    state.subscriptions.push(institutionSubscription);

    const sessionSubscription = subscribeDocument(

        COLLECTIONS.SESSIONS,

        DOCUMENTS.ACTIVE_SESSION,

        session => {

            state.session = {

                ...DEFAULT_SESSION,

                ...(session ?? {})

            };

            renderSession();

        },

        handleError

    );

    state.subscriptions.push(sessionSubscription);

    const attendanceSubscription = subscribeCollection(

        COLLECTIONS.ATTENDANCES,

        records => {

            state.attendances = records;

            renderAttendanceData();

        },

        {

            orderBy: "fecha",

            direction: "desc"

        },

        handleError

    );

    state.subscriptions.push(attendanceSubscription);

    const activitySubscription = subscribeCollection(

        COLLECTIONS.ACTIVITIES,

        records => {

            state.activities = records;

            renderRecentActivity();

        },

        {

            orderBy: "fecha",

            direction: "desc"

        },

        handleError

    );

    state.subscriptions.push(activitySubscription);

}

/* 17. CANCELAR SUSCRIPCIONES */

function unsubscribeHomeData() {

    for (const unsubscribe of state.subscriptions) {

        try {

            unsubscribe();

        } catch (error) {

            console.error(error);

        }

    }

    state.subscriptions = [];

}

/* 18. CARGAR INFORMACIÓN INICIAL */

async function loadHomeData() {

    const [

        profile,

        institution,

        attendances,

        activities,

        session

    ] = await Promise.all([

        getProfile(),

        getInstitution(),

        getAttendances(),

        getActivities(),

        getActiveSession()

    ]);

    state.profile = profile;

    state.institution = institution;

    state.attendances = attendances;

    state.activities = activities;

    state.session = session;

    state.lastDate = todayKey();

}

/* 19. ACCIONES DEL PANEL */

function handleStartClick(event) {

    event.preventDefault();

    event.stopPropagation();

    navigateTo("checador");

}

function bindHomeEvents() {

    byId("homeStartButton")?.addEventListener(

        "click",

        handleStartClick

    );

}

function unbindHomeEvents() {

    byId("homeStartButton")?.removeEventListener(

        "click",

        handleStartClick

    );

}

/* 20. INICIALIZACIÓN DEL MÓDULO */

export function initializeHome() {

    if (state.initialized) {

        renderHome();

        return Promise.resolve(true);

    }

    if (state.initializationPromise) {

        return state.initializationPromise;

    }

    state.initializationPromise = (async () => {

        try {

            renderLoadingState(

                "homeRecentActivity",

                "Cargando actividad reciente..."

            );

            renderLoadingState(

                "homeWeeklyChart",

                "Calculando horas de servicio..."

            );

            await loadHomeData();

            bindHomeEvents();

            renderHome();

            subscribeHomeData();

            startTimer();

            state.initialized = true;

            return true;

        } catch (error) {

            unsubscribeHomeData();

            unbindHomeEvents();

            stopTimer();

            state.initialized = false;

            throw error;

        } finally {

            state.initializationPromise = null;

        }

    })();

    return state.initializationPromise;

}

/* 21. ACTUALIZACIÓN MANUAL */

export async function refreshHome() {

    if (!state.initialized) {

        return initializeHome();

    }

    await loadHomeData();

    renderHome();

    return true;

}

/* 22. CONSULTAR RESUMEN */

export function getHomeSummary() {

    const totals = calculateAttendanceTotals(

        state.attendances

    );

    return {

        ...totals,

        profile: { ...state.profile },

        institution: { ...state.institution },

        session: { ...state.session },

        weeklyHours: getWeeklyHours(),

        recentActivity: buildRecentActivity()

    };

}

/* 23. LIBERAR RECURSOS */

export function disposeHome() {

    unsubscribeHomeData();

    unbindHomeEvents();

    stopTimer();

    state.initialized = false;

    state.profile = { ...DEFAULT_PROFILE };

    state.institution = { ...DEFAULT_INSTITUTION };

    state.session = { ...DEFAULT_SESSION };

    state.attendances = [];

    state.activities = [];

    state.lastDate = null;

}

/* FIN DEL MÓDULO DE INICIO SERVITIME */