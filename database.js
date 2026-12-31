/* ==================================================
   SERVITIME 1.0
   Administración central de la base de datos
   ================================================== */

/* 01. IMPORTACIONES */

import {
    db,
    collection,
    doc,
    getDoc,
    getDocs,
    setDoc,
    updateDoc,
    deleteDoc,
    query,
    where,
    orderBy,
    limit,
    onSnapshot,
    serverTimestamp,
    writeBatch,
    runTransaction,
    Timestamp
} from "./firebase.js";

import {
    requireUid,
    waitForAuth
} from "./auth.js";

import {
    COLLECTIONS,
    DOCUMENTS,
    DEFAULT_PROFILE,
    DEFAULT_INSTITUTION,
    DEFAULT_SETTINGS,
    DEFAULT_SESSION,
    INDEXED_DB,
    ATTENDANCE_STATUS,
    SESSION_STATUS,
    SERVICE_CONFIG
} from "./config.js";

/* 02. ESTADO INTERNO */

let databasePromise = null;

let initializedUid = null;

let indexedDBPromise = null;

const activeSubscriptions = new Set();

const allowedCollections = new Set(
    Object.values(COLLECTIONS).filter(
        name => name !== COLLECTIONS.USERS
    )
);

/* 03. VALIDACIÓN DE REFERENCIAS */

function validateCollection(name) {

    if (!allowedCollections.has(name)) {

        throw new Error(
            `Colección no permitida: ${name}`
        );

    }

    return name;

}

function validateId(id) {

    if (
        typeof id !== "string" ||
        !id.trim() ||
        id.includes("/") ||
        id === "." ||
        id === ".."
    ) {

        throw new Error(
            "Identificador de registro inválido."
        );

    }

    return id;

}

/* 04. LIMPIEZA DE DATOS */

export function sanitizeData(value) {

    if (value === undefined) {

        return null;

    }

    if (value === null) {

        return null;

    }

    if (value instanceof Date) {

        return Timestamp.fromDate(value);

    }

    if (value instanceof Timestamp) {

        return value;

    }

    if (Array.isArray(value)) {

        return value.map(sanitizeData);

    }

    if (typeof value === "number") {

        if (!Number.isFinite(value)) {

            throw new Error(
                "Se encontró un número inválido."
            );

        }

        return value;

    }

    if (typeof value === "object") {

        const prototype = Object.getPrototypeOf(value);

        if (
            prototype !== Object.prototype &&
            prototype !== null
        ) {

            throw new Error(
                "Tipo de dato no compatible."
            );

        }

        return Object.fromEntries(

            Object.entries(value)

                .filter(([key, item]) => {

                    return item !== undefined &&
                        ![
                            "__proto__",
                            "constructor",
                            "prototype"
                        ].includes(key);

                })

                .map(([key, item]) => [

                    key,

                    sanitizeData(item)

                ])

        );

    }

    if (
        typeof value === "string" ||
        typeof value === "boolean"
    ) {

        return value;

    }

    throw new Error(
        "Tipo de dato no compatible."
    );

}

/* 05. REFERENCIAS DE FIRESTORE */

export function getUserRef() {

    return doc(
        db,
        COLLECTIONS.USERS,
        requireUid()
    );

}

export function getCollectionRef(name) {

    validateCollection(name);

    return collection(

        db,

        COLLECTIONS.USERS,

        requireUid(),

        name

    );

}

export function getDocumentRef(name, id) {

    return doc(

        getCollectionRef(name),

        validateId(id)

    );

}

/* 06. CONVERSIÓN DE DOCUMENTOS */

function normalizeValue(value) {

    if (value instanceof Timestamp) {

        return value.toMillis();

    }

    if (value instanceof Date) {

        return value.getTime();

    }

    if (Array.isArray(value)) {

        return value.map(normalizeValue);

    }

    if (value && typeof value === "object") {

        return Object.fromEntries(

            Object.entries(value).map(

                ([key, item]) => [

                    key,

                    normalizeValue(item)

                ]

            )

        );

    }

    return value;

}

