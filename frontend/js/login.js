import { authenticate } from "./auth.js";
import { isDemoEnabled } from "./config.js";
import { redirectIfAuthenticated, saveSession } from "./session.js";

const form = document.querySelector("#login-form");
const dniInput = document.querySelector("#dni");
const passwordInput = document.querySelector("#password");
const message = document.querySelector("#login-message");
const submitButton = form.querySelector('button[type="submit"]');
const buttonLabel = submitButton.querySelector(".button-label");
const spinner = submitButton.querySelector(".spinner");
const demoHint = document.querySelector("#demo-hint");

// El aviso con las credenciales de prueba solo se muestra en modo demo.
if (demoHint) demoHint.hidden = !isDemoEnabled();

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

if (!redirectIfAuthenticated()) {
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

      saveSession(result);
      window.location.assign("dashboard.html");
    } catch (error) {
      showMessage(error.message || "No se pudo iniciar sesión. Inténtalo de nuevo.");
    } finally {
      setLoading(false);
    }
  });
}
