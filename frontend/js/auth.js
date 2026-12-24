import { request } from "./api.js";
import { API_PATHS, ROLES, isDemoEnabled } from "./config.js";

const MOCK_DNI = "admin";
const MOCK_PASSWORD = "admin";

export async function authenticate({ dni, password }) {
  // El acceso simulado solo existe en desarrollo y cuando el modo demo está
  // activado. En producción siempre se valida contra la API real.
  if (isDemoEnabled()) {
    await new Promise((resolve) => window.setTimeout(resolve, 250));
    if (
      dni.trim().toLowerCase() !== MOCK_DNI ||
      password !== MOCK_PASSWORD
    ) {
      throw new Error("DNI o contraseña incorrectos.");
    }

    return { role: "admin", employeeId: "emp-1", token: "" };
  }

  const payload = await request(API_PATHS.auth, {
    method: "POST",
    body: { dni: dni.trim(), password },
    includeDemoRole: false,
    includeToken: false,
  });

  const role = String(payload?.role || "").toLowerCase();
  if (!Object.hasOwn(ROLES, role)) {
    throw new Error("La API devolvió un rol no válido.");
  }

  const employeeId = String(payload?.employeeId || "").trim();
  if (!employeeId) {
    throw new Error("La API no devolvió un empleado válido.");
  }

  const token = payload?.token || payload?.accessToken || "";
  if (!token) {
    throw new Error("La API no devolvió un token de sesión.");
  }

  // El mentor necesita un identificador para filtrar sus empleados asignados
  // (mentorId en /employees). Si la API no lo envía, se usa el identificador
  // de la sesión como alternativa; si tampoco coincide, no verá equipo.
  const rawMentorId = payload?.mentorId ?? payload?.mentor?.id ?? payload?.mentor ?? "";
  let mentorId = typeof rawMentorId === "string" || typeof rawMentorId === "number"
    ? String(rawMentorId).trim()
    : "";
  if (role === "mentor" && !mentorId) mentorId = employeeId;

  return {
    role,
    employeeId,
    token,
    mentorId: role === "mentor" ? mentorId : "",
  };
}
