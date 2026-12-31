/* ==================================================
   SERVITIME 1.0
   Funciones y herramientas generales
   ================================================== */

/* 01. IMPORTACIONES */

import {
    APP_CONFIG,
    SERVICE_CONFIG,
    EVIDENCE_CONFIG,
    VALIDATION,
    MONTHS
} from "./config.js";

const LOCALE = APP_CONFIG.locale;

const TIME_ZONE = APP_CONFIG.timeZone;

/* 02. SELECTORES DEL DOM */

export function $(selector, parent = document) {

    return parent.querySelector(selector);

}

export function $$(selector, parent = document) {

    return Array.from(

        parent.querySelectorAll(selector)

    );

}

export function byId(id) {

    return document.getElementById(id);

}

export function setText(target, value) {

    const element = typeof target === "string"

        ? byId(target)

        : target;

    if (element) {

        element.textContent = String(value ?? "");

    }

}

export function setHidden(target, hidden = true) {

    const element = typeof target === "string"

        ? byId(target)

        : target;

    if (element) {

        element.hidden = Boolean(hidden);

    }

}

/* 03. SEGURIDAD DE TEXTO */

export function escapeHTML(value = "") {

    const characters = {

        "&": "&amp;",

        "<": "&lt;",

        ">": "&gt;",

        '"': "&quot;",

        "'": "&#39;"

    };

    return String(value).replace(

        /[&<>"']/g,

        character => characters[character]

    );

}

export function cleanText(value, maxLength = 5000) {

    return String(value ?? "")

        .trim()

        .slice(0, maxLength);

}

export function normalizeText(value = "") {

    return String(value)

        .normalize("NFD")

        .replace(/[\u0300-\u036f]/g, "")

        .toLowerCase()

        .trim();

}

export function matchesSearch(value, search) {

    return normalizeText(value).includes(

        normalizeText(search)

    );

}

/* 04. IDENTIFICADORES */

export function generateId() {

    return crypto.randomUUID();

}

/* 05. CONVERSIÓN DE FECHAS */

export function toDate(value = Date.now()) {

    if (value === null || value === "") {

        return null;

    }

    let date;

    if (value instanceof Date) {

        date = new Date(value.getTime());

    } else if (typeof value?.toDate === "function") {

        date = value.toDate();

    } else if (typeof value?.toMillis === "function") {

        date = new Date(value.toMillis());

    } else if (

        typeof value === "string" &&

        /^\d{4}-\d{2}-\d{2}$/.test(value)

    ) {

        if (!isValidDate(value)) {

            return null;

        }

        date = new Date(`${value}T12:00:00Z`);

    } else {

        date = new Date(value);

    }

    return Number.isNaN(date.getTime())

        ? null

        : date;

}

/* 06. FECHA ACTUAL EN MÉXICO */

export function getDateParts(value = Date.now()) {

    const date = toDate(value);

    if (!date) {

        return null;

    }

    const formatter = new Intl.DateTimeFormat(

        "en-CA",

        {

            timeZone: TIME_ZONE,

            year: "numeric",

            month: "2-digit",

            day: "2-digit"

        }

    );

    const parts = formatter.formatToParts(date);

    return Object.fromEntries(

        parts

            .filter(part => part.type !== "literal")

            .map(part => [part.type, part.value])

    );

}

export function dateKey(value = Date.now()) {

    if (

        typeof value === "string" &&

        isValidDate(value)

    ) {

        return value;

    }

    const parts = getDateParts(value);

    if (!parts) {

        return "";

    }

    return `${parts.year}-${parts.month}-${parts.day}`;

}

export function todayKey() {

    return dateKey(Date.now());

}

export function monthKey(value = Date.now()) {

    return dateKey(value).slice(0, 7);

}

/* 07. VALIDACIÓN DE FECHAS */

export function isValidDate(value) {

    if (

        typeof value !== "string" ||

        !/^\d{4}-\d{2}-\d{2}$/.test(value)

    ) {

        return false;

    }

    const date = new Date(`${value}T12:00:00Z`);

    return (

        !Number.isNaN(date.getTime()) &&

        date.toISOString().slice(0, 10) === value

    );

}

export function isValidTime(value) {

    return (

        typeof value === "string" &&

        /^([01]\d|2[0-3]):[0-5]\d$/.test(value)

    );

}

export function isValidDateRange(start, end) {

    return (

        isValidDate(start) &&

        isValidDate(end) &&

        start <= end

    );

}

export function isFutureDate(value) {

    return isValidDate(value) && value > todayKey();

}

/* 08. FORMATO DE FECHAS */

export function formatDate(value, options = {}) {

    const date = toDate(value);

    if (!date) {

        return "Sin definir";

    }

    return new Intl.DateTimeFormat(

        LOCALE,

        {

            timeZone: TIME_ZONE,

            day: "numeric",

            month: "long",

            year: "numeric",

            ...options

        }

    ).format(date);

}

export function formatShortDate(value) {

    return formatDate(value, {

        day: "2-digit",

        month: "2-digit",

        year: "numeric"

    });

}

export function formatLongDate(value = Date.now()) {

    const result = formatDate(value, {

        weekday: "long",

        day: "numeric",

        month: "long",

        year: "numeric"

    });

    return capitalize(result);

}

export function formatMonth(value = Date.now()) {

    const date = toDate(value);

    if (!date) {

        return "Sin definir";

    }

    return capitalize(

        new Intl.DateTimeFormat(LOCALE, {

            timeZone: TIME_ZONE,

            month: "long",

            year: "numeric"

        }).format(date)

    );

}

/* 09. FORMATO DE HORARIOS */

export function formatTime(value, hour12 = true) {

    if (isValidTime(value)) {

        const [hours, minutes] = value

            .split(":")

            .map(Number);

        if (!hour12) {

            return value;

        }

        return `${hours % 12 || 12}:${pad(minutes)} ${
            hours < 12 ? "a. m." : "p. m."
        }`;

    }

    const date = toDate(value);

    if (!date) {

        return "Sin registrar";

    }

    return new Intl.DateTimeFormat(LOCALE, {

        timeZone: TIME_ZONE,

        hour: "2-digit",

        minute: "2-digit",

        hour12

    }).format(date);

}

export function formatDateTime(value) {

    const date = toDate(value);

    if (!date) {

        return "Sin registrar";

    }

    return `${formatShortDate(date)}, ${formatTime(date)}`;

}

export function timeInputValue(value = Date.now()) {

    const date = toDate(value);

    if (!date) {

        return "";

    }

    return new Intl.DateTimeFormat("en-GB", {

        timeZone: TIME_ZONE,

        hour: "2-digit",

        minute: "2-digit",

        hourCycle: "h23"

    }).format(date);

}

/* 10. CONVERTIR FECHA Y HORA A TIMESTAMP */

export function combineDateTime(date, time) {

    if (!isValidDate(date) || !isValidTime(time)) {

        throw new Error(
            "La fecha o el horario no son válidos."
        );

    }

    const [year, month, day] = date.split("-").map(Number);

    const [hours, minutes] = time.split(":").map(Number);

    const target = Date.UTC(

        year,

        month - 1,

        day,

        hours,

        minutes

    );

    let candidate = target;

    const formatter = new Intl.DateTimeFormat("en-GB", {

        timeZone: TIME_ZONE,

        year: "numeric",

        month: "2-digit",

        day: "2-digit",

        hour: "2-digit",

        minute: "2-digit",

        second: "2-digit",

        hourCycle: "h23"

    });

    for (let i = 0; i < 4; i++) {

        const parts = Object.fromEntries(

            formatter

                .formatToParts(new Date(candidate))

                .filter(part => part.type !== "literal")

                .map(part => [

                    part.type,

                    Number(part.value)

                ])

        );

        const actual = Date.UTC(

            parts.year,

            parts.month - 1,

            parts.day,

            parts.hour,

            parts.minute,

            parts.second

        );

        const difference = target - actual;

        if (difference === 0) {

            return candidate;

        }

        candidate += difference;

    }

    throw new Error(
        "No se pudo convertir el horario seleccionado."
    );

}

/* 11. OPERACIONES CON FECHAS */

export function addDays(value, days) {

    const key = dateKey(value);

    if (!key || !Number.isInteger(days)) {

        throw new Error(
            "Fecha o cantidad de días inválida."
        );

    }

    const date = new Date(`${key}T12:00:00Z`);

    date.setUTCDate(

        date.getUTCDate() + days

    );

    return date.toISOString().slice(0, 10);

}

export function differenceInDays(start, end) {

    if (!isValidDate(start) || !isValidDate(end)) {

        return 0;

    }

    const first = Date.parse(`${start}T12:00:00Z`);

    const last = Date.parse(`${end}T12:00:00Z`);

    return Math.round(

        (last - first) / 86400000

    );

}

export function getWeekday(value) {

    const key = dateKey(value);

    if (!key) {

        return null;

    }

    return new Date(

        `${key}T12:00:00Z`

    ).getUTCDay();

}

export function getWeekRange(value = Date.now()) {

    const key = dateKey(value);

    const weekday = getWeekday(key);

    if (weekday === null) {

        throw new Error("Fecha inválida.");

    }

    const offset = (weekday + 6) % 7;

    const start = addDays(key, -offset);

    return {

        start,

        end: addDays(start, 6)

    };

}

export function getMonthRange(value = Date.now()) {

    const key = dateKey(value);

    if (!key) {

        throw new Error("Fecha inválida.");

    }

    const [year, month] = key.split("-").map(Number);

    const lastDay = new Date(

        Date.UTC(year, month, 0)

    ).getUTCDate();

    return {

        start: `${year}-${pad(month)}-01`,

        end: `${year}-${pad(month)}-${pad(lastDay)}`

    };

}

export function getDatesBetween(start, end) {

    if (!isValidDateRange(start, end)) {

        return [];

    }

    const count = differenceInDays(start, end) + 1;

    if (count > 36600) {

        throw new Error(
            "El periodo seleccionado es demasiado amplio."
        );

    }

    return Array.from(

        { length: count },

        (_, index) => addDays(start, index)

    );

}

/* 12. CONSTRUCCIÓN DEL CALENDARIO */

export function getCalendarDays(year, month) {

    if (

        !Number.isInteger(year) ||

        !Number.isInteger(month) ||

        year < 1000 ||

        year > 9998 ||

        month < 0 ||

        month > 11

    ) {

        throw new Error(
            "Mes o año inválido."
        );

    }

    const first = new Date(

        Date.UTC(year, month, 1, 12)

    );

    const offset = (first.getUTCDay() + 6) % 7;

    const start = new Date(first);

    start.setUTCDate(1 - offset);

    const today = todayKey();

    return Array.from({ length: 42 }, (_, index) => {

        const date = new Date(start);

        date.setUTCDate(

            start.getUTCDate() + index

        );

        const key = date.toISOString().slice(0, 10);

        return {

            date: key,

            day: date.getUTCDate(),

            month: date.getUTCMonth(),

            year: date.getUTCFullYear(),

            weekday: date.getUTCDay(),

            currentMonth: date.getUTCMonth() === month,

            today: key === today

        };

    });

}

export function getMonthName(month) {

    return MONTHS[month] ?? "";

}

/* 13. FUNCIONES NUMÉRICAS */

export function pad(value, length = 2) {

    return String(value).padStart(length, "0");

}

export function clamp(value, minimum, maximum) {

    return Math.min(

        maximum,

        Math.max(minimum, value)

    );

}

export function roundNumber(value, decimals = 2) {

    const number = Number(value);

    if (!Number.isFinite(number)) {

        return 0;

    }

    const factor = 10 ** decimals;

    return Math.round(

        (number + Number.EPSILON) * factor

    ) / factor;

}

export function formatNumber(value, decimals = 2) {

    return new Intl.NumberFormat(LOCALE, {

        maximumFractionDigits: decimals

    }).format(Number(value) || 0);

}

export function calculatePercentage(value, total) {

    if (

        !Number.isFinite(Number(value)) ||

        !Number.isFinite(Number(total)) ||

        Number(total) <= 0

    ) {

        return 0;

    }

    return clamp(

        Number(value) / Number(total) * 100,

        0,

        100

    );

}

/* 14. CONVERSIÓN DE DURACIONES */

export function hoursToSeconds(hours) {

    return Math.round(

        Math.max(0, Number(hours) || 0) * 3600

    );

}

export function minutesToSeconds(minutes) {

    return Math.round(

        Math.max(0, Number(minutes) || 0) * 60

    );

}

export function secondsToHours(seconds) {

    return Math.max(0, Number(seconds) || 0) / 3600;

}

export function secondsToMinutes(seconds) {

    return Math.max(0, Number(seconds) || 0) / 60;

}

export function splitDuration(seconds) {

    const total = Math.max(

        0,

        Math.floor(Number(seconds) || 0)

    );

    return {

        hours: Math.floor(total / 3600),

        minutes: Math.floor(total % 3600 / 60),

        seconds: total % 60

    };

}

/* 15. FORMATO DE DURACIONES */

export function formatTimer(seconds = 0) {

    const duration = splitDuration(seconds);

    return [

        pad(duration.hours),

        pad(duration.minutes),

        pad(duration.seconds)

    ].join(":");

}

export function formatDuration(seconds = 0) {

    const duration = splitDuration(seconds);

    const parts = [];

    if (duration.hours > 0) {

        parts.push(`${duration.hours} h`);

    }

    if (duration.minutes > 0) {

        parts.push(`${duration.minutes} min`);

    }

    if (duration.seconds > 0) {

        parts.push(`${duration.seconds} s`);

    }

    return parts.join(" ") || "0 h";

}

export function formatHours(seconds = 0) {

    return `${formatNumber(secondsToHours(seconds))} h`;

}

/* 16. CÁLCULO DE JORNADAS */

export function calculateSessionSeconds(

    entry,

    exit,

    breakSeconds = 0

) {

    if (

        entry === null ||

        entry === undefined ||

        exit === null ||

        exit === undefined

    ) {

        throw new Error(
            "Faltan los horarios de la jornada."
        );

    }

    const start = Number(entry);

    const end = Number(exit);

    const breaks = Number(breakSeconds);

    if (

        !Number.isFinite(start) ||

        !Number.isFinite(end) ||

        !Number.isFinite(breaks) ||

        breaks < 0 ||

        end <= start

    ) {

        throw new Error(
            "Los horarios de la jornada no son válidos."
        );

    }

    const elapsed = Math.floor(

        (end - start) / 1000

    );

    if (breaks >= elapsed) {

        throw new Error(
            "El descanso no puede igualar o superar la jornada."
        );

    }

    const net = Math.floor(elapsed - breaks);

    if (

        net <= 0 ||

        elapsed > SERVICE_CONFIG.maxSessionHours * 3600

    ) {

        throw new Error(
            "La duración de la jornada está fuera del límite permitido."
        );

    }

    return net;

}

export function calculateLiveSession(session, now = Date.now()) {

    if (

        !session ||

        !session.entrada ||

        !["running", "paused"].includes(session.estado)

    ) {

        return 0;

    }

    const elapsed = Math.max(

        0,

        Math.floor((now - session.entrada) / 1000)

    );

    let breaks = Math.max(

        0,

        Number(session.segundosDescanso) || 0

    );

    if (

        session.estado === "paused" &&

        session.inicioDescanso

    ) {

        breaks += Math.max(

            0,

            Math.floor(

                (now - session.inicioDescanso) / 1000

            )

        );

    }

    return Math.max(0, elapsed - breaks);

}

/* 17. ASISTENCIAS MANUALES */

export function calculateManualAttendance({

    fecha,

    horaEntrada,

    horaSalida,

    descansoMinutos = 0,

    fechaSalida = fecha

}) {

    const entry = combineDateTime(

        fecha,

        horaEntrada

    );

    const exit = combineDateTime(

        fechaSalida,

        horaSalida

    );

    const breakMinutes = Number(descansoMinutos);

    if (

        !Number.isFinite(breakMinutes) ||

        breakMinutes < 0

    ) {

        throw new Error(
            "La duración del descanso no es válida."
        );

    }

    const breakSeconds = Math.round(

        breakMinutes * 60

    );

    const seconds = calculateSessionSeconds(

        entry,

        exit,

        breakSeconds

    );

    return {

        fecha,

        fechaSalida,

        entrada: entry,

        salida: exit,

        segundosDescanso: breakSeconds,

        segundos: seconds,

        origen: "manual"

    };

}

/* 18. DETECCIÓN DE HORARIOS SUPERPUESTOS */

export function hasOverlappingAttendance(

    records,

    entry,

    exit,

    excludeId = null

) {

    return records.some(record => {

        if (record.id === excludeId) {

            return false;

        }

        const existingStart = Number(record.entrada);

        const existingEnd = Number(record.salida);

        if (

            !Number.isFinite(existingStart) ||

            !Number.isFinite(existingEnd)

        ) {

            return false;

        }

        return (

            entry < existingEnd &&

            exit > existingStart

        );

    });

}

/* 19. FILTRADO DE REGISTROS */

export function filterByDateRange(

    records,

    start,

    end,

    field = "fecha"

) {

    return records.filter(record => {

        const key = dateKey(record[field]);

        if (!key) {

            return false;

        }

        return (

            (!start || key >= start) &&

            (!end || key <= end)

        );

    });

}

export function filterByMonth(

    records,

    month,

    field = "fecha"

) {

    if (!month) {

        return [...records];

    }

    return records.filter(record => {

        return monthKey(record[field]) === month;

    });

}

export function filterBySearch(records, search, fields) {

    if (!search?.trim()) {

        return [...records];

    }

    return records.filter(record => {

        return fields.some(field =>

            matchesSearch(record[field] ?? "", search)

        );

    });

}

/* 20. AGRUPACIÓN DE REGISTROS */

export function groupBy(records, field) {

    const result = Object.create(null);

    for (const record of records) {

        const key = String(

            typeof field === "function"

                ? field(record)

                : record[field] ?? ""

        );

        if (!result[key]) {

            result[key] = [];

        }

        result[key].push(record);

    }

    return result;

}

export function sumBy(records, field) {

    return records.reduce((total, record) => {

        const value = Number(

            typeof field === "function"

                ? field(record)

                : record[field]

        );

        return total + (

            Number.isFinite(value) ? value : 0

        );

    }, 0);

}

/* 21. PROYECCIÓN DE FINALIZACIÓN */

export function calculateProjection({

    remainingSeconds,

    dailySeconds,

    weekdays,

    startDate = todayKey()

}) {

    const remaining = Number(remainingSeconds);

    const daily = Number(dailySeconds);

    if (!Number.isFinite(remaining)) {

        return null;

    }

    if (remaining <= 0) {

        return {

            date: startDate,

            serviceDays: 0,

            calendarDays: 0

        };

    }

    if (

        !Number.isFinite(daily) ||

        daily <= 0 ||

        daily > 86400 ||

        !isValidDate(startDate) ||

        !Array.isArray(weekdays)

    ) {

        return null;

    }

    const days = new Set(

        weekdays

            .map(Number)

            .filter(day =>

                Number.isInteger(day) &&

                day >= 0 &&

                day <= 6

            )

    );

    if (!days.size) {

        return null;

    }

    const requiredDays = Math.ceil(

        remaining / daily

    );

    let date = startDate;

    let completedDays = 0;

    for (let index = 0; index < 36600; index++) {

        if (days.has(getWeekday(date))) {

            completedDays++;

        }

        if (completedDays >= requiredDays) {

            return {

                date,

                serviceDays: requiredDays,

                calendarDays: differenceInDays(

                    startDate,

                    date

                ) + 1

            };

        }

        date = addDays(date, 1);

    }

    return null;

}

/* 22. VALIDACIÓN DE CAMPOS */

export function validateRequired(value, label = "Campo") {

    if (!String(value ?? "").trim()) {

        throw new Error(

            `${label} es obligatorio.`

        );

    }

    return true;

}

export function validateEmail(value) {

    if (!value) {

        return true;

    }

    return (

        value.length <= VALIDATION.maxEmailLength &&

        /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)

    );

}

