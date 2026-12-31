/* ==================================================
   SERVITIME 1.0
   Administración de asistencias
   ================================================== */

/* 01. IMPORTACIONES */

import {
    COLLECTIONS,
    ATTENDANCE_STATUS,
    ATTENDANCE_LABELS,
    VALIDATION,
    UI_CONFIG
} from "./config.js";

import {
    getAttendances,
    createAttendance,
    updateAttendance,
    deleteAttendance,
    calculateAttendanceTotals,
    subscribeCollection
} from "./database.js";

import {
    byId,
    escapeHTML,
    todayKey,
    dateKey,
    timeInputValue,
    formatShortDate,
    formatTime,
    formatHours,
    formatDuration,
    cleanText,
    calculateManualAttendance,
    hasOverlappingAttendance,
    filterByMonth,
    filterBySearch,
    debounce,
    withLoading,
    fillForm
} from "./utils.js";

import {
    icon,
    statCard,
    attendanceBadge,
    actionButton,
    openModal,
    closeModal,
    confirmAction,
    confirmDelete,
    showToast,
    renderEmptyState,
    renderLoadingState,
    paginate,
    paginationHTML
} from "./ui.js";

/* 02. ESTADO INTERNO */

const state = {

    initialized: false,

    records: [],

    search: "",

    month: "",

    status: "all",

    page: 1,

    unsubscribe: null,

    busy: false,

    initializationPromise: null

};

/* 03. CONTROL DE ERRORES */

function handleError(error) {

    console.error(
        "[ServiTime] Error en asistencias:",
        error
    );

    showToast(
        error?.message ||
        "No se pudo completar la operación.",
        "error"
    );

}

/* 04. FILTRADO DE REGISTROS */

export function getFilteredAttendances() {

    let records = [...state.records];

    records = filterByMonth(
        records,
        state.month
    );

    records = filterBySearch(
        records,
        state.search,
        [
            "fecha",
            "actividad",
            "observaciones",
            "origen"
        ]
    );

    if (state.status !== "all") {

        records = records.filter(
            record => record.estado === state.status
        );

    }

    return records.sort((a, b) => {

        return String(b.fecha).localeCompare(
            String(a.fecha)
        ) || Number(b.entrada) - Number(a.entrada);

    });

}

/* 05. RESUMEN DE ASISTENCIAS */

function renderSummary() {

    const container = byId("attendanceSummary");

    if (!container) {

        return;

    }

    const totals = calculateAttendanceTotals(
        getFilteredAttendances()
    );

    container.innerHTML = [

        statCard({

            label: "Horas registradas",

            value: formatHours(
                totals.registeredSeconds
            ),

            iconName: "clock",

            color: "blue"

        }),

        statCard({

            label: "Horas acreditadas",

            value: formatHours(
                totals.approvedSeconds
            ),

            iconName: "checkCircle",

            color: "green"

        }),

        statCard({

            label: "Horas pendientes",

            value: formatHours(
                totals.pendingSeconds
            ),

            iconName: "history",

            color: "orange"

        }),

        statCard({

            label: "Horas no acreditadas",

            value: formatHours(
                totals.rejectedSeconds
            ),

            iconName: "clipboard",

            color: "purple"

        })

    ].join("");

}

/* 06. FILAS DE LA TABLA */

function attendanceRow(record) {

    const approved =

        record.estado === ATTENDANCE_STATUS.APPROVED;

    return `

        <tr>

            <td>

                <strong>

                    ${escapeHTML(
                        formatShortDate(record.fecha)
                    )}

                </strong>

                <div class="text-small text-muted">

                    ${record.origen === "checador"
                        ? "Checador"
                        : "Registro manual"}

                </div>

            </td>

            <td class="no-wrap">

                ${escapeHTML(
                    formatTime(record.entrada)
                )}

            </td>

            <td class="no-wrap">

                ${escapeHTML(
                    formatTime(record.salida)
                )}

                ${record.fechaSalida &&
                  record.fechaSalida !== record.fecha

                    ? `<div class="text-small text-muted">
                        ${escapeHTML(
                            formatShortDate(record.fechaSalida)
                        )}
                       </div>`

                    : ""}

            </td>

            <td>

                ${escapeHTML(
                    formatDuration(
                        record.segundosDescanso || 0
                    )
                )}

            </td>

            <td class="numeric">

                <strong>

                    ${escapeHTML(
                        formatHours(record.segundos)
                    )}

                </strong>

            </td>

            <td>

                ${attendanceBadge(record.estado)}

            </td>

            <td>

                <div class="table-actions">

                    ${actionButton({

                        action: "view",

                        id: record.id,

                        iconName: "eye",

                        label: "Ver detalles"

                    })}

                    ${!approved ? actionButton({

                        action: "approve",

                        id: record.id,

                        iconName: "checkCircle",

                        label: "Acreditar asistencia"

                    }) : ""}

                    ${actionButton({

                        action: "edit",

                        id: record.id,

                        iconName: "edit",

                        label: "Editar asistencia"

                    })}

                    ${actionButton({

                        action: "delete",

                        id: record.id,

                        iconName: "trash",

                        label: "Eliminar asistencia",

                        danger: true

                    })}

                </div>

            </td>

        </tr>

    `;

}

