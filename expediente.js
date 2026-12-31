/* ==================================================
   SERVITIME 1.0
   Módulo de expediente personal y escolar
   ================================================== */

/* 01. IMPORTACIONES */

import {
    COLLECTIONS,
    DOCUMENTS,
    DEFAULT_PROFILE,
    SERVICE_CONFIG,
    VALIDATION
} from "./config.js";

import {
    getProfile,
    saveProfile,
    getInstitution,
    subscribeDocument
} from "./database.js";

import {
    byId,
    cleanText,
    fillForm,
    isValidDate,
    todayKey,
    withLoading
} from "./utils.js";

import {
    showToast,
    updateHeader
} from "./ui.js";

/* 02. ESTADO INTERNO */

const state = {

    initialized: false,

    profile: { ...DEFAULT_PROFILE },

    institution: {},

    unsubscribe: null,

    busy: false,

    dirty: false,

    initializationPromise: null

};

/* 03. CONFIGURACIÓN DE CAMPOS */

const FIELDS = {

    nombre: VALIDATION.maxNameLength,

    matricula: 50,

    grupo: 50,

    plantel: VALIDATION.maxNameLength,

    especialidad: VALIDATION.maxNameLength,

    semestre: 30,

    fechaInicio: 10,

    fechaLimite: 10

};

/* 04. CONTROL DE ERRORES */

function handleError(error) {

    console.error(
        "[ServiTime] Error en expediente:",
        error
    );

    showToast(

        error?.message ||
        "No se pudo completar la operación.",

        "error"

    );

}

/* 05. NORMALIZAR EXPEDIENTE */

function normalizeProfile(data = {}) {

    const result = {

        ...DEFAULT_PROFILE

    };

    for (const [field, maxLength] of Object.entries(FIELDS)) {

        result[field] = cleanText(

            String(
                data?.[field] ??
                DEFAULT_PROFILE[field] ??
                ""
            ),

            maxLength

        );

    }

    result.horasRequeridas =

        SERVICE_CONFIG.requiredHours;

    return result;

}

/* 06. CONSULTAR EXPEDIENTE */

export function getProfileData() {

    return {

        ...state.profile

    };

}

export function hasServiceStartDate() {

    return Boolean(

        state.profile.fechaInicio

    );

}

export function hasUnsavedProfileChanges() {

    return state.dirty;

}

/* 07. FORMULARIO */

function getForm() {

    return byId("profileForm");

}

function getSaveButton() {

    return getForm()?.querySelector(

        'button[type="submit"]'

    );

}

/* 08. CONFIGURAR FORMULARIO */

function configureForm() {

    const form = getForm();

    if (!form) return;

    for (const [field, maxLength] of Object.entries(FIELDS)) {

        const element = form.elements.namedItem(field);

        if (!element) continue;

        element.required = false;

        if (

            element instanceof HTMLInputElement &&

            ["text", "email", "tel"].includes(element.type)

        ) {

            element.maxLength = maxLength;

        }

    }

    const name = form.elements.namedItem("nombre");

    if (name) {

        name.required = true;

        name.autocomplete = "name";

    }

    const startDate = form.elements.namedItem("fechaInicio");

    if (startDate) {

        startDate.type = "date";

        startDate.required = false;

    }

    const endDate = form.elements.namedItem("fechaLimite");

    if (endDate) {

        endDate.type = "date";

        endDate.required = false;

    }

    const goal = byId("serviceGoal");

    if (goal) {

        goal.value = SERVICE_CONFIG.requiredHours;

        goal.readOnly = true;

    }

}

/* 09. ESTADO DEL FORMULARIO */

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

/* 10. VALIDACIÓN DE FECHAS */

function updateDateConstraints() {

    const form = getForm();

    if (!form) return;

    const start = form.elements.namedItem("fechaInicio");

    const end = form.elements.namedItem("fechaLimite");

    if (!start || !end) return;

    end.min = start.value || "";

    start.max = end.value || "";

}

/* 11. MOSTRAR EXPEDIENTE */

export function renderProfile(force = false) {

    const form = getForm();

    if (!form) return;

    if (state.dirty && !force) {

        return;

    }

    fillForm(

        form,

        state.profile

    );

    const goal = byId("serviceGoal");

    if (goal) {

        goal.value = SERVICE_CONFIG.requiredHours;

        goal.readOnly = true;

    }

    updateDateConstraints();

    updateFormState();

    updateHeader(

        state.profile,

        state.institution

    );

}

/* 12. LEER FORMULARIO */

function readProfileForm() {

    const form = getForm();

    if (!form) {

        throw new Error(

            "No se encontró el formulario de expediente."

        );

    }

    const data = new FormData(form);

    const result = {};

    for (const field of Object.keys(FIELDS)) {

        result[field] = data.get(field) ?? "";

    }

    return normalizeProfile(result);

}

/* 13. VALIDAR EXPEDIENTE */

function validateProfile(data) {

    if (!data.nombre) {

        throw new Error(

            "Escribe tu nombre completo."

        );

    }

    if (

        data.fechaInicio &&

        !isValidDate(data.fechaInicio)

    ) {

        throw new Error(

            "La fecha de inicio no es válida."

        );

    }

    if (

        data.fechaLimite &&

        !isValidDate(data.fechaLimite)

    ) {

        throw new Error(

            "La fecha límite no es válida."

        );

    }

    if (

        data.fechaInicio &&

        data.fechaLimite &&

        data.fechaLimite < data.fechaInicio

    ) {

        throw new Error(

            "La fecha límite no puede ser anterior a la fecha de inicio."

        );

    }

    if (

        data.horasRequeridas !==

        SERVICE_CONFIG.requiredHours

    ) {

        throw new Error(

            "La meta de servicio social debe ser de 480 horas."

        );

    }

    return true;

}