export function normalizeDocument(snapshot) {

    if (!snapshot.exists()) {

        return null;

    }

    return {

        ...normalizeValue(snapshot.data()),

        id: snapshot.id

    };

}

/* 07. INICIALIZACIÓN DE LA BASE DE DATOS */

export async function initializeDatabase() {

    await waitForAuth();

    const uid = requireUid();

    if (initializedUid === uid) {

        return true;

    }

    if (databasePromise) {

        return databasePromise;

    }

    databasePromise = (async () => {

        try {

            const userRef = getUserRef();

            const userSnapshot = await getDoc(userRef);

            if (!userSnapshot.exists()) {

                if (!navigator.onLine) {

                    throw new Error(
                        "La configuración inicial requiere Internet."
                    );

                }

                await runTransaction(db, async transaction => {

                    const snapshot = await transaction.get(
                        userRef
                    );

                    if (snapshot.exists()) {

                        return;

                    }

                    transaction.set(userRef, {

                        uid,

                        version: 1,

                        createdAt: serverTimestamp(),

                        updatedAt: serverTimestamp()

                    });

                    transaction.set(

                        getDocumentRef(
                            COLLECTIONS.PROFILE,
                            DOCUMENTS.PROFILE
                        ),

                        {

                            ...DEFAULT_PROFILE,

                            createdAt: serverTimestamp(),

                            updatedAt: serverTimestamp()

                        }

                    );

                    transaction.set(

                        getDocumentRef(
                            COLLECTIONS.INSTITUTION,
                            DOCUMENTS.INSTITUTION
                        ),

                        {

                            ...DEFAULT_INSTITUTION,

                            createdAt: serverTimestamp(),

                            updatedAt: serverTimestamp()

                        }

                    );

                    transaction.set(

                        getDocumentRef(
                            COLLECTIONS.SETTINGS,
                            DOCUMENTS.SETTINGS
                        ),

                        {

                            ...DEFAULT_SETTINGS,

                            dias: [...DEFAULT_SETTINGS.dias],

                            createdAt: serverTimestamp(),

                            updatedAt: serverTimestamp()

                        }

                    );

                    transaction.set(

                        getDocumentRef(
                            COLLECTIONS.SESSIONS,
                            DOCUMENTS.ACTIVE_SESSION
                        ),

                        {

                            ...DEFAULT_SESSION,

                            updatedAt: serverTimestamp()

                        }

                    );

                });

            }

            initializedUid = uid;

            return true;

        } finally {

            databasePromise = null;

        }

    })();

    return databasePromise;

}

/* 08. LEER UN DOCUMENTO */

export async function readDocument(name, id) {

    const snapshot = await getDoc(

        getDocumentRef(name, id)

    );

    return normalizeDocument(snapshot);

}

/* 09. CONSTRUIR CONSULTAS */

function buildQuery(name, options = {}) {

    const constraints = [];

    if (Array.isArray(options.filters)) {

        for (const filter of options.filters) {

            constraints.push(

                where(
                    filter.field,
                    filter.operator ?? "==",
                    filter.value
                )

            );

        }

    }

    if (options.orderBy) {

        const orders = Array.isArray(options.orderBy)
            ? options.orderBy
            : [options.orderBy];

        for (const order of orders) {

            if (typeof order === "string") {

                constraints.push(

                    orderBy(
                        order,
                        options.direction ?? "desc"
                    )

                );

            } else {

                constraints.push(

                    orderBy(
                        order.field,
                        order.direction ?? "desc"
                    )

                );

            }

        }

    }

    if (
        Number.isInteger(options.limit) &&
        options.limit > 0
    ) {

        constraints.push(limit(options.limit));

    }

    return query(

        getCollectionRef(name),

        ...constraints

    );

}

/* 10. LEER UNA COLECCIÓN */

export async function readCollection(
    name,
    options = {}
) {

    const snapshot = await getDocs(

        buildQuery(name, options)

    );

    return snapshot.docs.map(normalizeDocument);

}

/* 11. CREAR UN REGISTRO */

