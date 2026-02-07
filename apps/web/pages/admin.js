import { useEffect, useMemo, useState } from "react";
import Shell from "../components/Shell";
import { apiFetch, getCsrfToken } from "../lib/api";

function Box({ title, children }) {
  return (
    <section
      style={{
        borderRadius: 16,
        border: "1px solid rgba(212,175,55,0.12)",
        background: "rgba(255,255,255,0.03)",
        padding: 14
      }}
    >
      <div style={{ fontWeight: 900, color: "#d4af37", marginBottom: 10 }}>{title}</div>
      {children}
    </section>
  );
}

export default function Admin() {
  const [csrf, setCsrf] = useState(null);
  const [admin, setAdmin] = useState(null);
  const [loginU, setLoginU] = useState("");
  const [loginP, setLoginP] = useState("");
  const [msg, setMsg] = useState("");

  const [tab, setTab] = useState("videos");

  // videos
  const [videos, setVideos] = useState([]);
  const [videoForm, setVideoForm] = useState({ title: "", description: "", tags: "", coverUrl: "", hlsPath: "", featured: false, durationS: "" });

  // users
  const [userQ, setUserQ] = useState("");
  const [users, setUsers] = useState([]);
  const [vipForm, setVipForm] = useState({ username: "", months: 1, note: "" });

  // admins
  const [admins, setAdmins] = useState([]);
  const [adminForm, setAdminForm] = useState({ username: "", password: "", role: "ADMIN" });

  // audit
  const [audit, setAudit] = useState([]);

  useEffect(() => {
    getCsrfToken().then(setCsrf).catch(() => setCsrf(null));
    apiFetch("/admin/me", { method: "GET" })
      .then((j) => setAdmin(j.admin))
      .catch(() => setAdmin(null));
  }, []);

  const isSuper = useMemo(() => admin?.role === "SUPERADMIN", [admin]);

  async function refreshCsrf() {
    const t = await getCsrfToken();
    setCsrf(t);
    return t;
  }

  async function login() {
    setMsg("...");
    try {
      const j = await apiFetch("/admin/login", { method: "POST", body: { username: loginU, password: loginP } });
      await refreshCsrf();
      setAdmin(j.admin);
      setMsg(`Logged in as ${j.admin.username} (${j.admin.role})`);
    } catch (e) {
      setMsg(`Login failed: ${JSON.stringify(e.body || { message: e.message })}`);
    }
  }

  async function logout() {
    try {
      const token = csrf || (await refreshCsrf());
      await apiFetch("/admin/logout", { method: "POST", csrfToken: token });
      setAdmin(null);
      setMsg("Logged out");
    } catch (e) {
      setMsg(`Logout failed: ${JSON.stringify(e.body || { message: e.message })}`);
    }
  }

  async function loadVideos() {
    const j = await apiFetch("/admin/videos", { method: "GET" });
    setVideos(j.items || []);
  }

  async function createVideo() {
    const token = csrf || (await refreshCsrf());
    const body = {
      title: videoForm.title,
      description: videoForm.description || undefined,
      tags: videoForm.tags || undefined,
      coverUrl: videoForm.coverUrl || undefined,
      hlsPath: videoForm.hlsPath || undefined,
      featured: !!videoForm.featured,
      durationS: videoForm.durationS ? Number(videoForm.durationS) : undefined
    };
    await apiFetch("/admin/videos", { method: "POST", body, csrfToken: token });
    setVideoForm({ title: "", description: "", tags: "", coverUrl: "", hlsPath: "", featured: false, durationS: "" });
    await loadVideos();
  }

  async function publishVideo(id) {
    const token = csrf || (await refreshCsrf());
    await apiFetch(`/admin/videos/${id}/publish`, { method: "POST", csrfToken: token });
    await loadVideos();
  }

  async function unpublishVideo(id) {
    const token = csrf || (await refreshCsrf());
    await apiFetch(`/admin/videos/${id}/unpublish`, { method: "POST", csrfToken: token });
    await loadVideos();
  }

  async function setFeatured(id) {
    const token = csrf || (await refreshCsrf());
    await apiFetch("/admin/set-featured", { method: "POST", body: { videoId: id }, csrfToken: token });
    await loadVideos();
  }

  async function loadUsers() {
    const q = userQ.trim();
    const j = await apiFetch(`/admin/users${q ? `?q=${encodeURIComponent(q)}` : ""}`, { method: "GET" });
    setUsers(j.items || []);
  }

  async function grantVip() {
    const token = csrf || (await refreshCsrf());
    await apiFetch("/admin/grant-vip", { method: "POST", body: { ...vipForm, months: Number(vipForm.months || 1) }, csrfToken: token });
    await loadUsers();
  }

  async function revokeVip(username) {
    const token = csrf || (await refreshCsrf());
    await apiFetch("/admin/revoke-vip", { method: "POST", body: { username }, csrfToken: token });
    await loadUsers();
  }

  async function loadAdmins() {
    const j = await apiFetch("/admin/admin-users", { method: "GET" });
    setAdmins(j.items || []);
  }

  async function createAdmin() {
    const token = csrf || (await refreshCsrf());
    await apiFetch("/admin/admin-users", { method: "POST", body: adminForm, csrfToken: token });
    setAdminForm({ username: "", password: "", role: "ADMIN" });
    await loadAdmins();
  }

  async function setAdminStatus(id, status) {
    const token = csrf || (await refreshCsrf());
    await apiFetch(`/admin/admin-users/${id}/status`, { method: "POST", body: { status }, csrfToken: token });
    await loadAdmins();
  }

  async function loadAudit() {
    const j = await apiFetch("/admin/audit-log", { method: "GET" });
    setAudit(j.items || []);
  }

  useEffect(() => {
    if (!admin) return;
    if (tab === "videos") loadVideos().catch(() => {});
    if (tab === "users") loadUsers().catch(() => {});
    if (tab === "admins") loadAdmins().catch(() => {});
    if (tab === "audit") loadAudit().catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [admin, tab]);

  if (!admin) {
    return (
      <Shell>
        <div style={{ maxWidth: 520 }}>
          <h1 style={{ marginTop: 0, color: "#d4af37" }}>Admin</h1>
          <div style={{ display: "grid", gap: 10 }}>
            <label>Username</label>
            <input value={loginU} onChange={(e) => setLoginU(e.target.value)} style={{ padding: 12, borderRadius: 10 }} />
            <label>Password</label>
            <input type="password" value={loginP} onChange={(e) => setLoginP(e.target.value)} style={{ padding: 12, borderRadius: 10 }} />
            <button onClick={login} style={{ marginTop: 6, padding: 12, borderRadius: 12, background: "#d4af37", fontWeight: 900 }}>
              Login
            </button>
          </div>
          <pre style={{ marginTop: 12, background: "rgba(255,255,255,0.03)", padding: 12, borderRadius: 12, border: "1px solid rgba(212,175,55,0.12)" }}>
            {msg}
          </pre>
        </div>
      </Shell>
    );
  }

  return (
    <Shell
      rightSlot={
        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
          <div style={{ fontSize: 12, opacity: 0.85 }}>{admin.username} · {admin.role}</div>
          <button onClick={logout} style={{ padding: "8px 12px", borderRadius: 12, background: "rgba(255,255,255,0.06)", border: "1px solid rgba(212,175,55,0.2)", color: "#eaeaea", fontWeight: 800 }}>
            Logout
          </button>
        </div>
      }
    >
      <h1 style={{ marginTop: 0 }}>管理后台</h1>

      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 14 }}>
        {[
          ["videos", "视频"],
          ["users", "用户 / VIP"],
          ["admins", "管理员"],
          ["audit", "审计日志"]
        ].map(([k, label]) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            style={{
              padding: "9px 12px",
              borderRadius: 12,
              background: tab === k ? "#d4af37" : "rgba(255,255,255,0.06)",
              border: "1px solid rgba(212,175,55,0.18)",
              color: tab === k ? "#08080b" : "#eaeaea",
              fontWeight: 900
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "videos" ? (
        <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: 14 }}>
          <Box title="新建视频（DRAFT）">
            <div style={{ display: "grid", gap: 10 }}>
              <input placeholder="title" value={videoForm.title} onChange={(e) => setVideoForm({ ...videoForm, title: e.target.value })} style={{ padding: 10, borderRadius: 10 }} />
              <textarea placeholder="description" value={videoForm.description} onChange={(e) => setVideoForm({ ...videoForm, description: e.target.value })} style={{ padding: 10, borderRadius: 10, minHeight: 80 }} />
              <input placeholder="tags (comma-separated)" value={videoForm.tags} onChange={(e) => setVideoForm({ ...videoForm, tags: e.target.value })} style={{ padding: 10, borderRadius: 10 }} />
              <input placeholder="coverUrl (https://...)" value={videoForm.coverUrl} onChange={(e) => setVideoForm({ ...videoForm, coverUrl: e.target.value })} style={{ padding: 10, borderRadius: 10 }} />
              <input placeholder="hlsPath (https://.../master.m3u8)" value={videoForm.hlsPath} onChange={(e) => setVideoForm({ ...videoForm, hlsPath: e.target.value })} style={{ padding: 10, borderRadius: 10 }} />
              <input placeholder="durationS" value={videoForm.durationS} onChange={(e) => setVideoForm({ ...videoForm, durationS: e.target.value })} style={{ padding: 10, borderRadius: 10, maxWidth: 160 }} />
              <label style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <input type="checkbox" checked={videoForm.featured} onChange={(e) => setVideoForm({ ...videoForm, featured: e.target.checked })} />
                Featured
              </label>
              <button onClick={createVideo} style={{ padding: 12, borderRadius: 12, background: "#d4af37", fontWeight: 900, maxWidth: 220 }}>
                Create
              </button>
            </div>
          </Box>

          <Box title="视频列表">
            <button onClick={loadVideos} style={{ padding: 10, borderRadius: 12, background: "rgba(255,255,255,0.06)", border: "1px solid rgba(212,175,55,0.18)", color: "#eaeaea", fontWeight: 800 }}>
              Refresh
            </button>
            <div style={{ marginTop: 10, display: "grid", gap: 10 }}>
              {videos.map((v) => (
                <div key={v.id} style={{ padding: 12, borderRadius: 14, border: "1px solid rgba(212,175,55,0.12)", background: "rgba(0,0,0,0.2)" }}>
                  <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                    <div style={{ fontWeight: 900 }}>{v.title}</div>
                    <div style={{ opacity: 0.8, fontSize: 12 }}>status={v.status} · views={v.views} {v.featured ? "· FEATURED" : ""}</div>
                  </div>
                  <div style={{ marginTop: 8, display: "flex", gap: 10, flexWrap: "wrap" }}>
                    {v.status !== "PUBLISHED" ? (
                      <button onClick={() => publishVideo(v.id)} style={{ padding: "8px 10px", borderRadius: 12, background: "#d4af37", fontWeight: 900 }}>
                        Publish
                      </button>
                    ) : (
                      <button onClick={() => unpublishVideo(v.id)} style={{ padding: "8px 10px", borderRadius: 12, background: "rgba(255,255,255,0.06)", border: "1px solid rgba(212,175,55,0.18)", color: "#eaeaea", fontWeight: 800 }}>
                        Unpublish
                      </button>
                    )}
                    <button onClick={() => setFeatured(v.id)} style={{ padding: "8px 10px", borderRadius: 12, background: "rgba(255,255,255,0.06)", border: "1px solid rgba(212,175,55,0.18)", color: "#eaeaea", fontWeight: 800 }}>
                      Set Featured
                    </button>
                  </div>
                  <div style={{ marginTop: 8, fontSize: 12, opacity: 0.75, overflow: "hidden", textOverflow: "ellipsis" }}>
                    {v.hlsPath || "(no hlsPath)"}
                  </div>
                </div>
              ))}
              {!videos.length ? <div style={{ opacity: 0.75 }}>No videos yet.</div> : null}
            </div>
          </Box>
        </div>
      ) : null}

      {tab === "users" ? (
        <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: 14 }}>
          <Box title="搜索用户">
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
              <input placeholder="username contains..." value={userQ} onChange={(e) => setUserQ(e.target.value)} style={{ padding: 10, borderRadius: 10, minWidth: 260 }} />
              <button onClick={loadUsers} style={{ padding: 10, borderRadius: 12, background: "#d4af37", fontWeight: 900 }}>
                Search
              </button>
            </div>
            <div style={{ marginTop: 10, display: "grid", gap: 10 }}>
              {users.map((u) => (
                <div key={u.id} style={{ padding: 12, borderRadius: 14, border: "1px solid rgba(212,175,55,0.12)", background: "rgba(0,0,0,0.2)" }}>
                  <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
                    <div style={{ fontWeight: 900 }}>{u.username}</div>
                    <div style={{ fontSize: 12, opacity: 0.8 }}>VIP until: {u.vipUntil ? String(u.vipUntil) : "-"}</div>
                    {u.vipUntil ? (
                      <button onClick={() => revokeVip(u.username)} style={{ padding: "7px 10px", borderRadius: 12, background: "rgba(255,255,255,0.06)", border: "1px solid rgba(212,175,55,0.18)", color: "#eaeaea", fontWeight: 800 }}>
                        Revoke VIP
                      </button>
                    ) : null}
                  </div>
                </div>
              ))}
              {!users.length ? <div style={{ opacity: 0.75 }}>No users.</div> : null}
            </div>
          </Box>

          <Box title="授予 VIP（覆盖模式）">
            <div style={{ display: "grid", gap: 10, maxWidth: 520 }}>
              <input placeholder="username" value={vipForm.username} onChange={(e) => setVipForm({ ...vipForm, username: e.target.value })} style={{ padding: 10, borderRadius: 10 }} />
              <input placeholder="months" value={vipForm.months} onChange={(e) => setVipForm({ ...vipForm, months: e.target.value })} style={{ padding: 10, borderRadius: 10, maxWidth: 160 }} />
              <input placeholder="note (optional)" value={vipForm.note} onChange={(e) => setVipForm({ ...vipForm, note: e.target.value })} style={{ padding: 10, borderRadius: 10 }} />
              <button onClick={grantVip} style={{ padding: 12, borderRadius: 12, background: "#d4af37", fontWeight: 900, maxWidth: 220 }}>
                Grant VIP
              </button>
            </div>
          </Box>
        </div>
      ) : null}

      {tab === "admins" ? (
        <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: 14 }}>
          <Box title="管理员列表">
            <button onClick={loadAdmins} style={{ padding: 10, borderRadius: 12, background: "rgba(255,255,255,0.06)", border: "1px solid rgba(212,175,55,0.18)", color: "#eaeaea", fontWeight: 800 }}>
              Refresh
            </button>
            <div style={{ marginTop: 10, display: "grid", gap: 10 }}>
              {admins.map((a) => (
                <div key={a.id} style={{ padding: 12, borderRadius: 14, border: "1px solid rgba(212,175,55,0.12)", background: "rgba(0,0,0,0.2)" }}>
                  <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
                    <div style={{ fontWeight: 900 }}>{a.username}</div>
                    <div style={{ fontSize: 12, opacity: 0.8 }}>role={a.role} · status={a.status}</div>
                    {isSuper ? (
                      <>
                        {a.status !== "DISABLED" ? (
                          <button onClick={() => setAdminStatus(a.id, "DISABLED")} style={{ padding: "7px 10px", borderRadius: 12, background: "rgba(255,255,255,0.06)", border: "1px solid rgba(212,175,55,0.18)", color: "#eaeaea", fontWeight: 800 }}>
                            Disable
                          </button>
                        ) : (
                          <button onClick={() => setAdminStatus(a.id, "ACTIVE")} style={{ padding: "7px 10px", borderRadius: 12, background: "rgba(255,255,255,0.06)", border: "1px solid rgba(212,175,55,0.18)", color: "#eaeaea", fontWeight: 800 }}>
                            Activate
                          </button>
                        )}
                      </>
                    ) : null}
                  </div>
                </div>
              ))}
              {!admins.length ? <div style={{ opacity: 0.75 }}>No admin users.</div> : null}
            </div>
          </Box>

          <Box title={`创建管理员（仅 SUPERADMIN）`}>
            {!isSuper ? (
              <div style={{ opacity: 0.75 }}>当前账号不是 SUPERADMIN，无法创建/禁用管理员。</div>
            ) : (
              <div style={{ display: "grid", gap: 10, maxWidth: 520 }}>
                <input placeholder="username" value={adminForm.username} onChange={(e) => setAdminForm({ ...adminForm, username: e.target.value })} style={{ padding: 10, borderRadius: 10 }} />
                <input placeholder="password (>=10)" type="password" value={adminForm.password} onChange={(e) => setAdminForm({ ...adminForm, password: e.target.value })} style={{ padding: 10, borderRadius: 10 }} />
                <select value={adminForm.role} onChange={(e) => setAdminForm({ ...adminForm, role: e.target.value })} style={{ padding: 10, borderRadius: 10, maxWidth: 200 }}>
                  <option value="ADMIN">ADMIN</option>
                  <option value="SUPERADMIN">SUPERADMIN</option>
                </select>
                <button onClick={createAdmin} style={{ padding: 12, borderRadius: 12, background: "#d4af37", fontWeight: 900, maxWidth: 220 }}>
                  Create Admin
                </button>
              </div>
            )}
          </Box>
        </div>
      ) : null}

      {tab === "audit" ? (
        <Box title="审计日志 (最新 200 条)">
          <button onClick={loadAudit} style={{ padding: 10, borderRadius: 12, background: "rgba(255,255,255,0.06)", border: "1px solid rgba(212,175,55,0.18)", color: "#eaeaea", fontWeight: 800 }}>
            Refresh
          </button>
          <div style={{ marginTop: 10, display: "grid", gap: 8 }}>
            {audit.map((x) => (
              <div key={x.id} style={{ fontSize: 12, opacity: 0.85, padding: 10, borderRadius: 12, border: "1px solid rgba(212,175,55,0.12)", background: "rgba(0,0,0,0.2)" }}>
                <div style={{ fontWeight: 900 }}>{x.action}</div>
                <div>actor={x.actor} target={x.target || "-"}</div>
                <div style={{ opacity: 0.8 }}>{x.createdAt}</div>
                {x.detail ? <div style={{ marginTop: 4, opacity: 0.8, whiteSpace: "pre-wrap" }}>{x.detail}</div> : null}
              </div>
            ))}
            {!audit.length ? <div style={{ opacity: 0.75 }}>No logs.</div> : null}
          </div>
        </Box>
      ) : null}

      <pre style={{ marginTop: 14, background: "rgba(255,255,255,0.03)", padding: 12, borderRadius: 12, border: "1px solid rgba(212,175,55,0.12)" }}>
        {msg}
      </pre>
    </Shell>
  );
}
