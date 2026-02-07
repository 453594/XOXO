import Link from "next/link";
import { useEffect, useState } from "react";
import Shell from "../components/Shell";
import { apiFetch, getCsrfToken } from "../lib/api";

export default function Login() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");
  const [csrf, setCsrf] = useState(null);

  useEffect(() => {
    getCsrfToken().then(setCsrf).catch(() => setCsrf(null));
  }, []);

  async function login() {
    setMsg("...");
    try {
      const j = await apiFetch("/auth/login", { method: "POST", body: { username, password } });
      // csrf already ensured server-side on login, refresh token anyway
      const t = await getCsrfToken();
      setCsrf(t);
      setMsg(`Logged in as ${j.user.username}. vipUntil=${j.vipUntil || "-"}`);
    } catch (e) {
      setMsg(`Login failed: ${JSON.stringify(e.body || { message: e.message })}`);
    }
  }

  async function logout() {
    try {
      const token = csrf || (await getCsrfToken());
      await apiFetch("/auth/logout", { method: "POST", csrfToken: token });
      setMsg("Logged out");
    } catch (e) {
      setMsg(`Logout failed: ${JSON.stringify(e.body || { message: e.message })}`);
    }
  }

  return (
    <Shell>
      <div style={{ maxWidth: 520 }}>
        <h1 style={{ margin: 0 }}>登录</h1>
        <p style={{ opacity: 0.8, marginTop: 8 }}>使用 Cookie Session 登录（不使用 localStorage token）。</p>

        <div style={{ marginTop: 14, display: "grid", gap: 10 }}>
          <label>Username</label>
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            style={{ padding: 12, borderRadius: 10, border: "1px solid rgba(212,175,55,0.2)", background: "rgba(255,255,255,0.04)", color: "#eaeaea" }}
          />
          <label>Password</label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            style={{ padding: 12, borderRadius: 10, border: "1px solid rgba(212,175,55,0.2)", background: "rgba(255,255,255,0.04)", color: "#eaeaea" }}
          />

          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 8 }}>
            <button onClick={login} style={{ padding: "10px 14px", borderRadius: 12, background: "#d4af37", fontWeight: 900 }}>
              Login
            </button>
            <button onClick={logout} style={{ padding: "10px 14px", borderRadius: 12, background: "rgba(255,255,255,0.06)", border: "1px solid rgba(212,175,55,0.2)", color: "#eaeaea", fontWeight: 800 }}>
              Logout
            </button>
            <Link href="/register" style={{ padding: "10px 14px", borderRadius: 12, border: "1px solid rgba(212,175,55,0.35)", color: "#eaeaea", textDecoration: "none", fontWeight: 800 }}>
              去注册
            </Link>
          </div>

          <pre style={{ marginTop: 6, background: "rgba(255,255,255,0.03)", padding: 12, borderRadius: 12, border: "1px solid rgba(212,175,55,0.12)", overflow: "auto" }}>
            {msg}
          </pre>
        </div>
      </div>
    </Shell>
  );
}
