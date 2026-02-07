import Link from "next/link";
import { useEffect, useState } from "react";
import Shell from "../components/Shell";

const API = process.env.NEXT_PUBLIC_API_BASE;

export default function Videos() {
  const [items, setItems] = useState([]);
  const [err, setErr] = useState("");

  useEffect(() => {
    (async () => {
      const r = await fetch(`${API}/videos`);
      const j = await r.json().catch(() => ({}));
      if (!r.ok) return setErr(JSON.stringify(j));
      setItems(j.items || []);
    })();
  }, []);

  return (
    <Shell>
      <h1 style={{ marginTop: 0 }}>视频列表</h1>
      {err && (
        <pre style={{ background: "rgba(255,0,0,0.08)", padding: 12, borderRadius: 12, border: "1px solid rgba(255,0,0,0.25)" }}>
          {err}
        </pre>
      )}

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))",
          gap: 14,
          marginTop: 14
        }}
      >
        {items.map((v) => (
          <Link
            key={v.id}
            href={`/watch/${v.id}`}
            style={{
              display: "block",
              background: "rgba(255,255,255,0.04)",
              border: "1px solid rgba(212,175,55,0.12)",
              borderRadius: 14,
              overflow: "hidden",
              textDecoration: "none",
              color: "inherit"
            }}
          >
            <div style={{ height: 140, background: "#111" }}>
              {v.coverUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={v.coverUrl} alt={v.title} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
              ) : null}
            </div>
            <div style={{ padding: 10 }}>
              <div style={{ fontWeight: 800, fontSize: 14, lineHeight: 1.25 }}>{v.title}</div>
              <div style={{ marginTop: 6, fontSize: 12, opacity: 0.7 }}>{v.tags || ""}</div>
            </div>
          </Link>
        ))}
      </div>

      {!items.length && <p style={{ opacity: 0.75 }}>暂无已发布视频。请在管理后台发布。</p>}
    </Shell>
  );
}
