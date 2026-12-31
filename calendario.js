/* ==================================================
   SERVITIME 1.0
   Calendario de servicio social
   ================================================== */

import {
    COLLECTIONS,
    EVENT_TYPES,
    EVENT_LABELS,
    ATTENDANCE_STATUS,
    MONTHS,
    VALIDATION
} from "./config.js";

import {
    getAttendances,
    getActivities,
    getEvents,
    createEvent,
    updateEvent,
    deleteEvent,
    subscribeCollection
} from "./database.js";

import {
    byId,
    setText,
    escapeHTML,
    todayKey,
    formatShortDate,
    formatHours,
    cleanText,
    fillForm,
    withLoading
} from "./utils.js";

import {
    icon,
    openModal,
    closeModal,
    confirmDelete,
    showToast,
    renderEmptyState,
    attendanceBadge,
    actionButton
} from "./ui.js";

import {
    openAttendanceForm
} from "./asistencias.js";

import {
    openActivityForm
} from "./bitacora.js";

/* 01. ESTADO */

const now = new Date();

const state = {
    initialized: false,
    year: now.getFullYear(),
    month: now.getMonth(),
    selectedDate: todayKey(),
    attendances: [],
    activities: [],
    events: [],
    subscriptions: [],
    busy: false,
    initializationPromise: null
};

const DAYS = [
    "Lun", "Mar", "Mié", "Jue",
    "Vie", "Sáb", "Dom"
];

/* 02. UTILIDADES */

function makeDateKey(year, month, day) {
    return [
        String(year).padStart(4, "0"),
        String(month + 1).padStart(2, "0"),
        String(day).padStart(2, "0")
    ].join("-");
}

function handleError(error) {
    console.error("[ServiTime] Calendario:", error);

    showToast(
        error?.message ||
        "No se pudo completar la operación.",
        "error"
    );
}

function eventClass(type) {
    switch (type) {
        case EVENT_TYPES.HOLIDAY:
            return "holiday";

        case EVENT_TYPES.ABSENCE:
            return "absence";

        case EVENT_TYPES.SERVICE:
            return "attendance";

        default:
            return "pending";
    }
}

/* 03. REGISTROS POR FECHA */

export function getCalendarDay(date) {
    return {
        date,

        attendances: state.attendances.filter(
            item => item.fecha === date
        ),

        activities: state.activities.filter(
            item => item.fecha === date
        ),

        events: state.events.filter(
            item => item.fecha === date
        )
    };
}

function getDayIndicators(date) {
    const data = getCalendarDay(date);

    const indicators = [];

    if (data.attendances.some(
        item => item.estado === ATTENDANCE_STATUS.APPROVED
    )) {
        indicators.push("attendance");
    }

    if (data.attendances.some(
        item => item.estado === ATTENDANCE_STATUS.PENDING
    )) {
        indicators.push("pending");
    }

    if (data.attendances.some(
        item => item.estado === ATTENDANCE_STATUS.REJECTED
    )) {
        indicators.push("absence");
    }

    if (data.activities.length) {
        indicators.push("activity");
    }

    for (const event of data.events) {
        indicators.push(eventClass(event.tipo));
    }

    return [...new Set(indicators)];
}

/* 04. CONSTRUIR CALENDARIO */

function buildCalendarDays() {
    const firstDay = new Date(
        state.year,
        state.month,
        1
    );

    const offset = (firstDay.getDay() + 6) % 7;

    const days = [];

    for (let index = 0; index < 42; index++) {
        const date = new Date(
            state.year,
            state.month,
            index - offset + 1
        );

        days.push({
            day: date.getDate(),

            date: makeDateKey(
                date.getFullYear(),
                date.getMonth(),
                date.getDate()
            ),

            outside: date.getMonth() !== state.month
        });
    }

    return days;
}

/* 05. RENDERIZAR CALENDARIO */

