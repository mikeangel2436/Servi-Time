/* ==================================================
   SERVITIME 1.0
   Checador de servicio social
   ================================================== */

/* 01. IMPORTACIONES */

import {
    COLLECTIONS,
    DOCUMENTS,
    DEFAULT_SESSION,
    SESSION_STATUS,
    ATTENDANCE_STATUS,
    SERVICE_CONFIG,
    UI_CONFIG,
    VALIDATION
} from "./config.js";

import {
    getActiveSession,
    getAttendances,
    transitionSession,
    completeActiveSession,
    subscribeDocument
} from "./database.js";

import {
    byId,
    setText,
    formatTimer,
    formatTime,
    formatDuration,
    calculateLiveSession,
    calculateSessionSeconds,
    dateKey,
    cleanText,
    hasOverlappingAttendance
} from "./utils.js";

import {
    updateSessionBadge,
    showToast,
    confirmAction
} from "./ui.js";

/* 02. ESTADO INTERNO */

const state = {

    initialized: false,

    session: { ...DEFAULT_SESSION },

    timer: null,

    unsubscribe: null,

    busy: false,

    activityDirty: false,

    initializationPromise: null

};

/* 03. CONTROL DE ERRORES */

function handleError(error) {

    console.error(

        "[ServiTime] Error en el checador:",

        error

    );

    showToast(

        error?.message ||

        "No se pudo completar la operación.",

        "error"

    );

}

/* 04. VERIFICAR CONEXIÓN */

function requireConnection() {

    if (!navigator.onLine) {

        throw new Error(

            "Necesitas Internet para modificar la jornada."

        );

    }

}

/* 05. CONSULTAR ESTADO */

export function getClockSession() {

    return { ...state.session };

}

export function hasActiveSession() {

    return [

        SESSION_STATUS.RUNNING,

        SESSION_STATUS.PAUSED

    ].includes(state.session.estado);

}

/* 06. CONTROL DE BOTONES */

function updateButtons() {

    const running =

        state.session.estado === SESSION_STATUS.RUNNING;

    const paused =

        state.session.estado === SESSION_STATUS.PAUSED;

    const active = running || paused;

    const start = byId("clockStart");

    const pause = byId("clockPause");

    const resume = byId("clockResume");

    const stop = byId("clockStop");

    const save = byId("clockSaveActivity");

    const activity = byId("clockActivity");

    if (start) {

        start.disabled = active || state.busy;

    }

    if (pause) {

        pause.hidden = paused;

        pause.disabled = !running || state.busy;

    }

    if (resume) {

        resume.hidden = !paused;

        resume.disabled = !paused || state.busy;

    }

    if (stop) {

        stop.disabled = !active || state.busy;

    }

    if (save) {

        save.disabled = !active || state.busy;

    }

    if (activity) {

        activity.disabled = !active || state.busy;

    }

}

/* 07. CRONÓMETRO */

function getBreakSeconds(now = Date.now()) {

    let seconds = Math.max(

        0,

        Number(state.session.segundosDescanso) || 0

    );

    if (

        state.session.estado === SESSION_STATUS.PAUSED &&

        state.session.inicioDescanso

    ) {

        seconds += Math.max(

            0,

            Math.floor(

                (now - state.session.inicioDescanso) / 1000

            )

        );

    }

    return seconds;

}

function renderTimer() {

    const now = Date.now();

    const seconds = calculateLiveSession(

        state.session,

        now

    );

    setText(

        "clockTimer",

        formatTimer(seconds)

    );

    setText(

        "clockBreak",

        formatTimer(getBreakSeconds(now))

    );

}

function startTimer() {

    stopTimer();

    renderTimer();

    state.timer = window.setInterval(

        renderTimer,

        UI_CONFIG.timerInterval

    );

}

function stopTimer() {

    if (state.timer !== null) {

        window.clearInterval(state.timer);

        state.timer = null;

    }

}

/* 08. RENDERIZAR CHECADOR */

export function renderClock() {

    const session = state.session;

    updateSessionBadge(

        "clockStatus",

        session.estado

    );

    setText(

        "clockEntry",

        session.entrada

            ? formatTime(session.entrada)

            : "--:--"

    );

    setText(

        "clockExit",

        session.salida

            ? formatTime(session.salida)

            : "--:--"

    );

    const activity = byId("clockActivity");

    if (activity && !state.activityDirty) {

        activity.value = session.actividad || "";

    }

    renderTimer();

    updateButtons();

}

/* 09. OPERACIONES SEGURAS */

