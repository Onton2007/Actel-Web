import { authenticate } from "./auth.js";

const form = document.querySelector("#login-form");
const dniInput = document.querySelector("#dni");
const passwordInput = document.querySelector("#password");
const message = document.querySelector("#login-message");
const submitButton = form.querySelector('button[type="submit"]');
const buttonLabel = submitButton.querySelector(".button-label");
const spinner = submitButton.querySelector(".spinner");

function showMessage(text) {
  message.textContent = text;
  message.hidden = !text;
}

function setLoading(isLoading) {
  submitButton.disabled = isLoading;
  submitButton.setAttribute("aria-busy", String(isLoading));
  buttonLabel.textContent = isLoading ? "Validando…" : "Entrar";
  spinner.hidden = !isLoading;
}

form.addEventListener("input", () => showMessage(""));

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  showMessage("");

  if (!form.reportValidity()) return;

  setLoading(true);
  try {
    const result = await authenticate({
      dni: dniInput.value.trim(),
      password: passwordInput.value,
    });

    sessionStorage.setItem("actelRole", result.role);
    sessionStorage.setItem("actelEmployeeId", result.employeeId || "emp-1");
    if (result.token) {
      sessionStorage.setItem("actelToken", result.token);
    } else {
      sessionStorage.removeItem("actelToken");
    }
    window.location.assign("dashboard.html");
  } catch (error) {
    showMessage(error.message || "No se pudo iniciar sesión. Inténtalo de nuevo.");
  } finally {
    setLoading(false);
  }
});