export async function createDocument(name, data) {

    const reference = doc(

        getCollectionRef(name)

    );

    await setDoc(reference, {

        ...sanitizeData(data),

        createdAt: serverTimestamp(),

        updatedAt: serverTimestamp()

    });

    return reference.id;

}

/* 12. GUARDAR UN DOCUMENTO */

export async function saveDocument(
    name,
    id,
    data,
    merge = true
) {

    const reference = getDocumentRef(name, id);

    const payload = {

        ...sanitizeData(data),

        updatedAt: serverTimestamp()

    };

    await setDoc(

        reference,

        payload,

        { merge }

    );

    return id;

}

/* 13. ACTUALIZAR UN DOCUMENTO */

export async function editDocument(name, id, data) {

    await updateDoc(

        getDocumentRef(name, id),

        {

            ...sanitizeData(data),

            updatedAt: serverTimestamp()

        }

    );

    return id;

}

/* 14. ELIMINAR UN DOCUMENTO */

export async function removeDocument(name, id) {

    await deleteDoc(

        getDocumentRef(name, id)

    );

    return true;

}

/* 15. OBSERVAR DOCUMENTOS */

function registerSubscription(unsubscribe) {

    activeSubscriptions.add(unsubscribe);

    return () => {

        unsubscribe();

        activeSubscriptions.delete(unsubscribe);

    };

}

export function subscribeDocument(
    name,
    id,
    callback,
    onError = console.error
) {

    const unsubscribe = onSnapshot(

        getDocumentRef(name, id),

        { includeMetadataChanges: true },

        snapshot => {

            callback(

                normalizeDocument(snapshot),

                {

                    fromCache: snapshot.metadata.fromCache,

                    pendingWrites:
                        snapshot.metadata.hasPendingWrites

                }

            );

        },

        onError

    );

    return registerSubscription(unsubscribe);

}

/* 16. OBSERVAR COLECCIONES */

export function subscribeCollection(
    name,
    callback,
    options = {},
    onError = console.error
) {

    const unsubscribe = onSnapshot(

        buildQuery(name, options),

        { includeMetadataChanges: true },

        snapshot => {

            callback(

                snapshot.docs.map(normalizeDocument),

                {

                    fromCache: snapshot.metadata.fromCache,

                    pendingWrites:
                        snapshot.metadata.hasPendingWrites

                }

            );

        },

        onError

    );

    return registerSubscription(unsubscribe);

}

/* 17. EXPEDIENTE PERSONAL */

export async function getProfile() {

    const profile = await readDocument(

        COLLECTIONS.PROFILE,

        DOCUMENTS.PROFILE

    );

    return {

        ...DEFAULT_PROFILE,

        ...profile,

        horasRequeridas: SERVICE_CONFIG.requiredHours

    };

}

export async function saveProfile(data) {

    return saveDocument(

        COLLECTIONS.PROFILE,

        DOCUMENTS.PROFILE,

        {

            ...data,

            horasRequeridas: SERVICE_CONFIG.requiredHours

        }

    );

}

/* 18. INSTITUCIÓN */

export async function getInstitution() {

    const institution = await readDocument(

        COLLECTIONS.INSTITUTION,

        DOCUMENTS.INSTITUTION

    );

    return {

        ...DEFAULT_INSTITUTION,

        ...institution

    };

}

export async function saveInstitution(data) {

    return saveDocument(

        COLLECTIONS.INSTITUTION,

        DOCUMENTS.INSTITUTION,

        data

    );

}

/* 19. CONFIGURACIÓN */

export async function getSettings() {

    const settings = await readDocument(

        COLLECTIONS.SETTINGS,

        DOCUMENTS.SETTINGS

    );

    return {

        ...DEFAULT_SETTINGS,

        ...settings

    };

}

export async function saveSettings(data) {

    return saveDocument(

        COLLECTIONS.SETTINGS,

        DOCUMENTS.SETTINGS,

        data

    );

}

/* 20. JORNADA ACTIVA */

