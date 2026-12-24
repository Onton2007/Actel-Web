export const demoData = {
  employees: [
    { id: "emp-1", name: "Laura Martín", department: "Administración", mentor: "Marta Soler", mentorId: "mentor-marta" },
    { id: "emp-2", name: "Marc Vidal", department: "Logística", mentor: "Marta Soler", mentorId: "mentor-marta" },
    { id: "emp-3", name: "Núria Costa", department: "Operaciones", mentor: "Pau Roca", mentorId: "mentor-pau" },
  ],
  tasks: [
    { id: "task-1", employeeId: "emp-1", group: "Primeros pasos", name: "Completar los datos personales", description: "Revisa y completa tu información de contacto.", status: "verified", dueDate: "2026-12-22" },
    { id: "task-2", employeeId: "emp-1", group: "Herramientas", name: "Configurar el acceso corporativo", description: "Activa tu cuenta y comprueba el acceso al correo.", status: "in_progress", dueDate: "2026-12-23" },
    { id: "task-3", employeeId: "emp-1", group: "Formación", name: "Leer la guía de seguridad", description: "Consulta la guía y solicita la verificación al terminar.", status: "not_started", dueDate: "2026-12-27" },
    { id: "task-4", employeeId: "emp-2", group: "Herramientas", name: "Solicitar acceso al almacén", description: "Pendiente de validación por parte del responsable.", status: "needs_review", dueDate: "2026-12-21" },
    { id: "task-5", employeeId: "emp-2", group: "Formación", name: "Formación de prevención", description: "Completa la sesión inicial de prevención de riesgos.", status: "not_started", dueDate: "2026-12-29" },
    { id: "task-6", employeeId: "emp-3", group: "Primeros pasos", name: "Reunión de bienvenida", description: "Confirma una fecha con tu mentor.", status: "in_progress", dueDate: "2026-12-24" },
  ],
  statuses: [
    { value: "not_started", label: "No realizado" },
    { value: "in_progress", label: "En curso" },
    { value: "needs_review", label: "Requiere verificación" },
    { value: "verified", label: "Verificado" },
  ],
  warnings: [
    { id: "warning-1", employeeId: "emp-1", title: "Recuerda tu sesión de bienvenida", message: "Tu sesión de bienvenida está prevista para esta semana.", severity: "info", createdBy: "Marta Soler" },
    { id: "warning-2", employeeId: "emp-2", title: "Acceso pendiente", message: "La solicitud de acceso al almacén necesita revisión.", severity: "urgent", createdBy: "Marta Soler" },
  ],
  viewConfig: {
    welcomeText: "Un buen comienzo se construye paso a paso.",
    theme: "green",
    showWarnings: true,
  },
};

export function cloneDemoData() {
  return structuredClone(demoData);
}
