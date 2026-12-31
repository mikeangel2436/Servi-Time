/* ==================================================
   SERVITIME 1.0
   Conexión con Firebase
   ================================================== */

/* 01. IMPORTACIÓN DEL SDK */

import {
    initializeApp,
    getApp,
    getApps
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";

import {
    getAuth,
    signInAnonymously,
    onAuthStateChanged,
    setPersistence,
    browserLocalPersistence
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";

import {
    initializeFirestore,
    persistentLocalCache,
    persistentMultipleTabManager,
    collection,
    collectionGroup,
    doc,
    getDoc,
    getDocs,
    setDoc,
    addDoc,
    updateDoc,
    deleteDoc,
    query,
    where,
    orderBy,
    limit,
    onSnapshot,
    serverTimestamp,
    Timestamp,
    writeBatch,
    runTransaction,
    increment,
    arrayUnion,
    arrayRemove,
    deleteField,
    enableNetwork,
    disableNetwork,
    waitForPendingWrites
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

/* 02. CONFIGURACIÓN DEL PROYECTO */

export const firebaseConfig = Object.freeze({
    apiKey: "AIzaSyBCUS-aKdPOJUMvesZ0JmkG1s7HpaicFLM",
    authDomain: "servitime-d437a.firebaseapp.com",
    projectId: "servitime-d437a",
    storageBucket: "servitime-d437a.firebasestorage.app",
    messagingSenderId: "8399609346",
    appId: "1:8399609346:web:53d941863fb2027863111b"
});

/* 03. INICIALIZACIÓN DE FIREBASE */

export const app = getApps().length
    ? getApp()
    : initializeApp(firebaseConfig);

/* 04. AUTENTICACIÓN */

export const auth = getAuth(app);

let persistencePromise = null;

export function configureAuthPersistence() {

    if (!persistencePromise) {

        persistencePromise = setPersistence(
            auth,
            browserLocalPersistence
        ).catch(error => {

            persistencePromise = null;

            throw error;

        });

    }

    return persistencePromise;

}

/* 05. BASE DE DATOS */

export const db = initializeFirestore(app, {

    localCache: persistentLocalCache({

        tabManager: persistentMultipleTabManager()

    })

});

/* 06. INFORMACIÓN DE CONEXIÓN */

export function isOnline() {

    return navigator.onLine;

}

export function getFirebaseInfo() {

    return {

        projectId: firebaseConfig.projectId,

        appId: firebaseConfig.appId,

        authenticated: Boolean(auth.currentUser),

        uid: auth.currentUser?.uid ?? null,

        anonymous: auth.currentUser?.isAnonymous ?? false,

        online: isOnline()

    };

}

/* 07. CONTROL DE RED */

export async function connectFirestore() {

    await enableNetwork(db);

}

export async function disconnectFirestore() {

    await disableNetwork(db);

}

export async function syncPendingWrites() {

    if (!isOnline()) {

        throw new Error(
            "No hay conexión a Internet para sincronizar."
        );

    }

    await waitForPendingWrites(db);

}

/* 08. OBSERVADOR DE CONEXIÓN */

export function observeConnection(callback) {

    if (typeof callback !== "function") {

        throw new TypeError(
            "El observador requiere una función."
        );

    }

    const handler = () => {

        callback({

            online: navigator.onLine,

            authenticated: Boolean(auth.currentUser),

            uid: auth.currentUser?.uid ?? null

        });

    };

    window.addEventListener("online", handler);

    window.addEventListener("offline", handler);

    const unsubscribeAuth = onAuthStateChanged(
        auth,
        handler
    );

    handler();

    return () => {

        window.removeEventListener("online", handler);

        window.removeEventListener("offline", handler);

        unsubscribeAuth();

    };

}

/* 09. TRADUCCIÓN DE ERRORES */

export function getFirebaseErrorMessage(error) {

    const code = error?.code ?? "";

    const messages = {

        "auth/network-request-failed":
            "No se pudo conectar con Firebase. Revisa tu conexión.",

        "auth/operation-not-allowed":
            "La autenticación anónima no está habilitada.",

        "auth/invalid-api-key":
            "La clave de configuración de Firebase no es válida.",

        "auth/unauthorized-domain":
            "Este dominio no está autorizado en Firebase.",

        "auth/too-many-requests":
            "Demasiados intentos. Espera unos minutos.",

        "auth/user-disabled":
            "El acceso a este usuario fue deshabilitado.",

        "auth/internal-error":
            "Ocurrió un error interno de autenticación.",

        "auth/web-storage-unsupported":
            "El navegador no permite conservar la sesión.",

        "permission-denied":
            "No tienes permisos para acceder a estos datos.",

        "unauthenticated":
            "No se pudo identificar al usuario.",

        "unavailable":
            "El servicio no está disponible temporalmente.",

        "not-found":
            "No se encontró el registro solicitado.",

        "already-exists":
            "El registro ya existe.",

        "resource-exhausted":
            "Se alcanzó un límite de recursos de Firebase.",

        "failed-precondition":
            "No se cumplen los requisitos de esta operación.",

        "invalid-argument":
            "Los datos enviados no son válidos.",

        "deadline-exceeded":
            "La operación tardó demasiado tiempo.",

        "aborted":
            "La operación fue interrumpida. Intenta nuevamente.",

        "cancelled":
            "La operación fue cancelada.",

        "internal":
            "Ocurrió un error interno en la base de datos."

    };

    const normalizedCode = code.replace(
        /^firestore\//,
        ""
    );

    return messages[code]
        ?? messages[normalizedCode]
        ?? error?.message
        ?? "Ocurrió un error inesperado.";

}

/* 10. EXPORTACIÓN DE HERRAMIENTAS */

export {

    /* Autenticación */

    signInAnonymously,
    onAuthStateChanged,

    /* Referencias */

    collection,
    collectionGroup,
    doc,

    /* Lectura */

    getDoc,
    getDocs,

    /* Escritura */

    setDoc,
    addDoc,
    updateDoc,
    deleteDoc,

    /* Consultas */

    query,
    where,
    orderBy,
    limit,

    /* Tiempo real */

    onSnapshot,

    /* Fechas */

    serverTimestamp,
    Timestamp,

    /* Operaciones avanzadas */

    writeBatch,
    runTransaction,
    increment,
    arrayUnion,
    arrayRemove,
    deleteField

};

/* FIN DE LA CONEXIÓN FIREBASE SERVITIME */