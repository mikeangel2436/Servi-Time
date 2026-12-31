/* ==================================================
   SERVITIME 1.0
   Módulo de bitácora de actividades
   ================================================== */

/* 01. IMPORTACIONES */

import {
    COLLECTIONS,
    VALIDATION,
    UI_CONFIG
} from "./config.js";

import {
    getActivities,
    createActivity,
    updateActivity,
    deleteActivity,
    subscribeCollection
} from "./database.js";

import {
    byId,
    escapeHTML,
    todayKey,
    formatShortDate,
    cleanText,
    filterByMonth,
    filterBySearch,
    debounce,
    fillForm,
    withLoading
} from "./utils.js";

import {
    icon,
    actionButton,
    openModal,
    closeModal,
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

    page: 1,

    busy: false,

    unsubscribe: null,

    initializationPromise: null

};

/* 03. CATEGORÍAS */

const CATEGORIES = [

    "Administración",

    "Atención al público",

    "Apoyo técnico",

    "Captura de información",

    "Organización de documentos",

    "Mantenimiento",

    "Capacitación",

    "Apoyo educativo",

    "Actividades comunitarias",

    "Otro"

];

/* 04. CONTROL DE ERRORES */

function handleError(error) {

    console.error(
        "[ServiTime] Error en bitácora:",
        error
    );

    showToast(

        error?.message ||
        "No se pudo completar la operación.",

        "error"

    );

}

/* 05. FILTRAR ACTIVIDADES */

export function getFilteredActivities() {

    let records = [...state.records];

    records = filterByMonth(

        records,

        state.month

    );

    records = filterBySearch(

        records,

        state.search,

        [

            "titulo",

            "descripcion",

            "categoria",

            "fecha",

            "resultados",

            "observaciones"

        ]

    );

    return records.sort((a, b) => {

        return String(b.fecha ?? "")

            .localeCompare(String(a.fecha ?? "")) ||

            (Number(b.createdAt) || 0) -

            (Number(a.createdAt) || 0);

    });

}

/* 06. TARJETA DE ACTIVIDAD */

function activityCard(record) {

    return `

        <article class="record-item">

            <div class="record-icon">

                ${icon("book", 24)}

            </div>

            <div class="record-content">

                <strong>

                    ${escapeHTML(
                        record.titulo || "Actividad"
                    )}

                </strong>

                <p class="text-muted pre-wrap">

                    ${escapeHTML(
                        record.descripcion || ""
                    )}

                </p>

                <div class="record-meta">

                    <span>

                        ${icon("calendar", 15)}

                        ${escapeHTML(
                            formatShortDate(record.fecha)
                        )}

                    </span>

                    <span class="badge info">

                        ${escapeHTML(
                            record.categoria || "General"
                        )}

                    </span>

                </div>

            </div>

            <div class="record-actions">

                ${actionButton({

                    action: "view",

                    id: record.id,

                    iconName: "eye",

                    label: "Ver actividad"

                })}

                ${actionButton({

                    action: "edit",

                    id: record.id,

                    iconName: "edit",

                    label: "Editar actividad"

                })}

                ${actionButton({

                    action: "delete",

                    id: record.id,

                    iconName: "trash",

                    label: "Eliminar actividad",

                    danger: true

                })}

            </div>

        </article>

    `;

}

/* 07. RENDERIZAR BITÁCORA */