async function executeOperation(callback) {

    if (state.busy) {

        return null;

    }

    state.busy = true;

    updateButtons();

    try {

        requireConnection();

        return await callback();

    } catch (error) {

        handleError(error);

        return null;

    } finally {

        state.busy = false;

        updateButtons();

    }

}

/* 10. REGISTRAR ENTRADA */

export async function startSession() {

    return executeOperation(async () => {

        const now = Date.now();

        const session = await transitionSession(

            [

                SESSION_STATUS.IDLE,

                SESSION_STATUS.COMPLETED

            ],

            () => ({

                ...DEFAULT_SESSION,

                estado: SESSION_STATUS.RUNNING,

                entrada: now,

                salida: null,

                inicioDescanso: null,

                segundosDescanso: 0,

                actividad: ""

            })

        );

        state.session = session;

        state.activityDirty = false;

        renderClock();

        showToast(

            `Entrada registrada a las ${formatTime(now)}.`,

            "success"

        );

        return session;

    });

}

/* 11. INICIAR DESCANSO */

export async function pauseSession() {

    return executeOperation(async () => {

        const now = Date.now();

        const session = await transitionSession(

            [SESSION_STATUS.RUNNING],

            current => {

                if (!current.entrada || now < current.entrada) {

                    throw new Error(

                        "La hora del dispositivo no es válida."

                    );

                }

                return {

                    estado: SESSION_STATUS.PAUSED,

                    inicioDescanso: now

                };

            }

        );

        state.session = session;

        renderClock();

        showToast(

            "Descanso iniciado. El tiempo efectivo está en pausa.",

            "info"

        );

        return session;

    });

}

/* 12. FINALIZAR DESCANSO */

export async function resumeSession() {

    return executeOperation(async () => {

        const now = Date.now();

        const session = await transitionSession(

            [SESSION_STATUS.PAUSED],

            current => {

                if (

                    !current.inicioDescanso ||

                    now < current.inicioDescanso

                ) {

                    throw new Error(

                        "No se pudo calcular el descanso."

                    );

                }

                const elapsed = Math.floor(

                    (now - current.inicioDescanso) / 1000

                );

                return {

                    estado: SESSION_STATUS.RUNNING,

                    inicioDescanso: null,

                    segundosDescanso:

                        (Number(current.segundosDescanso) || 0)

                        + elapsed

                };

            }

        );

        state.session = session;

        renderClock();

        showToast(

            "Jornada reanudada correctamente.",

            "success"

        );

        return session;

    });

}

/* 13. GUARDAR ACTIVIDAD */

export async function saveClockActivity() {

    return executeOperation(async () => {

        const activity = cleanText(

            byId("clockActivity")?.value,

            VALIDATION.maxDescriptionLength

        );

        const session = await transitionSession(

            [

                SESSION_STATUS.RUNNING,

                SESSION_STATUS.PAUSED

            ],

            () => ({

                actividad: activity

            })

        );

        state.session = session;

        state.activityDirty = false;

        renderClock();

        showToast(

            "Descripción de la actividad guardada.",

            "success"

        );

        return session;

    });

}

/* 14. PREPARAR REGISTRO DE ASISTENCIA */

function buildAttendance(session, exit) {

    if (!session.entrada) {

        throw new Error(

            "No existe una hora de entrada válida."

        );

    }

    let breaks = Math.max(

        0,

        Number(session.segundosDescanso) || 0

    );

    if (session.estado === SESSION_STATUS.PAUSED) {

        if (

            !session.inicioDescanso ||

            exit < session.inicioDescanso

        ) {

            throw new Error(

                "El descanso registrado no es válido."

            );

        }

        breaks += Math.floor(

            (exit - session.inicioDescanso) / 1000

        );

    }

    const seconds = calculateSessionSeconds(

        session.entrada,

        exit,

        breaks

    );

    return {

        fecha: dateKey(session.entrada),

        fechaSalida: dateKey(exit),

        entrada: session.entrada,

        salida: exit,

        segundosDescanso: breaks,

        segundos: seconds,

        actividad: cleanText(

            byId("clockActivity")?.value ??

            session.actividad,

            VALIDATION.maxDescriptionLength

        ),

        observaciones: "",

        origen: "checador",

        estado: ATTENDANCE_STATUS.PENDING

    };

}

/* 15. FINALIZAR JORNADA */

