/* ==================================================
   SERVITIME 1.0
   Módulo de evidencias fotográficas
   ================================================== */

/* 01. IMPORTACIONES */

import {
    EVIDENCE_CONFIG,
    VALIDATION,
    UI_CONFIG
} from "./config.js";

import {
    saveEvidence,
    getEvidences,
    deleteEvidence,
    getEvidenceStorageSize,
    requestPersistentStorage
} from "./database.js";

import {
    byId,
    escapeHTML,
    cleanText,
    todayKey,
    isValidDate,
    formatShortDate,
    formatBytes,
    filterByMonth,
    filterBySearch,
    validateImage,
    compressImage,
    generateId,
    downloadFile,
    safeFilename,
    debounce,
    withLoading
} from "./utils.js";

import {
    icon,
    openModal,
    closeModal,
    confirmDelete,
    showToast,
    renderEmptyState,
    renderLoadingState,
    actionButton
} from "./ui.js";

/* 02. ESTADO INTERNO */

const state = {
    initialized: false,
    records: [],
    search: "",
    month: "",
    busy: false,
    objectURLs: new Set(),
    initializationPromise: null
};

/* 03. CONTROL DE ERRORES */

function handleError(error) {
    console.error(
        "[ServiTime] Error en evidencias:",
        error
    );

    showToast(
        error?.message ||
        "No se pudo completar la operación.",
        "error"
    );
}

/* 04. ADMINISTRAR URL TEMPORALES */

function createImageURL(blob) {
    if (!(blob instanceof Blob)) {
        return "";
    }

    const url = URL.createObjectURL(blob);

    state.objectURLs.add(url);

    return url;
}

function releaseImageURLs() {
    for (const url of state.objectURLs) {
        URL.revokeObjectURL(url);
    }

    state.objectURLs.clear();
}

/* 05. FILTRAR EVIDENCIAS */

export function getFilteredEvidences() {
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
            "fecha",
            "nombreArchivo"
        ]
    );

    return records.sort((a, b) =>
        String(b.fecha || "").localeCompare(
            String(a.fecha || "")
        ) ||
        (Number(b.createdAt) || 0) -
        (Number(a.createdAt) || 0)
    );
}

/* 06. TARJETA DE EVIDENCIA */

function renderEvidenceCard(record) {
    const url = createImageURL(record.imagen);

    return `
        <article class="evidence-card">

            ${url ? `
                <img
                    class="evidence-image"
                    src="${escapeHTML(url)}"
                    alt="${escapeHTML(
                        record.titulo || "Evidencia"
                    )}"
                    loading="lazy"
                >
            ` : `
                <div class="evidence-image">
                    ${icon("image", 40)}
                </div>
            `}

            <div class="evidence-body">

                <strong>
                    ${escapeHTML(
                        record.titulo || "Evidencia"
                    )}
                </strong>

                <p class="evidence-date">
                    ${icon("calendar", 15)}

                    ${escapeHTML(
                        formatShortDate(record.fecha)
                    )}
                </p>

                <p class="text-muted pre-wrap">
                    ${escapeHTML(
                        record.descripcion || ""
                    )}
                </p>

                <small class="text-muted">

                    ${formatBytes(
                        record.imagen?.size || 0
                    )}

                    ${record.ancho && record.alto
                        ? ` · ${Number(record.ancho)}
                           × ${Number(record.alto)} px`
                        : ""}

                </small>

                <div class="evidence-actions">

                    ${actionButton({
                        action: "view",
                        id: record.id,
                        iconName: "eye",
                        label: "Ver evidencia"
                    })}

                    ${actionButton({
                        action: "edit",
                        id: record.id,
                        iconName: "edit",
                        label: "Editar evidencia"
                    })}

                    ${actionButton({
                        action: "download",
                        id: record.id,
                        iconName: "download",
                        label: "Descargar fotografía"
                    })}

                    ${actionButton({
                        action: "delete",
                        id: record.id,
                        iconName: "trash",
                        label: "Eliminar evidencia",
                        danger: true
                    })}

                </div>

            </div>

        </article>
    `;
}