export function validatePhone(value) {

    if (!value) {

        return true;

    }

    return (

        value.length <= VALIDATION.maxPhoneLength &&

        /^[+\d\s().-]+$/.test(value) &&

        value.replace(/\D/g, "").length >= 7

    );

}

/* 23. FORMULARIOS */

export function getFormData(form) {

    const element = typeof form === "string"

        ? byId(form)

        : form;

    if (!element) {

        throw new Error("Formulario no encontrado.");

    }

    const result = Object.create(null);

    for (const [key, value] of new FormData(element)) {

        const cleaned = typeof value === "string"

            ? value.trim()

            : value;

        if (Object.hasOwn(result, key)) {

            result[key] = Array.isArray(result[key])

                ? [...result[key], cleaned]

                : [result[key], cleaned];

        } else {

            result[key] = cleaned;

        }

    }

    return result;

}

export function fillForm(form, data = {}) {

    const element = typeof form === "string"

        ? byId(form)

        : form;

    if (!element) {

        return;

    }

    for (const field of element.elements) {

        if (!field.name) {

            continue;

        }

        const value = data[field.name];

        if (value === undefined) {

            continue;

        }

        if (field.type === "checkbox") {

            field.checked = Array.isArray(value)

                ? value.map(String).includes(field.value)

                : Boolean(value);

        } else if (field.type === "radio") {

            field.checked = String(value) === field.value;

        } else if (

            !["file", "submit", "button"].includes(field.type)

        ) {

            field.value = value ?? "";

        }

    }

}