export async function finishSession() {

    if (state.busy || !hasActiveSession()) {

        return null;

    }

    state.busy = true;

    updateButtons();

    try {

        requireConnection();

        const session = await getActiveSession();

        if (![

            SESSION_STATUS.RUNNING,

            SESSION_STATUS.PAUSED

        ].includes(session.estado)) {

            throw new Error(

                "No existe una jornada activa."

            );

        }

        const exit = Date.now();

        const attendance = buildAttendance(

            session,

            exit

        );

        const accepted = await confirmAction({

            title: "Finalizar jornada",

            message:

                `Entrada: ${formatTime(attendance.entrada)}. ` +

                `Salida: ${formatTime(attendance.salida)}. ` +

                `Tiempo efectivo: ${formatDuration(attendance.segundos)}. ` +

                "La asistencia quedará pendiente de acreditar.",

            acceptText: "Registrar salida",

            cancelText: "Continuar jornada"

        });

        if (!accepted) {

            return null;

        }

        const latestSession = await getActiveSession();

        if (

            latestSession.entrada !== session.entrada ||

            latestSession.estado !== session.estado ||

            latestSession.inicioDescanso !== session.inicioDescanso ||

            latestSession.segundosDescanso !== session.segundosDescanso

        ) {

            throw new Error(

                "La jornada cambió durante la confirmación. Intenta nuevamente."

            );

        }

        const records = await getAttendances();

        if (hasOverlappingAttendance(

            records,

            attendance.entrada,

            attendance.salida

        )) {

            throw new Error(

                "Existe otra asistencia dentro de este horario."

            );

        }

        const id = await completeActiveSession(

            attendance

        );

        state.session = {

            ...DEFAULT_SESSION

        };

        state.activityDirty = false;

        renderClock();

        setText(

            "clockExit",

            formatTime(exit)

        );

        showToast(

            `Jornada finalizada. Registraste ${formatDuration(attendance.segundos)}.`,

            "success"

        );

        return id;

    } catch (error) {

        handleError(error);

        return null;

    } finally {

        state.busy = false;

        updateButtons();

    }

}

/* 16. RECUPERAR JORNADA */

export async function refreshClock() {

    const session = await getActiveSession();

    if (state.session.entrada !== session.entrada) {

        state.activityDirty = false;

    }

    state.session = {

        ...DEFAULT_SESSION,

        ...session

    };

    renderClock();

    return getClockSession();

}

/* 17. SINCRONIZACIÓN EN TIEMPO REAL */

function subscribeClock() {

    if (state.unsubscribe) {

        state.unsubscribe();

    }

    state.unsubscribe = subscribeDocument(

        COLLECTIONS.SESSIONS,

        DOCUMENTS.ACTIVE_SESSION,

        session => {

            const next = {

                ...DEFAULT_SESSION,

                ...(session ?? {})

            };

            if (state.session.entrada !== next.entrada) {

                state.activityDirty = false;

            }

            state.session = next;

            renderClock();

        },

        handleError

    );

}

/* 18. CONTROL DE ACTIVIDAD SIN GUARDAR */

function handleActivityInput() {

    state.activityDirty = true;

}

function handleBeforeUnload(event) {

    if (state.activityDirty && hasActiveSession()) {

        event.preventDefault();

        event.returnValue = "";

    }

}

/* 19. EVENTOS DEL CHECADOR */

const bindings = [

    ["clockStart", "click", startSession],

    ["clockPause", "click", pauseSession],

    ["clockResume", "click", resumeSession],

    ["clockStop", "click", finishSession],

    ["clockSaveActivity", "click", saveClockActivity],

    ["clockActivity", "input", handleActivityInput]

];

function bindClockEvents() {

    for (const [id, event, handler] of bindings) {

        byId(id)?.addEventListener(event, handler);

    }

    window.addEventListener(

        "beforeunload",

        handleBeforeUnload

    );

}

function unbindClockEvents() {

    for (const [id, event, handler] of bindings) {

        byId(id)?.removeEventListener(event, handler);

    }

    window.removeEventListener(

        "beforeunload",

        handleBeforeUnload

    );

}

/* 20. INICIALIZACIÓN */

export function initializeClock() {

    if (state.initialized) {

        renderClock();

        return Promise.resolve(true);

    }

    if (state.initializationPromise) {

        return state.initializationPromise;

    }

    state.initializationPromise = (async () => {

        try {

            await refreshClock();

            bindClockEvents();

            subscribeClock();

            startTimer();

            state.initialized = true;

            return true;

        } catch (error) {

            unbindClockEvents();

            stopTimer();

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

/* 21. LIBERAR RECURSOS */

export function disposeClock() {

    stopTimer();

    unbindClockEvents();

    if (state.unsubscribe) {

        state.unsubscribe();

        state.unsubscribe = null;

    }

    state.initialized = false;

    state.busy = false;

    state.activityDirty = false;

    state.session = {

        ...DEFAULT_SESSION

    };

}

/* FIN DEL CHECADOR SERVITIME */