/* 07. RENDERIZAR TABLA */

function renderTable() {

    const container = byId("attendanceTable");

    if (!container) {

        return;

    }

    const records = getFilteredAttendances();

    if (!records.length) {

        renderEmptyState(container, {

            iconName: "clipboard",

            title: "No hay asistencias",

            description: state.records.length

                ? "No encontramos registros con estos filtros."

                : "Agrega tus jornadas anteriores o utiliza el checador.",

            actionLabel: "Nueva asistencia",

            actionId: "attendanceEmptyAdd"

        });

        byId("attendanceEmptyAdd")?.addEventListener(

            "click",

            () => openAttendanceForm()

        );

        return;

    }

    const pagination = paginate(

        records,

        state.page,

        UI_CONFIG.attendancePageSize

    );

    state.page = pagination.page;

    container.innerHTML = `

        <table class="data-table">

            <thead>

                <tr>

                    <th>Fecha</th>

                    <th>Entrada</th>

                    <th>Salida</th>

                    <th>Descanso</th>

                    <th>Horas</th>

                    <th>Estado</th>

                    <th>Acciones</th>

                </tr>

            </thead>

            <tbody>

                ${pagination.items.map(
                    attendanceRow
                ).join("")}

            </tbody>

        </table>

        ${paginationHTML(pagination)}

    `;

}

/* 08. ACTUALIZACIÓN GENERAL */

export function renderAttendances() {

    renderSummary();

    renderTable();

}

/* 09. FORMULARIO DE ASISTENCIA */

function attendanceFormHTML() {

    return `

        <form id="attendanceForm" class="form-grid">

            <div class="field">

                <label for="manualDate">

                    Fecha de entrada

                </label>

                <input
                    type="date"
                    id="manualDate"
                    name="fecha"
                    required
                    max="${todayKey()}"
                >

            </div>

            <div class="field">

                <label for="manualExitDate">

                    Fecha de salida

                </label>

                <input
                    type="date"
                    id="manualExitDate"
                    name="fechaSalida"
                    required
                    max="${todayKey()}"
                >

            </div>

            <div class="field">

                <label for="manualEntry">

                    Hora de entrada

                </label>

                <input
                    type="time"
                    id="manualEntry"
                    name="horaEntrada"
                    required
                >

            </div>

            <div class="field">

                <label for="manualExit">

                    Hora de salida

                </label>

                <input
                    type="time"
                    id="manualExit"
                    name="horaSalida"
                    required
                >

            </div>

            <div class="field">

                <label for="manualBreak">

                    Descanso en minutos

                </label>

                <input
                    type="number"
                    id="manualBreak"
                    name="descansoMinutos"
                    min="0"
                    max="1439"
                    step="any"
                    value="0"
                    required
                >

            </div>

            <div class="field">

                <label for="manualStatus">

                    Estado de acreditación

                </label>

                <select
                    id="manualStatus"
                    name="estado"
                >

                    <option value="pending">

                        Pendiente

                    </option>

                    <option value="approved">

                        Acreditada

                    </option>

                    <option value="rejected">

                        No acreditada

                    </option>

                </select>

            </div>

            <div class="field full-width">

                <label for="manualActivity">

                    Actividad realizada

                </label>

                <textarea
                    id="manualActivity"
                    name="actividad"
                    rows="4"
                    maxlength="${VALIDATION.maxDescriptionLength}"
                    placeholder="Describe las actividades realizadas..."
                ></textarea>

            </div>

            <div class="field full-width">

                <label for="manualNotes">

                    Observaciones

                </label>

                <textarea
                    id="manualNotes"
                    name="observaciones"
                    rows="3"
                    maxlength="${VALIDATION.maxNotesLength}"
                    placeholder="Información adicional..."
                ></textarea>

            </div>

            <div class="full-width">

                <div
                    class="alert alert-info"
                    id="manualDuration"
                    aria-live="polite"
                >

                    Selecciona los horarios de tu jornada.

                </div>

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
                    class="btn btn-primary"
                    id="attendanceSave"
                >

                    ${icon("check", 18)}

                    Guardar asistencia

                </button>

            </div>

        </form>

    `;

}

