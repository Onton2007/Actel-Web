import { STATUSES, THEMES } from "./config.js";

const DEFAULT_STATUSES = Object.freeze(
  Object.entries(STATUSES).map(([value, label]) => Object.freeze({ value, label })),
);

const DEFAULT_WELCOME_TEXT = "Un buen comienzo se construye paso a paso.";

function text(value, fallback = "") {
  if (value === null || value === undefined) return fallback;
  const result = String(value).trim();
  return result || fallback;
}

function defaultStatuses() {
  return DEFAULT_STATUSES.map((item) => ({ ...item }));
}

export function normalizeStatuses(list) {
  if (!Array.isArray(list)) return defaultStatuses();
  const seen = new Set();
  const normalized = [];
  for (const item of list) {
    const value = typeof item === "string" ? text(item) : text(item?.value);
    if (!value || seen.has(value)) continue;
    const label = typeof item === "string"
      ? text(STATUSES[value], value)
      : text(item?.label, STATUSES[value] || value);
    seen.add(value);
    normalized.push({ value, label });
  }
  return normalized.length ? normalized : defaultStatuses();
}

function normalizeEmployees(list) {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  const normalized = [];
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const id = text(item.id);
    if (!id || seen.has(id)) continue;
    seen.add(id);
    normalized.push({
      id,
      name: text(item.name, "Empleado sin nombre"),
      department: text(item.department, "Sin departamento"),
      mentor: text(item.mentor),
      mentorId: text(item.mentorId),
    });
  }
  return normalized;
}

function normalizeTasks(list, statusValues, fallbackStatus) {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  const normalized = [];
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const id = text(item.id);
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const requestedStatus = text(item.status);
    normalized.push({
      id,
      employeeId: text(item.employeeId),
      group: text(item.group, "General"),
      name: text(item.name, "Actividad sin título"),
      description: text(item.description),
      status: statusValues.has(requestedStatus) ? requestedStatus : fallbackStatus,
      dueDate: text(item.dueDate),
    });
  }
  return normalized;
}

export function normalizeWarning(item) {
  if (!item || typeof item !== "object") return null;
  const id = text(item.id);
  if (!id) return null;
  return {
    id,
    employeeId: text(item.employeeId),
    title: text(item.title, "Aviso"),
    message: text(item.message),
    severity: item.severity === "urgent" ? "urgent" : "info",
    createdBy: text(item.createdBy),
  };
}

function normalizeWarnings(list) {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  const normalized = [];
  for (const item of list) {
    const warning = normalizeWarning(item);
    if (!warning || seen.has(warning.id)) continue;
    seen.add(warning.id);
    normalized.push(warning);
  }
  return normalized;
}

export function normalizeViewConfig(value) {
  const config = value && typeof value === "object" ? value : {};
  const theme = text(config.theme, "green");
  return {
    welcomeText: text(config.welcomeText, DEFAULT_WELCOME_TEXT),
    theme: Object.hasOwn(THEMES, theme) ? theme : "green",
    showWarnings: typeof config.showWarnings === "boolean" ? config.showWarnings : true,
  };
}

export function normalizeAppData(raw = {}) {
  const source = raw && typeof raw === "object" ? raw : {};
  const statuses = normalizeStatuses(source.statuses);
  const statusValues = new Set(statuses.map((item) => item.value));
  const fallbackStatus = statusValues.has("not_started")
    ? "not_started"
    : statuses[0].value;

  return {
    employees: normalizeEmployees(source.employees),
    tasks: normalizeTasks(source.tasks, statusValues, fallbackStatus),
    statuses,
    warnings: normalizeWarnings(source.warnings),
    viewConfig: normalizeViewConfig(source.viewConfig),
  };
}