export async function getActiveSession() {

    const session = await readDocument(

        COLLECTIONS.SESSIONS,

        DOCUMENTS.ACTIVE_SESSION

    );

    return {

        ...DEFAULT_SESSION,

        ...session

    };

}

export async function saveActiveSession(data) {

    return saveDocument(

        COLLECTIONS.SESSIONS,

        DOCUMENTS.ACTIVE_SESSION,

        data

    );

}

export async function resetActiveSession() {

    return saveDocument(

        COLLECTIONS.SESSIONS,

        DOCUMENTS.ACTIVE_SESSION,

        { ...DEFAULT_SESSION },

        false

    );

}

/* 21. TRANSICIONES SEGURAS DE JORNADA */

export async function transitionSession(
    expectedStates,
    updater
) {

    const reference = getDocumentRef(

        COLLECTIONS.SESSIONS,

        DOCUMENTS.ACTIVE_SESSION

    );

    return runTransaction(db, async transaction => {

        const snapshot = await transaction.get(reference);

        const current = {

            ...DEFAULT_SESSION,

            ...(normalizeDocument(snapshot) ?? {})

        };

        delete current.id;

        if (!expectedStates.includes(current.estado)) {

            throw new Error(
                "La jornada cambió de estado. Actualiza e intenta nuevamente."
            );

        }

        const changes = updater(current);

        const next = {

            ...current,

            ...changes

        };

        transaction.set(reference, {

            ...sanitizeData(next),

            updatedAt: serverTimestamp()

        });

        return next;

    });

}

/* 22. ASISTENCIAS */

function validateAttendance(data) {

    if (

        typeof data.fecha !== "string" ||

        !/^\d{4}-\d{2}-\d{2}$/.test(data.fecha)

    ) {

        throw new Error(
            "La fecha de asistencia no es válida."
        );

    }

    const date = new Date(
        `${data.fecha}T12:00:00Z`
    );

    if (
        Number.isNaN(date.getTime()) ||
        date.toISOString().slice(0, 10) !== data.fecha
    ) {

        throw new Error(
            "La fecha de asistencia no existe."
        );

    }

    const seconds = Number(data.segundos);

    if (

        !Number.isInteger(seconds) ||

        seconds <= 0 ||

        seconds > SERVICE_CONFIG.maxSessionHours * 3600

    ) {

        throw new Error(
            "La duración de la asistencia no es válida."
        );

    }

    const estado = data.estado ??
        ATTENDANCE_STATUS.PENDING;

    if (
        !Object.values(ATTENDANCE_STATUS).includes(estado)
    ) {

        throw new Error(
            "El estado de asistencia no es válido."
        );

    }

    return {

        ...data,

        segundos: seconds,

        estado

    };

}

export async function getAttendances(options = {}) {

    return readCollection(

        COLLECTIONS.ATTENDANCES,

        {

            orderBy: "fecha",

            direction: "desc",

            ...options

        }

    );

}

export async function getAttendance(id) {

    return readDocument(

        COLLECTIONS.ATTENDANCES,

        id

    );

}

export async function createAttendance(data) {

    return createDocument(

        COLLECTIONS.ATTENDANCES,

        validateAttendance(data)

    );

}

export async function updateAttendance(id, data) {

    const existing = await getAttendance(id);

    if (!existing) {

        throw new Error(
            "La asistencia no existe."
        );

    }

    const updated = {

        ...existing,

        ...data

    };

    delete updated.id;

    delete updated.createdAt;

    delete updated.updatedAt;

    return editDocument(

        COLLECTIONS.ATTENDANCES,

        id,

        validateAttendance(updated)

    );

}

export async function deleteAttendance(id) {

    return removeDocument(

        COLLECTIONS.ATTENDANCES,

        id

    );

}

/* 23. FINALIZAR JORNADA SIN DUPLICADOS */

