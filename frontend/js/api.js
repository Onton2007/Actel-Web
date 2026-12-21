import { getApiBase } from "./config.js";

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
  const role = sessionStorage.getItem("actelRole") || "employee";
  const headers = { Accept: "application/json" };

  if (method !== "GET" && includeDemoRole) {
    headers["X-Actel-Role"] = role;
  }
  const token = includeToken ? sessionStorage.getItem("actelToken") : null;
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
      throw new Error("La API tardó demasiado en responder (10 segundos).");
    }
    throw new Error(
      `No se pudo conectar con ${getApiBase()}. Comprueba que Spring Boot está iniciado.`,
      { cause: error },
    );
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
    throw new Error(
      `Error HTTP ${response.status}: ${message || response.statusText}`,
    );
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
