export function validateRegisterInput(input: {
  name?: unknown;
  email?: unknown;
  password?: unknown;
  organizationName?: unknown;
}):
  | {
      ok: true;
      data: {
        name: string;
        email: string;
        password: string;
        organizationName: string | null;
      };
    }
  | { ok: false; error: string } {
  const name = typeof input.name === "string" ? input.name.trim() : "";
  if (name.length < 2 || name.length > 80) {
    return { ok: false, error: "Nama lengkap harus 2–80 karakter." };
  }

  const email =
    typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, error: "Format email tidak valid." };
  }

  const password = typeof input.password === "string" ? input.password : "";
  if (password.length < 6 || password.length > 100) {
    return { ok: false, error: "Password minimal 6 karakter." };
  }

  const rawOrg =
    typeof input.organizationName === "string"
      ? input.organizationName.trim()
      : "";
  if (rawOrg.length > 100) {
    return { ok: false, error: "Nama organisasi maksimal 100 karakter." };
  }

  return {
    ok: true,
    data: {
      name,
      email,
      password,
      organizationName: rawOrg || null,
    },
  };
}

export function validateLoginInput(input: {
  email?: unknown;
  password?: unknown;
}):
  | { ok: true; data: { email: string; password: string } }
  | { ok: false; error: string } {
  const email =
    typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
  if (!email) {
    return { ok: false, error: "Email wajib diisi." };
  }
  const password = typeof input.password === "string" ? input.password : "";
  if (!password) {
    return { ok: false, error: "Password wajib diisi." };
  }
  return { ok: true, data: { email, password } };
}