export async function completeActiveSession(data) {

    const attendance = validateAttendance(data);

    const sessionRef = getDocumentRef(

        COLLECTIONS.SESSIONS,

        DOCUMENTS.ACTIVE_SESSION

    );

    const attendanceRef = doc(

        getCollectionRef(COLLECTIONS.ATTENDANCES)

    );

    return runTransaction(db, async transaction => {

        const snapshot = await transaction.get(sessionRef);

        const session = normalizeDocument(snapshot);

        if (

            !session ||

            ![
                SESSION_STATUS.RUNNING,
                SESSION_STATUS.PAUSED
            ].includes(session.estado)

        ) {

            throw new Error(
                "No existe una jornada activa para finalizar."
            );

        }

        if (session.entrada !== attendance.entrada) {

            throw new Error(
                "La jornada activa cambió."
            );

        }

        transaction.set(attendanceRef, {

            ...sanitizeData(attendance),

            createdAt: serverTimestamp(),

            updatedAt: serverTimestamp()

        });

        transaction.set(sessionRef, {

            ...DEFAULT_SESSION,

            updatedAt: serverTimestamp()

        });

        return attendanceRef.id;

    });

}

/* 24. TOTALES DE HORAS */

export function calculateAttendanceTotals(records = []) {

    const totals = {

        registeredSeconds: 0,

        approvedSeconds: 0,

        pendingSeconds: 0,

        rejectedSeconds: 0,

        remainingSeconds: 0,

        registeredHours: 0,

        approvedHours: 0,

        pendingHours: 0,

        rejectedHours: 0,

        remainingHours: 0,

        attendanceCount: records.length,

        approvedCount: 0,

        pendingCount: 0,

        rejectedCount: 0,

        percentage: 0,

        completed: false

    };

    for (const record of records) {

        const seconds = Number(record.segundos);

        if (

            !Number.isFinite(seconds) ||

            seconds <= 0

        ) {

            continue;

        }

        totals.registeredSeconds += seconds;

        switch (record.estado) {

            case ATTENDANCE_STATUS.APPROVED:

                totals.approvedSeconds += seconds;

                totals.approvedCount++;

                break;

            case ATTENDANCE_STATUS.REJECTED:

                totals.rejectedSeconds += seconds;

                totals.rejectedCount++;

                break;

            default:

                totals.pendingSeconds += seconds;

                totals.pendingCount++;

        }

    }

    totals.remainingSeconds = Math.max(

        0,

        SERVICE_CONFIG.requiredSeconds -
            totals.approvedSeconds

    );

    totals.registeredHours =
        totals.registeredSeconds / 3600;

    totals.approvedHours =
        totals.approvedSeconds / 3600;

    totals.pendingHours =
        totals.pendingSeconds / 3600;

    totals.rejectedHours =
        totals.rejectedSeconds / 3600;

    totals.remainingHours =
        totals.remainingSeconds / 3600;

    totals.percentage = Math.min(

        100,

        totals.approvedSeconds /
            SERVICE_CONFIG.requiredSeconds * 100

    );

    totals.completed =

        totals.approvedSeconds >=
        SERVICE_CONFIG.requiredSeconds;

    return totals;

}

export async function getAttendanceTotals() {

    const records = await getAttendances();

    return calculateAttendanceTotals(records);

}

/* 25. BITÁCORA */

export async function getActivities(options = {}) {

    return readCollection(

        COLLECTIONS.ACTIVITIES,

        {

            orderBy: "fecha",

            direction: "desc",

            ...options

        }

    );

}

export async function createActivity(data) {

    return createDocument(

        COLLECTIONS.ACTIVITIES,

        data

    );

}

export async function updateActivity(id, data) {

    return editDocument(

        COLLECTIONS.ACTIVITIES,

        id,

        data

    );

}

export async function deleteActivity(id) {

    return removeDocument(

        COLLECTIONS.ACTIVITIES,

        id

    );

}

/* 26. CALENDARIO */

export async function getEvents(options = {}) {

    return readCollection(

        COLLECTIONS.EVENTS,

        {

            orderBy: "fecha",

            direction: "asc",

            ...options

        }

    );

}

export async function createEvent(data) {

    return createDocument(

        COLLECTIONS.EVENTS,

        data

    );

}

