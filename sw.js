/* ==================================================
   SERVITIME 1.0
   Service Worker - PWA
   ================================================== */

/* 01. CONFIGURACIÓN */

const APP_VERSION = "1.0.0";

const CACHE_PREFIX = "servitime-";

const STATIC_CACHE =
    `${CACHE_PREFIX}static-v${APP_VERSION}`;

const RUNTIME_CACHE =
    `${CACHE_PREFIX}runtime-v${APP_VERSION}`;

const MAX_RUNTIME_ENTRIES = 100;

const BASE_URL = self.registration.scope;

/* 02. RECURSOS PRINCIPALES */

const CORE_FILES = [
    "./index.html",
    "./styles.css",
    "./responsive.css",
    "./app.js",
    "./config.js",
    "./utils.js",
    "./ui.js",
    "./firebase.js",
    "./auth.js",
    "./database.js",
    "./inicio.js",
    "./checador.js",
    "./asistencias.js",
    "./bitacora.js",
    "./calendario.js",
    "./institucion.js",
    "./expediente.js",
    "./estadisticas.js",
    "./reportes.js",
    "./evidencias.js",
    "./notificaciones.js",
    "./configuracion.js",
    "./respaldos.js",
    "./manifest.json"
];

/* 03. RECURSOS GRÁFICOS */

const OPTIONAL_FILES = [
    "./logo.png",
    "./logo-dark.png",
    "./favicon.png",
    "./icon-192.png",
    "./icon-512.png"
];

/* 04. SDK DE FIREBASE */

const FIREBASE_VERSION = "11.10.0";

const FIREBASE_CDN =
    `https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}/`;

const FIREBASE_FILES = [
    `${FIREBASE_CDN}firebase-app.js`,
    `${FIREBASE_CDN}firebase-auth.js`,
    `${FIREBASE_CDN}firebase-firestore.js`
];

/* 05. URL DE RECURSOS */

function resolveURL(path) {
    return new URL(path, BASE_URL).href;
}

/* 06. INSTALACIÓN */

self.addEventListener("install", event => {
    event.waitUntil(
        (async () => {
            console.info(
                "[ServiTime SW] Instalando:",
                APP_VERSION
            );

            const cache = await caches.open(
                STATIC_CACHE
            );

            /*
               Los archivos principales son necesarios
               para instalar correctamente esta versión.
            */

            await cache.addAll(
                CORE_FILES.map(resolveURL)
            );

            /*
               Los recursos opcionales no impiden
               la instalación si todavía no existen.
            */

            await Promise.allSettled(
                [
                    ...OPTIONAL_FILES.map(resolveURL),
                    ...FIREBASE_FILES
                ].map(url => cache.add(url))
            );

            console.info(
                "[ServiTime SW] Instalación completada."
            );
        })()
    );
});

/* 07. ACTIVACIÓN */

self.addEventListener("activate", event => {
    event.waitUntil(
        (async () => {
            const keys = await caches.keys();

            const validCaches = [
                STATIC_CACHE,
                RUNTIME_CACHE
            ];

            await Promise.all(
                keys
                    .filter(key =>
                        key.startsWith(CACHE_PREFIX) &&
                        !validCaches.includes(key)
                    )
                    .map(key => caches.delete(key))
            );

            await self.clients.claim();

            console.info(
                "[ServiTime SW] Activado:",
                APP_VERSION
            );
        })()
    );
});

/* 08. VALIDAR RESPUESTAS */

function isCacheable(response) {
    return Boolean(
        response &&
        response.ok &&
        ["basic", "cors", "default"].includes(
            response.type
        )
    );
}

/* 09. IDENTIFICAR RECURSOS LOCALES */

function isLocalResource(url) {
    return (
        url.origin === self.location.origin &&
        url.href.startsWith(BASE_URL)
    );
}

/* 10. IDENTIFICAR SDK DE FIREBASE */

function isFirebaseSDK(url) {
    return (
        url.origin === "https://www.gstatic.com" &&
        url.pathname.startsWith(
            `/firebasejs/${FIREBASE_VERSION}/`
        ) &&
        url.pathname.endsWith(".js")
    );
}

/* 11. PROTEGER SOLICITUDES PRIVADAS */

function isPrivateRequest(request, url) {
    const protectedHosts = [
        "firestore.googleapis.com",
        "identitytoolkit.googleapis.com",
        "securetoken.googleapis.com",
        "firebaseinstallations.googleapis.com",
        "firebasestorage.googleapis.com"
    ];

    return (
        request.headers.has("Authorization") ||
        protectedHosts.includes(url.hostname) ||
        url.hostname.endsWith(".firebaseapp.com") ||
        url.hostname.endsWith(".firebaseio.com") ||
        url.hostname.endsWith(".firebasestorage.app")
    );
}

/* 12. LIMITAR CACHÉ DINÁMICA */

async function trimCache(
    cacheName,
    maxEntries
) {
    const cache = await caches.open(
        cacheName
    );

    const keys = await cache.keys();

    const excess =
        keys.length - maxEntries;

    if (excess <= 0) return;

    await Promise.all(
        keys
            .slice(0, excess)
            .map(key => cache.delete(key))
    );
}

/* 13. GUARDAR RESPUESTA */

async function saveResponse(
    cacheName,
    request,
    response
) {
    if (!isCacheable(response)) {
        return;
    }

    try {
        const cache = await caches.open(
            cacheName
        );

        await cache.put(
            request,
            response
        );

        if (cacheName === RUNTIME_CACHE) {
            await trimCache(
                RUNTIME_CACHE,
                MAX_RUNTIME_ENTRIES
            );
        }

    } catch (error) {
        console.warn(
            "[ServiTime SW] Error de caché:",
            error
        );
    }
}

