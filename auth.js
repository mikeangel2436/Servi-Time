/* ==================================================
   SERVITIME 1.0
   Sistema de autenticación anónima
   ================================================== */

/* 01. IMPORTACIONES */

import {
    auth,
    signInAnonymously,
    onAuthStateChanged,
    configureAuthPersistence,
    getFirebaseErrorMessage
} from "./firebase.js";

/* 02. ESTADO INTERNO */

let currentUser = null;

let initializationPromise = null;

let unsubscribeAuth = null;

let initialized = false;

const listeners = new Set();

/* 03. NOTIFICACIÓN DE CAMBIOS */

function notifyListeners() {

    const state = getAuthState();

    for (const listener of listeners) {

        try {

            listener(state);

        } catch (error) {

            console.error(
                "[ServiTime] Error en observador de sesión:",
                error
            );

        }

    }

}

/* 04. ACTUALIZACIÓN DEL USUARIO */

function updateCurrentUser(user) {

    currentUser = user ?? null;

    notifyListeners();

}

/* 05. RECUPERACIÓN DE SESIÓN */

async function restoreSession() {

    await configureAuthPersistence();

    await auth.authStateReady();

    return auth.currentUser;

}

/* 06. CREACIÓN DE IDENTIDAD ANÓNIMA */

async function createAnonymousSession() {

    if (auth.currentUser) {

        return auth.currentUser;

    }

    if (!navigator.onLine) {

        const error = new Error(
            "La primera conexión a ServiTime requiere Internet."
        );

        error.code = "servitime/offline-first-login";

        throw error;

    }

    const credential = await signInAnonymously(auth);

    return credential.user;

}

/* 07. INICIALIZACIÓN PRINCIPAL */

export function initializeAuth() {

    if (initialized && auth.currentUser) {

        return Promise.resolve(auth.currentUser);

    }

    if (initializationPromise) {

        return initializationPromise;

    }

    initializationPromise = (async () => {

        try {

            let user = await restoreSession();

            if (!user) {

                user = await createAnonymousSession();

            }

            if (!user?.uid) {

                throw new Error(
                    "No se pudo obtener una identidad válida."
                );

            }

            initialized = true;

            updateCurrentUser(user);

            if (!unsubscribeAuth) {

                unsubscribeAuth = onAuthStateChanged(

                    auth,

                    updatedUser => {

                        if (!updatedUser) {

                            initialized = false;

                        }

                        updateCurrentUser(updatedUser);

                    },

                    error => {

                        console.error(
                            "[ServiTime] Error de autenticación:",
                            getFirebaseErrorMessage(error)
                        );

                    }

                );

            }

            return user;

        } catch (error) {

            initialized = false;

            updateCurrentUser(null);

            console.error(
                "[ServiTime] No se pudo iniciar la sesión:",
                getFirebaseErrorMessage(error)
            );

            throw error;

        } finally {

            initializationPromise = null;

        }

    })();

    return initializationPromise;

}

/* 08. OBTENER USUARIO ACTUAL */

export function getCurrentUser() {

    return auth.currentUser ?? null;

}

/* 09. OBTENER IDENTIFICADOR */

export function getCurrentUid() {

    return getCurrentUser()?.uid ?? null;

}

/* 10. IDENTIFICADOR OBLIGATORIO */

export function requireUid() {

    const uid = getCurrentUid();

    if (!uid) {

        const error = new Error(
            "No existe una sesión activa de ServiTime."
        );

        error.code = "servitime/no-session";

        throw error;

    }

    return uid;

}

/* 11. VERIFICAR AUTENTICACIÓN */

export function isAuthenticated() {

    return Boolean(getCurrentUid());

}

export function isAnonymousUser() {

    return getCurrentUser()?.isAnonymous ?? false;

}

export function isAuthReady() {

    return initialized && isAuthenticated();

}

/* 12. INFORMACIÓN DE LA SESIÓN */

export function getAuthState() {

    const user = getCurrentUser();

    return {

        ready: initialized && Boolean(user),

        authenticated: Boolean(user),

        anonymous: user?.isAnonymous ?? false,

        uid: user?.uid ?? null,

        online: navigator.onLine,

        createdAt: user?.metadata?.creationTime ?? null,

        lastSignInAt:
            user?.metadata?.lastSignInTime ?? null

    };

}

/* 13. OBSERVADORES DE AUTENTICACIÓN */

export function subscribeAuth(listener) {

    if (typeof listener !== "function") {

        throw new TypeError(
            "El observador debe ser una función."
        );

    }

    listeners.add(listener);

    try {

        listener(getAuthState());

    } catch (error) {

        console.error(
            "[ServiTime] Error en observador:",
            error
        );

    }

    return () => {

        listeners.delete(listener);

    };

}

/* 14. ESPERAR SESIÓN DISPONIBLE */

export async function waitForAuth() {

    if (isAuthReady()) {

        return getCurrentUser();

    }

    return initializeAuth();

}

/* 15. OBTENER TOKEN DE IDENTIDAD */

export async function getAuthToken(forceRefresh = false) {

    const user = await waitForAuth();

    return user.getIdToken(forceRefresh);

}

/* 16. REINTENTAR AUTENTICACIÓN */

export async function retryAuthentication() {

    if (initializationPromise) {

        return initializationPromise;

    }

    initialized = false;

    return initializeAuth();

}

/* 17. INFORMACIÓN PARA CONFIGURACIÓN */

export function getSessionDetails() {

    const state = getAuthState();

    return {

        uid: state.uid ?? "No disponible",

        tipo: state.anonymous
            ? "Autenticación anónima"
            : "No identificado",

        estado: state.authenticated
            ? "Sesión activa"
            : "Sin sesión",

        conexion: state.online
            ? "En línea"
            : "Sin conexión",

        persistencia: "Local del navegador",

        fechaCreacion: state.createdAt,

        ultimoAcceso: state.lastSignInAt

    };

}

/* 18. LIBERACIÓN DE OBSERVADORES */

export function disposeAuth() {

    if (unsubscribeAuth) {

        unsubscribeAuth();

        unsubscribeAuth = null;

    }

    listeners.clear();

    initialized = false;

    currentUser = null;

}

/* FIN DEL SISTEMA DE AUTENTICACIÓN SERVITIME */