export async function updateEvent(id, data) {

    return editDocument(

        COLLECTIONS.EVENTS,

        id,

        data

    );

}

export async function deleteEvent(id) {

    return removeDocument(

        COLLECTIONS.EVENTS,

        id

    );

}

/* 27. NOTIFICACIONES */

export async function getNotifications(options = {}) {

    return readCollection(

        COLLECTIONS.NOTIFICATIONS,

        {

            orderBy: "createdAt",

            direction: "desc",

            ...options

        }

    );

}

export async function createNotification(data) {

    return createDocument(

        COLLECTIONS.NOTIFICATIONS,

        {

            ...data,

            leida: false

        }

    );

}

export async function createUniqueNotification(
    id,
    data
) {

    const reference = getDocumentRef(

        COLLECTIONS.NOTIFICATIONS,

        id

    );

    return runTransaction(db, async transaction => {

        const snapshot = await transaction.get(reference);

        if (snapshot.exists()) {

            return false;

        }

        transaction.set(reference, {

            ...sanitizeData(data),

            leida: false,

            createdAt: serverTimestamp(),

            updatedAt: serverTimestamp()

        });

        return true;

    });

}

export async function markNotificationRead(id) {

    return editDocument(

        COLLECTIONS.NOTIFICATIONS,

        id,

        {

            leida: true,

            fechaLectura: Date.now()

        }

    );

}

export async function markAllNotificationsRead() {

    const records = await readCollection(

        COLLECTIONS.NOTIFICATIONS,

        {

            filters: [

                {

                    field: "leida",

                    value: false

                }

            ]

        }

    );

    for (let i = 0; i < records.length; i += 400) {

        const batch = writeBatch(db);

        const chunk = records.slice(i, i + 400);

        for (const record of chunk) {

            batch.update(

                getDocumentRef(
                    COLLECTIONS.NOTIFICATIONS,
                    record.id
                ),

                {

                    leida: true,

                    fechaLectura: Date.now(),

                    updatedAt: serverTimestamp()

                }

            );

        }

        await batch.commit();

    }

    return records.length;

}

export async function deleteNotification(id) {

    return removeDocument(

        COLLECTIONS.NOTIFICATIONS,

        id

    );

}

/* 28. OPERACIONES POR LOTES */

export async function batchSave(name, records = []) {

    validateCollection(name);

    for (let i = 0; i < records.length; i += 400) {

        const batch = writeBatch(db);

        const chunk = records.slice(i, i + 400);

        for (const record of chunk) {

            const reference = record.id

                ? getDocumentRef(name, record.id)

                : doc(getCollectionRef(name));

            const data = { ...record };

            delete data.id;

            if (typeof data.createdAt === "number") {

                data.createdAt = Timestamp.fromMillis(
                    data.createdAt
                );

            }

            batch.set(reference, {

                ...sanitizeData(data),

                updatedAt: serverTimestamp()

            }, { merge: true });

        }

        await batch.commit();

    }

    return records.length;

}

/* 29. EXPORTACIÓN DE DATOS FIRESTORE */

export async function exportDatabase() {

    const result = {};

    for (const name of allowedCollections) {

        result[name] = await readCollection(name);

    }

    return result;

}

/* 30. IMPORTACIÓN DE DATOS FIRESTORE */

export async function importDatabase(data) {

    if (

        !data ||

        typeof data !== "object" ||

        Array.isArray(data)

    ) {

        throw new Error(
            "Los datos del respaldo no son válidos."
        );

    }

    const prepared = [];

    for (const [name, records] of Object.entries(data)) {

        validateCollection(name);

        if (!Array.isArray(records)) {

            throw new Error(
                `Formato inválido en ${name}.`
            );

        }

        const cleanRecords = records.map(record => {

            if (
                !record ||
                typeof record !== "object" ||
                Array.isArray(record)
            ) {

                throw new Error(
                    `Registro inválido en ${name}.`
                );

            }

            validateId(record.id);

            const clean = sanitizeData(record);

            if (name === COLLECTIONS.ATTENDANCES) {

                return validateAttendance(clean);

            }

            if (name === COLLECTIONS.PROFILE) {

                clean.horasRequeridas =
                    SERVICE_CONFIG.requiredHours;

            }

            if (name === COLLECTIONS.SESSIONS) {

                return {

                    id: record.id,

                    ...DEFAULT_SESSION

                };

            }

            return clean;

        });

        prepared.push([name, cleanRecords]);

    }

    let imported = 0;

    for (const [name, records] of prepared) {

        imported += await batchSave(name, records);

    }

    return imported;

}