/* 24. FUNCIONES ASÍNCRONAS */

export function sleep(milliseconds = 0) {

    return new Promise(resolve => {

        setTimeout(resolve, milliseconds);

    });

}

export function debounce(callback, delay = 300) {

    let timer;

    const debounced = function (...args) {

        clearTimeout(timer);

        timer = setTimeout(() => {

            callback.apply(this, args);

        }, delay);

    };

    debounced.cancel = () => clearTimeout(timer);

    return debounced;

}

export async function withLoading(button, callback) {

    if (!button) {

        return callback();

    }

    const wasDisabled = button.disabled;

    button.disabled = true;

    button.classList.add("is-loading");

    button.setAttribute("aria-busy", "true");

    try {

        return await callback();

    } finally {

        button.disabled = wasDisabled;

        button.classList.remove("is-loading");

        button.removeAttribute("aria-busy");

    }

}

/* 25. ALMACENAMIENTO DE PREFERENCIAS */

export function getLocalStorage(key, fallback = null) {

    try {

        const value = localStorage.getItem(key);

        return value === null

            ? fallback

            : JSON.parse(value);

    } catch {

        return fallback;

    }

}

export function setLocalStorage(key, value) {

    try {

        localStorage.setItem(

            key,

            JSON.stringify(value)

        );

        return true;

    } catch {

        return false;

    }

}

