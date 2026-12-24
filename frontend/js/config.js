export const API_BASE_DEFAULT = "http://localhost:8080/api";

const STORAGE_KEYS = Object.freeze({
  apiBase: "actelApiBaseUrl",
  demoMode: "actelDemoEnabled",
});

export const API_PATHS = Object.freeze({
  auth: "/auth/login",
  employees: "/employees",
  tasks: "/tasks",
  statuses: "/statuses",
  warnings: "/warnings",
  viewConfig: "/view-config",
});

export const ROLES = Object.freeze({
  employee: "Empleado",
  mentor: "Mentor",
  admin: "Administrador",
});

export const STATUSES = Object.freeze({
  not_started: "No realizado",
  in_progress: "En curso",
  needs_review: "Requiere verificación",
  verified: "Verificado",
});

export const THEMES = Object.freeze({
  red: "Rojo (acentos)",
  green: "Verde (corporativo)",
  teal: "Turquesa",
});

function readStorage(key) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key, value) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // El navegador puede bloquear localStorage en modo privado.
  }
}

function runtimeConfig() {
  return window.ACTEL_CONFIG && typeof window.ACTEL_CONFIG === "object"
    ? window.ACTEL_CONFIG
    : {};
}

function detectEnvironment() {
  const override = String(runtimeConfig().environment || "").toLowerCase();
  if (override === "development" || override === "production") {
    return override;
  }
  const host = window.location.hostname;
  return ["localhost", "127.0.0.1", "::1", ""].includes(host)
    ? "development"
    : "production";
}

// Configuración de arranque. Se puede sobrescribir desde el HTML con
// window.ACTEL_CONFIG = { environment, apiBaseUrl } antes de cargar los módulos.
// En producción el modo demo queda siempre deshabilitado. En desarrollo está
// disponible pero desactivado por defecto: solo se activa desde Configuración.
export const APP_CONFIG = Object.freeze({
  environment: detectEnvironment(),
  apiBaseUrl: runtimeConfig().apiBaseUrl || API_BASE_DEFAULT,
});

export function isDemoAvailable() {
  return APP_CONFIG.environment === "development";
}

export function isDemoEnabled() {
  if (!isDemoAvailable()) return false;
  // El modo demo solo se activa desde el panel de Configuración (que es quien
  // escribe esta clave). No hay valor por defecto activo ni flag de arranque.
  return readStorage(STORAGE_KEYS.demoMode) === "true";
}

export function setDemoEnabled(value) {
  if (!isDemoAvailable()) return false;
  writeStorage(STORAGE_KEYS.demoMode, value ? "true" : "false");
  return Boolean(value);
}

export function getApiBase() {
  return (
    readStorage(STORAGE_KEYS.apiBase) ||
    runtimeConfig().apiBaseUrl ||
    window.ACTEL_API_BASE ||
    API_BASE_DEFAULT
  ).replace(/\/+$/, "");
}

export function setApiBase(value) {
  writeStorage(STORAGE_KEYS.apiBase, value.replace(/\/+$/, ""));
}
