/* ==================================================
   SERVITIME 1.0
   Módulo de estadísticas y proyecciones
   ================================================== */

/* 01. IMPORTACIONES */

import {
    COLLECTIONS,
    DOCUMENTS,
    SERVICE_CONFIG,
    ATTENDANCE_STATUS,
    DEFAULT_SETTINGS,
    WEEKDAYS_SHORT
} from "./config.js";

import {
    getAttendances,
    getSettings,
    getProfile,
    calculateAttendanceTotals,
    subscribeCollection,
    subscribeDocument
} from "./database.js";

import {
    byId,
    todayKey,
    getWeekRange,
    getMonthRange,
    getDatesBetween,
    getWeekday,
    filterByDateRange,
    formatHours,
    formatNumber,
    formatShortDate,
    formatLongDate,
    calculateProjection,
    addDays,
    escapeHTML
} from "./utils.js";

import {
    icon,
    statCard,
    renderBarChart,
    renderDonutChart,
    renderEmptyState,
    showToast
} from "./ui.js";

/* 02. ESTADO INTERNO */

const state = {

    initialized: false,

    records: [],

    settings: { ...DEFAULT_SETTINGS },

    profile: {},

    period: "all",

    subscriptions: [],

    initializationPromise: null

};

/* 03. CONTROL DE ERRORES */

function handleError(error) {

    console.error(
        "[ServiTime] Error en estadísticas:",
        error
    );

    showToast(

        error?.message ||
        "No se pudieron actualizar las estadísticas.",

        "error"

    );

}

/* 04. FILTRAR POR PERIODO */

export function getStatisticsRecords() {

    const today = todayKey();

    switch (state.period) {

        case "week": {

            const range = getWeekRange(today);

            return filterByDateRange(

                state.records,

                range.start,

                range.end

            );

        }

        case "month": {

            const range = getMonthRange(today);

            return filterByDateRange(

                state.records,

                range.start,

                range.end

            );

        }

        default:

            return [...state.records];

    }

}

/* 05. CALCULAR PROMEDIOS */

function getAverageData(records) {

    const approved = records.filter(

        record =>

            record.estado === ATTENDANCE_STATUS.APPROVED

    );

    const days = new Set(

        approved.map(record => record.fecha)

    );

    const seconds = approved.reduce(

        (total, record) =>

            total + Math.max(
                0,
                Number(record.segundos) || 0
            ),

        0

    );

    return {

        serviceDays: days.size,

        totalSeconds: seconds,

        averageSeconds: days.size

            ? Math.round(seconds / days.size)

            : 0,

        averageSessionSeconds: approved.length

            ? Math.round(seconds / approved.length)

            : 0

    };

}

/* 06. ESTADÍSTICAS GENERALES */

export function getStatisticsSummary() {

    const records = getStatisticsRecords();

    const totals = calculateAttendanceTotals(records);

    const averages = getAverageData(records);

    const global = calculateAttendanceTotals(

        state.records

    );

    return {

        ...totals,

        ...averages,

        globalApprovedSeconds: global.approvedSeconds,

        globalRemainingSeconds: global.remainingSeconds,

        globalPercentage: global.percentage,

        completed: global.completed

    };

}

/* 07. MOSTRAR TARJETAS */

function renderSummary() {

    const container = byId("statsSummary");

    if (!container) return;

    const summary = getStatisticsSummary();

    container.innerHTML = [

        statCard({

            label: "Horas registradas",

            value: formatHours(
                summary.registeredSeconds
            ),

            iconName: "clock",

            color: "blue"

        }),

        statCard({

            label: "Horas acreditadas",

            value: formatHours(
                summary.approvedSeconds
            ),

            iconName: "checkCircle",

            color: "green"

        }),

        statCard({

            label: "Horas pendientes",

            value: formatHours(
                summary.pendingSeconds
            ),

            iconName: "history",

            color: "orange"

        }),

        statCard({

            label: "Horas restantes (total)",

            value: formatHours(
                summary.globalRemainingSeconds
            ),

            iconName: "target",

            color: "purple"

        }),

        statCard({

            label: "Promedio diario",

            value: formatHours(
                summary.averageSeconds
            ),

            iconName: "chart",

            color: "green"

        }),

        statCard({

            label: "Días de servicio acreditados",

            value: String(
                summary.serviceDays
            ),

            iconName: "calendar",

            color: "blue"

        }),

        statCard({

            label: "Progreso general",

            value: `${formatNumber(
                summary.globalPercentage,
                1
            )}%`,

            iconName: "trophy",

            color: "green"

        }),

        statCard({

            label: "Meta obligatoria",

            value: `${SERVICE_CONFIG.requiredHours} h`,

            iconName: "target",

            color: "purple"

        })

    ].join("");

}

