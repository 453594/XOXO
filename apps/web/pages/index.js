import Link from "next/link";
import { useEffect, useState } from "react";
import Shell from "../components/Shell";

const API = process.env.NEXT_PUBLIC_API_BASE;

function VideoGrid({ items }) {
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))",
        gap: 14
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
          <div style={{ height: 120, background: "#111" }}>
            {v.coverUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={v.coverUrl}
                alt={v.title}
                style={{ width: "100%", height: "100%", objectFit: "cover" }}
              />
            ) : null}
          </div>
          <div style={{ padding: 10 }}>
            <div style={{ fontWeight: 650, fontSize: 14, lineHeight: 1.25 }}>{v.title}</div>
            <div style={{ marginTop: 6, fontSize: 12, opacity: 0.7 }}>{v.tags ? v.tags : ""}</div>
          </div>
        </Link>
      ))}
    </div>
  );
}

export default function Home() {
  const [featured, setFeatured] = useState(null);
  const [latest, setLatest] = useState([]);
  const [trending, setTrending] = useState([]);

  useEffect(() => {
    (async () => {
      const [f, l, t] = await Promise.all([
        fetch(`${API}/videos/featured`).then((r) => r.json()).catch(() => ({})),
        fetch(`${API}/videos/latest`).then((r) => r.json()).catch(() => ({})),
        fetch(`${API}/videos/trending`).then((r) => r.json()).catch(() => ({}))
      ]);
      setFeatured(f.item || null);
      setLatest(l.items || []);
      setTrending(t.items || []);
    })();
  }, []);

  return (
    <Shell>
      <section
        style={{
          display: "grid",
          gridTemplateColumns: "1.2fr 0.8fr",
          gap: 16,
          alignItems: "stretch",
          marginBottom: 18
        }}
      >
        <div
          style={{
            position: "relative",
            borderRadius: 18,
            overflow: "hidden",
            border: "1px solid rgba(212,175,55,0.18)",
            background: "linear-gradient(135deg, rgba(212,175,55,0.18), rgba(255,255,255,0.03))",
            minHeight: 260
          }}
        >
          {featured?.coverUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={featured.coverUrl}
              alt={featured.title}
              style={{
                position: "absolute",
                inset: 0,
                width: "100%",
                height: "100%",
                objectFit: "cover",
                opacity: 0.6
              }}
            />
          ) : null}
          <div
            style={{
              position: "absolute",
              inset: 0,
              background:
                "linear-gradient(90deg, rgba(0,0,0,0.85), rgba(0,0,0,0.35), rgba(0,0,0,0.2))"
            }}
          />
          <div style={{ position: "relative", padding: 18, maxWidth: 680 }}>
            <div style={{ color: "#d4af37", fontWeight: 900, letterSpacing: 1, fontSize: 12 }}>FEATURED</div>
            <h1 style={{ margin: "10px 0 6px", fontSize: 30, lineHeight: 1.1 }}>
              {featured?.title || "在后台设置一个首页推荐视频"}
            </h1>
            <p style={{ margin: 0, opacity: 0.8, maxWidth: 540 }}>
              {featured?.description || "进入管理后台发布/设置 featured，即可显示在这里。"}
            </p>
            <div style={{ marginTop: 14, display: "flex", gap: 10, flexWrap: "wrap" }}>
              {featured?.id ? (
                <Link
                  href={`/watch/${featured.id}`}
                  style={{
                    padding: "10px 14px",
                    background: "#d4af37",
                    color: "#08080b",
                    borderRadius: 12,
                    fontWeight: 900,
                    textDecoration: "none"
                  }}
                >
                  立即播放
                </Link>
              ) : (
                <Link
                  href="/admin"
                  style={{
                    padding: "10px 14px",
                    background: "#d4af37",
                    color: "#08080b",
                    borderRadius: 12,
                    fontWeight: 900,
                    textDecoration: "none"
                  }}
                >
                  去后台设置
                </Link>
              )}
              <Link
                href="/videos"
                style={{
                  padding: "10px 14px",
                  border: "1px solid rgba(212,175,55,0.35)",
                  borderRadius: 12,
                  fontWeight: 800,
                  textDecoration: "none",
                  color: "#eaeaea"
                }}
              >
                查看更多
              </Link>
            </div>
          </div>
        </div>

        <div
          style={{
            borderRadius: 18,
            border: "1px solid rgba(212,175,55,0.12)",
            background: "rgba(255,255,255,0.03)",
            padding: 16
          }}
        >
          <div style={{ fontWeight: 900, color: "#d4af37" }}>试看规则</div>
          <ul style={{ margin: "10px 0 0", paddingLeft: 18, opacity: 0.85, fontSize: 14, lineHeight: 1.6 }}>
            <li>每日试看：UTC 累计 {Math.round(3600 / 60)} 分钟（可在 API 配置）</li>
            <li>试看用尽：页面会给出客服链接</li>
            <li>会员：由管理员后台手动授予/撤销</li>
          </ul>
        </div>
      </section>

      <section style={{ marginTop: 10 }}>
        <h2 style={{ margin: "18px 0 10px", fontSize: 18, letterSpacing: 0.5 }}>最新上架</h2>
        <VideoGrid items={latest} />
      </section>

      <section style={{ marginTop: 24 }}>
        <h2 style={{ margin: "18px 0 10px", fontSize: 18, letterSpacing: 0.5 }}>热门推荐</h2>
        <VideoGrid items={trending} />
      </section>

      <footer
        style={{
          marginTop: 32,
          paddingTop: 18,
          borderTop: "1px solid rgba(212,175,55,0.12)",
          opacity: 0.75,
          fontSize: 12
        }}
      >
        <div>© {new Date().getFullYear()} XOXOXOO · Terms/Privacy (todo)</div>
      </footer>
    </Shell>
  );
}