/* 10. OBTENER DATOS DEL FORMULARIO */

function readAttendanceForm() {

    return {

        fecha: byId("manualDate").value,

        fechaSalida: byId("manualExitDate").value,

        horaEntrada: byId("manualEntry").value,

        horaSalida: byId("manualExit").value,

        descansoMinutos: Number(
            byId("manualBreak").value
        ),

        estado: byId("manualStatus").value,

        actividad: cleanText(
            byId("manualActivity").value,
            VALIDATION.maxDescriptionLength
        ),

        observaciones: cleanText(
            byId("manualNotes").value,
            VALIDATION.maxNotesLength
        )

    };

}

/* 11. VISTA PREVIA DE DURACIÓN */

function updateDurationPreview() {

    const preview = byId("manualDuration");

    if (!preview) {

        return;

    }

    try {

        const data = readAttendanceForm();

        const attendance = calculateManualAttendance(
            data
        );

        preview.className = "alert alert-success";

        preview.textContent =

            `Tiempo efectivo: ${formatDuration(
                attendance.segundos
            )} (${formatHours(
                attendance.segundos
            )}).`;

    } catch (error) {

        preview.className = "alert alert-warning";

        preview.textContent =

            error.message ||
            "Selecciona horarios válidos.";

    }

}

/* 12. ABRIR FORMULARIO */

export function openAttendanceForm(
    record = null,
    initialDate = todayKey()
) {

    const editing = Boolean(record);

    const entryDate = record?.fecha || initialDate;

    openModal({

        title: editing

            ? "Editar asistencia"

            : "Nueva asistencia manual",

        body: attendanceFormHTML(),

        large: true,

        onOpen: () => {

            const form = byId("attendanceForm");

            fillForm(form, {

                fecha: entryDate,

                fechaSalida:

                    record?.fechaSalida ||

                    (record?.salida
                        ? dateKey(record.salida)
                        : entryDate),

                horaEntrada: record?.entrada

                    ? timeInputValue(record.entrada)

                    : "",

                horaSalida: record?.salida

                    ? timeInputValue(record.salida)

                    : "",

                descansoMinutos:

                    (record?.segundosDescanso || 0) / 60,

                estado: record?.estado ||

                    ATTENDANCE_STATUS.PENDING,

                actividad: record?.actividad || "",

                observaciones: record?.observaciones || ""

            });

            let previousDate = entryDate;

            byId("manualDate")?.addEventListener(

                "change",

                event => {

                    const exitDate = byId("manualExitDate");

                    if (

                        !exitDate.value ||

                        exitDate.value === previousDate ||

                        exitDate.value < event.target.value

                    ) {

                        exitDate.value = event.target.value;

                    }

                    previousDate = event.target.value;

                    exitDate.min = event.target.value;

                    updateDurationPreview();

                }

            );

            byId("manualExitDate").min = entryDate;

            form.addEventListener(

                "input",

                updateDurationPreview

            );

            form.addEventListener(

                "submit",

                event => {

                    event.preventDefault();

                    saveAttendanceForm(record);

                }

            );

            updateDurationPreview();

        }

    });

}

/* 13. GUARDAR ASISTENCIA */

