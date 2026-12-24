import { getApiBase, isDemoEnabled } from "./config.js";
import { clearSession, getSession } from "./session.js";

const REQUEST_TIMEOUT_MS = 10000;

export async function request(
  path,
  {
    method = "GET",
    body,
    includeDemoRole = true,
    includeToken = true,
  } = {},
) {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(
    () => controller.abort(),
    REQUEST_TIMEOUT_MS,
  );
  const session = getSession();
  const headers = { Accept: "application/json" };

  // La cabecera de rol solo existe en el modo demo de desarrollo. En
  // producción la identidad y el rol se deducen del token en el servidor.
  if (method !== "GET" && includeDemoRole && isDemoEnabled()) {
    headers["X-Actel-Role"] = session.role || "employee";
  }
  const token = includeToken ? session.token : "";
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";

  let response;
  try {
    response = await fetch(`${getApiBase()}${path}`, {
      method,
      headers,
      signal: controller.signal,
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
  } catch (error) {
    if (error.name === "AbortError") {
      const timeoutError = new Error(
        "La API tardó demasiado en responder (10 segundos).",
      );
      timeoutError.status = 0;
      throw timeoutError;
    }
    const connectionError = new Error(
      `No se pudo conectar con ${getApiBase()}. Comprueba que el servidor API está iniciado.`,
      { cause: error },
    );
    connectionError.status = 0;
    throw connectionError;
  } finally {
    window.clearTimeout(timeoutId);
  }

  const text = response.status === 204 ? "" : await response.text();
  let payload = null;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = text;
    }
  }

  if (!response.ok) {
    const message =
      payload && typeof payload === "object"
        ? payload.message || payload.detail
        : null;
    const requestError = new Error(
      `Error HTTP ${response.status}: ${message || response.statusText}`,
    );
    requestError.status = response.status;

    // Un 401 invalida la sesión local y devuelve al login. Un 403 se muestra
    // como error de permisos sin borrar la sesión.
    if (response.status === 401) {
      const hadSession = Boolean(session.role);
      clearSession();
      const isLoginPage = /\/index\.html$/.test(window.location.pathname)
        || window.location.pathname.endsWith("/");
      if (hadSession && !isLoginPage) {
        window.location.replace(new URL("index.html", window.location.href));
      }
    }
    throw requestError;
  }
  return payload;
}

export async function getCollection(path) {
  const payload = await request(path);
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.content)) return payload.content;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.items)) return payload.items;
  return [];
}
