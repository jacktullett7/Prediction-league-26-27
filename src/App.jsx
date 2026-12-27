import { useState } from "react";
import { Trophy, Calendar, Zap, Target, Square, Users, MessageSquare, Sparkles, TrendingUp, Swords, Crown } from "lucide-react";
import data from "./data.js";

function fmtDate(d) {
  if (!d) return "";
  const date = new Date(d + (d.length === 10 ? "T00:00" : ""));
  if (isNaN(date)) return d;
  return date.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
}

function fmtDeadline(d) {
  if (!d) return "";
  const date = new Date(d);
  if (isNaN(date)) return d;
  return date.toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

// Sort pick lists by last name (e.g. "Virgil van Dijk" sorts under "van Dijk")
const NAME_PARTICLES = new Set(["van", "von", "de", "da", "di", "del", "der", "den", "la", "le", "mac"]);
const SURNAME_OVERRIDES = { "Jorgen Strand Larsen": "Strand Larsen" };
function lastNameKey(name) {
  const clean = name.replace(/\s+x\d+$/i, "").trim();
  if (SURNAME_OVERRIDES[clean]) return SURNAME_OVERRIDES[clean];
  const parts = clean.split(/\s+/);
  if (parts.length === 1) return clean;
  for (let i = 1; i < parts.length; i++) {
    if (NAME_PARTICLES.has(parts[i].toLowerCase())) return parts.slice(i).join(" ");
  }
  return parts[parts.length - 1];
}
function byLastName(a, b) {
  const opts = { sensitivity: "base" };
  return lastNameKey(a).localeCompare(lastNameKey(b), undefined, opts) || a.localeCompare(b, undefined, opts);
}

function parseScore(r) {
  const m = /^\s*(\d+)\s*[-–]\s*(\d+)\s*$/.exec(r || "");
  return m ? [Number(m[1]), Number(m[2])] : null;
}

function daysUntil(d) {
  const date = new Date(d);
  if (isNaN(date)) return null;
  return Math.ceil((date - new Date()) / (1000 * 60 * 60 * 24));
}

export default function App() {
  const [openScorer, setOpenScorer] = useState(null);
  const [openCard, setOpenCard] = useState(null);
  const [openBonus, setOpenBonus] = useState(null);
  const [openWildcard, setOpenWildcard] = useState(null);
  const [openGraph, setOpenGraph] = useState(null);
  const [tab, setTab] = useState("league");
  const [cupRound, setCupRound] = useState("final");

  const players = [...data.players].sort((a, b) => a.name.localeCompare(b.name));
  const standings = [...data.players].sort((a, b) => b.points - a.points);
  const playerName = (id) => data.players.find((p) => p.id === id)?.name || "—";
  const totalPlayers = data.players.length;
  const moveFor = (id, pos) => {
    const h = data.positionHistory || [];
    if (h.length < 2) return null;
    const prev = h[h.length - 2].order.indexOf(id) + 1;
    return prev > 0 ? prev - pos : null;
  };
  const cupRd = cupRound === "qf" ? data.cupQF : data.cupRO12;
  const isDrawn = (r) => { const s = parseScore(r); return !!s && s[0] === s[1]; };
  const replayTies = (data.cupDraw?.ties || []).filter((t) => isDrawn(t.result));
  const tieWinner = (t) => {
    const s = parseScore(t.result);
    if (!s) return null;
    if (s[0] !== s[1]) return s[0] > s[1] ? t.homeId : t.awayId;
    const r = t.replay;
    if (!r) return null;
    const rs = parseScore(r.result);
    if (rs && rs[0] !== rs[1]) return rs[0] > rs[1] ? t.homeId : t.awayId;
    return r.winnerId || null;
  };
  const qualifiedIds = (data.cupDraw?.ties || []).map(tieWinner).filter(Boolean);
  const renderTie = (t, result, opts = {}) => {
    const sc = parseScore(result);
    const winner = opts.winnerId || (sc && sc[0] !== sc[1] ? (sc[0] > sc[1] ? t.homeId : t.awayId) : null);
    const homeWon = winner === t.homeId;
    const awayWon = winner === t.awayId;
    const nameStyle = (won, lost) => ({ lineHeight: 1.25, fontWeight: won ? 700 : lost ? 500 : 600, color: lost ? "#8a897c" : "var(--ink)" });
    return (
      <div key={t.id} style={{
        border: t.spicy ? "1px solid var(--amber)" : "1px solid var(--line)",
        background: t.spicy ? "rgba(217,123,43,0.06)" : "transparent",
        borderRadius: 8, padding: "10px 14px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap"
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13.5, flex: 1, minWidth: 0 }}>
          <span style={nameStyle(homeWon, awayWon)}>{playerName(t.homeId)}</span>
          {t.holder === "home" && <Crown size={13} color="var(--amber)" style={{ flexShrink: 0 }} />}
        </div>
        <div style={{ flexShrink: 0, textAlign: "center" }}>
          <div className="mono" style={{ fontSize: 13, color: result ? "var(--ink)" : "#b0aea1", fontWeight: result ? 700 : 400 }}>{result || "v"}</div>
          {opts.tag && <div className="mono" style={{ fontSize: 9.5, fontWeight: 700, color: "var(--amber)", letterSpacing: "0.06em", textTransform: "uppercase" }}>{opts.tag}</div>}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13.5, flex: 1, minWidth: 0, justifyContent: "flex-end" }}>
          {t.holder === "away" && <Crown size={13} color="var(--amber)" style={{ flexShrink: 0 }} />}
          <span style={{ ...nameStyle(awayWon, homeWon), textAlign: "right" }}>{playerName(t.awayId)}</span>
        </div>
        {t.spicy && <span style={{ fontSize: 14, flexShrink: 0 }}>👀</span>}
        {opts.note && <div style={{ flexBasis: "100%", textAlign: "center", fontSize: 11.5, color: "var(--amber)", fontWeight: 600 }}>{opts.note}</div>}
      </div>
    );
  };

  const heroValue = tab === "cup" ? (data.cupDraw?.heroValue || data.cupDraw?.roundShort || "RO24") : String(data.gameweek.number).padStart(2, "0");
  const heroDeadline = tab === "cup" ? data.cupDraw?.deadline : data.gameweek.deadline;
  const heroDeadlineText = tab === "cup" ? data.cupDraw?.deadlineText : null;

  const getPositionSeries = (playerId) => {
    if (!data.positionHistory) return [];
    return data.positionHistory.map((wk) => {
      const idx = wk.order.indexOf(playerId);
      return { week: wk.week, position: idx === -1 ? null : idx + 1 };
    }).filter((p) => p.position !== null);
  };

  return (
    <div style={{ minHeight: "100vh", background: "var(--chalk)", fontFamily: "Inter, sans-serif", color: "var(--ink)", paddingBottom: 64 }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Oswald:wght@500;600;700&family=Inter:wght@400;500;600;700&family=Roboto+Mono:wght@500;700&display=swap');
        :root {
          --navy: #182B49;
          --amber: #D97B2B;
          --chalk: #F5F3EE;
          --ink: #1B1E24;
          --card: #F0C93B;
          --line: #DCD8CC;
        }
        * { box-sizing: border-box; }
        body { margin: 0; }
        .disp { font-family: 'Oswald', sans-serif; text-transform: uppercase; letter-spacing: 0.02em; }
        .mono { font-family: 'Roboto Mono', monospace; }
        .eyebrow { font-family: 'Inter', sans-serif; font-size: 11px; font-weight: 600; letter-spacing: 0.14em; text-transform: uppercase; color: #6b6a5e; }
        select { font-family: 'Inter', sans-serif; border: 1px solid var(--line); border-radius: 6px; padding: 8px 10px; background: #fff; font-size: 14px; }
        select:focus { outline: 2px solid var(--amber); outline-offset: 1px; }
        .row-line + .row-line { border-top: 1px solid var(--line); }
        @media (prefers-reduced-motion: no-preference) {
          .fade-in { animation: fadeIn 0.4s ease both; }
        }
        .fw { position: absolute; width: 5px; height: 5px; margin: -2.5px 0 0 -2.5px; border-radius: 50%; background: var(--c); box-shadow: 0 0 6px var(--c); opacity: 0; animation: fwBurst 3.6s ease-out infinite; }
        @keyframes fwBurst { 0% { opacity: 0; transform: rotate(var(--a)) translateX(0) scale(1); } 6% { opacity: 1; } 70% { opacity: 0.9; } 100% { opacity: 0; transform: rotate(var(--a)) translateX(var(--d)) scale(0.3); } }
        .twinkle { position: absolute; color: #FFD966; animation: twinkle 2.4s ease-in-out infinite; }
        @keyframes twinkle { 0%,100% { opacity: 0.2; transform: scale(0.7); } 50% { opacity: 1; transform: scale(1.2); } }
        @media (prefers-reduced-motion: reduce) { .fw { animation: none; opacity: 0.8; transform: rotate(var(--a)) translateX(var(--d)); } .twinkle { animation: none; opacity: 0.7; } }
        .snow { position: absolute; top: -14px; color: rgba(255,255,255,0.55); animation: snowFall linear infinite; }
        @keyframes snowFall { from { transform: translateY(0) rotate(0deg); } to { transform: translateY(260px) rotate(180deg); } }
        @media (prefers-reduced-motion: reduce) { .snow { animation: none; top: 30px; } }
        @keyframes fadeIn { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: translateY(0); } }
      `}</style>

      {/* HEADER */}
      <header style={{ background: "var(--navy)", color: "#F6F4EC", position: "relative", overflow: "hidden" }}>
        {data.seasonalBanner && data.seasonalTheme === "nye" && (
          <>
            <div aria-hidden="true" style={{ height: 6, background: "repeating-linear-gradient(135deg, #E8B33A 0 10px, #0B1E3F 10px 20px)" }} />
            <div aria-hidden="true" style={{ position: "absolute", inset: 0, pointerEvents: "none", background: "radial-gradient(ellipse at 70% 0%, rgba(232,179,58,0.14), transparent 60%)" }} />
            <div aria-hidden="true" style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
              {[
                { x: 14, y: 38, d: 0, c: "#FFD966", r: 46 },
                { x: 46, y: 24, d: 1.2, c: "#FF6B8A", r: 56 },
                { x: 78, y: 44, d: 2.3, c: "#7FD6FF", r: 50 },
                { x: 92, y: 22, d: 0.6, c: "#B58CFF", r: 42 },
                { x: 30, y: 62, d: 1.8, c: "#7DFFB0", r: 40 },
              ].map((b, bi) => (
                <div key={bi} style={{ position: "absolute", left: b.x + "%", top: b.y + "%", width: 0, height: 0 }}>
                  {Array.from({ length: 14 }).map((_, i) => (
                    <span key={i} className="fw" style={{ "--a": (i * 360 / 14) + "deg", "--d": b.r + "px", "--c": b.c, animationDelay: b.d + "s" }} />
                  ))}
                </div>
              ))}
              {[[8, 14], [24, 70], [38, 12], [58, 66], [66, 14], [84, 72], [97, 50]].map(([l, t], i) => (
                <span key={i} className="twinkle" style={{ left: l + "%", top: t + "%", fontSize: 9 + (i % 3) * 3, animationDelay: (i * 0.35) + "s" }}>✦</span>
              ))}
            </div>
          </>
        )}
        {data.seasonalBanner && data.seasonalTheme !== "nye" && (
          <>
            <div aria-hidden="true" style={{ height: 6, background: "repeating-linear-gradient(135deg, #C23B3B 0 10px, #F6F4EC 10px 20px)" }} />
            <div aria-hidden="true" style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
              {[6, 14, 23, 31, 42, 51, 60, 68, 77, 85, 93].map((left, i) => (
                <span key={i} className="snow" style={{ left: left + "%", animationDelay: (i * 0.9) + "s", animationDuration: (7 + (i % 4) * 2) + "s", fontSize: 8 + (i % 3) * 3 }}>❄</span>
              ))}
            </div>
          </>
        )}
        <div style={{ maxWidth: 1000, margin: "0 auto", padding: "20px 20px 0", position: "relative" }}>
          <h1 className="disp" style={{ fontSize: 26, fontWeight: 700, margin: 0 }}>{data.leagueName}</h1>
          {data.seasonalBanner && (
            <div className="disp" style={{ display: "inline-flex", alignItems: "center", gap: 6, marginTop: 8, padding: "4px 12px", borderRadius: 999, background: data.seasonalTheme === "nye" ? "#E8B33A" : "#C23B3B", color: data.seasonalTheme === "nye" ? "#0B1E3F" : "inherit", fontWeight: data.seasonalTheme === "nye" ? 700 : 400, border: "1px solid rgba(255,255,255,0.35)", fontSize: 12, letterSpacing: "0.08em" }}>
              <span aria-hidden="true">{data.seasonalTheme === "nye" ? "🎆" : "🎄"}</span>{data.seasonalBanner}<span aria-hidden="true">{data.seasonalTheme === "nye" ? "🥂" : "⚽"}</span>
            </div>
          )}
        </div>

        {/* SCOREBOARD HERO */}
        <div style={{ maxWidth: 1000, margin: "0 auto", padding: "24px 20px 28px" }}>
          <div style={{
            display: "grid", gridTemplateColumns: "auto 1fr", gap: 18, alignItems: "center",
            background: "rgba(0,0,0,0.22)", border: "1px solid rgba(255,255,255,0.12)", borderRadius: 10, padding: "22px 24px"
          }}>
            <div>
              <div className="eyebrow" style={{ color: "#C7CEDA" }}>{tab === "cup" ? (data.cupDraw?.heroLabel || "Round") : "Gameweek"}</div>
              <div className="mono" style={{ fontSize: heroValue.length > 4 ? 40 : 56, fontWeight: 700, color: "var(--card)", lineHeight: 1 }}>
                {heroValue}
              </div>
            </div>
            <div style={{ borderLeft: "1px solid rgba(255,255,255,0.15)", paddingLeft: 18 }}>
              <div className="eyebrow" style={{ color: "#C7CEDA" }}>{tab === "cup" ? "Prediction deadline" : "Picks deadline"}</div>
              <div className="mono" style={{ fontSize: tab === "cup" ? 17 : 20, fontWeight: 700 }}>{heroDeadlineText ? heroDeadlineText : heroDeadline ? fmtDeadline(heroDeadline) : (tab === "cup" ? "TBA" : "TBC")}</div>
              {heroDeadline && daysUntil(heroDeadline) !== null && (
                <div style={{ fontSize: 13, color: "#C7CEDA", marginTop: 2 }}>
                  {daysUntil(heroDeadline) > 0
                    ? `${daysUntil(heroDeadline)} day${daysUntil(heroDeadline) === 1 ? "" : "s"} to go`
                    : daysUntil(heroDeadline) === 0 ? "Today" : "Deadline passed"}
                </div>
              )}
            </div>
          </div>
        </div>
      

        {/* TABS */}
        <div style={{ maxWidth: 1000, margin: "0 auto", padding: "0 20px", display: "flex", gap: 8 }}>
          {[["league", "League", Trophy], ["cup", "Cup", Swords]].map(([key, label, Icon]) => {
            const active = tab === key;
            return (
              <button
                key={key}
                onClick={() => setTab(key)}
                style={{
                  flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
                  padding: "13px 10px", border: "none", cursor: "pointer", font: "inherit",
                  borderRadius: "10px 10px 0 0",
                  background: active ? "var(--chalk)" : key === "cup" ? "var(--amber)" : "rgba(255,255,255,0.12)",
                  color: active ? "var(--navy)" : key === "cup" ? "#1B1E24" : "#F6F4EC",
                  fontWeight: 700, fontSize: 13.5, letterSpacing: "0.02em"
                }}
              >
                <Icon size={15} />
                <span className="disp" style={{ fontSize: 13.5 }}>{label}</span>
              </button>
            );
          })}
        </div>
      </header>

      <main style={{ maxWidth: 1000, margin: "0 auto", padding: "0 20px" }}>


        {/* CUP TAB */}
        {tab === "cup" && (
          <div>
            {/* ROUND TABS */}
            <div style={{ display: "flex", gap: 6, marginTop: 20, overflowX: "auto" }}>
              {[["ro24", data.cupDraw?.roundShort || "RO24"], ["replays", "Replays"], ["ro12", "RO12"], ["qf", "QF"], ["sf", "SF"], ["final", "Final"]].map(([key, label]) => {
                const active = cupRound === key;
                return (
                  <button key={key} onClick={() => setCupRound(key)} style={{
                    flex: 1, padding: "10px 6px", cursor: "pointer", font: "inherit", borderRadius: 999, whiteSpace: "nowrap",
                    border: active ? "1px solid var(--navy)" : "1px solid var(--line)",
                    background: active ? "var(--navy)" : "#fff", color: active ? "#F6F4EC" : "var(--ink)"
                  }}>
                    <span className="disp" style={{ fontSize: 12.5, letterSpacing: "0.01em" }}>{label}</span>
                  </button>
                );
              })}
            </div>

            {cupRound === "ro24" && data.cupDraw && data.cupDraw.ties && data.cupDraw.ties.length > 0 && (
              <section style={{ marginTop: 20, background: "#fff", border: "1px solid var(--line)", borderRadius: 10, padding: "16px 18px" }} className="fade-in">
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <Swords size={16} color="var(--amber)" />
                    <h2 className="disp" style={{ fontSize: 15, margin: 0 }}>{data.cupDraw.round} {data.cupDraw.ties.some((t) => t.result) ? "results" : "draw"}</h2>
                  </div>
                  {data.cupDraw.playBy && !data.cupDraw.ties.every((t) => t.result) && (
                    <span className="mono" style={{ fontSize: 12, color: "var(--amber)", fontWeight: 700 }}>Ties played by {data.cupDraw.playBy}</span>
                  )}
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 10, marginTop: 14 }}>
                  {data.cupDraw.ties.map((t) => renderTie(t, t.result, { tag: isDrawn(t.result) ? "Replay" : null }))}
                </div>
                <div style={{ fontSize: 11.5, color: "#8a897c", marginTop: 10 }}>
                  <Crown size={11} color="var(--amber)" style={{ verticalAlign: -1, marginRight: 4 }} />
                  denotes current holder
                </div>
              </section>
            )}

            {cupRound === "replays" && (
              <section style={{ marginTop: 20, background: "#fff", border: "1px solid var(--amber)", borderRadius: 10, padding: "16px 18px" }} className="fade-in">
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <Swords size={16} color="var(--amber)" />
                    <h2 className="disp" style={{ fontSize: 15, margin: 0 }}>Replays</h2>
                  </div>
                  {data.cupDraw?.replayDates && (
                    <span className="mono" style={{ fontSize: 12, color: "var(--amber)", fontWeight: 700 }}>
                      {replayTies.every((t) => t.replay) ? `Played ${data.cupDraw.replayDates}` : `To be played ${data.cupDraw.replayDates}`}
                    </span>
                  )}
                </div>
                {replayTies.length === 0 ? (
                  <div style={{ fontSize: 13, color: "#6b6a5e", marginTop: 10 }}>No replays.</div>
                ) : (
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 10, marginTop: 14 }}>
                    {replayTies.map((t) => renderTie(t, t.replay?.result, { note: t.replay?.note, winnerId: t.replay?.winnerId }))}
                  </div>
                )}
                <div style={{ fontSize: 11.5, color: "#8a897c", marginTop: 10 }}>Replays from the {data.cupDraw?.round} drawn ties</div>
              </section>
            )}

            {(cupRound === "ro12" || (cupRound === "qf" && data.cupQF?.ties?.length > 0)) && (cupRound === "qf" ? data.cupQF : cupRd) && (
              <>
                <section style={{ marginTop: 20, background: "#fff", border: "1px solid var(--line)", borderRadius: 10, padding: "16px 18px" }} className="fade-in">
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <Swords size={16} color="var(--amber)" />
                      <h2 className="disp" style={{ fontSize: 15, margin: 0 }}>{cupRd.round} {cupRd.ties.some((t) => t.result) ? "results" : "draw"}</h2>
                    </div>
                    {cupRd.playBy && !cupRd.ties.every((t) => t.result) && (
                      <span className="mono" style={{ fontSize: 12, color: "var(--amber)", fontWeight: 700 }}>Ties played by {cupRd.playBy}</span>
                    )}
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 10, marginTop: 14 }}>
                    {cupRd.ties.map((t) => {
                      const ll = cupRound !== "ro12" ? null : (data.cupQF?.luckyLoserIds || []).find((id) => id === t.homeId || id === t.awayId);
                      return renderTie(t, t.result, { tag: isDrawn(t.result) && !t.winnerId ? "Replay" : null, winnerId: t.winnerId, note: t.note || (ll ? `${playerName(ll)} goes through as a best loser` : null) });
                    })}
                  </div>
                </section>
              </>
            )}

        {cupRound === "qf" && data.cupQF && !(data.cupQF.ties && data.cupQF.ties.length > 0) && (
              <section style={{ marginTop: 20, background: "#fff", border: "1px solid var(--amber)", borderRadius: 10, padding: "16px 18px" }} className="fade-in">
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <Trophy size={16} color="var(--amber)" />
                  <h2 className="disp" style={{ fontSize: 15, margin: 0 }}>{data.cupQF.round}</h2>
                </div>
                <div style={{ fontSize: 13, color: "#6b6a5e", margin: "6px 0 14px" }}>Predictions due TBA · Quarter finals draw coming soon</div>
                <div className="eyebrow" style={{ marginBottom: 8 }}>The last 8 ({data.cupQF.playerIds.length})</div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 8 }}>
                  {data.cupQF.playerIds.map((id) => {
                    const lucky = (data.cupQF.luckyLoserIds || []).includes(id);
                    return (
                      <div key={id} style={{ border: lucky ? "1px solid var(--amber)" : "1px solid var(--line)", background: lucky ? "rgba(217,123,43,0.06)" : "transparent", borderRadius: 8, padding: "10px 12px", fontSize: 13.5, fontWeight: 600, lineHeight: 1.25 }}>
                        {playerName(id)}
                        {lucky && <div className="mono" style={{ fontSize: 9.5, fontWeight: 700, color: "var(--amber)", letterSpacing: "0.06em", textTransform: "uppercase", marginTop: 2 }}>Best loser</div>}
                      </div>
                    );
                  })}
                </div>
                <div style={{ fontSize: 11.5, color: "#8a897c", marginTop: 12 }}>
                  The two highest-scoring losers from the Round of 12 also go through.
                </div>
              </section>
            )}

        {cupRound === "sf" && data.cupSF && (
              <section style={{ marginTop: 20, background: "#fff", border: "1px solid var(--line)", borderRadius: 10, padding: "16px 18px" }} className="fade-in">
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <Swords size={16} color="var(--amber)" />
                  <h2 className="disp" style={{ fontSize: 15, margin: 0 }}>{data.cupSF.round} results</h2>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 10, marginTop: 14 }}>
                  {(data.cupSF.ties || []).map((t) => renderTie(t, t.result, { winnerId: t.winnerId, note: t.note }))}
                </div>
              </section>
            )}

        {cupRound === "final" && data.cupFinal && (
              <section style={{ marginTop: 20, background: "#fff", border: "1px solid var(--amber)", borderRadius: 10, padding: "16px 18px" }} className="fade-in">
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <Trophy size={16} color="var(--amber)" />
                  <h2 className="disp" style={{ fontSize: 15, margin: 0 }}>{data.cupFinal.round}</h2>
                </div>
                <div style={{ fontSize: 13, color: "#6b6a5e", margin: "6px 0 14px" }}>Predictions due {data.cupFinal.playBy}</div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: 10 }}>
                  {data.cupFinal.ties.map((t) => renderTie(t, t.result, {}))}
                </div>
              </section>
            )}

            {/* CUPS */}
        <section style={{ marginTop: 20, background: "#fff", border: "1px solid var(--line)", borderRadius: 10, padding: "16px 18px" }} className="fade-in">
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
            <Calendar size={16} color="var(--amber)" />
            <h2 className="disp" style={{ fontSize: 15, margin: 0 }}>Cup dates</h2>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
            {data.cups.map((c) => (
              <div key={c.id} style={{ border: "1px solid var(--line)", borderRadius: 8, padding: "10px 14px", minWidth: 200 }}>
                <div style={{ fontWeight: 600, fontSize: 14 }}>{c.name}</div>
                <div className="mono" style={{ fontSize: 13, color: "var(--amber)" }}>{c.status || fmtDate(c.date)}</div>
              </div>
            ))}
          </div>
        </section>

          </div>
        )}

        {tab === "league" && (
          <div>
        {/* CUP TEASER */}
        {data.cupTeaser && (
          <div style={{
            marginTop: 20, background: "linear-gradient(90deg, var(--amber), #C9971F)", borderRadius: 10,
            padding: "12px 18px", display: "flex", alignItems: "center", gap: 10, color: "#1B1E24"
          }} className="fade-in">
            <Sparkles size={16} />
            <span style={{ fontWeight: 700, fontSize: 13.5 }}>{data.cupTeaser}</span>
          </div>
        )}


        {/* PREDICTIONS OF THE WEEK */}
        {data.predictionsOfWeek && data.predictionsOfWeek.length > 0 && (
          <section style={{ marginTop: 28, background: "#fff", border: "1px solid var(--line)", borderRadius: 10, padding: "14px 18px" }} className="fade-in">
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
              <MessageSquare size={15} color="var(--amber)" />
              <h2 className="disp" style={{ fontSize: 14, margin: 0 }}>Predictions of the week</h2>
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              {data.predictionsOfWeek.map((p) => (
                <div key={p.id} className="row-line" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 0", gap: 10, flexWrap: "wrap" }}>
                  <span style={{ fontWeight: 600, fontSize: 13.5 }}>{p.label || playerName(p.playerId)}</span>
                  <span className="mono" style={{ fontSize: 13.5, color: "var(--amber)", fontWeight: 700 }}>{p.prediction}</span>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* TABLE + TOP SCORER */}
        <div style={{ display: "flex", flexDirection: "column", gap: 20, marginTop: 28 }} className="fade-in">
          <section style={{ background: "#fff", border: "1px solid var(--line)", borderRadius: 10, overflow: "hidden" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "14px 18px", borderBottom: "1px solid var(--line)" }}>
              <Trophy size={16} color="var(--amber)" />
              <h2 className="disp" style={{ fontSize: 15, margin: 0 }}>League table</h2>
            </div>
            <div>
              <div style={{ display: "grid", gridTemplateColumns: "40px 1fr 44px 70px", padding: "8px 18px", fontSize: 11 }} className="eyebrow">
                <span>Pos</span><span>Player</span><span style={{ textAlign: "center" }}>+/-</span><span style={{ textAlign: "right" }}>Pts</span>
              </div>
              {standings.map((p, i) => {
                const pos = i + 1;
                const total = standings.length;
                const isPrize = pos <= 5;
                const isRelegation = pos > total - 3;
                const posColor = isRelegation ? "#C23B3B" : isPrize ? "var(--amber)" : "#8a897c";
                return (
                  <div key={p.id} className="row-line" style={{ display: "grid", gridTemplateColumns: "40px 1fr 44px 70px", alignItems: "center", padding: "10px 18px", gap: 8 }}>
                    <span className="mono" style={{ fontWeight: 700, color: posColor }}>{pos}</span>
                    <span style={{ fontWeight: 600 }}>{p.name}</span>
                    {(() => {
                      const m = moveFor(p.id, pos);
                      if (m === null) return <span />;
                      const c = m > 0 ? "#2E8B57" : m < 0 ? "#C23B3B" : "#8a897c";
                      return (
                        <span className="mono" style={{ textAlign: "center", fontSize: 11, fontWeight: 700, color: c, whiteSpace: "nowrap" }}>
                          {m > 0 ? "▲" : m < 0 ? "▼" : "▬"}{m !== 0 ? Math.abs(m) : ""}
                        </span>
                      );
                    })()}
                    <span className="mono" style={{ textAlign: "right", fontWeight: 700 }}>{p.points}</span>
                  </div>
                );
              })}
            </div>
          </section>

          <section style={{ background: "var(--navy)", color: "#fff", borderRadius: 10, padding: "20px 24px", display: "flex", alignItems: "center", gap: 24, flexWrap: "wrap" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 200 }}>
              <Zap size={16} color="var(--card)" />
              <h2 className="disp" style={{ fontSize: 14, margin: 0 }}>Top scorer, last week</h2>
            </div>
            {data.topScorer.playerIds && data.topScorer.playerIds.length > 0 ? (
              <div style={{ display: "flex", alignItems: "baseline", gap: 12, flexWrap: "wrap" }}>
                <div className="disp" style={{ fontSize: 26, fontWeight: 700 }}>
                  {data.topScorer.playerIds.map((id) => playerName(id)).join(" & ")}
                </div>
                <div className="mono" style={{ fontSize: 15, color: "var(--card)" }}>{data.topScorer.points} pts · GW{data.topScorer.week}</div>
              </div>
            ) : (
              <div style={{ fontSize: 14, color: "#C7CEDA" }}>No result yet — check back after gameweek 1.</div>
            )}
          </section>
        </div>

        {/* POSITION TRACKER */}
        {data.positionHistory && data.positionHistory.length > 0 && (
          <section style={{ marginTop: 20, background: "#fff", border: "1px solid var(--line)", borderRadius: 10, padding: "16px 18px" }} className="fade-in">
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
              <TrendingUp size={16} color="var(--amber)" />
              <h2 className="disp" style={{ fontSize: 15, margin: 0 }}>Position tracker</h2>
            </div>
            <select style={{ maxWidth: 280, width: "100%" }} value={openGraph || ""} onChange={(e) => setOpenGraph(e.target.value || null)}>
              <option value="">Select a player…</option>
              {players.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            {openGraph && (() => {
              const series = getPositionSeries(openGraph);
              if (!series.length) return (
                <div style={{ marginTop: 14, fontSize: 13, color: "#b0aea1" }}>No position history yet</div>
              );
              const W = 680, H = 260, padL = 34, padR = 16, padT = 16, padB = 34;
              const plotW = W - padL - padR, plotH = H - padT - padB;
              const minWeek = series[0].week, maxWeek = series[series.length - 1].week;
              const weekSpan = Math.max(1, maxWeek - minWeek);
              const x = (wk) => padL + ((wk - minWeek) / weekSpan) * plotW;
              const y = (pos) => padT + ((pos - 1) / (totalPlayers - 1)) * plotH;
              const points = series.map((p) => `${x(p.week)},${y(p.position)}`).join(" ");
              const current = series[series.length - 1];
              const best = series.reduce((a, b) => (b.position < a.position ? b : a), series[0]);
              return (
                <div style={{ marginTop: 14, paddingTop: 14, borderTop: "1px solid var(--line)" }}>
                  <div className="eyebrow" style={{ marginBottom: 8 }}>{playerName(openGraph)}'s position by gameweek</div>
                  <div style={{ display: "flex", gap: 18, marginBottom: 10, flexWrap: "wrap" }}>
                    <div>
                      <span style={{ fontSize: 12, color: "#8a897c" }}>Current: </span>
                      <span className="mono" style={{ fontWeight: 700, color: "var(--amber)" }}>{current.position}{current.position === 1 ? "st" : current.position === 2 ? "nd" : current.position === 3 ? "rd" : "th"}</span>
                    </div>
                    <div>
                      <span style={{ fontSize: 12, color: "#8a897c" }}>Best: </span>
                      <span className="mono" style={{ fontWeight: 700 }}>{best.position}{best.position === 1 ? "st" : best.position === 2 ? "nd" : best.position === 3 ? "rd" : "th"} <span style={{ color: "#b0aea1", fontWeight: 500 }}>(GW{best.week})</span></span>
                    </div>
                  </div>
                  <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: "auto", display: "block" }}>
                    {[1, Math.round(totalPlayers / 2), totalPlayers].map((pos) => (
                      <g key={pos}>
                        <line x1={padL} x2={W - padR} y1={y(pos)} y2={y(pos)} stroke="var(--line)" strokeWidth="1" />
                        <text x={padL - 8} y={y(pos)} textAnchor="end" dominantBaseline="middle" fontSize="11" fill="#8a897c" fontFamily="Roboto Mono, monospace">{pos}</text>
                      </g>
                    ))}
                    {series.map((p) => (
                      <text key={p.week} x={x(p.week)} y={H - 10} textAnchor="middle" fontSize="11" fill="#8a897c" fontFamily="Roboto Mono, monospace">GW{p.week}</text>
                    ))}
                    <polyline points={points} fill="none" stroke="var(--navy)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
                    {series.map((p) => (
                      <circle key={p.week} cx={x(p.week)} cy={y(p.position)} r="5" fill={p.week === current.week ? "var(--amber)" : "var(--navy)"} stroke="#fff" strokeWidth="1.5" />
                    ))}
                  </svg>
                </div>
              );
            })()}
          </section>
        )}

        {/* THIS WEEK'S PREDICTIONS */}
        <section style={{ marginTop: 20, background: "#fff", border: "1px solid var(--line)", borderRadius: 10, padding: "16px 18px" }} className="fade-in">
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
            <Calendar size={16} color="var(--amber)" />
            <h2 className="disp" style={{ fontSize: 15, margin: 0 }}>This week's predictions</h2>
          </div>
          <div style={{ fontSize: 12.5, color: "#6b6a5e", marginBottom: 12 }}>Gameweek {data.gameweek.number} fixtures</div>
          {data.fixtures.every((f) => !f.home && !f.away) ? (
            <div style={{ textAlign: "center", fontSize: 13.5, color: "#b0aea1", fontStyle: "italic", padding: "10px 4px" }}>
              {data.gameweek.fixturesReleaseNote || "Released soon"}
            </div>
          ) : (
          <div style={{ display: "flex", flexDirection: "column" }}>
            {data.fixtures.map((f) => (
              <div key={f.id} className="row-line" style={{ padding: "10px 4px" }}>
                {f.home || f.away ? (
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 10, fontSize: 14, fontWeight: 600 }}>
                    <span>{f.home || "TBC"}</span>
                    <span className="mono" style={{ color: "#b0aea1" }}>–</span>
                    <span>{f.away || "TBC"}</span>
                  </div>
                ) : (
                  <div style={{ textAlign: "center", fontSize: 13.5, color: "#b0aea1", fontStyle: "italic" }}>{data.gameweek.fixturesReleaseNote || "Released soon"}</div>
                )}
              </div>
            ))}
          </div>
          )}
        </section>


        {/* WILDCARDS EXPLAINER */}
        <section style={{ marginTop: 20 }} className="fade-in">
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
            <Target size={16} color="var(--amber)" />
            <h2 className="disp" style={{ fontSize: 15, margin: 0 }}>Wildcards explained</h2>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12 }}>
            {data.wildcards.map((w) => (
              <div key={w.id} style={{ background: "#fff", border: "1px solid var(--line)", borderRadius: 10, padding: 16 }}>
                <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 6 }}>{w.name}</div>
                <div style={{ fontSize: 13.5, color: "#4a4a42", lineHeight: 1.5 }}>{w.description}</div>
                <div className="mono" style={{ fontSize: 12, color: "var(--amber)", marginTop: 8 }}>{w.total}× per player</div>
              </div>
            ))}
          </div>
        </section>

        {/* WILDCARD TRACKER */}
        <section style={{ marginTop: 20, background: "#fff", border: "1px solid var(--line)", borderRadius: 10, overflow: "auto" }} className="fade-in">
          <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "14px 18px", borderBottom: "1px solid var(--line)" }}>
            <Users size={16} color="var(--amber)" />
            <h2 className="disp" style={{ fontSize: 15, margin: 0 }}>Wildcards remaining</h2>
          </div>
          <div style={{ padding: 18 }}>
            <select style={{ maxWidth: 280, width: "100%" }} value={openWildcard || ""} onChange={(e) => setOpenWildcard(e.target.value || null)}>
              <option value="">Select a player…</option>
              {players.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            {openWildcard && (
              <div style={{ marginTop: 14, paddingTop: 14, borderTop: "1px solid var(--line)" }}>
                <div className="eyebrow" style={{ marginBottom: 8 }}>{playerName(openWildcard)}'s wildcards remaining</div>
                <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 8 }}>
                  {data.wildcards.map((w) => {
                    const remaining = data.wildcardRemaining[openWildcard]?.[w.id] ?? 0;
                    return (
                      <li key={w.id} style={{ display: "flex", justifyContent: "space-between", gap: 12, fontSize: 14, maxWidth: 360 }}>
                        <span style={{ color: "#6b6a5e" }}>{w.name}</span>
                        <span className="mono" style={{ fontWeight: 700, color: remaining === 0 ? "#b0aea1" : "var(--amber)" }}>
                          {remaining}<span style={{ color: "#b0aea1", fontWeight: 500 }}>/{w.total}</span>
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>
        </section>

        {/* GOALSCORER PICKS */}
        <section style={{ marginTop: 20, background: "#fff", border: "1px solid var(--line)", borderRadius: 10, padding: "16px 18px" }} className="fade-in">
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
            <Target size={16} color="var(--amber)" />
            <h2 className="disp" style={{ fontSize: 15, margin: 0 }}>Goalscorer picks</h2>
          </div>
          <select style={{ maxWidth: 280, width: "100%" }} value={openScorer || ""} onChange={(e) => setOpenScorer(e.target.value || null)}>
            <option value="">Select a player…</option>
            {players.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          {openScorer && (
            <div style={{ marginTop: 14, paddingTop: 14, borderTop: "1px solid var(--line)" }}>
              <div className="eyebrow" style={{ marginBottom: 8 }}>{playerName(openScorer)}'s goalscorer picks</div>
              {(data.goalscorerPicks[openScorer] || []).length ? (
                <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 6 }}>
                  {[...(data.goalscorerPicks[openScorer] || [])].sort(byLastName).map((name, idx) => (
                    <li key={idx} style={{ fontSize: 14, fontWeight: 600, color: "var(--amber)" }}>{name}</li>
                  ))}
                </ul>
              ) : (
                <span style={{ color: "#b0aea1", fontSize: 13 }}>No picks yet</span>
              )}
            </div>
          )}
        </section>

        {/* YELLOW CARD PICKS */}
        <section style={{ margin: "20px 0 8px", background: "#fff", border: "1px solid var(--line)", borderRadius: 10, padding: "16px 18px" }} className="fade-in">
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
            <Square size={14} color="var(--card)" fill="var(--card)" />
            <h2 className="disp" style={{ fontSize: 15, margin: 0 }}>Yellow card picks</h2>
          </div>
          <select style={{ maxWidth: 280, width: "100%" }} value={openCard || ""} onChange={(e) => setOpenCard(e.target.value || null)}>
            <option value="">Select a player…</option>
            {players.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          {openCard && (
            <div style={{ marginTop: 14, paddingTop: 14, borderTop: "1px solid var(--line)" }}>
              <div className="eyebrow" style={{ marginBottom: 8 }}>{playerName(openCard)}'s yellow card picks</div>
              {(data.yellowCardPicks[openCard] || []).length ? (
                <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 6 }}>
                  {[...(data.yellowCardPicks[openCard] || [])].sort(byLastName).map((name, idx) => (
                    <li key={idx} style={{ fontSize: 14, fontWeight: 600, color: "#8A6D00" }}>{name}</li>
                  ))}
                </ul>
              ) : (
                <span style={{ color: "#b0aea1", fontSize: 13 }}>No picks yet</span>
              )}
            </div>
          )}
        </section>

        {/* PRE-SEASON BONUS PREDICTIONS */}
        <section style={{ margin: "20px 0 8px", background: "#fff", border: "1px solid var(--line)", borderRadius: 10, overflow: "auto" }} className="fade-in">
          <div style={{ padding: "14px 18px", borderBottom: "1px solid var(--line)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Trophy size={16} color="var(--amber)" />
              <h2 className="disp" style={{ fontSize: 15, margin: 0 }}>Pre-season bonus predictions</h2>
            </div>
            <div style={{ fontSize: 12.5, color: "#6b6a5e", marginTop: 4 }}>10 points per correct prediction, added once each competition ends — 50 points max.</div>
          </div>
          <div style={{ padding: 18 }}>
            <select style={{ maxWidth: 280, width: "100%" }} value={openBonus || ""} onChange={(e) => setOpenBonus(e.target.value || null)}>
              <option value="">Select a player…</option>
              {players.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            {openBonus && (() => {
              const pred = data.preSeasonPredictions[openBonus] || { pl: "", champ: "", faCup: "", leagueCup: "", ucl: "" };
              const fields = [["pl", "Premier League"], ["champ", "Championship"], ["faCup", "FA Cup"], ["leagueCup", "League Cup"], ["ucl", "Champions League"]];
              return (
                <div style={{ marginTop: 14, paddingTop: 14, borderTop: "1px solid var(--line)" }}>
                  <div className="eyebrow" style={{ marginBottom: 8 }}>{playerName(openBonus)}'s bonus predictions</div>
                  <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 8 }}>
                    {fields.map(([key, label]) => (
                      <li key={key} style={{ display: "flex", justifyContent: "space-between", gap: 12, fontSize: 14, maxWidth: 360 }}>
                        <span style={{ color: "#6b6a5e" }}>{label}</span>
                        <span style={{ fontWeight: 700, color: pred[key] ? "var(--amber)" : "#b0aea1" }}>{pred[key] || "—"}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })()}
          </div>
        </section>
          </div>
        )}
      </main>
    </div>
  );
}
