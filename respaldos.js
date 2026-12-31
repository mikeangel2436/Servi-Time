/* ==================================================
   SERVITIME 1.0
   Sistema de respaldos y restauración
   ================================================== */

/* 01. IMPORTACIONES */

import {
    APP_CONFIG,
    BACKUP_CONFIG,
    COLLECTIONS,
    DOCUMENTS,
    SERVICE_CONFIG,
    STORAGE_KEYS
} from "./config.js";

import {
    exportDatabase,
    importDatabase,
    exportEvidences,
    importEvidences,
    getAttendances,
    getActivities,
    getEvents,
    getEvidences,
    getProfile,
    getActiveSession,
    getStorageInformation,
    calculateAttendanceTotals
} from "./database.js";

import {
    byId,
    escapeHTML,
    todayKey,
    formatDateTime,
    formatBytes,
    formatHours,
    isValidDate,
    getLocalStorage,
    setLocalStorage,
    downloadJSON,
    readJSONFile,
    withLoading
} from "./utils.js";

import {
    icon,
    showToast,
    confirmAction,
    openModal,
    closeModal
} from "./ui.js";

/* 02. ESTADO INTERNO */

const state = {
    initialized: false,
    busy: false,
    initializationPromise: null
};

/* 03. COLECCIONES PERMITIDAS */

const ALLOWED_COLLECTIONS = Object.values(
    COLLECTIONS
).filter(name => name !== COLLECTIONS.USERS);

/* 04. CONTROL DE ERRORES */

function handleError(error) {
    console.error(
        "[ServiTime] Respaldos:",
        error
    );

    showToast(
        error?.message ||
        "No se pudo completar la operación.",
        "error"
    );
}

/* 05. VALIDAR OBJETOS */

function isObject(value) {
    return value !== null &&
        typeof value === "object" &&
        !Array.isArray(value);
}

function isValidId(value) {
    return typeof value === "string" &&
        value.length > 0 &&
        value.length <= 1500 &&
        !value.includes("/") &&
        value !== "." &&
        value !== ".." &&
        !/^__.*__$/.test(value);
}

/* 06. VALIDAR DATOS INTERNOS */

function validateSafeObject(value, depth = 0) {
    if (depth > 20) {
        throw new Error(
            "El respaldo contiene una estructura demasiado profunda."
        );
    }

    if (
        value === null ||
        typeof value === "string" ||
        typeof value === "boolean"
    ) {
        return;
    }

    if (typeof value === "number") {
        if (!Number.isFinite(value)) {
            throw new Error(
                "El respaldo contiene números inválidos."
            );
        }

        return;
    }

    if (Array.isArray(value)) {
        for (const item of value) {
            validateSafeObject(
                item,
                depth + 1
            );
        }

        return;
    }

    if (isObject(value)) {
        for (const [key, item] of Object.entries(value)) {
            if ([
                "__proto__",
                "constructor",
                "prototype"
            ].includes(key)) {
                throw new Error(
                    "El respaldo contiene propiedades no permitidas."
                );
            }

            validateSafeObject(
                item,
                depth + 1
            );
        }

        return;
    }

    throw new Error(
        "El respaldo contiene datos incompatibles."
    );
}

/* 07. INFORMACIÓN DEL ÚLTIMO RESPALDO */

export function getLastBackupDate() {
    return getLocalStorage(
        STORAGE_KEYS.LAST_BACKUP,
        null
    );
}

function setLastBackupDate(value = Date.now()) {
    setLocalStorage(
        STORAGE_KEYS.LAST_BACKUP,
        value
    );

    renderLastBackup();
}

export function renderLastBackup() {
    const element = byId(
        "backupLastDate"
    );

    if (!element) return;

    const date = getLastBackupDate();

    element.textContent = date
        ? formatDateTime(date)
        : "Todavía no has generado un respaldo.";
}

/* 08. ESTADÍSTICAS DE RESPALDO */

export async function getBackupSummary() {
    const [
        attendances,
        activities,
        events,
        evidences,
        profile,
        storage
    ] = await Promise.all([
        getAttendances(),
        getActivities(),
        getEvents(),
        getEvidences(),
        getProfile(),
        getStorageInformation()
    ]);

    const totals = calculateAttendanceTotals(
        attendances
    );

    return {
        nombre: profile?.nombre || "",

        asistencias: attendances.length,

        actividades: activities.length,

        eventos: events.length,

        evidencias: evidences.length,

        horasAcreditadas:
            totals.approvedSeconds / 3600,

        evidenceBytes:
            storage.evidenceBytes || 0,

        ultimoRespaldo:
            getLastBackupDate()
    };
}