/* 07. RENDERIZAR GALERÍA */

export function renderEvidences() {
    const gallery = byId("evidenceGallery");

    if (!gallery) return;

    releaseImageURLs();

    const records = getFilteredEvidences();

    if (!records.length) {
        renderEmptyState(gallery, {
            iconName: "image",

            title: "Sin evidencias fotográficas",

            description: state.records.length
                ? "No hay fotografías para estos filtros."
                : "Agrega fotografías de tus actividades de servicio social.",

            actionLabel: "Agregar evidencia",

            actionId: "evidenceEmptyAdd"
        });

        byId("evidenceEmptyAdd")?.addEventListener(
            "click",
            () => openEvidenceForm()
        );

        return;
    }

    gallery.innerHTML = records
        .map(renderEvidenceCard)
        .join("");
}

/* 08. FORMULARIO DE EVIDENCIA */

function evidenceFormHTML(record) {
    return `
        <form id="evidenceForm" class="form-grid">

            <div class="field full-width">

                <label for="evidenceTitle">
                    Título de la evidencia
                </label>

                <input
                    type="text"
                    id="evidenceTitle"
                    maxlength="${VALIDATION.maxTitleLength}"
                    placeholder="Ej. Actividad de apoyo administrativo"
                    required
                >

            </div>

            <div class="field full-width">

                <label for="evidenceDate">
                    Fecha de la actividad
                </label>

                <input
                    type="date"
                    id="evidenceDate"
                    max="${todayKey()}"
                    required
                >

            </div>

            <div class="field full-width">

                <label for="evidenceDescription">
                    Descripción
                </label>

                <textarea
                    id="evidenceDescription"
                    rows="4"
                    maxlength="${VALIDATION.maxDescriptionLength}"
                    placeholder="Describe la actividad realizada..."
                ></textarea>

            </div>

            <div class="field full-width">

                <label>Fotografía</label>

                <div
                    class="upload-area"
                    id="evidenceDropArea"
                >

                    ${icon("camera", 38)}

                    <strong>
                        ${record
                            ? "Reemplazar fotografía"
                            : "Seleccionar fotografía"}
                    </strong>

                    <p class="text-muted">
                        Arrastra una imagen o selecciona
                        un archivo de tu dispositivo.
                    </p>

                    <input
                        type="file"
                        id="evidenceFile"
                        accept="image/jpeg,image/png,image/webp"
                        hidden
                    >

                    <button
                        type="button"
                        class="btn btn-secondary"
                        id="evidenceChooseFile"
                    >
                        ${icon("upload", 18)}
                        Seleccionar archivo
                    </button>

                    <small class="text-muted">
                        JPG, PNG o WEBP.
                        Máximo
                        ${formatBytes(
                            EVIDENCE_CONFIG.maxFileSize
                        )}.
                    </small>

                </div>

            </div>

            <div
                class="field full-width"
                id="evidencePreviewContainer"
                hidden
            >

                <img
                    id="evidenceImagePreview"
                    class="image-preview"
                    alt="Vista previa de la evidencia"
                >

                <p
                    class="text-muted"
                    id="evidenceImageInformation"
                ></p>

            </div>

            <div class="alert alert-info full-width">

                ${icon("info", 20)}

                <span>
                    Las fotografías se almacenan en este
                    navegador. Genera respaldos periódicamente
                    para evitar perderlas.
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
                    id="evidenceSave"
                >
                    ${icon("check", 18)}
                    Guardar evidencia
                </button>

            </div>

        </form>
    `;
}

/* 09. ABRIR FORMULARIO */

