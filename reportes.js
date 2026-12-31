/* ==================================================
   SERVITIME 1.0
   Módulo de reportes y documentos
   ================================================== */

/* 01. IMPORTACIONES */

import {
    APP_CONFIG,
    SERVICE_CONFIG,
    REPORT_CONFIG,
    ATTENDANCE_LABELS
} from "./config.js";

import {
    getProfile,
    getInstitution,
    getAttendances,
    getActivities,
    calculateAttendanceTotals
} from "./database.js";

import {
    byId,
    escapeHTML,
    todayKey,
    formatShortDate,
    formatLongDate,
    formatTime,
    formatHours,
    formatDuration,
    formatNumber,
    filterByDateRange,
    isValidDate,
    downloadCSV,
    withLoading
} from "./utils.js";

import {
    showToast,
    icon
} from "./ui.js";

/* 02. ESTADO INTERNO */

const state = {
    initialized: false,
    busy: false,
    report: null,
    initializationPromise: null
};

/* 03. CONTROL DE ERRORES */

function handleError(error) {
    console.error("[ServiTime] Reportes:", error);

    showToast(
        error?.message ||
        "No se pudo generar el reporte.",
        "error"
    );
}

/* 04. UTILIDADES */

function text(value, fallback = "Sin especificar") {
    return escapeHTML(
        String(value ?? "").trim() || fallback
    );
}

function sortRecords(records) {
    return [...records].sort((a, b) =>
        String(a.fecha || "").localeCompare(
            String(b.fecha || "")
        ) ||
        (Number(a.entrada) || 0) -
        (Number(b.entrada) || 0)
    );
}

function getReportForm() {
    return byId("reportForm");
}

function getGenerateButton() {
    return getReportForm()?.querySelector(
        'button[type="submit"]'
    );
}

/* 05. LEER PARÁMETROS */

function readReportForm() {
    const form = getReportForm();

    if (!form) {
        throw new Error(
            "No se encontró el formulario de reportes."
        );
    }

    const data = new FormData(form);

    return {
        tipo: String(data.get("tipo") || "summary"),
        desde: String(data.get("desde") || ""),
        hasta: String(data.get("hasta") || "")
    };
}

/* 06. VALIDAR PERIODO */

function validateReportOptions(options) {
    if (!Object.hasOwn(
        REPORT_CONFIG.types,
        options.tipo
    )) {
        throw new Error("Tipo de reporte inválido.");
    }

    if (
        !isValidDate(options.desde) ||
        !isValidDate(options.hasta)
    ) {
        throw new Error(
            "Selecciona las fechas del periodo."
        );
    }

    if (options.desde > options.hasta) {
        throw new Error(
            "La fecha inicial no puede ser posterior a la final."
        );
    }

    return true;
}

/* 07. ENCABEZADO DEL DOCUMENTO */

function renderReportHeader(report) {
    return `
        <header class="report-header">

            <div class="report-logo">
                ${icon("clock", 38)}
            </div>

            <div class="report-title">

                <h2>CONTROL DE SERVICIO SOCIAL</h2>

                <h3>
                    ${text(
                        REPORT_CONFIG.types[report.tipo]
                    )}
                </h3>

                <p>
                    ${text(report.profile.plantel)}
                </p>

            </div>

        </header>

        <div class="report-info">

            <p>
                <strong>Periodo:</strong>
                ${text(formatShortDate(report.desde))}
                al
                ${text(formatShortDate(report.hasta))}
            </p>

            <p>
                <strong>Fecha de elaboración:</strong>
                ${text(formatLongDate(report.generatedAt))}
            </p>

        </div>
    `;
}

/* 08. DATOS DEL ESTUDIANTE */

