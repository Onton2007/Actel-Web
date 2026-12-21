export const API_BASE_DEFAULT = "http://localhost:8080/api";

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
  red: "ActelGrup (rojo)",
  green: "Verde",
  teal: "Turquesa",
});

export function getApiBase() {
  return (
    localStorage.getItem("actelApiBaseUrl") ||
    window.ACTEL_API_BASE ||
    API_BASE_DEFAULT
  ).replace(/\/+$/, "");
}

export function setApiBase(value) {
  localStorage.setItem("actelApiBaseUrl", value.replace(/\/+$/, ""));
}