/* 08. AGRUPAR HORAS */

function groupApprovedHours(records, keyFunction) {

    const grouped = new Map();

    for (const record of records) {

        if (

            record.estado !== ATTENDANCE_STATUS.APPROVED

        ) {

            continue;

        }

        const key = keyFunction(record);

        if (!key) continue;

        const seconds = Math.max(

            0,

            Number(record.segundos) || 0

        );

        grouped.set(

            key,

            (grouped.get(key) || 0) + seconds

        );

    }

    return grouped;

}

/* 09. GRÁFICA SEMANAL */

function getWeeklyChart(records) {

    const range = getWeekRange(todayKey());

    const dates = getDatesBetween(

        range.start,

        range.end

    );

    const grouped = groupApprovedHours(

        records,

        record => record.fecha

    );

    return dates.map(date => ({

        label: WEEKDAYS_SHORT[getWeekday(date)],

        value: (grouped.get(date) || 0) / 3600

    }));

}

/* 10. GRÁFICA MENSUAL */

function getMonthlyChart(records) {

    const range = getMonthRange(todayKey());

    const dates = getDatesBetween(

        range.start,

        range.end

    );

    const grouped = groupApprovedHours(

        records,

        record => record.fecha

    );

    const weeks = [];

    for (let index = 0; index < dates.length; index += 7) {

        const group = dates.slice(index, index + 7);

        const seconds = group.reduce(

            (total, date) =>

                total + (grouped.get(date) || 0),

            0

        );

        weeks.push({

            label: `${group[0].slice(8)}-${group.at(-1).slice(8)}`,

            value: seconds / 3600

        });

    }

    return weeks;

}

/* 11. GRÁFICA HISTÓRICA */

function getHistoricalChart(records) {

    const grouped = groupApprovedHours(

        records,

        record => record.fecha?.slice(0, 7)

    );

    return [...grouped.entries()]

        .sort(([a], [b]) => a.localeCompare(b))

        .map(([month, seconds]) => ({

            label: month,

            value: seconds / 3600

        }));

}

/* 12. MOSTRAR GRÁFICA DE HORAS */

function renderHoursChart() {

    const container = byId("statsHoursChart");

    if (!container) return;

    const records = getStatisticsRecords();

    let data;

    switch (state.period) {

        case "week":

            data = getWeeklyChart(records);

            break;

        case "month":

            data = getMonthlyChart(records);

            break;

        default:

            data = getHistoricalChart(records);

    }

    if (!data.length) {

        renderEmptyState(container, {

            iconName: "chart",

            title: "Sin horas acreditadas",

            description:

                "Las gráficas aparecerán cuando acredites tus asistencias."

        });

        return;

    }

    renderBarChart(

        container,

        data,

        {

            max: Math.max(

                8,

                ...data.map(item => item.value)

            ),

            unit: "h"

        }

    );

}

/* 13. DISTRIBUCIÓN DE HORAS */

function renderDistribution() {

    const container = byId("statsDistribution");

    if (!container) return;

    const totals = calculateAttendanceTotals(

        getStatisticsRecords()

    );

    if (!totals.registeredSeconds) {

        renderEmptyState(container, {

            iconName: "chart",

            title: "Sin registros",

            description:

                "Todavía no hay horas para este periodo."

        });

        return;

    }

    const data = [

        {

            label: "Acreditadas",

            value: totals.approvedSeconds / 3600,

            color: "#10b981"

        },

        {

            label: "Pendientes",

            value: totals.pendingSeconds / 3600,

            color: "#f59e0b"

        },

        {

            label: "No acreditadas",

            value: totals.rejectedSeconds / 3600,

            color: "#ef4444"

        }

    ];

    renderDonutChart(

        container,

        data,

        {

            centerLabel: "Registradas",

            centerValue: formatHours(
                totals.registeredSeconds
            )

        }

    );

}

/* 14. CALCULAR HORARIO CONFIGURADO */

