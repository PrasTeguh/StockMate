import { createIcon } from "./components.js";
import { signInWithEmail, signUpWithEmail, AuthApiError } from "./auth-client.js";
import { validateLoginInput, validateRegistrationInput } from "./auth-validation.js";

function node(tag, className, text) {
  const item = document.createElement(tag);
  if (className) item.className = className;
  if (text !== undefined) item.textContent = text;
  return item;
}

function makeField({ id, label, type = "text", autocomplete, placeholder, required = true, help }) {
  const wrap = node("div", "auth-field");
  const caption = node("label", "auth-field__label", label);
  caption.htmlFor = id;
  const input = node("input", "ui-input");
  input.id = id;
  input.name = id;
  input.type = type;
  input.autocomplete = autocomplete;
  input.placeholder = placeholder ?? "";
  input.required = required;
  if (help) input.setAttribute("aria-describedby", `${id}-help`);
  wrap.append(caption, input);
  if (help) {
    const hint = node("p", "auth-field__help", help);
    hint.id = `${id}-help`;
    wrap.append(hint);
  }
  return { wrap, input };
}

function passwordField(options) {
  const field = makeField(options);
  const control = node("div", "auth-password");
  const input = field.input;
  field.wrap.replaceChild(control, input);
  const toggle = node("button", "auth-password__toggle", "Tampilkan");
  toggle.type = "button";
  toggle.setAttribute("aria-label", "Tampilkan kata sandi");
  toggle.setAttribute("aria-controls", input.id);
  toggle.setAttribute("aria-pressed", "false");
  toggle.addEventListener("click", () => {
    const visible = field.input.type === "password";
    field.input.type = visible ? "text" : "password";
    toggle.textContent = visible ? "Sembunyikan" : "Tampilkan";
    toggle.setAttribute("aria-label", visible ? "Sembunyikan kata sandi" : "Tampilkan kata sandi");
    toggle.setAttribute("aria-pressed", String(visible));
    field.input.focus();
  });
  control.append(input, toggle);
  return field;
}

function setFieldError(field, message) {
  const old = field.wrap.querySelector(".auth-field__error");
  if (old) old.remove();
  field.input.classList.toggle("is-invalid", Boolean(message));
  field.input.setAttribute("aria-invalid", String(Boolean(message)));
  if (message) {
    const error = node("p", "auth-field__error", message);
    error.id = `${field.input.id}-error`;
    field.wrap.append(error);
  }
  const describedBy = [
    field.wrap.querySelector(".auth-field__help")?.id,
    message ? `${field.input.id}-error` : null
  ].filter(Boolean);
  if (describedBy.length) field.input.setAttribute("aria-describedby", describedBy.join(" "));
  else field.input.removeAttribute("aria-describedby");
}

function friendlyError(error) {
  if (!(error instanceof AuthApiError)) return "Terjadi kesalahan. Silakan coba lagi.";
  if (error.code === "NETWORK_ERROR" || error.code === "INVALID_RESPONSE") return error.message;
  if (/verification|verified|email/i.test(`${error.code} ${error.message}`)) {
    return "Email Anda perlu diverifikasi. Periksa kotak masuk email sebelum masuk.";
  }
  return error.message;
}

