export function validateLoginInput({ email = "", password = "" } = {}) {
  const errors = {};
  if (!email.trim()) errors.email = "Email wajib diisi.";
  else if (!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email.trim())) errors.email = "Masukkan alamat email yang valid.";
  if (!password) errors.password = "Kata sandi wajib diisi.";
  return errors;
}

export function validateRegistrationInput({ name = "", email = "", password = "", confirmPassword = "" } = {}) {
  const errors = {};
  if (!name.trim()) errors.name = "Nama wajib diisi.";
  else if (name.trim().length > 100) errors.name = "Nama maksimal 100 karakter.";
  if (!email.trim()) errors.email = "Email wajib diisi.";
  else if (!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email.trim())) errors.email = "Masukkan alamat email yang valid.";
  if (!password) errors.password = "Kata sandi wajib diisi.";
  else if (password.length < 8) errors.password = "Kata sandi minimal 8 karakter.";
  if (!confirmPassword) errors.confirmPassword = "Ulangi kata sandi Anda.";
  else if (password !== confirmPassword) errors.confirmPassword = "Konfirmasi kata sandi tidak cocok.";
  return errors;
}