/* 09. CREAR RESPALDO COMPLETO */

export async function createBackup() {
    const [
        database,
        evidences
    ] = await Promise.all([
        exportDatabase(),
        exportEvidences()
    ]);

    return {
        format: BACKUP_CONFIG.format,

        version: BACKUP_CONFIG.version,

        application: APP_CONFIG.name,

        applicationVersion: APP_CONFIG.version,

        exportedAt: Date.now(),

        database,

        evidences
    };
}

/* 10. NOMBRE DEL ARCHIVO */

function getBackupFilename() {
    const date = todayKey();

    const time = new Date()
        .toTimeString()
        .slice(0, 8)
        .replaceAll(":", "-");

    return `${BACKUP_CONFIG.filenamePrefix}_${date}_${time}.json`;
}

/* 11. EXPORTAR RESPALDO */

export async function exportBackup() {
    if (state.busy) return false;

    state.busy = true;

    try {
        if (!navigator.onLine) {
            throw new Error(
                "Conéctate a Internet para obtener un respaldo actualizado."
            );
        }

        return await withLoading(
            byId("backupExport"),

            async () => {
                const accepted = await confirmAction({
                    title: "Exportar respaldo completo",

                    message:
                        "Se incluirán tus datos personales, asistencias, actividades, configuración y fotografías. Guarda el archivo en un lugar seguro.",

                    acceptText: "Exportar respaldo",

                    cancelText: "Cancelar"
                });

                if (!accepted) {
                    return false;
                }

                const backup = await createBackup();

                validateBackup(backup);

                const serialized = JSON.stringify(
                    backup
                );

                const size = new Blob(
                    [serialized]
                ).size;

                if (size > BACKUP_CONFIG.maxImportSize) {
                    throw new Error(
                        "El respaldo supera el límite de importación de 100 MB. Reduce el tamaño de tus evidencias antes de continuar."
                    );
                }

                downloadJSON(
                    backup,
                    getBackupFilename()
                );

                setLastBackupDate(
                    backup.exportedAt
                );

                showToast(
                    `Se inició la descarga del respaldo (${formatBytes(size)}).`,
                    "success"
                );

                return true;
            }
        );

    } catch (error) {
        handleError(error);

        return false;

    } finally {
        state.busy = false;
    }
}

/* 12. VALIDAR ASISTENCIAS */

function validateAttendance(record) {
    if (!isValidDate(record.fecha)) {
        throw new Error(
            "El respaldo contiene una asistencia con fecha inválida."
        );
    }

    const seconds = Number(
        record.segundos
    );

    if (
        !Number.isInteger(seconds) ||
        seconds <= 0 ||
        seconds > 86400
    ) {
        throw new Error(
            "El respaldo contiene una duración de asistencia inválida."
        );
    }

    if (![
        "pending",
        "approved",
        "rejected"
    ].includes(record.estado)) {
        throw new Error(
            "El respaldo contiene un estado de asistencia inválido."
        );
    }

    const entry = Number(record.entrada);
    const exit = Number(record.salida);
    const breaks = Number(
        record.segundosDescanso || 0
    );

    if (
        !Number.isFinite(entry) ||
        !Number.isFinite(exit) ||
        entry <= 0 ||
        exit <= entry ||
        exit - entry > 86400000 ||
        !Number.isInteger(breaks) ||
        breaks < 0
    ) {
        throw new Error(
            "El respaldo contiene horarios de asistencia inválidos."
        );
    }

    const elapsed = Math.floor(
        (exit - entry) / 1000
    );

    if (
        breaks >= elapsed ||
        Math.abs(
            elapsed - breaks - seconds
        ) > 1
    ) {
        throw new Error(
            "Las horas de una asistencia no coinciden con sus horarios."
        );
    }
}

/* 13. VALIDAR COLECCIONES */