export function renderAuthScreen(route, { navigate } = {}) {
  const isRegister = route.path === "/register";
  const page = node("main", "auth-page");
  const brand = node("a", "auth-brand");
  const brandMark = node("span", "auth-brand__mark");
  brandMark.append(createIcon("box", { size: 23 }));
  brand.append(brandMark, node("span", "", "StockMate"));
  brand.href = "/";
  brand.addEventListener("click", (event) => {
    event.preventDefault();
    navigate?.("/login");
  });
  page.classList.add(isRegister ? "auth-page--register" : "auth-page--login");
  const panel = node("section", "auth-panel");
  const heading = node("div", "auth-heading");
  heading.append(
    node("p", "auth-eyebrow", "HOUSEHOLD INVENTORY"),
    node("h1", "", isRegister ? "Buat Akun" : "Selamat Datang Kembali"),
    node("p", "auth-subtitle", isRegister
      ? "Daftar untuk mulai mengelola persediaan rumah tangga Anda."
      : "Masuk untuk melanjutkan.")
  );

  const form = node("form", `auth-form${isRegister ? " auth-form--register" : " auth-form--login"}`);
  form.noValidate = true;
  const fields = {};
  if (isRegister) fields.name = makeField({ id: "auth-name", label: "Nama", autocomplete: "name", placeholder: "Nama lengkap" });
  fields.email = makeField({ id: "auth-email", label: "Email", type: "email", autocomplete: "email", placeholder: "nama@email.com" });
  fields.password = passwordField({
    id: "auth-password", label: "Kata Sandi", type: "password",
    autocomplete: isRegister ? "new-password" : "current-password",
    placeholder: "Masukkan kata sandi",
    help: isRegister ? "Gunakan minimal 8 karakter." : undefined
  });
  if (isRegister) fields.confirmPassword = passwordField({
    id: "auth-confirm-password", label: "Konfirmasi Kata Sandi", type: "password",
    autocomplete: "new-password", placeholder: "Ulangi kata sandi"
  });
  for (const field of Object.values(fields)) form.append(field.wrap);

  if (!isRegister) {
    const loginHint = node("p", "auth-login-hint", "Gunakan email dan kata sandi yang terdaftar untuk masuk.");
    loginHint.setAttribute("role", "note");
    form.append(loginHint);
  }

  const feedback = node("div", "auth-feedback");
  feedback.hidden = true;
  feedback.setAttribute("role", "alert");
  const submit = node("button", "ui-button ui-button--primary auth-submit", isRegister ? "Buat Akun" : "Masuk");
  submit.type = "submit";
  const footer = node("p", "auth-switch");
  footer.append(
    node("span", "", isRegister ? "Sudah memiliki akun? " : "Belum memiliki akun? ")
  );
  const switchLink = node("a", "", isRegister ? "Masuk" : "Daftar");
  switchLink.href = isRegister ? "/login" : "/register";
  switchLink.addEventListener("click", (event) => {
    event.preventDefault();
    navigate?.(switchLink.getAttribute("href"));
  });
  footer.append(switchLink);
  form.append(feedback, submit, footer);

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    feedback.hidden = true;
    feedback.textContent = "";
    const values = Object.fromEntries(Object.entries(fields).map(([key, field]) => [key, field.input.value]));
    const errors = isRegister ? validateRegistrationInput(values) : validateLoginInput(values);
    let invalid = false;
    for (const [key, field] of Object.entries(fields)) {
      setFieldError(field, errors[key] ?? "");
      if (errors[key]) invalid = true;
    }
    if (invalid) {
      Object.values(fields).find((field) => field.input.getAttribute("aria-invalid") === "true")?.input.focus();
      return;
    }

    submit.disabled = true;
    submit.setAttribute("aria-busy", "true");
    submit.textContent = isRegister ? "Membuat akun…" : "Memproses…";
    try {
      const result = isRegister
        ? await signUpWithEmail({ name: values.name, email: values.email, password: values.password })
        : await signInWithEmail({ email: values.email, password: values.password });
      if (isRegister) {
        const successHeading = node("h1", "", "Periksa Email Anda");
        successHeading.tabIndex = -1;
        panel.replaceChildren(
          node("div", "auth-success-icon", "✓"),
          successHeading,
          node("p", "auth-subtitle", "Jika pendaftaran berhasil, tautan verifikasi akan dikirim ke alamat email Anda. Verifikasi email sebelum masuk."),
          node("p", "auth-muted", values.email),
          node("button", "ui-button ui-button--primary auth-submit", "Kembali ke Login")
        );
        successHeading.focus();
        panel.querySelector("button").addEventListener("click", () => navigate?.("/login"));
      } else if (result?.user) {
        navigate?.("/");
      } else {
        throw new AuthApiError("Layanan belum mengonfirmasi sesi masuk. Silakan coba lagi.", { code: "SESSION_NOT_CONFIRMED" });
      }
    } catch (error) {
      feedback.textContent = friendlyError(error);
      feedback.hidden = false;
    } finally {
      if (submit.isConnected) {
        submit.disabled = false;
        submit.removeAttribute("aria-busy");
        submit.textContent = isRegister ? "Buat Akun" : "Masuk";
      }
    }
  });

  panel.append(heading, form);
  page.append(brand, panel);
  return page;
}
