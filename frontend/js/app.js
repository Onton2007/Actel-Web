import { getCollection, request } from "./api.js";
import {
  API_PATHS,
  ROLES,
  STATUSES,
  THEMES,
  getApiBase,
  setApiBase,
} from "./config.js";
import { cloneDemoData } from "./demo-data.js";

const root = document.querySelector("#app-content");
const roleSelect = document.querySelector("#role-select");
const apiStatus = document.querySelector("#api-status");
const notice = document.querySelector("#notice");
const view = document.body.dataset.view || "dashboard";

const state = {
  role: sessionStorage.getItem("actelRole") || "employee",
  employeeId: sessionStorage.getItem("actelEmployeeId") || "emp-1",
  data: cloneDemoData(),
  demoMode: false,
};

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);
}

function employeeName(id) {
  return state.data.employees.find((employee) => employee.id === id)?.name || "Empleado";
}

function employeeTasks(id) {
  return state.data.tasks.filter((task) => task.employeeId === id);
}

function currentEmployee() {
  return state.data.employees.find((employee) => employee.id === state.employeeId)
    || state.data.employees[0];
}

function taskProgress(id) {
  const tasks = employeeTasks(id);
  return tasks.length
    ? Math.round((tasks.filter((task) => task.status === "verified").length / tasks.length) * 100)
    : 0;
}

function dateLabel(value) {
  if (!value) return "Sin fecha";
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.valueOf())
    ? escapeHtml(value)
    : new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short" }).format(date);
}

function statusBadge(status) {
  const label = state.data.statuses.find((item) => item.value === status)?.label
    || STATUSES[status]
    || "No realizado";
  return `<span class="status-badge status-${escapeHtml(status)}">${escapeHtml(label)}</span>`;
}

function taskCard(task, { admin = false, owner = false } = {}) {
  const statusControl = admin
    ? `<label class="sr-only" for="task-${escapeHtml(task.id)}">Estado de ${escapeHtml(task.name)}</label>
       <select id="task-${escapeHtml(task.id)}" data-action="task-status" data-id="${escapeHtml(task.id)}">
         ${state.data.statuses.map(({ value, label }) => `<option value="${escapeHtml(value)}" ${value === task.status ? "selected" : ""}>${escapeHtml(label)}</option>`).join("")}
       </select>`
    : statusBadge(task.status);
  return `<article class="task-card">
    <div class="task-card-top"><span class="eyebrow">${escapeHtml(task.group)}</span>${statusControl}</div>
    <h3>${escapeHtml(task.name)}</h3>
    <p>${escapeHtml(task.description)}</p>
    <footer>${owner ? `<strong>${escapeHtml(employeeName(task.employeeId))}</strong>` : ""}<span>Fecha límite: ${dateLabel(task.dueDate)}</span></footer>
  </article>`;
}

function warningCard(warning, manageable = false) {
  return `<article class="warning-card severity-${escapeHtml(warning.severity)}">
    <div><span class="eyebrow">${warning.severity === "urgent" ? "Necesita atención" : "Aviso"}</span>
      <h3>${escapeHtml(warning.title)}</h3><p>${escapeHtml(warning.message)}</p>
      ${manageable ? `<small>Para: ${escapeHtml(employeeName(warning.employeeId))}</small>` : ""}
    </div>
    ${manageable ? `<button class="secondary-button" type="button" data-action="delete-warning" data-id="${escapeHtml(warning.id)}">Eliminar</button>` : ""}
  </article>`;
}

function stat(label, value, note) {
  return `<article class="stat-card"><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong><small>${escapeHtml(note)}</small></article>`;
}