/* 14. GUARDAR EXPEDIENTE */

export async function saveProfileForm() {

    if (state.busy) {

        return false;

    }

    const form = getForm();

    if (!form?.reportValidity()) {

        return false;

    }

    try {

        if (!navigator.onLine) {

            throw new Error(

                "Necesitas Internet para guardar tu expediente."

            );

        }

        const data = readProfileForm();

        validateProfile(data);

        const button = getSaveButton();

        state.busy = true;

        updateFormState();

        await withLoading(

            button,

            async () => {

                await saveProfile(data);

                state.profile = {

                    ...data

                };

                state.dirty = false;

                renderProfile(true);

                showToast(

                    "Tu expediente se guardó correctamente.",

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

/* 15. INFORMACIÓN DEL PERIODO */

export function getServicePeriod() {

    const start = state.profile.fechaInicio || "";

    const end = state.profile.fechaLimite || "";

    const today = todayKey();

    let status = "undefined";

    if (start) {

        if (today < start) {

            status = "upcoming";

        } else if (end && today > end) {

            status = "expired";

        } else {

            status = "active";

        }

    }

    return {

        fechaInicio: start,

        fechaLimite: end,

        horasRequeridas: SERVICE_CONFIG.requiredHours,

        estado: status,

        definido: Boolean(start),

        vencido: Boolean(end && today > end)

    };

}

/* 16. DETECTAR CAMBIOS */

function handleInput() {

    if (state.busy) return;

    state.dirty = true;

    updateDateConstraints();

}

function handleSubmit(event) {

    event.preventDefault();

    saveProfileForm();

}

/* 17. RESTAURAR EXPEDIENTE */

function handleReset(event) {

    event.preventDefault();

    if (state.busy) return;

    state.dirty = false;

    renderProfile(true);

    showToast(

        "Se restauraron los datos guardados.",

        "info"

    );

}

/* 18. PROTEGER CAMBIOS SIN GUARDAR */

function handleBeforeUnload(event) {

    if (!state.dirty) return;

    event.preventDefault();

    event.returnValue = "";

}

/* 19. EVENTOS */

function bindEvents() {

    const form = getForm();

    if (!form) return;

    form.addEventListener(

        "submit",

        handleSubmit

    );

    form.addEventListener(

        "input",

        handleInput

    );

    form.addEventListener(

        "change",

        handleInput

    );

    form.addEventListener(

        "reset",

        handleReset

    );

    window.addEventListener(

        "beforeunload",

        handleBeforeUnload

    );

}

function unbindEvents() {

    const form = getForm();

    if (form) {

        form.removeEventListener(

            "submit",

            handleSubmit

        );

        form.removeEventListener(

            "input",

            handleInput

        );

        form.removeEventListener(

            "change",

            handleInput

        );

        form.removeEventListener(

            "reset",

            handleReset

        );

    }

    window.removeEventListener(

        "beforeunload",

        handleBeforeUnload

    );

}

/* 20. SINCRONIZACIÓN EN TIEMPO REAL */

function subscribeProfile() {

    state.unsubscribe?.();

    const unsubscribeProfile = subscribeDocument(

        COLLECTIONS.PROFILE,

        DOCUMENTS.PROFILE,

        data => {

            state.profile = normalizeProfile(

                data ?? DEFAULT_PROFILE

            );

            if (!state.dirty && !state.busy) {

                renderProfile();

            }

            updateHeader(

                state.profile,

                state.institution

            );

        },

        handleError

    );

    const unsubscribeInstitution = subscribeDocument(

        COLLECTIONS.INSTITUTION,

        DOCUMENTS.INSTITUTION,

        data => {

            state.institution = data ?? {};

            updateHeader(

                state.profile,

                state.institution

            );

        },

        handleError

    );

    state.unsubscribe = () => {

        unsubscribeProfile();

        unsubscribeInstitution();

    };

}

/* 21. ACTUALIZACIÓN MANUAL */

export async function refreshProfile() {

    const [

        profile,

        institution

    ] = await Promise.all([

        getProfile(),

        getInstitution()

    ]);

    state.profile = normalizeProfile(profile);

    state.institution = institution ?? {};

    renderProfile();

    return getProfileData();

}

/* 22. INICIALIZACIÓN */

export function initializeProfile() {

    if (state.initialized) {

        renderProfile();

        return Promise.resolve(true);

    }

    if (state.initializationPromise) {

        return state.initializationPromise;

    }

    state.initializationPromise = (async () => {

        try {

            configureForm();

            await refreshProfile();

            bindEvents();

            subscribeProfile();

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

/* 23. LIBERAR RECURSOS */

export function disposeProfile() {

    unbindEvents();

    state.unsubscribe?.();

    state.unsubscribe = null;

    state.initialized = false;

    state.busy = false;

    state.dirty = false;

    state.profile = {

        ...DEFAULT_PROFILE

    };

    state.institution = {};

}

/* FIN DEL EXPEDIENTE SERVITIME */