export function openEvidenceForm(
    record = null,
    initialDate = todayKey()
) {
    if (state.busy) return;

    let selectedImage = null;
    let previewURL = null;
    let processing = false;
    let closed = false;
    let selectionVersion = 0;

    function releasePreview() {
        if (previewURL) {
            URL.revokeObjectURL(previewURL);
            previewURL = null;
        }
    }

    function showPreview(blob, information) {
        if (closed) return;

        releasePreview();

        previewURL = URL.createObjectURL(blob);

        const image = byId("evidenceImagePreview");
        const container = byId(
            "evidencePreviewContainer"
        );

        if (image) {
            image.src = previewURL;
        }

        if (container) {
            container.hidden = false;
        }

        const details = byId(
            "evidenceImageInformation"
        );

        if (details) {
            details.textContent = information;
        }
    }

    async function processFile(file) {
        if (!file || state.busy || closed) return;

        const version = ++selectionVersion;

        const saveButton = byId("evidenceSave");

        processing = true;

        if (saveButton) {
            saveButton.disabled = true;
        }

        try {
            const validation = validateImage(file);

            if (validation === false ||
                validation?.valid === false) {
                throw new Error(
                    validation?.message ||
                    "El archivo no es una imagen válida."
                );
            }

            const compressed = await compressImage(file);

            if (
                closed ||
                version !== selectionVersion
            ) {
                return;
            }

            selectedImage = {
                ...compressed,
                filename: file.name
            };

            showPreview(
                compressed.blob,

                `Original: ${formatBytes(
                    compressed.originalSize
                )} · Optimizada: ${formatBytes(
                    compressed.compressedSize
                )}`
            );

        } catch (error) {
            if (
                !closed &&
                version === selectionVersion
            ) {
                handleError(error);
            }

        } finally {
            if (version === selectionVersion) {
                processing = false;

                if (saveButton && !closed) {
                    saveButton.disabled = false;
                }
            }
        }
    }

    openModal({
        title: record
            ? "Editar evidencia"
            : "Nueva evidencia fotográfica",

        body: evidenceFormHTML(record),

        large: true,

        onOpen: () => {
            byId("evidenceTitle").value =
                record?.titulo || "";

            byId("evidenceDate").value =
                record?.fecha || initialDate;

            byId("evidenceDescription").value =
                record?.descripcion || "";

            if (record?.imagen instanceof Blob) {
                showPreview(
                    record.imagen,
                    formatBytes(record.imagen.size)
                );
            }

            const input = byId("evidenceFile");
            const area = byId("evidenceDropArea");

            byId("evidenceChooseFile")
                ?.addEventListener("click", () => {
                    input.click();
                });

            input.addEventListener(
                "change",
                () => processFile(input.files[0])
            );

            area.addEventListener(
                "dragover",
                event => {
                    event.preventDefault();
                    area.classList.add("dragover");
                }
            );

            area.addEventListener(
                "dragleave",
                () => {
                    area.classList.remove("dragover");
                }
            );

            area.addEventListener(
                "drop",
                event => {
                    event.preventDefault();

                    area.classList.remove("dragover");

                    processFile(
                        event.dataTransfer.files[0]
                    );
                }
            );

            byId("evidenceForm").addEventListener(
                "submit",
                async event => {
                    event.preventDefault();

                    if (processing || state.busy) {
                        return;
                    }

                    await saveEvidenceForm(
                        record,
                        selectedImage
                    );
                }
            );
        },

        onClose: () => {
            closed = true;
            selectionVersion++;
            releasePreview();
        }
    });
}

/* 10. GUARDAR EVIDENCIA */