function employeeDashboard() {
  const employee = currentEmployee();
  if (!employee) return emptyState("No hay empleados disponibles.");
  const tasks = employeeTasks(employee.id);
  const next = tasks.find((task) => task.status !== "verified");
  const warnings = state.data.viewConfig.showWarnings
    ? state.data.warnings.filter((warning) => warning.employeeId === employee.id)
    : [];
  const done = tasks.filter((task) => task.status === "verified").length;
  const underReview = tasks.filter((task) => task.status === "needs_review").length;

  return `<section class="welcome-card">
    <div><span class="eyebrow">Tu incorporación</span><h1>¡Hola, ${escapeHtml(employee.name.split(" ")[0])}!</h1>
      <p>${escapeHtml(state.data.viewConfig.welcomeText)}</p></div>
    <div class="progress-ring" style="--progress:${taskProgress(employee.id)}%"><strong>${taskProgress(employee.id)}%</strong><small>completado</small></div>
  </section>
  <section class="stats-grid">${stat("Actividades", tasks.length, "En tu itinerario")}${stat("Verificadas", done, "Buen trabajo")}${stat("En revisión", underReview, underReview ? "Pendiente de mentor" : "Todo al día")}</section>
  ${state.data.viewConfig.showWarnings ? `<section class="content-section"><div class="section-heading"><div><span class="eyebrow">Importante</span><h2>Avisos para ti</h2></div></div>
    ${warnings.length ? `<div class="warning-list">${warnings.map((item) => warningCard(item)).join("")}</div>` : emptyState("No tienes avisos pendientes.")}</section>` : ""}
  <section class="content-section"><div class="section-heading"><div><span class="eyebrow">Tu siguiente paso</span><h2>${next ? "Sigue avanzando" : "Itinerario completado"}</h2></div></div>
    ${next ? `<article class="next-step"><span>Siguiente tarea</span><div><h3>${escapeHtml(next.name)}</h3><p>${escapeHtml(next.description)}</p></div>${statusBadge(next.status)}</article>` : emptyState("Has completado todas las actividades asignadas.")}</section>
  <section class="content-section"><div class="section-heading"><div><span class="eyebrow">Tu itinerario</span><h2>Actividades asignadas</h2></div><a class="text-link" href="activities.html">Ver todas</a></div>
    <div class="task-grid">${tasks.length ? tasks.map((task) => taskCard(task)).join("") : emptyState("Todavía no tienes actividades asignadas.")}</div></section>`;
}

function mentorDashboard() {
  const employees = state.data.employees;
  const needsHelp = state.data.tasks.filter((task) => task.status === "needs_review");
  return `<section class="page-intro"><div><span class="eyebrow">Área de mentoría</span><h1>Seguimiento del equipo</h1><p>Detecta avances y ofrece ayuda donde se necesita.</p></div>
    <span class="pill">${employees.length} personas asignadas</span></section>
  <section class="stats-grid">${stat("Personas", employees.length, "En seguimiento")}${stat("Necesitan ayuda", needsHelp.length, "Pendientes de revisión")}${stat("Actividades", state.data.tasks.length, "En total")}</section>
  <section class="content-section"><div class="section-heading"><div><span class="eyebrow">Equipo</span><h2>Progreso individual</h2></div></div>
    <div class="employee-grid">${employees.map((employee) => {
      const blocked = employeeTasks(employee.id).filter((task) => task.status === "needs_review").length;
      const progress = taskProgress(employee.id);
      return `<article class="employee-card ${blocked ? "needs-help" : ""}"><span class="employee-avatar" aria-hidden="true">${escapeHtml(employee.name.split(/\s+/).map((part) => part[0]).slice(0, 2).join(""))}</span>
        <div><h3>${escapeHtml(employee.name)}</h3><p>${escapeHtml(employee.department)}</p></div><strong>${progress}%</strong>
        <span>${blocked ? `${blocked} tareas necesitan revisión` : `Mentor: ${escapeHtml(employee.mentor || "Sin asignar")}`}</span><div class="progress-track"><span style="width:${progress}%"></span></div></article>`;
    }).join("") || emptyState("No hay empleados asignados.")}</div></section>
  <section class="content-section"><div class="section-heading"><div><span class="eyebrow">Equipo</span><h2>Actividades que requieren revisión</h2></div></div>
    <div class="task-grid">${needsHelp.map((task) => taskCard(task, { owner: true })).join("") || emptyState("No hay tareas bloqueadas.")}</div></section>
  <section class="content-section"><div class="section-heading"><div><span class="eyebrow">Comunicación</span><h2>Publicar un aviso</h2></div></div>
    ${warningForm(employees)}<div class="warning-list">${state.data.warnings.map((item) => warningCard(item, true)).join("") || emptyState("Todavía no hay avisos.")}</div></section>`;
}

function adminDashboard() {
  return `<section class="page-intro"><div><span class="eyebrow">Administración</span><h1>Panel de control</h1><p>Actualiza estados y personaliza la interfaz.</p></div><span class="pill">Permisos limitados</span></section>
    <section class="content-section"><div class="section-heading"><div><span class="eyebrow">Seguimiento</span><h2>Estados de actividades</h2><p>La administración solo puede cambiar el estado.</p></div></div>
      <div class="task-grid">${state.data.tasks.map((task) => taskCard(task, { admin: true, owner: true })).join("") || emptyState("No hay actividades.")}</div></section>
    <section class="content-section"><div class="section-heading"><div><span class="eyebrow">Experiencia</span><h2>Personalización visual</h2></div></div>${settingsForm()}</section>
    <p class="security-note">El selector de rol y los datos de esta instalación son de demostración. En producción, la autorización debe basarse en una identidad autenticada en el servidor.</p>`;
}