export function renderActivities() {

    const container = byId("logList");

    if (!container) {

        return;

    }

    const records = getFilteredActivities();

    if (!records.length) {

        renderEmptyState(container, {

            iconName: "book",

            title: "Sin actividades registradas",

            description: state.records.length

                ? "No hay resultados para los filtros seleccionados."

                : "Registra las actividades realizadas durante tu servicio social.",

            actionLabel: "Nueva actividad",

            actionId: "logEmptyAdd"

        });

        byId("logEmptyAdd")?.addEventListener(

            "click",

            () => openActivityForm()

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

        ${pagination.items.map(
            activityCard
        ).join("")}

        ${paginationHTML(pagination)}

    `;

}

/* 08. FORMULARIO */

function activityFormHTML(category = "") {

    const categories = [...CATEGORIES];

    if (category && !categories.includes(category)) {

        categories.push(category);

    }

    return `

        <form id="activityForm" class="form-grid">

            <div class="field full-width">

                <label for="activityTitle">

                    Título de la actividad

                </label>

                <input
                    type="text"
                    id="activityTitle"
                    name="titulo"
                    maxlength="${VALIDATION.maxTitleLength}"
                    placeholder="Ej. Organización de expedientes"
                    required
                >

            </div>

            <div class="field">

                <label for="activityDate">

                    Fecha de realización

                </label>

                <input
                    type="date"
                    id="activityDate"
                    name="fecha"
                    max="${todayKey()}"
                    required
                >

            </div>

            <div class="field">

                <label for="activityCategory">

                    Categoría

                </label>

                <select
                    id="activityCategory"
                    name="categoria"
                    required
                >

                    ${categories.map(item => `

                        <option value="${escapeHTML(item)}">

                            ${escapeHTML(item)}

                        </option>

                    `).join("")}

                </select>

            </div>

            <div class="field full-width">

                <label for="activityDescription">

                    Descripción de la actividad

                </label>

                <textarea
                    id="activityDescription"
                    name="descripcion"
                    rows="5"
                    maxlength="${VALIDATION.maxDescriptionLength}"
                    placeholder="Explica qué actividades realizaste..."
                    required
                ></textarea>

            </div>

            <div class="field full-width">

                <label for="activityResults">

                    Resultados y aprendizajes

                </label>

                <textarea
                    id="activityResults"
                    name="resultados"
                    rows="4"
                    maxlength="${VALIDATION.maxDescriptionLength}"
                    placeholder="¿Qué lograste o aprendiste?"
                ></textarea>

            </div>

            <div class="field full-width">

                <label for="activityNotes">

                    Observaciones adicionales

                </label>

                <textarea
                    id="activityNotes"
                    name="observaciones"
                    rows="3"
                    maxlength="${VALIDATION.maxNotesLength}"
                    placeholder="Información adicional..."
                ></textarea>

            </div>

            <div class="alert alert-info full-width">

                ${icon("info", 20)}

                <span>

                    Las actividades de bitácora no suman horas
                    automáticamente. Las horas se contabilizan
                    desde el módulo de asistencias.

                </span>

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
                    id="activitySave"
                >

                    ${icon("check", 18)}

                    Guardar actividad

                </button>

            </div>

        </form>

    `;

}

/* 09. ABRIR FORMULARIO */

export function openActivityForm(

    record = null,

    initialDate = todayKey()

) {

    if (state.busy) {

        return;

    }

    openModal({

        title: record

            ? "Editar actividad"

            : "Nueva actividad de bitácora",

        body: activityFormHTML(record?.categoria),

        large: true,

        onOpen: () => {

            const form = byId("activityForm");

            fillForm(form, {

                titulo: record?.titulo || "",

                fecha: record?.fecha || initialDate,

                categoria: record?.categoria ||
                    "Administración",

                descripcion: record?.descripcion || "",

                resultados: record?.resultados || "",

                observaciones: record?.observaciones || ""

            });

            form.addEventListener(

                "submit",

                event => {

                    event.preventDefault();

                    saveActivityForm(record);

                }

            );

        }

    });

}

/* 10. LEER FORMULARIO */

function readActivityForm() {

    return {

        titulo: cleanText(

            byId("activityTitle").value,

            VALIDATION.maxTitleLength

        ),

        fecha: byId("activityDate").value,

        categoria: cleanText(

            byId("activityCategory").value,

            VALIDATION.maxTitleLength

        ),

        descripcion: cleanText(

            byId("activityDescription").value,

            VALIDATION.maxDescriptionLength

        ),

        resultados: cleanText(

            byId("activityResults").value,

            VALIDATION.maxDescriptionLength

        ),

        observaciones: cleanText(

            byId("activityNotes").value,

            VALIDATION.maxNotesLength

        )

    };

}

/* 11. VALIDAR ACTIVIDAD */

function validateActivity(data) {

    if (!data.titulo) {

        throw new Error(

            "Escribe un título para la actividad."

        );

    }

    if (

        !data.fecha ||

        !/^\d{4}-\d{2}-\d{2}$/.test(data.fecha)

    ) {

        throw new Error(

            "Selecciona una fecha válida."

        );

    }

    if (data.fecha > todayKey()) {

        throw new Error(

            "No puedes registrar actividades futuras."

        );

    }

    if (!data.descripcion) {

        throw new Error(

            "Describe la actividad realizada."

        );

    }

    if (!data.categoria) {

        throw new Error(

            "Selecciona una categoría."

        );

    }

    return true;

}

/* 12. GUARDAR ACTIVIDAD */

async function saveActivityForm(record = null) {

    if (state.busy) {

        return;

    }

    const form = byId("activityForm");

    if (!form?.reportValidity()) {

        return;

    }

    state.busy = true;

    try {

        await withLoading(

            byId("activitySave"),

            async () => {

                if (!navigator.onLine) {

                    throw new Error(

                        "Necesitas Internet para guardar la actividad."

                    );

                }

                const data = readActivityForm();

                validateActivity(data);

                if (record) {

                    await updateActivity(

                        record.id,

                        data

                    );

                } else {

                    await createActivity(data);

                }

                closeModal();

                showToast(

                    record

                        ? "Actividad actualizada correctamente."

                        : "Actividad registrada correctamente.",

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

/* 13. VER DETALLES */

export function viewActivity(record) {

    if (!record) {

        return;

    }

    openModal({

        title: "Detalles de actividad",

        large: true,

        body: `

            <div class="detail-list">

                <div>

                    <span>Título</span>

                    <strong>

                        ${escapeHTML(record.titulo || "")}

                    </strong>

                </div>

                <div>

                    <span>Fecha</span>

                    <strong>

                        ${escapeHTML(
                            formatShortDate(record.fecha)
                        )}

                    </strong>

                </div>

                <div>

                    <span>Categoría</span>

                    <span class="badge info">

                        ${escapeHTML(
                            record.categoria || "General"
                        )}

                    </span>

                </div>

            </div>

            <div class="divider"></div>

            <h3>Descripción de la actividad</h3>

            <p class="pre-wrap">

                ${escapeHTML(
                    record.descripcion || "Sin descripción."
                )}

            </p>

            <div class="divider"></div>

            <h3>Resultados y aprendizajes</h3>

            <p class="pre-wrap">

                ${escapeHTML(
                    record.resultados || "Sin resultados registrados."
                )}

            </p>

            <div class="divider"></div>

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
                id="activityDetailEdit"
            >

                ${icon("edit", 18)}

                Editar actividad

            </button>

        `,

        onOpen: () => {

            byId("activityDetailEdit")?.addEventListener(

                "click",

                () => openActivityForm(record)

            );

        }

    });

}

/* 14. ELIMINAR ACTIVIDAD */

export async function removeActivity(record) {

    if (!record || state.busy) {

        return;

    }

    state.busy = true;

    try {

        const accepted = await confirmDelete(

            `Se eliminará la actividad "${record.titulo}". ` +

            "Esta operación no modificará tus horas de asistencia."

        );

        if (!accepted) {

            return;

        }

        if (!navigator.onLine) {

            throw new Error(

                "Necesitas Internet para eliminar la actividad."

            );

        }

        await deleteActivity(record.id);

        showToast(

            "Actividad eliminada correctamente.",

            "success"

        );

    } catch (error) {

        handleError(error);

    } finally {

        state.busy = false;

    }

}

/* 15. ACCIONES DE REGISTROS */

function handleListClick(event) {

    const pageButton = event.target.closest(

        "[data-page]"

    );

    if (pageButton && !pageButton.disabled) {

        state.page = Number(

            pageButton.dataset.page

        );

        renderActivities();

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

            "La actividad ya no está disponible.",

            "warning"

        );

        return;

    }

    switch (button.dataset.action) {

        case "view":

            viewActivity(record);

            break;

        case "edit":

            openActivityForm(record);

            break;

        case "delete":

            removeActivity(record);

            break;

    }

}

/* 16. BUSCADOR */

const handleSearch = debounce(event => {

    state.search = event.target.value;

    state.page = 1;

    renderActivities();

}, UI_CONFIG.searchDelay);

/* 17. FILTRO MENSUAL */

function handleMonth(event) {

    state.month = event.target.value;

    state.page = 1;

    renderActivities();

}

export function clearActivityFilters() {

    state.search = "";

    state.month = "";

    state.page = 1;

    const search = byId("logSearch");

    const month = byId("logMonth");

    if (search) {

        search.value = "";

    }

    if (month) {

        month.value = "";

    }

    renderActivities();

}

/* 18. EVENTOS */

function handleAdd() {

    openActivityForm();

}

const bindings = [

    ["logAdd", "click", handleAdd],

    ["logSearch", "input", handleSearch],

    ["logMonth", "change", handleMonth],

    ["logList", "click", handleListClick]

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

    handleSearch.cancel?.();

}

/* 19. SINCRONIZACIÓN EN TIEMPO REAL */

function subscribeActivities() {

    if (state.unsubscribe) {

        state.unsubscribe();

    }

    state.unsubscribe = subscribeCollection(

        COLLECTIONS.ACTIVITIES,

        records => {

            state.records = records;

            renderActivities();

        },

        {

            orderBy: "fecha",

            direction: "desc"

        },

        handleError

    );

}

/* 20. ACTUALIZACIÓN MANUAL */

export async function refreshActivities() {

    state.records = await getActivities();

    renderActivities();

    return getActivityRecords();

}

/* 21. CONSULTAR REGISTROS */

export function getActivityRecords() {

    return state.records.map(

        record => ({ ...record })

    );

}

/* 22. INICIALIZACIÓN */

export function initializeActivities() {

    if (state.initialized) {

        renderActivities();

        return Promise.resolve(true);

    }

    if (state.initializationPromise) {

        return state.initializationPromise;

    }

    state.initializationPromise = (async () => {

        try {

            renderLoadingState(

                "logList",

                "Cargando bitácora..."

            );

            await refreshActivities();

            bindEvents();

            subscribeActivities();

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

/* 23. LIBERAR RECURSOS */

export function disposeActivities() {

    unbindEvents();

    if (state.unsubscribe) {

        state.unsubscribe();

        state.unsubscribe = null;

    }

    state.initialized = false;

    state.records = [];

    state.search = "";

    state.month = "";

    state.page = 1;

    state.busy = false;

}

/* FIN DEL MÓDULO DE BITÁCORA SERVITIME */