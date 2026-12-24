import { getCollection, request } from "./api.js";
import {
  API_PATHS,
  STATUSES,
  THEMES,
  getApiBase,
  isDemoAvailable,
  isDemoEnabled,
  setApiBase,
  setDemoEnabled,
} from "./config.js";
import { normalizeAppData, normalizeViewConfig, normalizeWarning } from "./data-normalize.js";
import { clearDemoData, loadDemoData, saveDemoData } from "./demo-store.js";
import {
  clearSession,
  getSession,
  requireSession,
  saveSession,
} from "./session.js";

if (requireSession()) {
  init();
}

function init() {
  const root = document.querySelector("#app-content");
  const roleSelect = document.querySelector("#role-select");
  const apiStatus = document.querySelector("#api-status");
  const notice = document.querySelector("#notice");
  const view = document.body.dataset.view || "dashboard";
  const session = getSession();

  const state = {
    role: session.role || "employee",
    employeeId: session.employeeId || "",
    mentorId: session.mentorId || "",
    data: normalizeAppData(),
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
      || null;
  }

  // El mentor solo trabaja con los empleados cuyo mentorId coincide con el
  // identificador de su sesión. Sin identificador no se muestra equipo
  // (cierre seguro) en lugar de exponer todos los empleados.
  function mentorEmployees() {
    if (state.role !== "mentor" || !state.mentorId) return [];
    return state.data.employees.filter(
      (employee) => employee.mentorId === state.mentorId,
    );
  }

  function mentorEmployeeIds() {
    return new Set(mentorEmployees().map((employee) => employee.id));
  }

  function mentorTasks() {
    const employeeIds = mentorEmployeeIds();
    return state.data.tasks.filter((task) => employeeIds.has(task.employeeId));
  }

  function mentorWarnings() {
    const employeeIds = mentorEmployeeIds();
    return state.data.warnings.filter((warning) => employeeIds.has(warning.employeeId));
  }

  function canManageWarning(employeeId) {
    return state.role === "mentor" && mentorEmployeeIds().has(employeeId);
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
      : new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short", year: "numeric" }).format(date);
  }

  function normalizeTheme(value) {
    return Object.hasOwn(THEMES, value) ? value : "green";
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

  function emptyState(message) {
    return `<div class="empty-state">${escapeHtml(message)}</div>`;
  }

  function noEmployeeState() {
    return `<section class="page-intro"><div><span class="eyebrow">Sesión</span><h1>No encontramos tu ficha</h1><p>El empleado asociado a tu sesión no existe o ya no está disponible. Cierra la sesión y vuelve a entrar.</p></div></section>`;
  }

  function mentorNoAssignmentState() {
    return `<section class="page-intro"><div><span class="eyebrow">Área de mentoría</span><h1>Sin empleados asignados</h1><p>${state.mentorId ? "No tienes empleados asignados en este momento. Cuando administración te asigne un equipo, aparecerá aquí." : "Tu sesión no incluye un identificador de mentor, por lo que no se muestran empleados ni avisos. Vuelve a iniciar sesión o contacta con administración."}</p></div></section>`;
  }

  function employeeDashboard() {
    const employee = currentEmployee();
    if (!employee) return noEmployeeState();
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
    const employees = mentorEmployees();
    if (!employees.length) return mentorNoAssignmentState();
    const tasks = mentorTasks();
    const warnings = mentorWarnings();
    const needsHelp = tasks.filter((task) => task.status === "needs_review");
    return `<section class="page-intro"><div><span class="eyebrow">Área de mentoría</span><h1>Seguimiento del equipo</h1><p>Detecta avances y ofrece ayuda donde se necesita.</p></div>
      <span class="pill">${employees.length} personas asignadas</span></section>
    <section class="stats-grid">${stat("Personas", employees.length, "En seguimiento")}${stat("Necesitan ayuda", needsHelp.length, "Pendientes de revisión")}${stat("Actividades", tasks.length, "En total")}</section>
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
    <section class="content-section"><div class="section-heading"><div><span class="eyebrow">Comunicación</span><h2>Publicar un aviso</h2><p>Solo puedes avisar a los empleados que tienes asignados.</p></div></div>
      ${warningForm(employees)}<div class="warning-list">${warnings.map((item) => warningCard(item, true)).join("") || emptyState("No hay avisos para tus empleados asignados.")}</div></section>`;
  }

  function adminDashboard() {
    return `<section class="page-intro"><div><span class="eyebrow">Administración</span><h1>Panel de control</h1><p>Actualiza estados y personaliza la interfaz.</p></div><span class="pill">Permisos limitados</span></section>
      <section class="content-section"><div class="section-heading"><div><span class="eyebrow">Seguimiento</span><h2>Estados de actividades</h2><p>La administración solo puede cambiar el estado.</p></div></div>
        <div class="task-grid">${state.data.tasks.map((task) => taskCard(task, { admin: true, owner: true })).join("") || emptyState("No hay actividades.")}</div></section>
      <section class="content-section" id="visual-settings"><div class="section-heading"><div><span class="eyebrow">Experiencia</span><h2>Personalización visual</h2><p>Ajusta los valores y pulsa Guardar cambios para aplicarlos.</p></div>
        <button class="primary-button" type="submit" form="settings-form">Guardar cambios</button></div>
        ${settingsForm({ showSubmit: false })}</section>
      <p class="security-note">El modo demo de desarrollo se activa o desactiva únicamente desde <a class="text-link" href="configuration.html">Configuración</a>. El selector de rol solo se muestra en desarrollo; en producción, la autorización se basa en la identidad autenticada en el servidor.</p>`;
  }

  function warningForm(employees) {
    return `<form class="form-card" id="warning-form">
      <label for="warning-employee">Empleado</label><select id="warning-employee" name="employeeId" required>${employees.map((item) => `<option value="${escapeHtml(item.id)}">${escapeHtml(item.name)}</option>`).join("")}</select>
      <label for="warning-title">Título</label><input id="warning-title" name="title" maxlength="100" required />
      <label for="warning-message">Mensaje</label><textarea id="warning-message" name="message" maxlength="500" required></textarea>
      <label for="warning-severity">Prioridad</label><select id="warning-severity" name="severity"><option value="info">Informativo</option><option value="urgent">Necesita atención</option></select>
      <button class="primary-button" type="submit">Publicar aviso</button></form>`;
  }

  function settingsForm({ showSubmit = true } = {}) {
    const config = state.data.viewConfig;
    const currentTheme = normalizeTheme(config.theme);
    return `<form class="form-card settings-form" id="settings-form">
      <label for="welcome-text">Texto de bienvenida</label><textarea id="welcome-text" name="welcomeText" maxlength="180" required>${escapeHtml(config.welcomeText)}</textarea>
      <label for="theme">Tema de color</label><select id="theme" name="theme">${Object.entries(THEMES).map(([value, label]) => `<option value="${value}" ${currentTheme === value ? "selected" : ""}>${label}</option>`).join("")}</select>
      <label class="checkbox-row" for="show-warnings"><input id="show-warnings" name="showWarnings" type="checkbox" ${config.showWarnings ? "checked" : ""}/> Mostrar avisos a los empleados</label>
      <label for="api-base">URL base de la API</label><input id="api-base" name="apiBaseUrl" type="url" value="${escapeHtml(getApiBase())}" required />
      ${showSubmit ? '<button class="primary-button" type="submit">Guardar cambios</button>' : ""}</form>`;
  }

  function demoModePanel() {
    if (!isDemoAvailable()) return "";
    const enabled = isDemoEnabled();
    return `<section class="content-section"><div class="section-heading"><div><span class="eyebrow">Desarrollo</span><h2>Modo demo</h2><p>Datos locales para probar la interfaz sin backend. Solo está disponible en entorno de desarrollo.</p></div></div>
      <article class="demo-panel" data-demo-panel="configuration">
        <div><strong>Estado: ${enabled ? "activado" : "desactivado"}</strong><p>${enabled ? "Se usan datos de ejemplo guardados en este navegador y la autenticación simulada." : "La aplicación usa la API real y la autenticación del servidor."}</p></div>
        <div class="demo-panel-actions">
          ${enabled ? '<button class="secondary-button" type="button" data-action="reset-demo">Restablecer datos</button>' : ""}
          <button class="secondary-button" type="button" data-action="toggle-demo">${enabled ? "Desactivar modo demo" : "Activar modo demo"}</button>
        </div>
      </article></section>`;
  }

  function activitiesView() {
    if (state.role === "employee") {
      const employee = currentEmployee();
      if (!employee) return noEmployeeState();
      return `<section class="page-intro"><div><span class="eyebrow">Onboarding</span><h1>Actividades</h1><p>Consulta estados y fechas límite.</p></div></section>
        <div class="task-grid">${employeeTasks(employee.id).map((task) => taskCard(task)).join("") || emptyState("No hay actividades para mostrar.")}</div>`;
    }
    if (state.role === "mentor" && !mentorEmployees().length) return mentorNoAssignmentState();
    const tasks = state.role === "mentor" ? mentorTasks() : state.data.tasks;
    return `<section class="page-intro"><div><span class="eyebrow">Onboarding</span><h1>Actividades</h1><p>Consulta estados y fechas límite.</p></div></section>
      <div class="task-grid">${tasks.length ? tasks.map((task) => taskCard(task, { admin: state.role === "admin", owner: true })).join("") : emptyState("No hay actividades para mostrar.")}</div>`;
  }

  function scheduleView() {
    if (state.role === "employee" && !currentEmployee()) return noEmployeeState();
    if (state.role === "mentor" && !mentorEmployees().length) return mentorNoAssignmentState();
    let tasks = state.role === "mentor" ? mentorTasks() : state.data.tasks;
    if (state.role === "employee") tasks = employeeTasks(currentEmployee().id);
    tasks = [...tasks].sort((a, b) => String(a.dueDate).localeCompare(String(b.dueDate)));
    return `<section class="page-intro"><div><span class="eyebrow">Planificación</span><h1>Calendario de onboarding</h1><p>Próximas actividades por fecha límite.</p></div></section>
      <div class="schedule-list">${tasks.map((task) => `<article class="schedule-item"><time>${dateLabel(task.dueDate)}</time><div><h2>${escapeHtml(task.name)}</h2><p>${state.role === "employee" ? "" : `${escapeHtml(employeeName(task.employeeId))} · `}${escapeHtml(task.group)}</p></div>${statusBadge(task.status)}</article>`).join("") || emptyState("No hay próximas actividades.")}</div>`;
  }

  function configurationView() {
    if (state.role !== "admin") {
      return `<section class="page-intro"><div><span class="eyebrow">Configuración</span><h1>Acceso restringido</h1><p>Esta sección solo está disponible para administradores.</p></div></section>`;
    }
    return `<section class="page-intro"><div><span class="eyebrow">Administración</span><h1>Configuración</h1><p>Personaliza el aspecto y los mensajes de la aplicación.</p></div></section>${settingsForm()}
      ${demoModePanel()}
      <p class="security-note">La URL de la API se guarda en este navegador; el resto de preferencias se actualiza en la API cuando el modo demo está desactivado.</p>`;
  }

  function loadingMarkup(text = "Cargando…") {
    return `<div class="loading-panel"><span class="spinner spinner-dark" aria-hidden="true"></span><p>${escapeHtml(text)}</p></div>`;
  }

  function errorPanel(message) {
    const isAdmin = state.role === "admin";
    const showDemoPanelHere = view === "configuration" && isAdmin && isDemoAvailable();
    return `<section class="error-panel" role="alert">
      <span class="eyebrow">Servidor no disponible</span>
      <h1>No se pudo cargar la aplicación</h1>
      <p>${escapeHtml(message)}</p>
      <div class="error-panel-actions">
        <button class="primary-button" type="button" data-action="retry-load">Reintentar conexión</button>
        ${isAdmin && view !== "configuration" ? '<a class="secondary-button" href="configuration.html">Ir a Configuración</a>' : ""}
      </div>
      <p class="security-note">El modo demo de desarrollo solo puede activarlo un administrador desde Configuración.</p>
    </section>${showDemoPanelHere ? demoModePanel() : ""}`;
  }

  function focusHeading() {
    const heading = root.querySelector("h1");
    if (!heading) return;
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
  }

  function render({ preserveFocus = false, focusId = "" } = {}) {
    const active = document.activeElement;
    const activeId = preserveFocus
      ? (active && root.contains(active) && active.id ? active.id : focusId)
      : "";

    document.documentElement.dataset.theme = normalizeTheme(state.data.viewConfig.theme);
    const demoEnabled = isDemoEnabled();
    if (roleSelect) {
      const control = roleSelect.closest(".role-control");
      if (control) control.hidden = !demoEnabled;
      roleSelect.value = state.role;
    }
    document.querySelectorAll('[data-view-link="configuration"]').forEach((link) => {
      link.hidden = state.role !== "admin";
    });
    const pages = {
      dashboard: () => state.role === "employee" ? employeeDashboard()
        : state.role === "mentor" ? mentorDashboard() : adminDashboard(),
      activities: activitiesView,
      schedule: scheduleView,
      configuration: configurationView,
    };
    root.innerHTML = (pages[view] || pages.dashboard)();
    document.querySelectorAll("[data-view-link]").forEach((link) => {
      if (link.dataset.viewLink === view) {
        link.setAttribute("aria-current", "page");
      } else {
        link.removeAttribute("aria-current");
      }
    });

    if (preserveFocus) {
      const target = activeId ? root.querySelector(`#${CSS.escape(activeId)}`) : null;
      if (target && typeof target.focus === "function") {
        target.focus({ preventScroll: true });
      } else {
        focusHeading();
      }
    }
  }

  function setNotice(message, type = "error") {
    notice.textContent = message;
    notice.className = `notice is-${type}`;
    notice.hidden = false;
  }

  async function saveMutation(path, method, body, apply, successText, { focusId = "" } = {}) {
    let response = null;
    if (!state.demoMode) {
      response = await request(path, { method, body });
    }
    apply(response);
    if (state.demoMode) saveDemoData(state.data);
    render({ preserveFocus: true, focusId });
    setNotice(
      state.demoMode
        ? `${successText} Solo en modo demo; no se ha guardado en el servidor.`
        : successText,
      state.demoMode ? "warning" : "success",
    );
  }

  async function handleSubmit(form) {
    if (!form.reportValidity()) return;
    const submitButtons = [
      ...(form.querySelector('button[type="submit"]') ? [form.querySelector('button[type="submit"]')] : []),
      ...document.querySelectorAll(`button[type="submit"][form="${CSS.escape(form.id)}"]`),
    ];
    submitButtons.forEach((button) => {
      button.disabled = true;
      button.dataset.label = button.textContent;
      button.innerHTML = '<span class="spinner" aria-hidden="true"></span> Guardando…';
    });

    try {
      const values = Object.fromEntries(new FormData(form).entries());
      if (form.id === "warning-form") {
        if (state.role !== "mentor") {
          throw new Error("No tienes permisos para publicar avisos.");
        }
        const assignedIds = mentorEmployeeIds();
        if (!assignedIds.has(String(values.employeeId))) {
          throw new Error("Solo puedes publicar avisos para tus empleados asignados.");
        }
        const warning = {
          ...values,
          createdBy: getSession().role === "mentor" ? "Mentor" : "Administrador",
        };
        await saveMutation(API_PATHS.warnings, "POST", warning, (response) => {
          // Se normaliza la respuesta para no confiar en campos arbitrarios
          // del servidor; si la API no devuelve el aviso creado o lo asigna a
          // otro empleado, se compone localmente con los datos validados.
          let created = normalizeWarning(response);
          if (!created || !assignedIds.has(created.employeeId)) {
            created = normalizeWarning({
              ...warning,
              id: created?.id || `local-${Date.now()}`,
            });
          }
          state.data.warnings.unshift(created);
        }, "Aviso publicado.");
      } else {
        const apiBase = String(values.apiBaseUrl).trim().replace(/\/+$/, "");
        let parsed;
        try {
          parsed = new URL(apiBase);
        } catch {
          throw new Error("Introduce una URL de API válida, por ejemplo http://localhost:8080/api.");
        }
        if (!["http:", "https:"].includes(parsed.protocol)) {
          throw new Error("La URL de la API debe usar HTTP o HTTPS.");
        }
        const config = {
          welcomeText: String(values.welcomeText).trim(),
          theme: values.theme,
          showWarnings: values.showWarnings === "on",
        };
        await saveMutation(API_PATHS.viewConfig, "PATCH", config, (response) => {
          const serverConfig = response && typeof response === "object" ? response : {};
          state.data.viewConfig = normalizeViewConfig({ ...config, ...serverConfig });
          setApiBase(apiBase);
        }, "Configuración guardada.");
      }
    } catch (error) {
      setNotice(error.message);
      submitButtons.forEach((button) => {
        button.disabled = false;
        button.textContent = button.dataset.label;
      });
    }
  }

  async function updateTaskStatus(select) {
    const task = state.data.tasks.find((item) => item.id === select.dataset.id);
    const isAllowedStatus = state.data.statuses.some((item) => item.value === select.value);
    if (!task || !isAllowedStatus) return;
    const previous = task.status;
    select.disabled = true;
    try {
      await saveMutation(
        `${API_PATHS.tasks}/${encodeURIComponent(task.id)}/status`,
        "PATCH",
        { status: select.value },
        () => { task.status = select.value; },
        "Estado actualizado.",
        { focusId: select.id },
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
    if (!warning) return;
    if (!canManageWarning(warning.employeeId)) {
      setNotice("No tienes permisos para gestionar este aviso.");
      return;
    }
    if (!window.confirm(`¿Eliminar el aviso «${warning.title}»?`)) return;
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

  async function loadData({ focusAfterLoad = false } = {}) {
    root.setAttribute("aria-busy", "true");

    // En modo demo no se consulta la API: el administrador lo activa de forma
    // explícita desde Ajustes para probar la interfaz sin backend.
    if (isDemoEnabled()) {
      state.data = loadDemoData();
      state.demoMode = true;
      apiStatus.className = "api-status is-demo";
      apiStatus.textContent = "Modo demo de desarrollo · datos y cambios locales";
      notice.hidden = true;
      render({ preserveFocus: focusAfterLoad });
      root.setAttribute("aria-busy", "false");
      return;
    }

    state.demoMode = false;
    apiStatus.className = "api-status is-loading";
    apiStatus.innerHTML = '<span class="spinner" aria-hidden="true"></span> Conectando con el servidor…';

    try {
      const [employees, tasks, statuses, warnings, viewConfig] = await Promise.all([
        getCollection(API_PATHS.employees),
        getCollection(API_PATHS.tasks),
        getCollection(API_PATHS.statuses),
        getCollection(API_PATHS.warnings),
        request(API_PATHS.viewConfig),
      ]);
      state.data = normalizeAppData({ employees, tasks, statuses, warnings, viewConfig });
      apiStatus.className = "api-status is-connected";
      apiStatus.textContent = "Conectado con el servidor";
      notice.hidden = true;
      render({ preserveFocus: focusAfterLoad });
    } catch (error) {
      apiStatus.className = "api-status is-error";
      apiStatus.textContent = "Sin conexión con el servidor";
      root.innerHTML = errorPanel(error.message);
      focusHeading();
    } finally {
      root.setAttribute("aria-busy", "false");
    }
  }

  roleSelect?.addEventListener("change", (event) => {
    // El selector solo existe en el modo demo de desarrollo. En producción
    // el rol procede de la identidad validada por el servidor.
    if (!isDemoEnabled()) return;
    const role = event.target.value;
    const current = getSession();
    const mentorId = role === "mentor"
      ? current.mentorId
        || state.data.employees.find((employee) => employee.mentorId)?.mentorId
        || ""
      : "";
    state.role = role;
    state.mentorId = mentorId;
    saveSession({ ...current, role, mentorId });
    notice.hidden = true;
    render();
  });

  root.addEventListener("change", (event) => {
    if (event.target.matches('[data-action="task-status"]')) {
      updateTaskStatus(event.target);
    }
  });

  root.addEventListener("click", (event) => {
    const deleteButton = event.target.closest('[data-action="delete-warning"]');
    if (deleteButton) {
      deleteWarning(deleteButton);
      return;
    }
    const retryButton = event.target.closest('[data-action="retry-load"]');
    if (retryButton) {
      root.innerHTML = loadingMarkup("Reconectando…");
      loadData({ focusAfterLoad: true });
    }
  });

  root.addEventListener("submit", (event) => {
    if (event.target.matches("#warning-form, #settings-form")) {
      event.preventDefault();
      handleSubmit(event.target);
    }
  });

  document.addEventListener("click", (event) => {
    const logoutButton = event.target.closest('[data-action="logout"]');
    if (logoutButton) {
      clearSession();
      window.location.replace("index.html");
      return;
    }

    const resetButton = event.target.closest('[data-action="reset-demo"]');
    if (resetButton) {
      if (
        view !== "configuration"
        || state.role !== "admin"
        || !resetButton.closest('[data-demo-panel="configuration"]')
        || !resetButton.closest("#app-content")
      ) return;
      if (!window.confirm("¿Restablecer los datos de ejemplo? Se perderán los cambios locales del modo demo.")) return;
      clearDemoData();
      window.location.reload();
      return;
    }

    const demoButton = event.target.closest('[data-action="toggle-demo"]');
    if (demoButton) {
      // El modo demo solo se activa o desactiva desde el panel de modo demo de
      // Configuración, renderizado dentro de #app-content.
      if (
        view !== "configuration"
        || state.role !== "admin"
        || !isDemoAvailable()
        || !demoButton.closest('[data-demo-panel="configuration"]')
        || !demoButton.closest("#app-content")
      ) return;
      const next = !isDemoEnabled();
      const confirmed = window.confirm(
        next
          ? "Activar el modo demo usará datos de ejemplo y la sesión de administrador de prueba. ¿Continuar?"
          : "Desactivar el modo demo recargará la aplicación y usará la API real. ¿Continuar?",
      );
      if (!confirmed) return;
      setDemoEnabled(next);
      if (next) {
        saveSession({ role: "admin", employeeId: "emp-1", token: "" });
      }
      window.location.reload();
    }
  });

  loadData();
}
