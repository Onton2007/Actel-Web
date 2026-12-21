import { request } from "./api.js";
import { API_PATHS, ROLES } from "./config.js";

// Acceso temporal solo para desarrollo. Cambia a false al habilitar el login en Spring Boot.
const USE_MOCK_AUTH = true;
const MOCK_DNI = "admin";
const MOCK_PASSWORD = "admin";

export async function authenticate({ dni, password }) {
  if (USE_MOCK_AUTH) {
    await new Promise((resolve) => window.setTimeout(resolve, 250));
    if (
      dni.trim().toLowerCase() !== MOCK_DNI ||
      password !== MOCK_PASSWORD
    ) {
      throw new Error("DNI o contraseña incorrectos.");
    }

    return { role: "admin", employeeId: "emp-1" };
  }

  // Al conectar Spring Boot, deja USE_MOCK_AUTH en false. Este POST envía
  // DNI y contraseña a POST /api/auth/login sin la cabecera de rol de demostración.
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

  return {
    role,
    employeeId: payload.employeeId || "emp-1",
    token: payload.token || payload.accessToken || "",
  };
}