function renderStudentInformation(report) {
    const profile = report.profile;

    return `
        <section class="report-section">

            <h3>Datos del prestador de servicio social</h3>

            <div class="report-info">

                <p>
                    <strong>Nombre:</strong>
                    ${text(profile.nombre)}
                </p>

                <p>
                    <strong>Matrícula:</strong>
                    ${text(profile.matricula)}
                </p>

                <p>
                    <strong>Plantel:</strong>
                    ${text(profile.plantel)}
                </p>

                <p>
                    <strong>Especialidad:</strong>
                    ${text(profile.especialidad)}
                </p>

                <p>
                    <strong>Grupo:</strong>
                    ${text(profile.grupo)}
                </p>

                <p>
                    <strong>Semestre:</strong>
                    ${text(profile.semestre)}
                </p>

                <p>
                    <strong>Inicio del servicio:</strong>
                    ${profile.fechaInicio
                        ? text(formatShortDate(
                            profile.fechaInicio
                        ))
                        : "Sin definir"}
                </p>

                <p>
                    <strong>Fecha límite:</strong>
                    ${profile.fechaLimite
                        ? text(formatShortDate(
                            profile.fechaLimite
                        ))
                        : "Sin definir"}
                </p>

            </div>

        </section>
    `;
}

/* 09. DATOS DE LA INSTITUCIÓN */

function renderInstitutionInformation(report) {
    const institution = report.institution;

    return `
        <section class="report-section">

            <h3>Datos de la institución receptora</h3>

            <div class="report-info">

                <p>
                    <strong>Institución:</strong>
                    ${text(institution.nombre)}
                </p>

                <p>
                    <strong>Área:</strong>
                    ${text(institution.area)}
                </p>

                <p>
                    <strong>Programa:</strong>
                    ${text(institution.programa)}
                </p>

                <p>
                    <strong>Domicilio:</strong>
                    ${text(institution.domicilio)}
                </p>

                <p>
                    <strong>Responsable:</strong>
                    ${text(institution.responsable)}
                </p>

                <p>
                    <strong>Cargo:</strong>
                    ${text(institution.cargo)}
                </p>

                <p>
                    <strong>Teléfono:</strong>
                    ${text(institution.telefono)}
                </p>

                <p>
                    <strong>Correo:</strong>
                    ${text(institution.correo)}
                </p>

            </div>

        </section>
    `;
}

/* 10. TABLA DE ASISTENCIAS */

function renderAttendanceTable(records) {
    const rows = records.map((record, index) => `
        <tr>

            <td>${index + 1}</td>

            <td>
                ${text(formatShortDate(record.fecha))}
            </td>

            <td>
                ${record.entrada
                    ? text(formatTime(record.entrada))
                    : "—"}
            </td>

            <td>
                ${record.salida
                    ? text(formatTime(record.salida))
                    : "—"}

                ${record.fechaSalida &&
                  record.fechaSalida !== record.fecha
                    ? `<small>
                        ${text(formatShortDate(
                            record.fechaSalida
                        ))}
                       </small>`
                    : ""}
            </td>

            <td>
                ${text(formatDuration(
                    record.segundosDescanso || 0
                ))}
            </td>

            <td>
                ${text(formatHours(record.segundos))}
            </td>

            <td>
                ${text(
                    ATTENDANCE_LABELS[record.estado],
                    "Sin estado"
                )}
            </td>

            <td>
                ${text(record.actividad, "—")}
            </td>

        </tr>
    `).join("");

    return `
        <section class="report-section">

            <h3>Registro de asistencias</h3>

            <div class="table-wrapper">

                <table class="data-table">

                    <thead>
                        <tr>
                            <th>No.</th>
                            <th>Fecha</th>
                            <th>Entrada</th>
                            <th>Salida</th>
                            <th>Descanso</th>
                            <th>Horas</th>
                            <th>Estado</th>
                            <th>Actividad</th>
                        </tr>
                    </thead>

                    <tbody>

                        ${rows || `
                            <tr>
                                <td colspan="8">
                                    Sin asistencias en el periodo.
                                </td>
                            </tr>
                        `}

                    </tbody>

                </table>

            </div>

        </section>
    `;
}

/* 11. TABLA DE ACTIVIDADES */