export function renderCalendar() {
    const container = byId("calendarGrid");

    if (!container) return;

    setText(
        "calendarTitle",
        `${MONTHS[state.month]} de ${state.year}`
    );

    const today = todayKey();

    const headers = DAYS.map(day => `
        <div class="calendar-weekday">
            ${day}
        </div>
    `).join("");

    const days = buildCalendarDays().map(item => {
        const classes = [
            "calendar-day",
            item.outside ? "other-month" : "",
            item.date === today ? "today" : "",
            item.date === state.selectedDate ? "selected" : ""
        ].filter(Boolean).join(" ");

        const indicators = getDayIndicators(item.date);

        return `
            <button
                type="button"
                class="${classes}"
                data-date="${item.date}"
                aria-label="${escapeHTML(
                    formatShortDate(item.date)
                )}"
                aria-pressed="${item.date === state.selectedDate}"
            >
                <span class="calendar-day-number">
                    ${item.day}
                </span>

                <span class="flex flex-wrap gap-1">
                    ${indicators.map(type => `
                        <span
                            class="calendar-dot ${type}"
                            ${type === "activity"
                                ? 'style="background:#3b82f6"'
                                : ""}
                        ></span>
                    `).join("")}
                </span>
            </button>
        `;
    }).join("");

    container.innerHTML = headers + days;

    renderLegend();
    renderDayDetails();
}

/* 06. LEYENDA */

function renderLegend() {
    const container = byId("calendarLegend");

    if (!container) return;

    const items = [
        ["green", "Acreditada / Servicio"],
        ["orange", "Pendiente / Evento"],
        ["red", "Inasistencia / No acreditada"],
        ["purple", "Día festivo"]
    ];

    container.innerHTML = items.map(
        ([color, label]) => `
            <span class="legend-item">
                <span class="legend-dot ${color}"></span>
                ${label}
            </span>
        `
    ).join("") + `
        <span class="legend-item">
            <span
                class="legend-dot"
                style="background:#3b82f6"
            ></span>
            Bitácora
        </span>
    `;
}

/* 07. DETALLES DEL DÍA */

function renderDayDetails() {
    const container = byId("calendarDetails");

    if (!container) return;

    const data = getCalendarDay(state.selectedDate);

    const attendanceHTML = data.attendances.map(item => `
        <article class="record-item">
            <div class="record-icon">
                ${icon("clipboard", 22)}
            </div>

            <div class="record-content">
                <strong>Asistencia registrada</strong>

                <p>${escapeHTML(
                    item.actividad || "Servicio social"
                )}</p>

                <div class="record-meta">
                    ${escapeHTML(formatHours(item.segundos))}
                    ${attendanceBadge(item.estado)}
                </div>
            </div>
        </article>
    `).join("");

    const activityHTML = data.activities.map(item => `
        <article class="record-item">
            <div class="record-icon">
                ${icon("book", 22)}
            </div>

            <div class="record-content">
                <strong>
                    ${escapeHTML(item.titulo)}
                </strong>

                <p class="pre-wrap">
                    ${escapeHTML(item.descripcion || "")}
                </p>

                <small class="text-muted">
                    Bitácora de actividades
                </small>
            </div>
        </article>
    `).join("");

    const eventsHTML = data.events.map(item => `
        <article class="record-item">
            <div class="record-icon">
                ${icon("calendar", 22)}
            </div>

            <div class="record-content">
                <strong>
                    ${escapeHTML(item.titulo)}
                </strong>

                <p>
                    ${escapeHTML(
                        EVENT_LABELS[item.tipo] || "Evento"
                    )}
                </p>

                <p class="text-muted pre-wrap">
                    ${escapeHTML(item.descripcion || "")}
                </p>

                ${item.hora ? `
                    <small>${escapeHTML(item.hora)}</small>
                ` : ""}
            </div>

            <div class="record-actions">
                ${actionButton({
                    action: "edit-event",
                    id: item.id,
                    iconName: "edit",
                    label: "Editar evento"
                })}

                ${actionButton({
                    action: "delete-event",
                    id: item.id,
                    iconName: "trash",
                    label: "Eliminar evento",
                    danger: true
                })}
            </div>
        </article>
    `).join("");

    container.innerHTML = `
        <div class="card-header">
            <h3>
                ${escapeHTML(
                    formatShortDate(state.selectedDate)
                )}
            </h3>
        </div>

        <div id="calendarDayRecords" class="record-list">
            ${attendanceHTML}
            ${activityHTML}
            ${eventsHTML}
        </div>

        <div class="button-group flex-wrap mt-3">

            ${state.selectedDate <= todayKey() ? `
                <button
                    type="button"
                    class="btn btn-secondary btn-sm"
                    data-calendar-action="attendance"
                >
                    ${icon("plus", 16)}
                    Asistencia
                </button>

                <button
                    type="button"
                    class="btn btn-secondary btn-sm"
                    data-calendar-action="activity"
                >
                    ${icon("book", 16)}
                    Actividad
                </button>
            ` : ""}

            <button
                type="button"
                class="btn btn-primary btn-sm"
                data-calendar-action="event"
            >
                ${icon("plus", 16)}
                Evento
            </button>
        </div>
    `;

    if (
        !data.attendances.length &&
        !data.activities.length &&
        !data.events.length
    ) {
        renderEmptyState("calendarDayRecords", {
            iconName: "calendar",
            title: "Día sin registros",
            description: "No hay actividades ni eventos registrados."
        });
    }
}