function getConfiguredDailySeconds() {

    const entry = state.settings.horaEntrada;

    const exit = state.settings.horaSalida;

    if (!entry || !exit) {

        return 0;

    }

    const toMinutes = value => {

        if (!/^\d{2}:\d{2}$/.test(value)) {

            return NaN;

        }

        const [hours, minutes] =

            value.split(":").map(Number);

        if (

            hours > 23 ||

            minutes > 59

        ) {

            return NaN;

        }

        return hours * 60 + minutes;

    };

    const start = toMinutes(entry);

    const end = toMinutes(exit);

    if (

        !Number.isFinite(start) ||

        !Number.isFinite(end) ||

        end <= start

    ) {

        return 0;

    }

    return (end - start) * 60;

}

/* 15. DÍAS HABITUALES DE SERVICIO */

function getServiceWeekdays() {

    const configured = Array.isArray(state.settings.dias)

        ? state.settings.dias

            .map(Number)

            .filter(day =>

                Number.isInteger(day) &&

                day >= 0 &&

                day <= 6

            )

        : [];

    if (configured.length) {

        return {

            days: [...new Set(configured)],

            source: "configured"

        };

    }

    const approved = state.records.filter(

        record =>

            record.estado === ATTENDANCE_STATUS.APPROVED

    );

    const observed = [...new Set(

        approved.map(record =>

            getWeekday(record.fecha)

        ).filter(day =>

            Number.isInteger(day) &&

            day >= 0 &&

            day <= 6

        )

    )].sort((a, b) => a - b);

    if (observed.length) {

        return {

            days: observed,

            source: "observed"

        };

    }

    return {

        days: [],

        source: "undefined"

    };

}

/* 16. PROYECCIÓN DE FINALIZACIÓN */

export function getCompletionProjection() {

    const totals = calculateAttendanceTotals(

        state.records

    );

    const averages = getAverageData(

        state.records

    );

    if (totals.completed) {

        return {

            completed: true,

            remainingSeconds: 0

        };

    }

    const weekdays = getServiceWeekdays();

    const configuredSeconds =

        getConfiguredDailySeconds();

    const dailySeconds =

        averages.averageSeconds ||

        configuredSeconds;

    if (!dailySeconds || !weekdays.days.length) {

        return null;

    }

    const projection = calculateProjection({

        remainingSeconds: totals.remainingSeconds,

        dailySeconds,

        weekdays: weekdays.days,

        startDate: addDays(todayKey(), 1)

    });

    if (!projection) {

        return null;

    }

    return {

        ...projection,

        completed: false,

        dailySeconds,

        remainingSeconds: totals.remainingSeconds,

        weekdays: weekdays.days,

        weekdaySource: weekdays.source,

        hoursSource: averages.averageSeconds

            ? "historical"

            : "configured",

        exceedsDeadline: Boolean(

            state.profile.fechaLimite &&

            projection.date > state.profile.fechaLimite

        )

    };

}

/* 17. MOSTRAR PROYECCIÓN */

function renderProjection() {

    const container = byId("statsProjection");

    if (!container) return;

    const projection = getCompletionProjection();

    if (!projection) {

        renderEmptyState(container, {

            iconName: "calendar",

            title: "Proyección no disponible",

            description:

                "Acredita tus primeras asistencias o configura tus días y horarios de servicio."

        });

        return;

    }

    if (projection.completed) {

        container.innerHTML = `

            <div class="projection-card">

                <div class="feature-icon">

                    ${icon("trophy", 32)}

                </div>

                <h3>¡Meta completada!</h3>

                <p>

                    Alcanzaste las 480 horas acreditadas.

                </p>

            </div>

        `;

        return;

    }

    const weekdays = projection.weekdays

        .map(day => WEEKDAYS_SHORT[day])

        .join(", ");

    container.innerHTML = `

        <div class="projection-card">

            <div class="feature-icon">

                ${icon("calendar", 30)}

            </div>

            <p class="text-muted">

                Fecha estimada de finalización

            </p>

            <h3 class="projection-date">

                ${escapeHTML(
                    formatLongDate(projection.date)
                )}

            </h3>

            <div class="detail-list">

                <div>

                    <span>Horas restantes</span>

                    <strong>

                        ${escapeHTML(
                            formatHours(
                                projection.remainingSeconds
                            )
                        )}

                    </strong>

                </div>

                <div>

                    <span>Promedio diario utilizado</span>

                    <strong>

                        ${escapeHTML(
                            formatHours(
                                projection.dailySeconds
                            )
                        )}

                    </strong>

                </div>

                <div>

                    <span>Días de servicio restantes</span>

                    <strong>

                        ${projection.serviceDays}

                    </strong>

                </div>

                <div>

                    <span>Días habituales</span>

                    <strong>

                        ${escapeHTML(weekdays)}

                    </strong>

                </div>

                <div>

                    <span>Origen del promedio</span>

                    <strong>

                        ${projection.hoursSource === "historical"

                            ? "Asistencias acreditadas"

                            : "Horario configurado"}

                    </strong>

                </div>

                <div>

                    <span>Origen de los días</span>

                    <strong>

                        ${projection.weekdaySource === "configured"

                            ? "Configuración"

                            : "Historial de asistencias"}

                    </strong>

                </div>

            </div>

            ${projection.exceedsDeadline ? `

                <div class="alert alert-warning mt-3">

                    La fecha estimada supera la fecha límite

                    registrada en tu expediente.

                </div>

            ` : ""}

            <div class="alert alert-info mt-3">

                Esta fecha es una estimación. Puede cambiar

                según tus asistencias, descansos,

                vacaciones y días festivos.

            </div>

        </div>

    `;

}

