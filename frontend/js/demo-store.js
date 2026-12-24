import { cloneDemoData } from "./demo-data.js";
import { normalizeAppData } from "./data-normalize.js";

const STORAGE_KEY = "actelDemoState";

function isValidDemoState(value) {
  return Boolean(
    value
    && typeof value === "object"
    && Array.isArray(value.employees)
    && Array.isArray(value.tasks)
    && Array.isArray(value.statuses)
    && Array.isArray(value.warnings)
    && value.viewConfig
    && typeof value.viewConfig === "object",
  );
}

export function loadDemoData() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return cloneDemoData();

    const parsed = JSON.parse(raw);
    if (!isValidDemoState(parsed)) {
      throw new Error("Estado demo con formato no válido.");
    }

    const normalized = normalizeAppData(parsed);
    // Los estados demo guardados antes de existir mentorId no lo incluyen:
    // se completa con los datos originales para no dejar al mentor sin equipo.
    if (normalized.employees.some((employee) => !employee.mentorId)) {
      const defaults = cloneDemoData();
      const mentorIds = new Map(defaults.employees.map((employee) => [employee.id, employee.mentorId]));
      normalized.employees = normalized.employees.map((employee) => (
        employee.mentorId ? employee : { ...employee, mentorId: mentorIds.get(employee.id) || "" }
      ));
    }
    return normalized;
  } catch {
    clearDemoData();
    return cloneDemoData();
  }
}

export function saveDemoData(data) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Si localStorage está bloqueado o lleno, el modo demo sigue en memoria.
  }
}

export function clearDemoData() {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Nada que limpiar.
  }
}