function warningForm(employees) {
  return `<form class="form-card" id="warning-form">
    <label for="warning-employee">Empleado</label><select id="warning-employee" name="employeeId" required>${employees.map((item) => `<option value="${escapeHtml(item.id)}">${escapeHtml(item.name)}</option>`).join("")}</select>
    <label for="warning-title">Título</label><input id="warning-title" name="title" maxlength="100" required />
    <label for="warning-message">Mensaje</label><textarea id="warning-message" name="message" maxlength="500" required></textarea>
    <label for="warning-severity">Prioridad</label><select id="warning-severity" name="severity"><option value="info">Informativo</option><option value="urgent">Necesita atención</option></select>
    <button class="primary-button" type="submit">Publicar aviso</button></form>`;
}

function settingsForm() {
  const config = state.data.viewConfig;
  return `<form class="form-card settings-form" id="settings-form">
    <label for="welcome-text">Texto de bienvenida</label><textarea id="welcome-text" name="welcomeText" maxlength="180" required>${escapeHtml(config.welcomeText)}</textarea>
    <label for="theme">Tema de color</label><select id="theme" name="theme">${Object.entries(THEMES).map(([value, label]) => `<option value="${value}" ${config.theme === value ? "selected" : ""}>${label}</option>`).join("")}</select>
    <label class="checkbox-row" for="show-warnings"><input id="show-warnings" name="showWarnings" type="checkbox" ${config.showWarnings ? "checked" : ""}/> Mostrar avisos a los empleados</label>
    <label for="api-base">URL base de la API</label><input id="api-base" name="apiBaseUrl" type="url" value="${escapeHtml(getApiBase())}" required />
    <button class="primary-button" type="submit">Guardar cambios</button></form>`;
}

function activitiesView() {
  let tasks = state.data.tasks;
  if (state.role === "employee") tasks = employeeTasks(currentEmployee()?.id);
  return `<section class="page-intro"><div><span class="eyebrow">Onboarding</span><h1>Actividades</h1><p>Consulta estados y fechas límite.</p></div></section>
    <div class="task-grid">${tasks.length ? tasks.map((task) => taskCard(task, { admin: state.role === "admin", owner: state.role !== "employee" })).join("") : emptyState("No hay actividades para mostrar.")}</div>`;
}

function scheduleView() {
  let tasks = state.data.tasks;
  if (state.role === "employee") tasks = employeeTasks(currentEmployee()?.id);
  tasks = [...tasks].sort((a, b) => String(a.dueDate).localeCompare(String(b.dueDate)));
  return `<section class="page-intro"><div><span class="eyebrow">Planificación</span><h1>Calendario de onboarding</h1><p>Próximas actividades por fecha límite.</p></div></section>
    <div class="schedule-list">${tasks.map((task) => `<article class="schedule-item"><time>${dateLabel(task.dueDate)}</time><div><h2>${escapeHtml(task.name)}</h2><p>${state.role === "employee" ? "" : `${escapeHtml(employeeName(task.employeeId))} · `}${escapeHtml(task.group)}</p></div>${statusBadge(task.status)}</article>`).join("") || emptyState("No hay próximas actividades.")}</div>`;
}

function configurationView() {
  if (state.role !== "admin") {
    return `<section class="page-intro"><div><span class="eyebrow">Configuración</span><h1>Acceso restringido</h1><p>Esta sección solo está disponible para administradores.</p></div></section>`;
  }
  return `<section class="page-intro"><div><span class="eyebrow">Administración</span><h1>Configuración</h1><p>Personaliza el aspecto y los mensajes de la aplicación.</p></div></section>${settingsForm()}
    <p class="security-note">La URL de la API se guarda en este navegador; el resto de preferencias se actualiza en Spring Boot.</p>`;
}

function emptyState(message) {
  return `<div class="empty-state">${escapeHtml(message)}</div>`;
}

function render() {
  document.documentElement.dataset.theme = state.data.viewConfig.theme || "red";
  if (roleSelect) roleSelect.value = state.role;
  const pages = {
    dashboard: () => state.role === "employee" ? employeeDashboard()
      : state.role === "mentor" ? mentorDashboard() : adminDashboard(),
    activities: activitiesView,
    schedule: scheduleView,
    configuration: configurationView,
  };
  root.innerHTML = (pages[view] || pages.dashboard)();
  document.querySelectorAll("[data-view-link]").forEach((link) => {
    if (link.dataset.viewLink === view) link.setAttribute("aria-current", "page");
  });
}

function setNotice(message, type = "error") {
  notice.textContent = message;
  notice.className = `notice is-${type}`;
  notice.hidden = false;
}