/* 08. NAVEGACIÓN */

export function selectCalendarDate(date) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        return;
    }

    const [year, month, day] = date.split("-").map(Number);

    const parsed = new Date(year, month - 1, day);

    if (
        parsed.getFullYear() !== year ||
        parsed.getMonth() !== month - 1 ||
        parsed.getDate() !== day
    ) {
        return;
    }

    state.selectedDate = date;
    state.year = year;
    state.month = month - 1;

    renderCalendar();
}

export function changeCalendarMonth(amount) {
    const date = new Date(
        state.year,
        state.month + amount,
        1
    );

    selectCalendarDate(
        makeDateKey(
            date.getFullYear(),
            date.getMonth(),
            1
        )
    );
}

export function goToToday() {
    selectCalendarDate(todayKey());
}

/* 09. SELECTOR DE MES Y AÑO */

function openMonthSelector() {
    openModal({
        title: "Ir a mes y año",

        body: `
            <form id="calendarMonthForm" class="form-grid">

                <div class="field">
                    <label for="calendarMonthSelect">
                        Mes
                    </label>

                    <select id="calendarMonthSelect">
                        ${MONTHS.map((month, index) => `
                            <option
                                value="${index}"
                                ${index === state.month
                                    ? "selected"
                                    : ""}
                            >
                                ${month}
                            </option>
                        `).join("")}
                    </select>
                </div>

                <div class="field">
                    <label for="calendarYearSelect">
                        Año
                    </label>

                    <input
                        type="number"
                        id="calendarYearSelect"
                        value="${state.year}"
                        min="1900"
                        max="9999"
                        required
                    >
                </div>

                <div class="form-actions full-width">
                    <button
                        type="submit"
                        class="btn btn-primary"
                    >
                        Ir al mes
                    </button>
                </div>
            </form>
        `,

        onOpen: () => {
            byId("calendarMonthForm").addEventListener(
                "submit",
                event => {
                    event.preventDefault();

                    const year = Number(
                        byId("calendarYearSelect").value
                    );

                    const month = Number(
                        byId("calendarMonthSelect").value
                    );

                    selectCalendarDate(
                        makeDateKey(year, month, 1)
                    );

                    closeModal();
                }
            );
        }
    });
}

/* 10. FORMULARIO DE EVENTOS */