export function removeLocalStorage(key) {

    try {

        localStorage.removeItem(key);

        return true;

    } catch {

        return false;

    }

}

/* 26. DESCARGA DE ARCHIVOS */

export function downloadFile(

    content,

    filename,

    mimeType = "application/octet-stream"

) {

    const blob = content instanceof Blob

        ? content

        : new Blob([content], { type: mimeType });

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = url;

    link.download = filename;

    document.body.appendChild(link);

    link.click();

    link.remove();

    setTimeout(() => {

        URL.revokeObjectURL(url);

    }, 1000);

}

export function downloadJSON(data, filename) {

    downloadFile(

        JSON.stringify(data, null, 2),

        filename,

        "application/json;charset=utf-8"

    );

}

export async function readJSONFile(file, maxSize) {

    if (!(file instanceof Blob)) {

        throw new Error(
            "Selecciona un archivo válido."
        );

    }

    if (maxSize && file.size > maxSize) {

        throw new Error(
            "El archivo supera el tamaño permitido."
        );

    }

    try {

        return JSON.parse(await file.text());

    } catch {

        throw new Error(
            "El archivo no contiene un JSON válido."
        );

    }

}

/* 27. EXPORTACIÓN CSV SEGURA */

export function escapeCSV(value) {

    let text = String(value ?? "");

    if (

        typeof value === "string" &&

        /^[\s\uFEFF]*[=+\-@]/.test(text)

    ) {

        text = "'" + text;

    }

    return `"${text.replace(/"/g, '""')}"`;

}