function validateDatabase(database) {
    if (!isObject(database)) {
        throw new Error(
            "El respaldo no contiene una base de datos válida."
        );
    }

    for (const name of ALLOWED_COLLECTIONS) {
        if (!Array.isArray(database[name])) {
            throw new Error(
                `Falta la colección ${name} en el respaldo.`
            );
        }
    }

    for (const [name, records] of Object.entries(database)) {
        if (!ALLOWED_COLLECTIONS.includes(name)) {
            throw new Error(
                `Colección no permitida: ${name}.`
            );
        }

        const ids = new Set();

        for (const record of records) {
            if (
                !isObject(record) ||
                !isValidId(record.id)
            ) {
                throw new Error(
                    `Registro inválido en ${name}.`
                );
            }

            if (ids.has(record.id)) {
                throw new Error(
                    `Identificador duplicado en ${name}.`
                );
            }

            ids.add(record.id);

            validateSafeObject(record);

            if (name === COLLECTIONS.ATTENDANCES) {
                validateAttendance(record);
            }

            if (
                name === COLLECTIONS.ACTIVITIES ||
                name === COLLECTIONS.EVENTS
            ) {
                if (!isValidDate(record.fecha)) {
                    throw new Error(
                        `Fecha inválida en ${name}.`
                    );
                }
            }

            if (name === COLLECTIONS.PROFILE) {
                if (
                    record.horasRequeridas !== undefined &&
                    Number(record.horasRequeridas) !==
                        SERVICE_CONFIG.requiredHours
                ) {
                    throw new Error(
                        "La meta del respaldo debe ser de 480 horas."
                    );
                }

                for (const field of [
                    "fechaInicio",
                    "fechaLimite"
                ]) {
                    if (
                        record[field] &&
                        !isValidDate(record[field])
                    ) {
                        throw new Error(
                            "El expediente contiene una fecha inválida."
                        );
                    }
                }

                if (
                    record.fechaInicio &&
                    record.fechaLimite &&
                    record.fechaInicio > record.fechaLimite
                ) {
                    throw new Error(
                        "El periodo del expediente es inválido."
                    );
                }
            }
        }
    }

    return true;
}

/* 14. VALIDAR EVIDENCIAS */

function validateEvidences(records) {
    if (!Array.isArray(records)) {
        throw new Error(
            "La galería del respaldo no es válida."
        );
    }

    const ids = new Set();

    for (const record of records) {
        if (
            !isObject(record) ||
            !isValidId(record.id)
        ) {
            throw new Error(
                "El respaldo contiene una evidencia inválida."
            );
        }

        if (ids.has(record.id)) {
            throw new Error(
                "El respaldo contiene evidencias duplicadas."
            );
        }

        ids.add(record.id);

        if (!isValidDate(record.fecha)) {
            throw new Error(
                "Una evidencia contiene una fecha inválida."
            );
        }

        validateSafeObject(record);
    }

    return true;
}

/* 15. VALIDAR RESPALDO COMPLETO */

export function validateBackup(backup) {
    if (!isObject(backup)) {
        throw new Error(
            "El archivo no es un respaldo válido."
        );
    }

    if (backup.format !== BACKUP_CONFIG.format) {
        throw new Error(
            "El archivo no pertenece a ServiTime."
        );
    }

    if (backup.version !== BACKUP_CONFIG.version) {
        throw new Error(
            "La versión del respaldo no es compatible."
        );
    }

    if (
        !Number.isFinite(backup.exportedAt) ||
        backup.exportedAt <= 0
    ) {
        throw new Error(
            "La fecha de exportación es inválida."
        );
    }

    validateSafeObject(backup);

    validateDatabase(
        backup.database
    );

    validateEvidences(
        backup.evidences
    );

    return true;
}

/* 16. RESUMEN DEL ARCHIVO IMPORTADO */

export function inspectBackup(backup) {
    validateBackup(backup);

    const database = backup.database;

    const profile = (
        database[COLLECTIONS.PROFILE] || []
    ).find(
        record => record.id === DOCUMENTS.PROFILE
    ) || {};

    const attendances =
        database[COLLECTIONS.ATTENDANCES] || [];

    const totals = calculateAttendanceTotals(
        attendances
    );

    return {
        nombre:
            profile.nombre || "Sin especificar",

        exportedAt:
            backup.exportedAt,

        version:
            backup.applicationVersion || "1.0.0",

        asistencias:
            attendances.length,

        actividades:
            database[COLLECTIONS.ACTIVITIES]?.length || 0,

        eventos:
            database[COLLECTIONS.EVENTS]?.length || 0,

        notificaciones:
            database[COLLECTIONS.NOTIFICATIONS]?.length || 0,

        evidencias:
            backup.evidences.length,

        segundosAcreditados:
            totals.approvedSeconds
    };
}