/* 14. CONSULTAR CACHÉ */

async function findCachedResponse(request) {
    const staticCache = await caches.open(
        STATIC_CACHE
    );

    const runtimeCache = await caches.open(
        RUNTIME_CACHE
    );

    return (
        await staticCache.match(request) ||
        await runtimeCache.match(request) ||
        null
    );
}

/* 15. ESTRATEGIA CACHE FIRST */

async function cacheFirst(request) {
    const cached = await findCachedResponse(
        request
    );

    if (cached) {
        return cached;
    }

    const response = await fetch(request);

    if (isCacheable(response)) {
        await saveResponse(
            RUNTIME_CACHE,
            request,
            response.clone()
        );
    }

    return response;
}

/* 16. ESTRATEGIA NETWORK FIRST */

async function networkFirst(request) {
    try {
        const response = await fetch(
            request,
            {
                cache: "no-cache"
            }
        );

        if (isCacheable(response)) {
            await saveResponse(
                STATIC_CACHE,
                request,
                response.clone()
            );

            return response;
        }

        if (response.status >= 500) {
            const cached =
                await findCachedResponse(request);

            if (cached) return cached;
        }

        return response;

    } catch (error) {
        const cached =
            await findCachedResponse(request);

        if (cached) {
            return cached;
        }

        throw error;
    }
}

/* 17. NAVEGACIÓN SIN INTERNET */

async function handleNavigation(request) {
    try {
        const response = await fetch(
            request,
            {
                cache: "no-cache"
            }
        );

        if (response.ok) {
            return response;
        }

        if (response.status < 500) {
            return response;
        }

    } catch (error) {
        console.info(
            "[ServiTime SW] Navegación sin conexión."
        );
    }

    const cached = await findCachedResponse(
        resolveURL("./index.html")
    );

    if (cached) {
        return cached;
    }

    return new Response(
        `<!DOCTYPE html>
        <html lang="es-MX">
        <head>
            <meta charset="UTF-8">
            <meta name="viewport"
                content="width=device-width,initial-scale=1">
            <title>ServiTime sin conexión</title>
            <style>
                body {
                    margin: 0;
                    min-height: 100vh;
                    display: grid;
                    place-items: center;
                    background: #f1f5f9;
                    color: #0f172a;
                    font-family: system-ui, sans-serif;
                }

                main {
                    max-width: 420px;
                    padding: 32px;
                    text-align: center;
                }

                h1 {
                    color: #064e3b;
                }

                button {
                    padding: 12px 24px;
                    border: 0;
                    border-radius: 10px;
                    background: #064e3b;
                    color: white;
                    font-size: 16px;
                    cursor: pointer;
                }
            </style>
        </head>
        <body>
            <main>
                <h1>ServiTime</h1>

                <h2>Sin conexión a Internet</h2>

                <p>
                    Conéctate a Internet para cargar
                    los recursos necesarios.
                </p>

                <button onclick="location.reload()">
                    Reintentar
                </button>
            </main>
        </body>
        </html>`,
        {
            status: 503,
            headers: {
                "Content-Type":
                    "text/html; charset=UTF-8"
            }
        }
    );
}

/* 18. INTERCEPTAR SOLICITUDES */

self.addEventListener("fetch", event => {
    const request = event.request;

    if (request.method !== "GET") {
        return;
    }

    const url = new URL(request.url);

    if (!["http:", "https:"].includes(
        url.protocol
    )) {
        return;
    }

    /*
       Firebase administra sus propios datos.
       No guardar respuestas de autenticación
       ni consultas privadas en Cache Storage.
    */

    if (isPrivateRequest(request, url)) {
        return;
    }

    if (isFirebaseSDK(url)) {
        event.respondWith(
            cacheFirst(request)
        );

        return;
    }

    if (!isLocalResource(url)) {
        return;
    }

    if (request.mode === "navigate") {
        event.respondWith(
            handleNavigation(request)
        );

        return;
    }

    const pathname = url.pathname.toLowerCase();

    /*
       JavaScript, CSS y manifiesto:
       consultar primero la versión disponible
       en el servidor.
    */

    if (
        pathname.endsWith(".js") ||
        pathname.endsWith(".css") ||
        pathname.endsWith(".json") ||
        pathname.endsWith(".html")
    ) {
        event.respondWith(
            networkFirst(request)
        );

        return;
    }

    /*
       Imágenes e iconos:
       aprovechar primero la caché local.
    */

    if (
        request.destination === "image" ||
        request.destination === "font" ||
        /\.(png|jpg|jpeg|webp|svg|ico|woff2?)$/
            .test(pathname)
    ) {
        event.respondWith(
            cacheFirst(request)
        );
    }
});

/* 19. MENSAJES DE LA APLICACIÓN */

self.addEventListener("message", event => {
    const data = event.data;

    if (!data || typeof data !== "object") {
        return;
    }

    switch (data.type) {
        case "SKIP_WAITING":

            event.waitUntil(
                self.skipWaiting()
            );

            break;

        case "GET_VERSION":

            event.source?.postMessage({
                type: "SERVITIME_VERSION",
                version: APP_VERSION
            });

            break;

        case "CLEAR_RUNTIME_CACHE":

            event.waitUntil(
                (async () => {
                    await caches.delete(
                        RUNTIME_CACHE
                    );

                    event.source?.postMessage({
                        type: "RUNTIME_CACHE_CLEARED",
                        success: true
                    });
                })()
            );

            break;
    }
});

/* FIN DEL SERVICE WORKER SERVITIME */