export function createCSV(headers, rows, delimiter = ",") {

    const lines = [

        headers.map(escapeCSV).join(delimiter),

        ...rows.map(row =>

            row.map(escapeCSV).join(delimiter)

        )

    ];

    return "\uFEFF" + lines.join("\r\n");

}

export function downloadCSV(headers, rows, filename) {

    downloadFile(

        createCSV(headers, rows),

        filename,

        "text/csv;charset=utf-8"

    );

}

/* 28. VALIDACIÓN DE IMÁGENES */

export function validateImage(file) {

    if (!(file instanceof Blob)) {

        throw new Error(
            "Selecciona una imagen válida."
        );

    }

    if (!EVIDENCE_CONFIG.allowedTypes.includes(file.type)) {

        throw new Error(
            "Solo se permiten imágenes JPG, PNG y WEBP."
        );

    }

    if (file.size > EVIDENCE_CONFIG.maxFileSize) {

        throw new Error(
            "La imagen supera el límite de 10 MB."
        );

    }

    return true;

}

/* 29. COMPRESIÓN DE IMÁGENES */

export async function compressImage(file) {

    validateImage(file);

    const url = URL.createObjectURL(file);

    try {

        const image = new Image();

        image.src = url;

        await image.decode();

        if (!image.naturalWidth || !image.naturalHeight) {

            throw new Error(
                "No se pudo leer la imagen."
            );

        }

        const ratio = Math.min(

            1,

            EVIDENCE_CONFIG.maxWidth / image.naturalWidth,

            EVIDENCE_CONFIG.maxHeight / image.naturalHeight

        );

        const canvas = document.createElement("canvas");

        canvas.width = Math.max(

            1,

            Math.round(image.naturalWidth * ratio)

        );

        canvas.height = Math.max(

            1,

            Math.round(image.naturalHeight * ratio)

        );

        const context = canvas.getContext("2d");

        if (!context) {

            throw new Error(
                "No se pudo procesar la imagen."
            );

        }

        context.fillStyle = "#ffffff";

        context.fillRect(

            0,

            0,

            canvas.width,

            canvas.height

        );

        context.drawImage(

            image,

            0,

            0,

            canvas.width,

            canvas.height

        );

        const blob = await new Promise((resolve, reject) => {

            canvas.toBlob(

                result => {

                    if (result) {

                        resolve(result);

                    } else {

                        reject(new Error(
                            "No se pudo comprimir la imagen."
                        ));

                    }

                },

                EVIDENCE_CONFIG.outputType,

                EVIDENCE_CONFIG.compressionQuality

            );

        });

        return {

            blob,

            width: canvas.width,

            height: canvas.height,

            originalSize: file.size,

            compressedSize: blob.size,

            type: blob.type

        };

    } finally {

        URL.revokeObjectURL(url);

    }

}