function renderActivitiesTable(records) {
    const rows = records.map((record, index) => `
        <tr>

            <td>${index + 1}</td>

            <td>
                ${text(formatShortDate(record.fecha))}
            </td>

            <td>
                ${text(record.titulo)}
            </td>

            <td>
                ${text(record.categoria, "General")}
            </td>

            <td class="pre-wrap">
                ${text(record.descripcion, "—")}
            </td>

            <td class="pre-wrap">
                ${text(record.resultados, "—")}
            </td>

            <td class="pre-wrap">
                ${text(record.observaciones, "—")}
            </td>

        </tr>
    `).join("");

    return `
        <section class="report-section">

            <h3>Bitácora de actividades</h3>

            <div class="table-wrapper">

                <table class="data-table">

                    <thead>
                        <tr>
                            <th>No.</th>
                            <th>Fecha</th>
                            <th>Actividad</th>
                            <th>Categoría</th>
                            <th>Descripción</th>
                            <th>Resultados</th>
                            <th>Observaciones</th>
                        </tr>
                    </thead>

                    <tbody>

                        ${rows || `
                            <tr>
                                <td colspan="7">
                                    Sin actividades en el periodo.
                                </td>
                            </tr>
                        `}

                    </tbody>

                </table>

            </div>

            <p>
                <strong>Total de actividades:</strong>
                ${records.length}
            </p>

        </section>
    `;
}

/* 12. RESUMEN DE HORAS */

function renderHoursSummary(report) {
    const period = report.periodTotals;
    const global = report.globalTotals;

    return `
        <section class="report-section">

            <h3>Resumen de horas del periodo</h3>

            <table class="data-table">

                <tbody>

                    <tr>
                        <td>Horas registradas</td>
                        <td>
                            ${text(formatHours(
                                period.registeredSeconds
                            ))}
                        </td>
                    </tr>

                    <tr>
                        <td>Horas acreditadas</td>
                        <td>
                            ${text(formatHours(
                                period.approvedSeconds
                            ))}
                        </td>
                    </tr>

                    <tr>
                        <td>Horas pendientes</td>
                        <td>
                            ${text(formatHours(
                                period.pendingSeconds
                            ))}
                        </td>
                    </tr>

                    <tr>
                        <td>Horas no acreditadas</td>
                        <td>
                            ${text(formatHours(
                                period.rejectedSeconds
                            ))}
                        </td>
                    </tr>

                    <tr>
                        <td>Total de asistencias</td>
                        <td>${period.attendanceCount}</td>
                    </tr>

                </tbody>

            </table>

            <h3>Avance general del servicio social</h3>

            <table class="data-table">

                <tbody>

                    <tr>
                        <td>Meta obligatoria</td>
                        <td>
                            ${SERVICE_CONFIG.requiredHours} h
                        </td>
                    </tr>

                    <tr>
                        <td>Horas acreditadas acumuladas</td>
                        <td>
                            ${text(formatHours(
                                global.approvedSeconds
                            ))}
                        </td>
                    </tr>

                    <tr>
                        <td>Horas restantes</td>
                        <td>
                            ${text(formatHours(
                                global.remainingSeconds
                            ))}
                        </td>
                    </tr>

                    <tr>
                        <td>Porcentaje de cumplimiento</td>
                        <td>
                            ${formatNumber(
                                global.percentage,
                                2
                            )}%
                        </td>
                    </tr>

                </tbody>

            </table>

            <div class="report-total">

                <strong>
                    Total acreditado en el periodo:
                    ${text(formatHours(
                        period.approvedSeconds
                    ))}
                </strong>

            </div>

        </section>
    `;
}

/* 13. FIRMAS Y SELLO */

