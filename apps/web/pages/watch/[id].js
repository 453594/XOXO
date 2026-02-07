import { useEffect, useRef, useState } from "react";
import Hls from "hls.js";
import Shell from "../../components/Shell";
import { apiFetch, getCsrfToken } from "../../lib/api";

const API = process.env.NEXT_PUBLIC_API_BASE;

function fmt(seconds) {
  const s = Math.max(0, Math.floor(seconds || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, "0")}`;
}

export default function Watch({ id }) {
  const videoRef = useRef(null);
  const [info, setInfo] = useState(null);
  const [auth, setAuth] = useState(null);
  const [msg, setMsg] = useState("");
  const [csrf, setCsrf] = useState(null);
  const [remaining, setRemaining] = useState(null);

  useEffect(() => {
    getCsrfToken().then(setCsrf).catch(() => setCsrf(null));
  }, []);

  useEffect(() => {
    (async () => {
      const r = await fetch(`${API}/videos/${id}`);
      const j = await r.json().catch(() => ({}));
      if (!r.ok) return setMsg(`Video not found: ${JSON.stringify(j)}`);
      setInfo(j.item);
      fetch(`${API}/videos/${id}/view`, { method: "POST" }).catch(() => {});
    })();
  }, [id]);

  useEffect(() => {
    if (!info) return;
    (async () => {
      setMsg("requesting play-token...");
      const j = await apiFetch("/play-token", { method: "POST", body: { videoId: info.id } }).catch((e) => ({ allow: false, reason: e.body?.message || e.message }));
      setAuth(j);

      if (!j.allow) {
        setMsg(`Denied: ${j.reason}`);
        setRemaining(0);
        return;
      }

      if (j.mode === "TRIAL") setRemaining(j.remainingSeconds);
      if (j.mode === "VIP") setRemaining(null);

      const src = info.hlsPath;
      if (!src) {
        setMsg("No hlsPath. Please ask admin to set HLS path.");
        return;
      }

      const video = videoRef.current;
      if (!video) return;

      if (video.canPlayType("application/vnd.apple.mpegurl")) {
        video.src = src;
      } else if (Hls.isSupported()) {
        const hls = new Hls();
        hls.loadSource(src);
        hls.attachMedia(video);
      } else {
        setMsg("HLS not supported in this browser");
      }

      setMsg(`Allowed: ${j.mode}`);
    })();
  }, [info]);

  // heartbeat: accumulate trial time (every 30s)
  useEffect(() => {
    if (!auth?.allow) return;
    if (auth.mode !== "TRIAL") return;

    let stop = false;
    const interval = setInterval(async () => {
      if (stop) return;
      try {
        const token = csrf || (await getCsrfToken());
        const j = await apiFetch("/watch/heartbeat", { method: "POST", body: { seconds: 30 }, csrfToken: token });
        if (typeof j.remainingSeconds === "number") setRemaining(j.remainingSeconds);

        if (j.exhausted) {
          // stop immediately
          const v = videoRef.current;
          if (v) {
            v.pause();
            v.removeAttribute("src");
            v.load();
          }
          setAuth({ allow: false, reason: "TRIAL_EXHAUSTED", csLink: process.env.NEXT_PUBLIC_CS_LINK });
          setMsg("Denied: TRIAL_EXHAUSTED");
        }
      } catch {
        // ignore
      }
    }, 30000);

    return () => {
      stop = true;
      clearInterval(interval);
    };
  }, [auth, csrf]);

  return (
    <Shell>
      <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: 12, maxWidth: 980 }}>
        <h1 style={{ margin: 0 }}>{info?.title || "..."}</h1>

        <div
          style={{
            display: "flex",
            gap: 10,
            flexWrap: "wrap",
            alignItems: "center",
            padding: 12,
            borderRadius: 14,
            border: "1px solid rgba(212,175,55,0.12)",
            background: "rgba(255,255,255,0.03)"
          }}
        >
          <div style={{ opacity: 0.85 }}>状态：{msg}</div>
          <div style={{ flex: 1 }} />
          {auth?.allow && auth.mode === "TRIAL" ? (
            <div style={{ color: "#d4af37", fontWeight: 900 }}>试看剩余：{fmt(remaining)}</div>
          ) : null}
          {auth?.allow && auth.mode === "VIP" ? <div style={{ color: "#d4af37", fontWeight: 900 }}>VIP</div> : null}
          {auth && !auth.allow ? (
            <a
              href={auth.csLink || process.env.NEXT_PUBLIC_CS_LINK}
              target="_blank"
              rel="noreferrer"
              style={{
                padding: "8px 12px",
                background: "#d4af37",
                color: "#08080b",
                borderRadius: 12,
                fontWeight: 900,
                textDecoration: "none"
              }}
            >
              联系客服
            </a>
          ) : null}
        </div>

        <div>
          <video ref={videoRef} controls style={{ width: "100%", borderRadius: 14, background: "#000" }} />
        </div>

        {info?.description ? <p style={{ opacity: 0.85, lineHeight: 1.6 }}>{info.description}</p> : null}
      </div>
    </Shell>
  );
}

export async function getServerSideProps(ctx) {
  return { props: { id: ctx.params.id } };
}