/* 30. FORMATO DE ALMACENAMIENTO */

export function formatBytes(bytes = 0) {

    const size = Math.max(0, Number(bytes) || 0);

    if (size === 0) {

        return "0 B";

    }

    const units = ["B", "KB", "MB", "GB", "TB"];

    const index = Math.min(

        units.length - 1,

        Math.floor(Math.log(size) / Math.log(1024))

    );

    return `${formatNumber(

        size / 1024 ** index

    )} ${units[index]}`;

}

/* 31. FUNCIONES DE TEXTO */

export function capitalize(value = "") {

    const text = String(value);

    return text.charAt(0).toUpperCase() + text.slice(1);

}

export function getInitials(name = "") {

    const parts = String(name)

        .trim()

        .split(/\s+/)

        .filter(Boolean);

    return parts

        .slice(0, 2)

        .map(part => part.charAt(0).toUpperCase())

        .join("") || "ST";

}

export function truncateText(value, length = 100) {

    const text = String(value ?? "");

    return text.length > length

        ? text.slice(0, Math.max(0, length - 1)) + "…"

        : text;

}

export function pluralize(number, singular, plural) {

    return Number(number) === 1

        ? singular

        : plural;

}

/* 32. TIEMPO RELATIVO */

export function formatRelativeTime(value) {

    const date = toDate(value);

    if (!date) {

        return "Fecha desconocida";

    }

    const difference = Math.round(

        (date.getTime() - Date.now()) / 1000

    );

    const formatter = new Intl.RelativeTimeFormat(

        LOCALE,

        { numeric: "auto" }

    );

    const absolute = Math.abs(difference);

    if (absolute < 60) {

        return formatter.format(difference, "second");

    }

    if (absolute < 3600) {

        return formatter.format(

            Math.round(difference / 60),

            "minute"

        );

    }

    if (absolute < 86400) {

        return formatter.format(

            Math.round(difference / 3600),

            "hour"

        );

    }

    if (absolute < 604800) {

        return formatter.format(

            Math.round(difference / 86400),

            "day"

        );

    }

    return formatShortDate(date);

}

/* 33. COPIAR TEXTO */

export async function copyText(value) {

    if (!navigator.clipboard?.writeText) {

        throw new Error(
            "El navegador no permite copiar automáticamente."
        );

    }

    await navigator.clipboard.writeText(

        String(value ?? "")

    );

    return true;

}

/* 34. NOMBRES DE ARCHIVOS */

export function safeFilename(value = "ServiTime") {

    return String(value)

        .replace(/[<>:"/\\|?*\u0000-\u001F]/g, "_")

        .replace(/[. ]+$/g, "")

        .trim()

        .slice(0, 150) || "ServiTime";

}

export function datedFilename(prefix, extension) {

    const ext = String(extension).replace(/^\./, "");

    return `${safeFilename(prefix)}_${todayKey()}.${ext}`;

}

/* FIN DE LAS HERRAMIENTAS SERVITIME */