import { ROLES } from "./config.js";

const KEYS = Object.freeze({
  role: "actelRole",
  employeeId: "actelEmployeeId",
  token: "actelToken",
  mentorId: "actelMentorId",
});

function readSessionValue(key) {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeSessionValue(key, value) {
  try {
    sessionStorage.setItem(key, value);
  } catch {
    // Si sessionStorage no está disponible, la sesión no puede mantenerse.
  }
}

function removeSessionValue(key) {
  try {
    sessionStorage.removeItem(key);
  } catch {
    // Nada que limpiar.
  }
}

export function getSession() {
  const role = readSessionValue(KEYS.role);
  return {
    role: role && Object.hasOwn(ROLES, role) ? role : null,
    employeeId: readSessionValue(KEYS.employeeId) || null,
    token: readSessionValue(KEYS.token) || "",
    mentorId: readSessionValue(KEYS.mentorId) || null,
  };
}

export function saveSession({ role, employeeId, token = "", mentorId = "" }) {
  if (!Object.hasOwn(ROLES, role)) {
    throw new Error("El rol de la sesión no es válido.");
  }
  if (!employeeId) {
    throw new Error("La sesión no incluye un empleado válido.");
  }
  const normalizedMentorId = String(mentorId ?? "").trim();
  writeSessionValue(KEYS.role, role);
  writeSessionValue(KEYS.employeeId, employeeId);
  if (token) {
    writeSessionValue(KEYS.token, token);
  } else {
    removeSessionValue(KEYS.token);
  }
  if (role === "mentor" && normalizedMentorId) {
    writeSessionValue(KEYS.mentorId, normalizedMentorId);
  } else {
    removeSessionValue(KEYS.mentorId);
  }
}

export function clearSession() {
  Object.values(KEYS).forEach((key) => removeSessionValue(key));
}

export function isAuthenticated() {
  const session = getSession();
  return Boolean(session.role && session.employeeId);
}

// La protección de rutas en el navegador mejora la experiencia, pero no
// sustituye la autorización del servidor: la API debe validar el token y el rol.
export function requireSession() {
  if (isAuthenticated()) return true;
  window.location.replace(new URL("index.html", window.location.href));
  return false;
}

export function redirectIfAuthenticated() {
  if (!isAuthenticated()) return false;
  window.location.replace(new URL("dashboard.html", window.location.href));
  return true;
}