/* 17. VISTA PREVIA DE RESTAURACIÓN */

function previewBackup(backup, file) {
    const summary = inspectBackup(backup);

    return new Promise(resolve => {
        let settled = false;

        function finish(value) {
            if (settled) return;

            settled = true;

            resolve(value);
        }

        openModal({
            title: "Revisar respaldo",

            large: true,

            body: `
                <div class="alert alert-info">

                    ${icon("shield", 24)}

                    <span>
                        El archivo tiene una estructura
                        compatible con ServiTime.
                    </span>

                </div>

                <div class="detail-list mt-3">

                    <div>
                        <span>Archivo</span>
                        <strong>
                            ${escapeHTML(file.name)}
                        </strong>
                    </div>

                    <div>
                        <span>Tamaño</span>
                        <strong>
                            ${formatBytes(file.size)}
                        </strong>
                    </div>

                    <div>
                        <span>Estudiante</span>
                        <strong>
                            ${escapeHTML(summary.nombre)}
                        </strong>
                    </div>

                    <div>
                        <span>Fecha del respaldo</span>
                        <strong>
                            ${escapeHTML(
                                formatDateTime(
                                    summary.exportedAt
                                )
                            )}
                        </strong>
                    </div>

                    <div>
                        <span>Asistencias</span>
                        <strong>
                            ${summary.asistencias}
                        </strong>
                    </div>

                    <div>
                        <span>Actividades</span>
                        <strong>
                            ${summary.actividades}
                        </strong>
                    </div>

                    <div>
                        <span>Eventos</span>
                        <strong>
                            ${summary.eventos}
                        </strong>
                    </div>

                    <div>
                        <span>Notificaciones</span>
                        <strong>
                            ${summary.notificaciones}
                        </strong>
                    </div>

                    <div>
                        <span>Fotografías</span>
                        <strong>
                            ${summary.evidencias}
                        </strong>
                    </div>

                    <div>
                        <span>Horas acreditadas</span>
                        <strong>
                            ${escapeHTML(
                                formatHours(
                                    summary.segundosAcreditados
                                )
                            )}
                        </strong>
                    </div>

                </div>

                <div class="alert alert-warning mt-3">

                    ${icon("warning", 24)}

                    <span>
                        Los registros con identificadores
                        iguales podrán actualizarse.
                        Los demás registros se conservarán.
                        La restauración no es reversible
                        automáticamente.
                    </span>

                </div>
            `,

            footer: `
                <button
                    type="button"
                    class="btn btn-secondary"
                    data-close-modal
                >
                    Cancelar
                </button>

                <button
                    type="button"
                    class="btn btn-primary"
                    id="backupConfirmRestore"
                >
                    ${icon("upload", 18)}
                    Restaurar información
                </button>
            `,

            onOpen: () => {
                byId("backupConfirmRestore")
                    ?.addEventListener(
                        "click",
                        () => {
                            finish(true);

                            closeModal();
                        }
                    );
            },

            onClose: () => {
                finish(false);
            }
        });
    });
}

/* 18. PROTEGER JORNADAS ACTIVAS */

async function ensureNoActiveSession() {
    const session = await getActiveSession();

    if ([
        "running",
        "paused"
    ].includes(session?.estado)) {
        throw new Error(
            "Finaliza tu jornada activa antes de restaurar un respaldo."
        );
    }
}

/* 19. RESPALDO PREVENTIVO */

async function createSafetyBackup() {
    const backup = await createBackup();

    validateBackup(backup);

    const size = new Blob([
        JSON.stringify(backup)
    ]).size;

    if (size > BACKUP_CONFIG.maxImportSize) {
        throw new Error(
            "No se puede generar un respaldo preventivo compatible porque supera los 100 MB."
        );
    }

    downloadJSON(
        backup,

        `ServiTime_PreRestauracion_${todayKey()}_${Date.now()}.json`
    );

    return backup;
}

/* 20. RESTAURAR INFORMACIÓN */

export async function restoreBackup(backup) {
    validateBackup(backup);

    if (!navigator.onLine) {
        throw new Error(
            "Necesitas conexión a Internet para restaurar los registros."
        );
    }

    await ensureNoActiveSession();

    const database = structuredClone(
        backup.database
    );

    /*
       No recuperar jornadas activas antiguas.
       La importación de base de datos restablece
       el documento de sesión.
    */

    database[COLLECTIONS.SESSIONS] = [];

    try {
        await importDatabase(database);

        await importEvidences(
            backup.evidences
        );

    } catch (error) {
        throw new Error(
            "La restauración pudo quedar incompleta. Conserva el respaldo preventivo. Detalle: " +
            (error?.message || "Error desconocido.")
        );
    }

    return true;
}