async function saveAttendanceForm(record = null) {

    if (state.busy) {

        return;

    }

    const form = byId("attendanceForm");

    if (!form?.reportValidity()) {

        return;

    }

    state.busy = true;

    try {

        await withLoading(

            byId("attendanceSave"),

            async () => {

                if (!navigator.onLine) {

                    throw new Error(
                        "Conéctate a Internet para guardar la asistencia."
                    );

                }

                const input = readAttendanceForm();

                let attendance = calculateManualAttendance(
                    input
                );

                /* Conservar segundos originales cuando
                   no se modificaron los horarios. */

                if (

                    record &&

                    input.fecha === record.fecha &&

                    input.fechaSalida === dateKey(record.salida) &&

                    input.horaEntrada === timeInputValue(record.entrada) &&

                    input.horaSalida === timeInputValue(record.salida) &&

                    Math.round(input.descansoMinutos * 60) ===
                        Number(record.segundosDescanso || 0)

                ) {

                    attendance = {

                        ...attendance,

                        entrada: record.entrada,

                        salida: record.salida,

                        segundos: record.segundos,

                        segundosDescanso:
                            record.segundosDescanso || 0

                    };

                }

                if (

                    attendance.entrada > Date.now() ||

                    attendance.salida > Date.now()

                ) {

                    throw new Error(

                        "No puedes registrar una asistencia futura."

                    );

                }

                const records = await getAttendances();

                if (hasOverlappingAttendance(

                    records,

                    attendance.entrada,

                    attendance.salida,

                    record?.id ?? null

                )) {

                    throw new Error(

                        "Ya existe una asistencia dentro de este horario."

                    );

                }

                const payload = {

                    ...attendance,

                    actividad: input.actividad,

                    observaciones: input.observaciones,

                    estado: input.estado,

                    origen: record?.origen || "manual"

                };

                if (record) {

                    await updateAttendance(

                        record.id,

                        payload

                    );

                } else {

                    await createAttendance(payload);

                }

                closeModal();

                showToast(

                    record

                        ? "Asistencia actualizada correctamente."

                        : "Asistencia registrada correctamente.",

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

/* 14. DETALLES DE ASISTENCIA */

export function viewAttendance(record) {

    if (!record) {

        return;

    }

    openModal({

        title: "Detalles de asistencia",

        body: `

            <div class="detail-list">

                <div>

                    <span>Fecha</span>

                    <strong>

                        ${escapeHTML(
                            formatShortDate(record.fecha)
                        )}

                    </strong>

                </div>

                <div>

                    <span>Entrada</span>

                    <strong>

                        ${escapeHTML(
                            formatTime(record.entrada)
                        )}

                    </strong>

                </div>

                <div>

                    <span>Salida</span>

                    <strong>

                        ${escapeHTML(
                            formatShortDate(
                                record.fechaSalida || record.fecha
                            )
                        )}

                        ${escapeHTML(
                            formatTime(record.salida)
                        )}

                    </strong>

                </div>

                <div>

                    <span>Descanso</span>

                    <strong>

                        ${escapeHTML(
                            formatDuration(
                                record.segundosDescanso || 0
                            )
                        )}

                    </strong>

                </div>

                <div>

                    <span>Tiempo efectivo</span>

                    <strong class="text-success">

                        ${escapeHTML(
                            formatDuration(record.segundos)
                        )}

                    </strong>

                </div>

                <div>

                    <span>Estado</span>

                    ${attendanceBadge(record.estado)}

                </div>

            </div>

            <div class="divider"></div>

            <h3>Actividad realizada</h3>

            <p class="pre-wrap">

                ${escapeHTML(
                    record.actividad || "Sin descripción."
                )}

            </p>

            <h3>Observaciones</h3>

            <p class="pre-wrap">

                ${escapeHTML(
                    record.observaciones || "Sin observaciones."
                )}

            </p>

        `,

        footer: `

            <button
                type="button"
                class="btn btn-secondary"
                data-close-modal
            >

                Cerrar

            </button>

            <button
                type="button"
                class="btn btn-primary"
                id="detailEditAttendance"
            >

                ${icon("edit", 18)}

                Editar

            </button>

        `,

        onOpen: () => {

            byId("detailEditAttendance")?.addEventListener(

                "click",

                () => openAttendanceForm(record)

            );

        }

    });

}

/* 15. ACREDITAR ASISTENCIA */

export async function approveAttendance(record) {

    if (!record || state.busy) {

        return;

    }

    state.busy = true;

    try {

        const accepted = await confirmAction({

            title: "Acreditar asistencia",

            message:

                `Se agregarán ${formatHours(
                    record.segundos
                )} a tu progreso de servicio social. ` +

                "Confirma que estas horas son válidas.",

            acceptText: "Acreditar"

        });

        if (!accepted) {

            return;

        }

        if (!navigator.onLine) {

            throw new Error(
                "Necesitas Internet para acreditar la asistencia."
            );

        }

        await updateAttendance(record.id, {

            estado: ATTENDANCE_STATUS.APPROVED

        });

        showToast(

            "Asistencia acreditada correctamente.",

            "success"

        );

    } catch (error) {

        handleError(error);

    } finally {

        state.busy = false;

    }

}

/* 16. ELIMINAR ASISTENCIA */

export async function removeAttendance(record) {

    if (!record || state.busy) {

        return;

    }

    state.busy = true;

    try {

        const accepted = await confirmDelete(

            `Se eliminará la asistencia del ${
                formatShortDate(record.fecha)
            } correspondiente a ${
                formatHours(record.segundos)
            }. Tu progreso se actualizará automáticamente.`

        );

        if (!accepted) {

            return;

        }

        if (!navigator.onLine) {

            throw new Error(
                "Necesitas Internet para eliminar la asistencia."
            );

        }

        await deleteAttendance(record.id);

        showToast(

            "Asistencia eliminada correctamente.",

            "success"

        );

    } catch (error) {

        handleError(error);

    } finally {

        state.busy = false;

    }

}

/* 17. ACCIONES DE LA TABLA */

function handleTableClick(event) {

    const pageButton = event.target.closest(
        "[data-page]"
    );

    if (pageButton && !pageButton.disabled) {

        state.page = Number(
            pageButton.dataset.page
        );

        renderTable();

        return;

    }

    const button = event.target.closest(
        "[data-action][data-id]"
    );

    if (!button || state.busy) {

        return;

    }

    const record = state.records.find(

        item => item.id === button.dataset.id

    );

    if (!record) {

        showToast(

            "La asistencia ya no está disponible.",

            "warning"

        );

        return;

    }

    switch (button.dataset.action) {

        case "view":

            viewAttendance(record);

            break;

        case "edit":

            openAttendanceForm(record);

            break;

        case "approve":

            approveAttendance(record);

            break;

        case "delete":

            removeAttendance(record);

            break;

    }

}

/* 18. BUSCADOR Y FILTROS */

const handleSearch = debounce(event => {

    state.search = event.target.value;

    state.page = 1;

    renderAttendances();

}, UI_CONFIG.searchDelay);

function handleMonth(event) {

    state.month = event.target.value;

    state.page = 1;

    renderAttendances();

}

function handleStatus(event) {

    state.status = event.target.value;

    state.page = 1;

    renderAttendances();

}

export function clearAttendanceFilters() {

    state.search = "";

    state.month = "";

    state.status = "all";

    state.page = 1;

    if (byId("attendanceSearch")) {

        byId("attendanceSearch").value = "";

    }

    if (byId("attendanceMonth")) {

        byId("attendanceMonth").value = "";

    }

    if (byId("attendanceStatus")) {

        byId("attendanceStatus").value = "all";

    }

    renderAttendances();

}

/* 19. EVENTOS DEL MÓDULO */

function handleAdd() {

    openAttendanceForm();

}

const bindings = [

    [
        "attendanceAdd",
        "click",
        handleAdd
    ],

    [
        "attendanceSearch",
        "input",
        handleSearch
    ],

    [
        "attendanceMonth",
        "change",
        handleMonth
    ],

    [
        "attendanceStatus",
        "change",
        handleStatus
    ],

    [
        "attendanceTable",
        "click",
        handleTableClick
    ]

];

function bindEvents() {

    for (const [id, event, handler] of bindings) {

        byId(id)?.addEventListener(

            event,

            handler

        );

    }

}

function unbindEvents() {

    for (const [id, event, handler] of bindings) {

        byId(id)?.removeEventListener(

            event,

            handler

        );

    }

    handleSearch.cancel();

}

/* 20. SINCRONIZACIÓN */

function subscribeAttendances() {

    if (state.unsubscribe) {

        state.unsubscribe();

    }

    state.unsubscribe = subscribeCollection(

        COLLECTIONS.ATTENDANCES,

        records => {

            state.records = records;

            renderAttendances();

        },

        {

            orderBy: "fecha",

            direction: "desc"

        },

        handleError

    );

}

/* 21. ACTUALIZACIÓN MANUAL */

export async function refreshAttendances() {

    state.records = await getAttendances();

    renderAttendances();

    return [...state.records];

}

/* 22. INICIALIZACIÓN */

export function initializeAttendances() {

    if (state.initialized) {

        renderAttendances();

        return Promise.resolve(true);

    }

    if (state.initializationPromise) {

        return state.initializationPromise;

    }

    state.initializationPromise = (async () => {

        try {

            renderLoadingState(

                "attendanceTable",

                "Cargando asistencias..."

            );

            await refreshAttendances();

            bindEvents();

            subscribeAttendances();

            state.initialized = true;

            return true;

        } catch (error) {

            unbindEvents();

            if (state.unsubscribe) {

                state.unsubscribe();

                state.unsubscribe = null;

            }

            state.initialized = false;

            throw error;

        } finally {

            state.initializationPromise = null;

        }

    })();

    return state.initializationPromise;

}

/* 23. CONSULTAR REGISTROS */

export function getAttendanceRecords() {

    return state.records.map(

        record => ({ ...record })

    );

}

/* 24. LIBERAR RECURSOS */

export function disposeAttendances() {

    unbindEvents();

    if (state.unsubscribe) {

        state.unsubscribe();

        state.unsubscribe = null;

    }

    state.initialized = false;

    state.records = [];

    state.search = "";

    state.month = "";

    state.status = "all";

    state.page = 1;

    state.busy = false;

}

/* FIN DEL MÓDULO DE ASISTENCIAS SERVITIME */