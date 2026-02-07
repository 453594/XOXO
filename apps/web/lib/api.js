const API = process.env.NEXT_PUBLIC_API_BASE;

export async function getCsrfToken() {
  const r = await fetch(`${API}/csrf`, { credentials: "include" });
  const j = await r.json().catch(() => ({}));
  return j.csrfToken;
}

export async function apiFetch(path, { method = "GET", body, csrfToken, headers } = {}) {
  const init = {
    method,
    credentials: "include",
    headers: {
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(csrfToken ? { "x-csrf-token": csrfToken } : {}),
      ...(headers || {})
    },
    ...(body ? { body: JSON.stringify(body) } : {})
  };

  const r = await fetch(`${API}${path}`, init);
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    const err = new Error(j?.message || `API error ${r.status}`);
    err.status = r.status;
    err.body = j;
    throw err;
  }
  return j;
}