/* 18. ACTUALIZACIÓN GENERAL */

export function renderStatistics() {

    renderSummary();

    renderHoursChart();

    renderDistribution();

    renderProjection();

}

/* 19. CAMBIAR PERIODO */

function handlePeriodChange(event) {

    const value = event.target.value;

    state.period = [

        "week",

        "month",

        "all"

    ].includes(value)

        ? value

        : "all";

    renderStatistics();

}

/* 20. EVENTOS */

function bindEvents() {

    const period = byId("statsPeriod");

    if (period) {

        period.value = state.period;

        period.addEventListener(

            "change",

            handlePeriodChange

        );

    }

}

function unbindEvents() {

    byId("statsPeriod")?.removeEventListener(

        "change",

        handlePeriodChange

    );

}

/* 21. SINCRONIZACIÓN */

function unsubscribeStatistics() {

    for (const unsubscribe of state.subscriptions) {

        unsubscribe();

    }

    state.subscriptions = [];

}

function subscribeStatistics() {

    unsubscribeStatistics();

    state.subscriptions.push(

        subscribeCollection(

            COLLECTIONS.ATTENDANCES,

            records => {

                state.records = records;

                renderStatistics();

            },

            {

                orderBy: "fecha",

                direction: "desc"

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

                renderProjection();

            },

            handleError

        )

    );

    state.subscriptions.push(

        subscribeDocument(

            COLLECTIONS.PROFILE,

            DOCUMENTS.PROFILE,

            profile => {

                state.profile = profile ?? {};

                renderProjection();

            },

            handleError

        )

    );

}

/* 22. ACTUALIZACIÓN MANUAL */

export async function refreshStatistics() {

    const [

        records,

        settings,

        profile

    ] = await Promise.all([

        getAttendances(),

        getSettings(),

        getProfile()

    ]);

    state.records = records;

    state.settings = {

        ...DEFAULT_SETTINGS,

        ...(settings ?? {})

    };

    state.profile = profile ?? {};

    renderStatistics();

    return getStatisticsSummary();

}

/* 23. INICIALIZACIÓN */

export function initializeStatistics() {

    if (state.initialized) {

        renderStatistics();

        return Promise.resolve(true);

    }

    if (state.initializationPromise) {

        return state.initializationPromise;

    }

    state.initializationPromise = (async () => {

        try {

            await refreshStatistics();

            bindEvents();

            subscribeStatistics();

            state.initialized = true;

            return true;

        } catch (error) {

            unbindEvents();

            unsubscribeStatistics();

            state.initialized = false;

            throw error;

        } finally {

            state.initializationPromise = null;

        }

    })();

    return state.initializationPromise;

}

/* 24. LIBERAR RECURSOS */

export function disposeStatistics() {

    unbindEvents();

    unsubscribeStatistics();

    state.initialized = false;

    state.records = [];

    state.profile = {};

    state.settings = {

        ...DEFAULT_SETTINGS

    };

    state.period = "all";

}

/* FIN DEL MÓDULO DE ESTADÍSTICAS SERVITIME */