function eventFormHTML() {
    return `
        <form id="calendarEventForm" class="form-grid">

            <div class="field full-width">
                <label for="eventTitle">Título</label>

                <input
                    type="text"
                    id="eventTitle"
                    name="titulo"
                    maxlength="${VALIDATION.maxTitleLength}"
                    required
                >
            </div>

            <div class="field">
                <label for="eventDate">Fecha</label>

                <input
                    type="date"
                    id="eventDate"
                    name="fecha"
                    required
                >
            </div>

            <div class="field">
                <label for="eventTime">
                    Hora (opcional)
                </label>

                <input
                    type="time"
                    id="eventTime"
                    name="hora"
                >
            </div>

            <div class="field full-width">
                <label for="eventType">
                    Tipo de evento
                </label>

                <select id="eventType" name="tipo">
                    ${Object.entries(EVENT_LABELS).map(
                        ([value, label]) => `
                            <option value="${escapeHTML(value)}">
                                ${escapeHTML(label)}
                            </option>
                        `
                    ).join("")}
                </select>
            </div>

            <div class="field full-width">
                <label for="eventDescription">
                    Descripción
                </label>

                <textarea
                    id="eventDescription"
                    name="descripcion"
                    rows="4"
                    maxlength="${VALIDATION.maxDescriptionLength}"
                ></textarea>
            </div>

            <div class="alert alert-info full-width">
                Los eventos del calendario no suman horas
                automáticamente.
            </div>

            <div class="form-actions full-width">
                <button
                    type="button"
                    class="btn btn-secondary"
                    data-close-modal
                >
                    Cancelar
                </button>

                <button
                    type="submit"
                    id="calendarEventSave"
                    class="btn btn-primary"
                >
                    Guardar evento
                </button>
            </div>
        </form>
    `;
}

/* 11. ABRIR EVENTO */

export function openCalendarEventForm(record = null) {
    if (state.busy) return;

    openModal({
        title: record ? "Editar evento" : "Nuevo evento",

        body: eventFormHTML(),

        onOpen: () => {
            const form = byId("calendarEventForm");

            fillForm(form, {
                titulo: record?.titulo || "",
                fecha: record?.fecha || state.selectedDate,
                hora: record?.hora || "",
                tipo: record?.tipo || EVENT_TYPES.SERVICE,
                descripcion: record?.descripcion || ""
            });

            form.addEventListener("submit", event => {
                event.preventDefault();
                saveCalendarEvent(record);
            });
        }
    });
}

/* 12. GUARDAR EVENTO */

async function saveCalendarEvent(record) {
    if (state.busy) return;

    const form = byId("calendarEventForm");

    if (!form?.reportValidity()) return;

    state.busy = true;

    try {
        await withLoading(
            byId("calendarEventSave"),
            async () => {
                if (!navigator.onLine) {
                    throw new Error(
                        "Necesitas Internet para guardar el evento."
                    );
                }

                const data = {
                    titulo: cleanText(
                        byId("eventTitle").value,
                        VALIDATION.maxTitleLength
                    ),

                    fecha: byId("eventDate").value,

                    hora: byId("eventTime").value,

                    tipo: byId("eventType").value,

                    descripcion: cleanText(
                        byId("eventDescription").value,
                        VALIDATION.maxDescriptionLength
                    )
                };

                if (!data.titulo || !data.fecha) {
                    throw new Error(
                        "Completa el título y la fecha."
                    );
                }

                if (!Object.hasOwn(EVENT_LABELS, data.tipo)) {
                    throw new Error("Tipo de evento inválido.");
                }

                if (record) {
                    await updateEvent(record.id, data);
                } else {
                    await createEvent(data);
                }

                closeModal();

                selectCalendarDate(data.fecha);

                showToast(
                    record
                        ? "Evento actualizado."
                        : "Evento registrado.",
                    "success"
                );
            }
        );
    } catch (error) {
        handleError(error);
    } finally {
        state.busy = false;
    }
}

/* 13. ELIMINAR EVENTO */

async function removeCalendarEvent(record) {
    if (!record || state.busy) return;

    state.busy = true;

    try {
        const accepted = await confirmDelete(
            `Se eliminará el evento "${record.titulo}".`
        );

        if (!accepted) return;

        if (!navigator.onLine) {
            throw new Error(
                "Necesitas Internet para eliminar el evento."
            );
        }

        await deleteEvent(record.id);

        showToast(
            "Evento eliminado correctamente.",
            "success"
        );

    } catch (error) {
        handleError(error);
    } finally {
        state.busy = false;
    }
}

/* 14. EVENTOS DE INTERFAZ */

function handleCalendarClick(event) {
    const button = event.target.closest("[data-date]");

    if (button) {
        selectCalendarDate(button.dataset.date);
    }
}