/* 31. INICIALIZACIÓN DE INDEXEDDB */

export function openLocalDatabase() {

    if (indexedDBPromise) {

        return indexedDBPromise;

    }

    indexedDBPromise = new Promise((resolve, reject) => {

        if (!window.indexedDB) {

            reject(new Error(
                "El navegador no admite almacenamiento local."
            ));

            return;

        }

        const request = indexedDB.open(

            INDEXED_DB.name,

            INDEXED_DB.version

        );

        request.onupgradeneeded = event => {

            const database = event.target.result;

            const storeName = INDEXED_DB.stores.EVIDENCES;

            if (!database.objectStoreNames.contains(storeName)) {

                const store = database.createObjectStore(

                    storeName,

                    { keyPath: "id" }

                );

                store.createIndex(

                    "uid",

                    "uid",

                    { unique: false }

                );

                store.createIndex(

                    "fecha",

                    "fecha",

                    { unique: false }

                );

            }

        };

        request.onsuccess = () => {

            const database = request.result;

            database.onversionchange = () => {

                database.close();

                indexedDBPromise = null;

            };

            resolve(database);

        };

        request.onerror = () => {

            reject(

                request.error ??
                new Error("No se pudo abrir IndexedDB.")

            );

        };

        request.onblocked = () => {

            reject(new Error(
                "Cierra otras pestañas de ServiTime para continuar."
            ));

        };

    }).catch(error => {

        indexedDBPromise = null;

        throw error;

    });

    return indexedDBPromise;

}

/* 32. TRANSACCIONES LOCALES */

async function localTransaction(mode, operation) {

    const database = await openLocalDatabase();

    return new Promise((resolve, reject) => {

        const transaction = database.transaction(

            INDEXED_DB.stores.EVIDENCES,

            mode

        );

        const store = transaction.objectStore(

            INDEXED_DB.stores.EVIDENCES

        );

        let result;

        try {

            const request = operation(store);

            request.onsuccess = () => {

                result = request.result;

            };

        } catch (error) {

            transaction.abort();

            reject(error);

            return;

        }

        transaction.oncomplete = () => {

            resolve(result);

        };

        transaction.onerror = () => {

            reject(

                transaction.error ??
                new Error("Error de almacenamiento local.")

            );

        };

        transaction.onabort = () => {

            reject(

                transaction.error ??
                new Error("Operación local cancelada.")

            );

        };

    });

}

/* 33. GUARDAR EVIDENCIA */

export async function saveEvidence(data) {

    const uid = requireUid();

    const id = data.id ?? crypto.randomUUID();

    validateId(id);

    const existing = await localTransaction(

        "readonly",

        store => store.get(id)

    );

    if (existing && existing.uid !== uid) {

        throw new Error(
            "No puedes modificar esta evidencia."
        );

    }

    const evidence = {

        ...existing,

        ...data,

        id,

        uid,

        createdAt: existing?.createdAt ??
            data.createdAt ??
            Date.now(),

        updatedAt: Date.now()

    };

    if (!(evidence.imagen instanceof Blob)) {

        throw new Error(
            "La evidencia debe contener una imagen válida."
        );

    }

    await localTransaction(

        "readwrite",

        store => store.put(evidence)

    );

    return id;

}

/* 34. CONSULTAR EVIDENCIAS */

export async function getEvidences() {

    const uid = requireUid();

    const records = await localTransaction(

        "readonly",

        store => store.index("uid").getAll(uid)

    );

    return records.sort((a, b) => {

        return String(b.fecha ?? "").localeCompare(

            String(a.fecha ?? "")

        ) || b.createdAt - a.createdAt;

    });

}