function renderSignatures(report) {
    return `
        <section class="report-section">

            <div class="report-signatures signature-grid">

                <div class="signature-box">

                    <div class="signature-line"></div>

                    <strong>
                        ${text(
                            report.profile.nombre,
                            "Nombre del estudiante"
                        )}
                    </strong>

                    <p>Prestador de servicio social</p>

                </div>

                <div class="signature-box">

                    <div class="signature-line"></div>

                    <strong>
                        ${text(
                            report.institution.responsable,
                            "Nombre del responsable"
                        )}
                    </strong>

                    <p>
                        Responsable de la institución
                    </p>

                </div>

                <div class="signature-box">

                    <div class="signature-line"></div>

                    <strong>Vo. Bo.</strong>

                    <p>Responsable del plantel</p>

                </div>

                <div class="stamp-box">

                    <p>Sello de la institución</p>

                </div>

            </div>

        </section>
    `;
}

/* 14. PIE DEL DOCUMENTO */

function renderReportFooter(report) {
    return `
        <footer class="report-footer">

            <p>
                Documento generado mediante
                ${text(APP_CONFIG.name)}
                v${text(APP_CONFIG.version)}.
            </p>

            <p>
                Registro personal sujeto a revisión
                y validación de la institución correspondiente.
            </p>

            <p>
                Folio de control:
                ${text(report.folio)}
            </p>

        </footer>
    `;
}

/* 15. GENERAR FOLIO */

function generateFolio() {
    const date = todayKey().replaceAll("-", "");

    const random = crypto.randomUUID()
        .replaceAll("-", "")
        .slice(0, 12)
        .toUpperCase();

    return `ST-${date}-${random}`;
}

/* 16. CONSTRUIR REPORTE */

export function renderReport() {
    const report = state.report;
    const preview = byId("reportPreview");
    const result = byId("reportResult");

    if (!report || !preview) return;

    const sections = [
        renderReportHeader(report),
        renderStudentInformation(report),
        renderInstitutionInformation(report)
    ];

    if (
        report.tipo === "attendance" ||
        report.tipo === "summary"
    ) {
        sections.push(
            renderAttendanceTable(report.attendances)
        );
    }

    if (
        report.tipo === "activities" ||
        report.tipo === "summary"
    ) {
        sections.push(
            renderActivitiesTable(report.activities)
        );
    }

    if (report.tipo !== "activities") {
        sections.push(renderHoursSummary(report));
    }

    sections.push(
        renderSignatures(report),
        renderReportFooter(report)
    );

    preview.innerHTML = sections.join("");

    if (result) {
        result.hidden = false;
    }
}

/* 17. GENERAR REPORTE */

export async function generateReport(
    options = readReportForm()
) {
    if (state.busy) return null;

    state.busy = true;

    try {
        validateReportOptions(options);

        return await withLoading(
            getGenerateButton(),
            async () => {
                const [
                    profile,
                    institution,
                    attendances,
                    activities
                ] = await Promise.all([
                    getProfile(),
                    getInstitution(),
                    getAttendances(),
                    getActivities()
                ]);

                const periodAttendances = sortRecords(
                    filterByDateRange(
                        attendances,
                        options.desde,
                        options.hasta
                    )
                );

                const periodActivities = sortRecords(
                    filterByDateRange(
                        activities,
                        options.desde,
                        options.hasta
                    )
                );

                state.report = {
                    ...options,

                    folio: generateFolio(),

                    generatedAt: Date.now(),

                    profile: profile ?? {},

                    institution: institution ?? {},

                    attendances: periodAttendances,

                    activities: periodActivities,

                    periodTotals:
                        calculateAttendanceTotals(
                            periodAttendances
                        ),

                    globalTotals:
                        calculateAttendanceTotals(
                            attendances
                        )
                };

                renderReport();

                showToast(
                    "Reporte generado correctamente.",
                    "success"
                );

                byId("reportResult")?.scrollIntoView({
                    behavior: "smooth",
                    block: "start"
                });

                return state.report;
            }
        );

    } catch (error) {
        handleError(error);
        return null;

    } finally {
        state.busy = false;
    }
}

/* 18. NOMBRE DEL ARCHIVO */

function getFilename(suffix = "") {
    const report = state.report;

    if (!report) {
        return REPORT_CONFIG.filenamePrefix;
    }

    return [
        REPORT_CONFIG.filenamePrefix,
        report.tipo,
        report.desde,
        report.hasta,
        suffix
    ].filter(Boolean).join("_");
}