async function saveEvidenceForm(
    record,
    selectedImage
) {
    if (state.busy) return;

    const form = byId("evidenceForm");

    if (!form?.reportValidity()) return;

    state.busy = true;

    try {
        await withLoading(
            byId("evidenceSave"),
            async () => {
                const titulo = cleanText(
                    byId("evidenceTitle").value,
                    VALIDATION.maxTitleLength
                );

                const fecha =
                    byId("evidenceDate").value;

                const descripcion = cleanText(
                    byId("evidenceDescription").value,
                    VALIDATION.maxDescriptionLength
                );

                if (!titulo) {
                    throw new Error(
                        "Escribe un título."
                    );
                }

                if (
                    !isValidDate(fecha) ||
                    fecha > todayKey()
                ) {
                    throw new Error(
                        "Selecciona una fecha válida."
                    );
                }

                const imagen =
                    selectedImage?.blob ||
                    record?.imagen;

                if (!(imagen instanceof Blob)) {
                    throw new Error(
                        "Selecciona una fotografía."
                    );
                }

                const data = {
                    id: record?.id || generateId(),

                    titulo,
                    fecha,
                    descripcion,
                    imagen,

                    nombreArchivo:
                        selectedImage?.filename ||
                        record?.nombreArchivo ||
                        "evidencia.jpg",

                    tipo: imagen.type,

                    ancho:
                        selectedImage?.width ||
                        record?.ancho ||
                        0,

                    alto:
                        selectedImage?.height ||
                        record?.alto ||
                        0,

                    tamanoOriginal:
                        selectedImage?.originalSize ||
                        record?.tamanoOriginal ||
                        imagen.size,

                    tamanoComprimido: imagen.size,

                    createdAt:
                        record?.createdAt ||
                        Date.now(),

                    updatedAt: Date.now()
                };

                await saveEvidence(data);

                closeModal();

                await refreshEvidences();

                showToast(
                    record
                        ? "Evidencia actualizada."
                        : "Evidencia guardada correctamente.",
                    "success"
                );

                /*
                   Solicitar almacenamiento persistente.
                   El navegador decide si lo concede.
                */

                requestPersistentStorage()
                    .catch(() => {});
            }
        );

    } catch (error) {
        handleError(error);

    } finally {
        state.busy = false;
    }
}

/* 11. VER FOTOGRAFÍA */

export function viewEvidence(record) {
    if (!record?.imagen) return;

    const url = URL.createObjectURL(record.imagen);

    openModal({
        title: record.titulo || "Evidencia",

        large: true,

        body: `
            <img
                class="image-preview"
                src="${escapeHTML(url)}"
                alt="${escapeHTML(record.titulo || "")}"
            >

            <div class="detail-list mt-3">

                <div>
                    <span>Fecha</span>

                    <strong>
                        ${escapeHTML(
                            formatShortDate(record.fecha)
                        )}
                    </strong>
                </div>

                <div>
                    <span>Tamaño</span>

                    <strong>
                        ${formatBytes(record.imagen.size)}
                    </strong>
                </div>

            </div>

            <div class="divider"></div>

            <h3>Descripción</h3>

            <p class="pre-wrap">
                ${escapeHTML(
                    record.descripcion ||
                    "Sin descripción."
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
                id="evidenceDetailDownload"
            >
                ${icon("download", 18)}
                Descargar
            </button>
        `,

        onOpen: () => {
            byId("evidenceDetailDownload")
                ?.addEventListener(
                    "click",
                    () => downloadEvidence(record)
                );
        },

        onClose: () => {
            URL.revokeObjectURL(url);
        }
    });
}

/* 12. DESCARGAR FOTOGRAFÍA */

export function downloadEvidence(record) {
    if (!(record?.imagen instanceof Blob)) {
        return;
    }

    try {
        const extensions = {
            "image/jpeg": "jpg",
            "image/png": "png",
            "image/webp": "webp"
        };

        const extension =
            extensions[record.imagen.type] ||
            "jpg";

        const filename = safeFilename(
            `ServiTime_${record.fecha}_${record.titulo}`
        );

        downloadFile(
            record.imagen,
            `${filename}.${extension}`,
            record.imagen.type
        );

        showToast(
            "Se inició la descarga de la fotografía.",
            "success"
        );

    } catch (error) {
        handleError(error);
    }
}

/* 13. ELIMINAR EVIDENCIA */