function handleDetailsClick(event) {
    if (state.busy) return;

    const quick = event.target.closest(
        "[data-calendar-action]"
    );

    if (quick) {
        switch (quick.dataset.calendarAction) {
            case "attendance":
                openAttendanceForm(null, state.selectedDate);
                break;

            case "activity":
                openActivityForm(null, state.selectedDate);
                break;

            case "event":
                openCalendarEventForm();
                break;
        }

        return;
    }

    const button = event.target.closest(
        "[data-action][data-id]"
    );

    if (!button) return;

    const record = state.events.find(
        item => item.id === button.dataset.id
    );

    if (!record) return;

    switch (button.dataset.action) {
        case "edit-event":
            openCalendarEventForm(record);
            break;

        case "delete-event":
            removeCalendarEvent(record);
            break;
    }
}

const previousMonth = () => changeCalendarMonth(-1);
const nextMonth = () => changeCalendarMonth(1);
const addEvent = () => openCalendarEventForm();

const bindings = [
    ["calendarPrev", "click", previousMonth],
    ["calendarNext", "click", nextMonth],
    ["calendarToday", "click", goToToday],
    ["calendarTitle", "click", openMonthSelector],
    ["calendarAdd", "click", addEvent],
    ["calendarGrid", "click", handleCalendarClick],
    ["calendarDetails", "click", handleDetailsClick]
];

function handleTitleKey(event) {
    if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        openMonthSelector();
    }
}

function bindEvents() {
    for (const [id, event, handler] of bindings) {
        byId(id)?.addEventListener(event, handler);
    }

    const title = byId("calendarTitle");

    if (title) {
        title.style.cursor = "pointer";
        title.title = "Seleccionar mes y año";
        title.setAttribute("role", "button");
        title.tabIndex = 0;

        title.addEventListener(
            "keydown",
            handleTitleKey
        );
    }
}

function unbindEvents() {
    for (const [id, event, handler] of bindings) {
        byId(id)?.removeEventListener(event, handler);
    }

    byId("calendarTitle")?.removeEventListener(
        "keydown",
        handleTitleKey
    );
}

/* 15. SINCRONIZACIÓN */

function unsubscribeCalendar() {
    for (const unsubscribe of state.subscriptions) {
        unsubscribe();
    }

    state.subscriptions = [];
}

function subscribeCalendar() {
    unsubscribeCalendar();

    const sources = [
        [COLLECTIONS.ATTENDANCES, "attendances"],
        [COLLECTIONS.ACTIVITIES, "activities"],
        [COLLECTIONS.EVENTS, "events"]
    ];

    for (const [collection, key] of sources) {
        const unsubscribe = subscribeCollection(
            collection,

            records => {
                state[key] = records;
                renderCalendar();
            },

            {
                orderBy: "fecha",
                direction: "asc"
            },

            handleError
        );

        state.subscriptions.push(unsubscribe);
    }
}

/* 16. CARGAR DATOS */

export async function refreshCalendar() {
    const [
        attendances,
        activities,
        events
    ] = await Promise.all([
        getAttendances(),
        getActivities(),
        getEvents()
    ]);

    state.attendances = attendances;
    state.activities = activities;
    state.events = events;

    renderCalendar();
}

/* 17. INICIALIZACIÓN */

export function initializeCalendar() {
    if (state.initialized) {
        renderCalendar();
        return Promise.resolve(true);
    }

    if (state.initializationPromise) {
        return state.initializationPromise;
    }

    state.initializationPromise = (async () => {
        try {
            await refreshCalendar();

            bindEvents();
            subscribeCalendar();

            state.initialized = true;

            return true;

        } catch (error) {
            unbindEvents();
            unsubscribeCalendar();

            state.initialized = false;

            throw error;

        } finally {
            state.initializationPromise = null;
        }
    })();

    return state.initializationPromise;
}

/* 18. LIBERAR RECURSOS */

export function disposeCalendar() {
    unbindEvents();
    unsubscribeCalendar();

    state.initialized = false;
    state.busy = false;

    state.attendances = [];
    state.activities = [];
    state.events = [];
}

/* FIN DEL CALENDARIO SERVITIME */