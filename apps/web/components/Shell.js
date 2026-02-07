import Link from "next/link";

export default function Shell({ children, rightSlot }) {
  return (
    <main style={{
      minHeight: "100vh",
      background:
        "radial-gradient(1200px 600px at 20% -10%, rgba(212,175,55,0.18), transparent 55%), #07070b",
      color: "#eaeaea",
      fontFamily: "system-ui"
    }}>
      <header style={{
        position: "sticky",
        top: 0,
        zIndex: 10,
        background: "rgba(7,7,11,0.72)",
        borderBottom: "1px solid rgba(212,175,55,0.15)",
        backdropFilter: "blur(10px)"
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16, padding: "14px 22px" }}>
          <Link href="/" style={{ color: "#d4af37", fontWeight: 900, letterSpacing: 1 }}>
            XOXOXOO
          </Link>
          <nav style={{ display: "flex", gap: 14, fontSize: 14 }}>
            <Link href="/" style={{ color: "#eaeaea", opacity: 0.9, textDecoration: "none" }}>
              首页
            </Link>
            <Link href="/videos" style={{ color: "#eaeaea", opacity: 0.9, textDecoration: "none" }}>
              视频
            </Link>
            <Link href="/login" style={{ color: "#eaeaea", opacity: 0.9, textDecoration: "none" }}>
              登录
            </Link>
            <Link href="/admin" style={{ color: "#eaeaea", opacity: 0.75, textDecoration: "none" }}>
              管理
            </Link>
          </nav>
          <div style={{ flex: 1 }} />
          {rightSlot}
        </div>
      </header>
      <div style={{ padding: "22px" }}>{children}</div>
    </main>
  );
}