export async function removeEvidence(record) {
    if (!record || state.busy) return;

    state.busy = true;

    try {
        const accepted = await confirmDelete(
            `Se eliminará la evidencia "${record.titulo}".`
        );

        if (!accepted) return;

        await deleteEvidence(record.id);

        await refreshEvidences();

        showToast(
            "Evidencia eliminada correctamente.",
            "success"
        );

    } catch (error) {
        handleError(error);

    } finally {
        state.busy = false;
    }
}

/* 14. ACCIONES DE LA GALERÍA */

function handleGalleryClick(event) {
    const button = event.target.closest(
        "[data-action][data-id]"
    );

    if (!button || state.busy) return;

    const record = state.records.find(
        item => item.id === button.dataset.id
    );

    if (!record) return;

    switch (button.dataset.action) {
        case "view":
            viewEvidence(record);
            break;

        case "edit":
            openEvidenceForm(record);
            break;

        case "download":
            downloadEvidence(record);
            break;

        case "delete":
            removeEvidence(record);
            break;
    }
}

/* 15. BUSCADOR Y FILTROS */

const handleSearch = debounce(event => {
    state.search = event.target.value;

    renderEvidences();

}, UI_CONFIG.searchDelay);

function handleMonth(event) {
    state.month = event.target.value;

    renderEvidences();
}

export function clearEvidenceFilters() {
    state.search = "";
    state.month = "";

    const search = byId("evidenceSearch");
    const month = byId("evidenceMonth");

    if (search) search.value = "";
    if (month) month.value = "";

    renderEvidences();
}

/* 16. INFORMACIÓN DE ALMACENAMIENTO */

export async function getEvidenceSummary() {
    const bytes = await getEvidenceStorageSize();

    return {
        count: state.records.length,
        bytes,
        formattedSize: formatBytes(bytes),
        storage: "IndexedDB",
        local: true
    };
}

/* 17. EVENTOS */

function handleAdd() {
    openEvidenceForm();
}

function handleVisibility() {
    if (!document.hidden && state.initialized) {
        refreshEvidences().catch(handleError);
    }
}

const bindings = [
    ["evidenceAdd", "click", handleAdd],
    ["evidenceSearch", "input", handleSearch],
    ["evidenceMonth", "change", handleMonth],
    ["evidenceGallery", "click", handleGalleryClick]
];

function bindEvents() {
    for (const [id, event, handler] of bindings) {
        byId(id)?.addEventListener(
            event,
            handler
        );
    }

    document.addEventListener(
        "visibilitychange",
        handleVisibility
    );
}

function unbindEvents() {
    for (const [id, event, handler] of bindings) {
        byId(id)?.removeEventListener(
            event,
            handler
        );
    }

    document.removeEventListener(
        "visibilitychange",
        handleVisibility
    );

    handleSearch.cancel?.();
}

/* 18. ACTUALIZAR GALERÍA */

export async function refreshEvidences() {
    state.records = await getEvidences();

    renderEvidences();

    return getEvidenceRecords();
}

/* 19. CONSULTAR REGISTROS */

export function getEvidenceRecords() {
    return state.records.map(record => ({
        ...record
    }));
}

/* 20. INICIALIZACIÓN */

export function initializeEvidences() {
    if (state.initialized) {
        return refreshEvidences()
            .then(() => true);
    }

    if (state.initializationPromise) {
        return state.initializationPromise;
    }

    state.initializationPromise = (async () => {
        try {
            renderLoadingState(
                "evidenceGallery",
                "Cargando fotografías..."
            );

            await refreshEvidences();

            bindEvents();

            state.initialized = true;

            return true;

        } catch (error) {
            unbindEvents();

            releaseImageURLs();

            state.initialized = false;

            throw error;

        } finally {
            state.initializationPromise = null;
        }
    })();

    return state.initializationPromise;
}

/* 21. LIBERAR RECURSOS */

export function disposeEvidences() {
    unbindEvents();

    releaseImageURLs();

    state.initialized = false;
    state.busy = false;
    state.records = [];
    state.search = "";
    state.month = "";
}

/* FIN DEL MÓDULO DE EVIDENCIAS SERVITIME */