async function saveMutation(path, method, body, apply, successText) {
  let response = null;
  if (!state.demoMode) {
    response = await request(path, { method, body });
  }
  apply(response);
  render();
  setNotice(
    state.demoMode
      ? `${successText} Solo en modo de demostración; no se ha guardado en el servidor.`
      : successText,
    state.demoMode ? "warning" : "success",
  );
}

async function handleSubmit(form) {
  if (!form.reportValidity()) return;
  const submit = form.querySelector('button[type="submit"]');
  submit.disabled = true;
  submit.dataset.label = submit.textContent;
  submit.innerHTML = '<span class="spinner" aria-hidden="true"></span> Guardando…';

  try {
    const values = Object.fromEntries(new FormData(form).entries());
    if (form.id === "warning-form") {
      const warning = {
        ...values,
        createdBy: "Mentor",
      };
      await saveMutation(API_PATHS.warnings, "POST", warning, (response) => {
        state.data.warnings.unshift(
          response || { ...warning, id: `local-${Date.now()}` },
        );
      }, "Aviso publicado.");
    } else {
      const apiBase = String(values.apiBaseUrl).trim().replace(/\/+$/, "");
      const parsed = new URL(apiBase);
      if (!["http:", "https:"].includes(parsed.protocol)) {
        throw new Error("La URL de la API debe usar HTTP o HTTPS.");
      }
      const config = {
        welcomeText: String(values.welcomeText).trim(),
        theme: values.theme,
        showWarnings: values.showWarnings === "on",
      };
      await saveMutation(API_PATHS.viewConfig, "PATCH", config, () => {
        state.data.viewConfig = config;
        setApiBase(apiBase);
      }, "Configuración guardada.");
    }
  } catch (error) {
    setNotice(error.message);
    submit.disabled = false;
    submit.textContent = submit.dataset.label;
  }
}

async function updateTaskStatus(select) {
  const task = state.data.tasks.find((item) => item.id === select.dataset.id);
  if (!task || !STATUSES[select.value]) return;
  const previous = task.status;
  select.disabled = true;
  try {
    await saveMutation(
      `${API_PATHS.tasks}/${encodeURIComponent(task.id)}/status`,
      "PATCH",
      { status: select.value },
      () => { task.status = select.value; },
      "Estado actualizado.",
    );
  } catch (error) {
    select.value = previous;
    setNotice(error.message);
  } finally {
    select.disabled = false;
  }
}

async function deleteWarning(button) {
  const id = button.dataset.id;
  const warning = state.data.warnings.find((item) => item.id === id);
  if (!warning || !window.confirm(`¿Eliminar el aviso «${warning.title}»?`)) return;
  button.disabled = true;
  try {
    await saveMutation(
      `${API_PATHS.warnings}/${encodeURIComponent(id)}`,
      "DELETE",
      undefined,
      () => { state.data.warnings = state.data.warnings.filter((item) => item.id !== id); },
      "Aviso eliminado.",
    );
  } catch (error) {
    button.disabled = false;
    setNotice(error.message);
  }
}

async function loadData() {
  apiStatus.className = "api-status is-loading";
  try {
    const [employees, tasks, statuses, warnings, viewConfig] = await Promise.all([
      getCollection(API_PATHS.employees),
      getCollection(API_PATHS.tasks),
      getCollection(API_PATHS.statuses),
      getCollection(API_PATHS.warnings),
      request(API_PATHS.viewConfig),
    ]);
    state.data = {
      employees,
      tasks,
      statuses: statuses.length ? statuses : cloneDemoData().statuses,
      warnings,
      viewConfig: { ...cloneDemoData().viewConfig, ...viewConfig },
    };
    state.demoMode = false;
    apiStatus.className = "api-status is-connected";
    apiStatus.textContent = "Conectado con el servidor";
  } catch (error) {
    state.data = cloneDemoData();
    state.demoMode = true;
    apiStatus.className = "api-status is-demo";
    apiStatus.textContent = "Modo de demostración · datos y cambios locales";
    setNotice(`${error.message} Se están usando datos de ejemplo.`, "warning");
  }
  render();
  root.setAttribute("aria-busy", "false");
}

roleSelect?.addEventListener("change", (event) => {
  state.role = event.target.value;
  sessionStorage.setItem("actelRole", state.role);
  notice.hidden = true;
  render();
});

root.addEventListener("change", (event) => {
  if (event.target.matches('[data-action="task-status"]')) {
    updateTaskStatus(event.target);
  }
});

root.addEventListener("click", (event) => {
  const button = event.target.closest('[data-action="delete-warning"]');
  if (button) deleteWarning(button);
});

root.addEventListener("submit", (event) => {
  if (event.target.matches("#warning-form, #settings-form")) {
    event.preventDefault();
    handleSubmit(event.target);
  }
});

loadData();