/* 19. PROTECCIÓN DE CSV */

function safeCSVCell(value) {
    if (typeof value !== "string") {
        return value ?? "";
    }

    /*
       Evitar que Excel interprete textos
       ingresados por el usuario como fórmulas.
    */

    if (/^\s*[=+\-@]/.test(value) ||
        /^[\t\r\n]/.test(value)) {
        return "'" + value;
    }

    return value;
}

function exportCSV(headers, rows, filename) {
    downloadCSV(
        headers,
        rows.map(row => row.map(safeCSVCell)),
        filename
    );
}

/* 20. EXPORTAR ASISTENCIAS */

function exportAttendanceCSV(report) {
    const headers = [
        "Fecha",
        "Fecha de salida",
        "Hora de entrada",
        "Hora de salida",
        "Descanso en minutos",
        "Horas registradas",
        "Estado",
        "Actividad",
        "Observaciones",
        "Origen"
    ];

    const rows = report.attendances.map(record => [
        record.fecha || "",
        record.fechaSalida || record.fecha || "",
        record.entrada
            ? formatTime(record.entrada, false)
            : "",
        record.salida
            ? formatTime(record.salida, false)
            : "",
        (Number(record.segundosDescanso || 0) / 60)
            .toFixed(2),
        (Number(record.segundos || 0) / 3600)
            .toFixed(4),
        ATTENDANCE_LABELS[record.estado] || "",
        record.actividad || "",
        record.observaciones || "",
        record.origen || ""
    ]);

    exportCSV(
        headers,
        rows,
        `${getFilename("asistencias")}.csv`
    );
}

/* 21. EXPORTAR ACTIVIDADES */

function exportActivitiesCSV(report) {
    const headers = [
        "Fecha",
        "Título",
        "Categoría",
        "Descripción",
        "Resultados",
        "Observaciones"
    ];

    const rows = report.activities.map(record => [
        record.fecha || "",
        record.titulo || "",
        record.categoria || "",
        record.descripcion || "",
        record.resultados || "",
        record.observaciones || ""
    ]);

    exportCSV(
        headers,
        rows,
        `${getFilename("actividades")}.csv`
    );
}

/* 22. EXPORTAR RESUMEN */

function exportSummaryCSV(report) {
    const period = report.periodTotals;
    const global = report.globalTotals;

    const hours = seconds =>
        (Number(seconds || 0) / 3600).toFixed(4);

    const rows = [
        ["Folio", report.folio],
        ["Nombre", report.profile.nombre || ""],
        ["Matrícula", report.profile.matricula || ""],
        ["Plantel", report.profile.plantel || ""],
        ["Institución", report.institution.nombre || ""],
        ["Periodo desde", report.desde],
        ["Periodo hasta", report.hasta],
        [
            "Horas registradas del periodo",
            hours(period.registeredSeconds)
        ],
        [
            "Horas acreditadas del periodo",
            hours(period.approvedSeconds)
        ],
        [
            "Horas pendientes del periodo",
            hours(period.pendingSeconds)
        ],
        [
            "Horas no acreditadas del periodo",
            hours(period.rejectedSeconds)
        ],
        [
            "Asistencias del periodo",
            period.attendanceCount
        ],
        [
            "Actividades del periodo",
            report.activities.length
        ],
        [
            "Meta obligatoria",
            SERVICE_CONFIG.requiredHours
        ],
        [
            "Horas acreditadas acumuladas",
            hours(global.approvedSeconds)
        ],
        [
            "Horas restantes",
            hours(global.remainingSeconds)
        ],
        [
            "Porcentaje de cumplimiento",
            Number(global.percentage).toFixed(2)
        ]
    ];

    exportCSV(
        ["Concepto", "Valor"],
        rows,
        `${getFilename("resumen")}.csv`
    );
}

/* 23. CONTROL DE EXPORTACIÓN */

