import Link from "next/link";
import { useEffect, useState } from "react";
import Shell from "../components/Shell";
import { apiFetch, getCsrfToken } from "../lib/api";

export default function Register() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");

  useEffect(() => {
    // ensure session + csrf cookie exists
    getCsrfToken().catch(() => {});
  }, []);

  async function register() {
    setMsg("...");
    try {
      const j = await apiFetch("/auth/register", { method: "POST", body: { username, password } });
      setMsg(`Registered & logged in: ${j.user.username}`);
    } catch (e) {
      setMsg(`Register failed: ${JSON.stringify(e.body || { message: e.message })}`);
    }
  }

  return (
    <Shell>
      <div style={{ maxWidth: 520 }}>
        <h1 style={{ margin: 0 }}>注册</h1>
        <p style={{ opacity: 0.8, marginTop: 8 }}>密码会在服务器端使用 bcrypt 存储。</p>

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
            <button onClick={register} style={{ padding: "10px 14px", borderRadius: 12, background: "#d4af37", fontWeight: 900 }}>
              Create account
            </button>
            <Link href="/login" style={{ padding: "10px 14px", borderRadius: 12, border: "1px solid rgba(212,175,55,0.35)", color: "#eaeaea", textDecoration: "none", fontWeight: 800 }}>
              去登录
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