export async function getEvidence(id) {

    const uid = requireUid();

    const evidence = await localTransaction(

        "readonly",

        store => store.get(validateId(id))

    );

    if (!evidence || evidence.uid !== uid) {

        return null;

    }

    return evidence;

}

/* 35. ELIMINAR EVIDENCIA */

export async function deleteEvidence(id) {

    const evidence = await getEvidence(id);

    if (!evidence) {

        throw new Error(
            "La evidencia no existe."
        );

    }

    await localTransaction(

        "readwrite",

        store => store.delete(id)

    );

    return true;

}

/* 36. TAMAÑO DEL ALMACENAMIENTO LOCAL */

export async function getEvidenceStorageSize() {

    const records = await getEvidences();

    return records.reduce(

        (total, evidence) => {

            return total + (

                evidence.imagen instanceof Blob

                    ? evidence.imagen.size

                    : 0

            );

        },

        0

    );

}

/* 37. CONVERSIÓN DE IMÁGENES PARA RESPALDOS */

export function blobToDataURL(blob) {

    return new Promise((resolve, reject) => {

        if (!(blob instanceof Blob)) {

            reject(new Error(
                "Archivo de imagen inválido."
            ));

            return;

        }

        const reader = new FileReader();

        reader.onload = () => resolve(reader.result);

        reader.onerror = () => reject(reader.error);

        reader.readAsDataURL(blob);

    });

}

export function dataURLToBlob(dataURL) {

    if (typeof dataURL !== "string") {

        throw new Error(
            "Formato de imagen inválido."
        );

    }

    const match = dataURL.match(

        /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/

    );

    if (!match) {

        throw new Error(
            "Formato de imagen no permitido."
        );

    }

    const binary = atob(match[2]);

    const bytes = new Uint8Array(binary.length);

    for (let i = 0; i < binary.length; i++) {

        bytes[i] = binary.charCodeAt(i);

    }

    return new Blob(

        [bytes],

        { type: match[1] }

    );

}

/* 38. EXPORTAR EVIDENCIAS */

export async function exportEvidences() {

    const records = await getEvidences();

    return Promise.all(

        records.map(async evidence => {

            const data = { ...evidence };

            delete data.uid;

            data.imagen = await blobToDataURL(

                evidence.imagen

            );

            return data;

        })

    );

}

/* 39. IMPORTAR EVIDENCIAS */

export async function importEvidences(records = []) {

    if (!Array.isArray(records)) {

        throw new Error(
            "El respaldo de evidencias no es válido."
        );

    }

    const prepared = records.map(record => {

        validateId(record.id);

        return {

            ...record,

            imagen: dataURLToBlob(record.imagen)

        };

    });

    for (const record of prepared) {

        await saveEvidence(record);

    }

    return prepared.length;

}

/* 40. ESTADO DEL ALMACENAMIENTO */

export async function getStorageInformation() {

    const evidenceBytes = await getEvidenceStorageSize();

    let usage = null;

    let quota = null;

    let persistent = false;

    if (navigator.storage?.estimate) {

        const estimate = await navigator.storage.estimate();

        usage = estimate.usage ?? null;

        quota = estimate.quota ?? null;

    }

    if (navigator.storage?.persisted) {

        persistent = await navigator.storage.persisted();

    }

    return {

        evidenceBytes,

        usage,

        quota,

        persistent

    };

}

/* 41. SOLICITAR ALMACENAMIENTO PERSISTENTE */

export async function requestPersistentStorage() {

    if (!navigator.storage?.persist) {

        return false;

    }

    return navigator.storage.persist();

}

/* 42. LIBERAR OBSERVADORES */

export function disposeDatabase() {

    for (const unsubscribe of activeSubscriptions) {

        unsubscribe();

    }

    activeSubscriptions.clear();

    initializedUid = null;

}

/* FIN DE LA BASE DE DATOS SERVITIME */