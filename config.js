/* ==================================================
   SERVITIME 1.0
   Configuración central del sistema
   ================================================== */

/* 01. INFORMACIÓN DE LA APLICACIÓN */

export const APP_CONFIG = Object.freeze({
    name: "ServiTime",
    version: "1.0.0",
    description: "Control personal de servicio social",
    slogan: "Cada hora cuenta, cada servicio transforma.",
    locale: "es-MX",
    timeZone: "America/Mexico_City",
    defaultView: "inicio",
    defaultName: "Miguel"
});

/* 02. SERVICIO SOCIAL */

export const SERVICE_CONFIG = Object.freeze({
    requiredHours: 480,
    requiredMinutes: 28800,
    requiredSeconds: 1728000,
    initialHours: 0,
    initialInstitution: "",
    initialStartDate: "",
    initialEndDate: "",
    maxSessionHours: 24,
    allowManualAttendance: true,
    allowBreaks: true,
    allowAttendanceEditing: true,
    requireAttendanceApproval: true
});

/* 03. COLECCIONES DE FIRESTORE */

export const COLLECTIONS = Object.freeze({
    USERS: "usuarios",
    ATTENDANCES: "asistencias",
    ACTIVITIES: "bitacora",
    EVENTS: "calendario",
    NOTIFICATIONS: "notificaciones",
    SETTINGS: "configuracion",
    SESSIONS: "jornadas",
    PROFILE: "expediente",
    INSTITUTION: "institucion"
});

/* 04. DOCUMENTOS PRINCIPALES */

export const DOCUMENTS = Object.freeze({
    PROFILE: "principal",
    INSTITUTION: "principal",
    SETTINGS: "general",
    ACTIVE_SESSION: "activa"
});

/* 05. ESTADOS DE ASISTENCIA */

export const ATTENDANCE_STATUS = Object.freeze({
    PENDING: "pending",
    APPROVED: "approved",
    REJECTED: "rejected"
});

export const ATTENDANCE_LABELS = Object.freeze({
    pending: "Pendiente",
    approved: "Acreditada",
    rejected: "No acreditada"
});

/* 06. ESTADOS DEL CHECADOR */

export const SESSION_STATUS = Object.freeze({
    IDLE: "idle",
    RUNNING: "running",
    PAUSED: "paused",
    COMPLETED: "completed"
});

export const SESSION_LABELS = Object.freeze({
    idle: "Sin jornada activa",
    running: "Jornada en curso",
    paused: "En descanso",
    completed: "Jornada finalizada"
});

/* 07. TIPOS DE EVENTOS */

export const EVENT_TYPES = Object.freeze({
    SERVICE: "service",
    HOLIDAY: "holiday",
    ABSENCE: "absence",
    MEETING: "meeting",
    DEADLINE: "deadline",
    OTHER: "other"
});

export const EVENT_LABELS = Object.freeze({
    service: "Servicio social",
    holiday: "Día festivo",
    absence: "Inasistencia",
    meeting: "Reunión",
    deadline: "Fecha límite",
    other: "Otro"
});

/* 08. TIPOS DE NOTIFICACIONES */

export const NOTIFICATION_TYPES = Object.freeze({
    INFO: "info",
    SUCCESS: "success",
    WARNING: "warning",
    ERROR: "error",
    REMINDER: "reminder",
    MILESTONE: "milestone"
});

/* 09. MÓDULOS DEL SISTEMA */

export const VIEWS = Object.freeze({
    inicio: "Inicio",
    checador: "Checador",
    asistencias: "Asistencias",
    bitacora: "Bitácora",
    calendario: "Calendario",
    institucion: "Institución",
    expediente: "Mi expediente",
    estadisticas: "Estadísticas",
    reportes: "Reportes",
    evidencias: "Evidencias",
    notificaciones: "Notificaciones",
    configuracion: "Configuración",
    respaldos: "Respaldos"
});

/* 10. EXPEDIENTE INICIAL */

export const DEFAULT_PROFILE = Object.freeze({
    nombre: "Miguel",
    matricula: "",
    grupo: "",
    plantel: "",
    especialidad: "",
    semestre: "",
    fechaInicio: "",
    fechaLimite: "",
    horasRequeridas: 480
});

/* 11. INSTITUCIÓN INICIAL */

export const DEFAULT_INSTITUTION = Object.freeze({
    nombre: "",
    area: "",
    programa: "",
    domicilio: "",
    responsable: "",
    cargo: "",
    telefono: "",
    correo: "",
    observaciones: ""
});

/* 12. CONFIGURACIÓN INICIAL */