/* 21. IMPORTAR ARCHIVO */

export async function importBackupFile(file) {
    if (!file || state.busy) {
        return false;
    }

    state.busy = true;

    try {
        if (!navigator.onLine) {
            throw new Error(
                "Necesitas Internet para importar un respaldo."
            );
        }

        if (!file.name.toLowerCase().endsWith(".json")) {
            throw new Error(
                "Selecciona un archivo JSON de ServiTime."
            );
        }

        if (file.size > BACKUP_CONFIG.maxImportSize) {
            throw new Error(
                "El archivo supera el límite de 100 MB."
            );
        }

        return await withLoading(
            byId("backupImport"),

            async () => {
                const backup = await readJSONFile(
                    file,
                    BACKUP_CONFIG.maxImportSize
                );

                validateBackup(backup);

                await ensureNoActiveSession();

                const accepted = await previewBackup(
                    backup,
                    file
                );

                if (!accepted) {
                    return false;
                }

                await createSafetyBackup();

                const confirmed = await confirmAction({
                    title: "Confirmar restauración",

                    message:
                        "Se inició la descarga de un respaldo preventivo. Comprueba que el archivo se haya descargado antes de continuar. ¿Deseas restaurar la información?",

                    acceptText: "Confirmar restauración",

                    cancelText: "Cancelar",

                    danger: true
                });

                if (!confirmed) {
                    return false;
                }

                await restoreBackup(backup);

                showToast(
                    "Información restaurada correctamente.",
                    "success"
                );

                const reload = await confirmAction({
                    title: "Restauración completada",

                    message:
                        "Recarga ServiTime para actualizar todos los módulos y mostrar la información restaurada.",

                    acceptText: "Recargar aplicación",

                    cancelText: "Más tarde"
                });

                if (reload) {
                    window.location.reload();
                }

                return true;
            }
        );

    } catch (error) {
        handleError(error);

        return false;

    } finally {
        state.busy = false;

        const input = byId("backupFile");

        if (input) {
            input.value = "";
        }
    }
}

/* 22. SELECCIONAR ARCHIVO */

function handleImportClick() {
    if (state.busy) return;

    byId("backupFile")?.click();
}

function handleFileChange(event) {
    const file = event.target.files?.[0];

    if (file) {
        importBackupFile(file);
    }
}

/* 23. EVENTOS */

function bindEvents() {
    byId("backupExport")
        ?.addEventListener(
            "click",
            exportBackup
        );

    byId("backupImport")
        ?.addEventListener(
            "click",
            handleImportClick
        );

    byId("backupFile")
        ?.addEventListener(
            "change",
            handleFileChange
        );
}

function unbindEvents() {
    byId("backupExport")
        ?.removeEventListener(
            "click",
            exportBackup
        );

    byId("backupImport")
        ?.removeEventListener(
            "click",
            handleImportClick
        );

    byId("backupFile")
        ?.removeEventListener(
            "change",
            handleFileChange
        );
}

/* 24. CONFIGURAR SELECTOR */

function configureFileInput() {
    const input = byId("backupFile");

    if (!input) return;

    input.type = "file";

    input.accept = ".json,application/json";

    input.multiple = false;

    input.hidden = true;
}

/* 25. INICIALIZACIÓN */

export function initializeBackups() {
    if (state.initialized) {
        renderLastBackup();

        return Promise.resolve(true);
    }

    if (state.initializationPromise) {
        return state.initializationPromise;
    }

    state.initializationPromise = Promise.resolve()
        .then(() => {
            configureFileInput();

            bindEvents();

            renderLastBackup();

            state.initialized = true;

            return true;
        })
        .catch(error => {
            unbindEvents();

            state.initialized = false;

            throw error;
        })
        .finally(() => {
            state.initializationPromise = null;
        });

    return state.initializationPromise;
}

/* 26. LIBERAR RECURSOS */

export function disposeBackups() {
    unbindEvents();

    state.initialized = false;

    state.busy = false;
}

/* FIN DEL SISTEMA DE RESPALDOS SERVITIME */