export function exportReportCSV() {
    const report = state.report;

    if (!report) {
        showToast(
            "Primero genera un reporte.",
            "warning"
        );

        return;
    }

    try {
        switch (report.tipo) {
            case "attendance":
                exportAttendanceCSV(report);
                break;

            case "activities":
                exportActivitiesCSV(report);
                break;

            case "summary":
                exportSummaryCSV(report);
                break;
        }

        showToast(
            "Se inició la descarga del archivo CSV.",
            "success"
        );

    } catch (error) {
        handleError(error);
    }
}

/* 24. IMPRIMIR O GUARDAR COMO PDF */

export function printReport() {
    if (!state.report) {
        showToast(
            "Primero genera un reporte.",
            "warning"
        );

        return;
    }

    const previousTitle = document.title;

    document.title = getFilename();

    document.body.classList.add("printing-report");

    const restore = () => {
        document.title = previousTitle;

        document.body.classList.remove(
            "printing-report"
        );
    };

    try {
        window.print();
    } catch (error) {
        handleError(error);
    } finally {
        restore();
    }
}

/* 25. CONFIGURAR FORMULARIO */

function configureForm() {
    const form = getReportForm();

    if (!form) return;

    const type = form.elements.namedItem("tipo");
    const start = form.elements.namedItem("desde");
    const end = form.elements.namedItem("hasta");

    if (type) {
        type.value = "summary";
    }

    if (start) {
        start.required = true;
    }

    if (end) {
        end.required = true;

        if (!end.value) {
            end.value = todayKey();
        }
    }

    /*
       No se establece automáticamente
       la fecha inicial del servicio social.
    */

    updateDateConstraints();
}

/* 26. RESTRICCIONES DE FECHAS */

function updateDateConstraints() {
    const form = getReportForm();

    if (!form) return;

    const start = form.elements.namedItem("desde");
    const end = form.elements.namedItem("hasta");

    if (!start || !end) return;

    end.min = start.value || "";
    start.max = end.value || "";
}

/* 27. INVALIDAR REPORTE ANTERIOR */

function handleFormChange() {
    updateDateConstraints();

    state.report = null;

    const result = byId("reportResult");

    if (result) {
        result.hidden = true;
    }
}

/* 28. EVENTOS */

function handleSubmit(event) {
    event.preventDefault();

    generateReport();
}

function bindEvents() {
    const form = getReportForm();

    form?.addEventListener(
        "submit",
        handleSubmit
    );

    form?.addEventListener(
        "change",
        handleFormChange
    );

    byId("reportCSV")?.addEventListener(
        "click",
        exportReportCSV
    );

    byId("reportPrint")?.addEventListener(
        "click",
        printReport
    );
}

function unbindEvents() {
    const form = getReportForm();

    form?.removeEventListener(
        "submit",
        handleSubmit
    );

    form?.removeEventListener(
        "change",
        handleFormChange
    );

    byId("reportCSV")?.removeEventListener(
        "click",
        exportReportCSV
    );

    byId("reportPrint")?.removeEventListener(
        "click",
        printReport
    );
}

/* 29. CONSULTAR REPORTE ACTUAL */

export function getCurrentReport() {
    return state.report
        ? structuredClone(state.report)
        : null;
}

/* 30. LIMPIAR REPORTE */

export function clearReport() {
    state.report = null;

    const preview = byId("reportPreview");
    const result = byId("reportResult");

    if (preview) {
        preview.innerHTML = "";
    }

    if (result) {
        result.hidden = true;
    }
}

/* 31. INICIALIZACIÓN */

export function initializeReports() {
    if (state.initialized) {
        return Promise.resolve(true);
    }

    if (state.initializationPromise) {
        return state.initializationPromise;
    }

    state.initializationPromise = Promise.resolve()
        .then(() => {
            configureForm();

            bindEvents();

            clearReport();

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

/* 32. LIBERAR RECURSOS */

export function disposeReports() {
    unbindEvents();

    clearReport();

    state.initialized = false;
    state.busy = false;
}

/* FIN DEL MÓDULO DE REPORTES SERVITIME */