export const DEFAULT_SETTINGS = Object.freeze({
    tema: "light",
    horaEntrada: "",
    horaSalida: "",
    dias: Object.freeze([]),
    recordatorios: false
});

/* 13. JORNADA INICIAL */

export const DEFAULT_SESSION = Object.freeze({
    estado: "idle",
    entrada: null,
    salida: null,
    inicioDescanso: null,
    segundosDescanso: 0,
    actividad: ""
});

/* 14. ALMACENAMIENTO LOCAL */

export const STORAGE_KEYS = Object.freeze({
    THEME: "servitime_theme",
    LAST_VIEW: "servitime_last_view",
    LAST_BACKUP: "servitime_last_backup",
    REMINDERS: "servitime_reminders"
});

/* 15. INDEXEDDB */

export const INDEXED_DB = Object.freeze({
    name: "ServiTimeDB",
    version: 1,
    stores: Object.freeze({
        EVIDENCES: "evidencias"
    })
});

/* 16. CONFIGURACIÓN DE EVIDENCIAS */

export const EVIDENCE_CONFIG = Object.freeze({
    allowedTypes: Object.freeze([
        "image/jpeg",
        "image/png",
        "image/webp"
    ]),
    maxFileSize: 10 * 1024 * 1024,
    maxWidth: 1920,
    maxHeight: 1920,
    compressionQuality: 0.82,
    outputType: "image/jpeg"
});

/* 17. RESPALDOS */

export const BACKUP_CONFIG = Object.freeze({
    format: "servitime-backup",
    version: 1,
    extension: ".json",
    mimeType: "application/json",
    filenamePrefix: "ServiTime_Respaldo",
    includeEvidence: true,
    maxImportSize: 100 * 1024 * 1024
});

/* 18. REPORTES */

export const REPORT_CONFIG = Object.freeze({
    filenamePrefix: "ServiTime_Reporte",
    csvDelimiter: ",",
    csvEncoding: "UTF-8",
    paperSize: "A4",
    types: Object.freeze({
        attendance: "Reporte de asistencias",
        activities: "Reporte de actividades",
        summary: "Resumen general"
    })
});

/* 19. INTERFAZ */

export const UI_CONFIG = Object.freeze({
    toastDuration: 4500,
    errorToastDuration: 7000,
    mobileBreakpoint: 900,
    searchDelay: 300,
    attendancePageSize: 15,
    recentActivityLimit: 5,
    timerInterval: 1000,
    reminderInterval: 60000,
    themes: Object.freeze([
        "light",
        "dark",
        "system"
    ])
});

/* 20. METAS DE PROGRESO */

export const MILESTONES = Object.freeze([
    Object.freeze({
        hours: 48,
        percentage: 10,
        title: "Primer avance"
    }),
    Object.freeze({
        hours: 120,
        percentage: 25,
        title: "Un cuarto del camino"
    }),
    Object.freeze({
        hours: 240,
        percentage: 50,
        title: "Mitad del servicio social"
    }),
    Object.freeze({
        hours: 360,
        percentage: 75,
        title: "Recta final"
    }),
    Object.freeze({
        hours: 432,
        percentage: 90,
        title: "Casi lo logras"
    }),
    Object.freeze({
        hours: 480,
        percentage: 100,
        title: "Servicio social completado"
    })
]);

/* 21. VALIDACIONES */

export const VALIDATION = Object.freeze({
    maxNameLength: 200,
    maxTitleLength: 200,
    maxDescriptionLength: 5000,
    maxNotesLength: 5000,
    maxPhoneLength: 30,
    maxEmailLength: 254,
    minAttendanceSeconds: 1,
    maxAttendanceSeconds: 86400
});

/* 22. CONFIGURACIÓN PWA */

export const PWA_CONFIG = Object.freeze({
    enabled: true,
    serviceWorker: "./sw.js",
    manifest: "./manifest.json",
    scope: "./",
    cacheName: "servitime-v1.0.0"
});

/* 23. DÍAS Y MESES */

export const WEEKDAYS = Object.freeze([
    "Domingo",
    "Lunes",
    "Martes",
    "Miércoles",
    "Jueves",
    "Viernes",
    "Sábado"
]);

export const WEEKDAYS_SHORT = Object.freeze([
    "Dom",
    "Lun",
    "Mar",
    "Mié",
    "Jue",
    "Vie",
    "Sáb"
]);

export const MONTHS = Object.freeze([
    "Enero",
    "Febrero",
    "Marzo",
    "Abril",
    "Mayo",
    "Junio",
    "Julio",
    "Agosto",
    "Septiembre",
    "Octubre",
    "Noviembre",
    "Diciembre"
]);

/* FIN DE LA CONFIGURACIÓN SERVITIME */