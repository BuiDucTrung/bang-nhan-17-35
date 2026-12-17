"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { isRed } from "./roulette";
import { ScoreBar, useScore } from "./Wheel";
import { LayoutFooter, Mirror, SidePicker, useSide } from "./tableSide";

/* Layout mù: layout roulette không in số, không in chữ, nhìn từ phía dealer.
   Bàn tay phải: số 0 bên phải, 3 ô "2 to 1" bên trái; hàng 1:1 và hàng Dozen ở phía khách;
   hàng 1-4-7…34 sát ô Dozen, hàng 3-6-9…36 sát dealer. Bàn tay trái: lật gương. */

type Mode = "find" | "read" | "bet";
const MODES: { key: Mode; label: string }[] = [
  { key: "find", label: "Tìm số" },
  { key: "read", label: "Đọc số" },
  { key: "bet", label: "Đặt cược" },
];

/* ---------- Hình học layout (đơn vị của viewBox) ---------- */
const W = 46,
  H = 62,
  X0 = 6,
  COLW = 54, // ô 2 to 1
  XL = X0 + COLW, // mép trái dãy số
  OH = 44, // cao ô cược ngoài
  EY = 6, // hàng 1:1
  DY = EY + OH, // hàng Dozen
  GY = DY + OH, // mép trên dãy số
  ZW = 54,
  ZX = XL + 12 * W,
  VW = ZX + ZW + 6,
  VH = GY + 3 * H + 8;

const colOf = (n: number) => Math.ceil(n / 3) - 1; // 0..11
const rowOf = (n: number) => (n % 3 === 1 ? 0 : n % 3 === 2 ? 1 : 2); // 0 = sát ô Dozen
const cellX = (n: number) => XL + (11 - colOf(n)) * W;
const cellY = (n: number) => GY + rowOf(n) * H;
const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

/* ---------- Ô cược ngoài ---------- */
type OutKind = "column" | "dozen" | "even";
type Out = { id: string; kind: OutKind; name: string; nums: number[]; x: number; y: number; w: number; h: number; tone?: "red" | "black" };

const OUTS: Out[] = [
  ...[0, 1, 2].map((r) => ({
    id: `c${r + 1}`,
    kind: "column" as const,
    name: `Cột ${r + 1} (2 to 1)`,
    nums: range(1, 36).filter((n) => rowOf(n) === r),
    x: X0,
    y: GY + r * H,
    w: COLW,
    h: H,
  })),
  ...["1st 12", "2nd 12", "3rd 12"].map((name, i) => ({
    id: `d${i + 1}`,
    kind: "dozen" as const,
    name,
    nums: range(12 * i + 1, 12 * i + 12),
    x: XL + (8 - 4 * i) * W,
    y: DY,
    w: 4 * W,
    h: OH,
  })),
  ...(
    [
      ["1-18", "1–18 (nhỏ)", range(1, 18)],
      ["even", "Even (chẵn)", range(1, 36).filter((n) => n % 2 === 0)],
      ["red", "Red (đỏ)", range(1, 36).filter(isRed)],
      ["black", "Black (đen)", range(1, 36).filter((n) => !isRed(n))],
      ["odd", "Odd (lẻ)", range(1, 36).filter((n) => n % 2 === 1)],
      ["19-36", "19–36 (lớn)", range(19, 36)],
    ] as [string, string, number[]][]
  ).map(([id, name, nums], i) => ({
    id,
    kind: "even" as const,
    name,
    nums,
    x: XL + (10 - 2 * i) * W,
    y: EY,
    w: 2 * W,
    h: OH,
    tone: id === "red" ? ("red" as const) : id === "black" ? ("black" as const) : undefined,
  })),
];
const OUT_BY_ID = Object.fromEntries(OUTS.map((o) => [o.id, o])) as Record<string, Out>;
const OUT_PAY: Record<OutKind, string> = { column: "trả 2:1", dozen: "trả 2:1", even: "trả 1:1" };

/* Một "chỗ" trên layout: một ô số hoặc một ô cược ngoài */
type Spot = string; // "n17" | "o:d2"
const numSpot = (n: number): Spot => `n${n}`;
const outSpot = (id: string): Spot => `o:${id}`;
const spotName = (s: Spot) => (s.startsWith("o:") ? OUT_BY_ID[s.slice(2)].name : `số ${s.slice(1)}`);

/* ---------- Các vị trí đặt cược ---------- */
type Kind = "straight" | "split" | "street" | "corner" | "line" | OutKind;
type Bet = { key: string; kind: Kind; nums: number[]; x: number; y: number; out?: string };

const KIND_VI: Record<Kind, string> = {
  straight: "Thẳng (straight) · trả 35:1",
  split: "Đôi (split) · trả 17:1",
  street: "Hàng 3 số (street) · trả 11:1",
  corner: "Góc (corner) · trả 8:1",
  line: "6 số (six line) · trả 5:1",
  column: "Cột (column) · trả 2:1",
  dozen: "Tá (dozen) · trả 2:1",
  even: "Cửa 1:1",
};
const KIND_BTN: Record<Kind, string> = {
  straight: "Thẳng",
  split: "Đôi",
  street: "Hàng 3",
  corner: "Góc",
  line: "6 số",
  column: "Cột",
  dozen: "Tá",
  even: "1:1",
};

function mk(kind: Kind, nums: number[], x: number, y: number): Bet {
  const s = [...nums].sort((a, b) => a - b);
  return { key: `${kind}:${s.join("-")}`, kind, nums: s, x, y };
}

/** Cược trong trên dãy số (trừ các cược ghép với số 0) */
const GRID_BETS: Bet[] = (() => {
  const out: Bet[] = [mk("straight", [0], ZX + ZW / 2, GY + 1.5 * H)];
  for (let n = 1; n <= 36; n++) {
    const x = cellX(n),
      y = cellY(n),
      c = colOf(n),
      r = rowOf(n);
    out.push(mk("straight", [n], x + W / 2, y + H / 2));
    if (c < 11) out.push(mk("split", [n, n + 3], x, y + H / 2)); // n+3 nằm ngay bên trái
    if (r < 2) out.push(mk("split", [n, n + 1], x + W / 2, y + H)); // n+1 nằm ngay bên dưới
    if (r < 2 && c < 11) out.push(mk("corner", [n, n + 1, n + 3, n + 4], x, y + H));
  }
  for (let c = 0; c < 12; c++) {
    const a = 3 * c + 1;
    out.push(mk("street", [a, a + 1, a + 2], cellX(a) + W / 2, GY));
    if (c < 11) out.push(mk("line", [a, a + 1, a + 2, a + 3, a + 4, a + 5], cellX(a), GY));
  }
  return out;
})();
const OUT_BETS: Bet[] = OUTS.map((o) => ({ key: `out:${o.id}`, kind: o.kind, nums: o.nums, x: o.x + o.w / 2, y: o.y + o.h / 2, out: o.id }));
const BETS = [...GRID_BETS, ...OUT_BETS];

export function betName(b: Bet) {
  const n = b.nums;
  switch (b.kind) {
    case "straight":
      return `Thẳng ${n[0]}`;
    case "split":
      return `Split ${n[0]}–${n[1]}`;
    case "street":
      return `Street ${n[0]}–${n[2]}`;
    case "corner":
      return `Corner ${n.join("–")}`;
    case "line":
      return `Six line ${n[0]}–${n[5]}`;
    default:
      return OUT_BY_ID[b.out!].name;
  }
}

/* ---------- Tiện ích ---------- */
const rand = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
function shuffle<T>(a: T[]) {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}
const NUM_SPOTS = range(0, 36).map(numSpot);
const OUT_SPOTS = OUTS.map((o) => outSpot(o.id));

function describe(s: Spot) {
  if (s.startsWith("o:")) {
    const o = OUT_BY_ID[s.slice(2)];
    const nums =
      o.kind === "column" ? `${o.nums[0]}, ${o.nums[1]}, ${o.nums[2]} … ${o.nums[11]}` : o.kind === "dozen" ? `${o.nums[0]}–${o.nums[11]}` : "18 số";
    return `${o.name} · ${nums} · ${OUT_PAY[o.kind]}`;
  }
  const n = Number(s.slice(1));
  if (n === 0) return "0 · xanh";
  const col = n % 3 === 1 ? 1 : n % 3 === 2 ? 2 : 3;
  return `${n} · ${isRed(n) ? "đỏ" : "đen"} · ${n % 2 ? "lẻ" : "chẵn"} · ${n <= 18 ? "1–18" : "19–36"} · cột ${col} · tá ${Math.ceil(n / 12)}`;
}

/** Bốc lần lượt không lặp cho đến khi hết túi rồi xáo lại */
function useBag<T>(items: T[]) {
  const bag = useRef<T[]>([]);
  return useCallback(
    (avoid?: T) => {
      if (!bag.current.length) bag.current = shuffle(items);
      let v = bag.current.pop()!;
      if (v === avoid && bag.current.length) {
        bag.current.unshift(v);
        v = bag.current.pop()!;
      }
      return v;
    },
    [items],
  );
}

function useStopwatch() {
  const t0 = useRef(0);
  return { start: () => (t0.current = performance.now()), stop: () => (performance.now() - t0.current) / 1000 };
}
const sec = (s: number) => s.toFixed(1).replace(".", ",");

/* ---------- Bàn layout mù ---------- */

type Mark = "ok" | "bad" | "ask";

/** Toạ độ trên layout (đã bỏ lật gương) → ô số hoặc ô cược ngoài */
function spotAt(x: number, y: number): Spot | null {
  if (x >= ZX && x <= ZX + ZW && y >= GY && y <= GY + 3 * H) return numSpot(0);
  if (x >= XL && x < ZX && y >= GY && y < GY + 3 * H) {
    const c = 11 - Math.floor((x - XL) / W);
    const r = Math.floor((y - GY) / H);
    return numSpot(3 * c + r + 1);
  }
  const o = OUTS.find((b) => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h);
  return o ? outSpot(o.id) : null;
}

function BlindBoard({
  colors,
  marks,
  reveal,
  chips,
  onSpot,
  onPoint,
  label,
}: {
  colors: boolean;
  marks: Record<Spot, Mark>;
  /** các chỗ được hiện số / chữ (sau khi trả lời) */
  reveal: Spot[];
  chips?: { x: number; y: number; tone: "pick" | "ok" | "bad" | "ans" }[];
  onSpot?: (s: Spot) => void;
  onPoint?: (x: number, y: number) => void;
  label: string;
}) {
  const svgRef = useRef<SVGSVGElement>(null);
  const left = useSide() === "left";
  const shown = new Set(reveal);
  const clickable = !!(onSpot || onPoint);

  const handle = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!clickable) return;
    const svg = svgRef.current!;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const p = pt.matrixTransform(svg.getScreenCTM()!.inverse());
    if (left) p.x = VW - p.x; // bàn tay trái: layout lật gương
    if (onPoint) return onPoint(p.x, p.y);
    const s = spotAt(p.x, p.y);
    if (s) onSpot!(s);
  };

  const fill = (n: number) => (!colors ? "bl-cell" : n === 0 ? "bl-cell bl-green" : isRed(n) ? "bl-cell bl-red" : "bl-cell bl-black");
  const mark = (s: Spot, x: number, y: number, w: number, h: number, rx = 4) =>
    marks[s] ? <rect x={x + 3} y={y + 3} width={w - 6} height={h - 6} rx={rx} className={`bl-mark bl-${marks[s]}`} /> : null;

  return (
    <figure className="layout-fig bl-fig">
      <div className="layout-side">Phía khách</div>
      <svg
        ref={svgRef}
        viewBox={`0 0 ${VW} ${VH}`}
        className={`layout-svg bl-svg${clickable ? " bl-click" : ""}`}
        role="img"
        aria-label={label}
        onPointerUp={handle}
      >
        <Mirror width={VW}>
          {OUTS.map((o) => {
            const s = outSpot(o.id);
            return (
              <g key={o.id}>
                <rect x={o.x} y={o.y} width={o.w} height={o.h} className={`bl-cell${colors && o.tone ? ` bl-${o.tone}` : ""}`} />
                {mark(s, o.x, o.y, o.w, o.h)}
                {shown.has(s) && (
                  <text x={o.x + o.w / 2} y={o.y + o.h / 2 + 6} className="lo-label bl-label">
                    {o.kind === "column" ? "2:1" : o.name.split(" (")[0]}
                  </text>
                )}
              </g>
            );
          })}
          <rect x={ZX} y={GY} width={ZW} height={3 * H} rx={8} className={fill(0)} />
          {mark(numSpot(0), ZX, GY, ZW, 3 * H, 6)}
          {shown.has(numSpot(0)) && (
            <text x={ZX + ZW / 2} y={GY + 1.5 * H + 7} className="lo-num">
              0
            </text>
          )}
          {range(1, 36).map((n) => (
            <g key={n}>
              <rect x={cellX(n)} y={cellY(n)} width={W} height={H} className={fill(n)} />
              {mark(numSpot(n), cellX(n), cellY(n), W, H)}
              {shown.has(numSpot(n)) && (
                <text x={cellX(n) + W / 2} y={cellY(n) + H / 2 + 7} className="lo-num">
                  {n}
                </text>
              )}
            </g>
          ))}
          <line x1={XL} y1={GY} x2={ZX} y2={GY} className="bl-edge" />
          {chips?.map((c, i) => (
            <g key={i} className={`bl-chip bl-chip-${c.tone}`}>
              <circle cx={c.x} cy={c.y} r={11} />
              <circle cx={c.x} cy={c.y} r={6} className="bl-chip-in" />
            </g>
          ))}
        </Mirror>
      </svg>
      <LayoutFooter />
    </figure>
  );
}

function AskChip({ s, colors }: { s: Spot; colors: boolean }) {
  if (s.startsWith("o:")) return <b className="bl-target">{OUT_BY_ID[s.slice(2)].name}</b>;
  const n = Number(s.slice(1));
  return <span className={`qnum ${!colors ? "bl-plain" : n === 0 ? "nb-green" : isRed(n) ? "nb-red" : "nb-black"}`}>{n}</span>;
}

/* ---------- 1. Tìm số ---------- */

function FindQuiz({ colors, pool }: { colors: boolean; pool: Spot[] }) {
  const [score, add, reset] = useScore();
  const draw = useBag(pool);
  const watch = useStopwatch();
  const cur = useRef<Spot | undefined>(undefined);
  const [s, setS] = useState<Spot | null>(null);
  const [pick, setPick] = useState<Spot | null>(null);
  const [time, setTime] = useState(0);
  const next = useCallback(() => {
    const v = draw(cur.current);
    cur.current = v;
    setS(v);
    setPick(null);
    watch.start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draw]);
  useEffect(() => next(), [next]);
  if (s === null) return <div className="quiz" />;
  const done = pick !== null;
  const choose = (x: Spot) => {
    if (done) return;
    setTime(watch.stop());
    setPick(x);
    add(x === s);
  };
  const marks: Record<Spot, Mark> = done ? { [s]: "ok", ...(pick !== s ? { [pick!]: "bad" } : {}) } : {};
  return (
    <div className="quiz bl-quiz">
      <ScoreBar s={score} onReset={() => { reset(); next(); }} />
      <div className="qcard bl-card">
        <p className="qtext bl-ask">
          Bấm vào ô <AskChip s={s} colors={colors} />
        </p>
        <BlindBoard colors={colors} marks={marks} reveal={done ? [s, pick!] : []} onSpot={done ? undefined : choose} label={`Bấm vào ô ${spotName(s)}`} />
        <div className="qfb" aria-live="polite">
          {done && (
            <>
              <b className={pick === s ? "good" : "bad"}>{pick === s ? "✓ Đúng!" : `✗ Bạn bấm vào ô ${spotName(pick!)}`}</b>
              <span className="qhint">
                {describe(s)} · {sec(time)} giây
              </span>
            </>
          )}
        </div>
        <button type="button" className="qnext" onClick={next} disabled={!done}>
          Câu tiếp theo →
        </button>
      </div>
    </div>
  );
}

/* ---------- 2. Đọc số ---------- */

function ReadQuiz({ colors, pool }: { colors: boolean; pool: Spot[] }) {
  const [score, add, reset] = useScore();
  const draw = useBag(pool);
  const watch = useStopwatch();
  const cur = useRef<Spot | undefined>(undefined);
  const [s, setS] = useState<Spot | null>(null);
  const [input, setInput] = useState("");
  const [given, setGiven] = useState<Spot | null>(null);
  const [time, setTime] = useState(0);
  const pressRef = useRef<(k: string) => void>(() => {});
  const next = useCallback(() => {
    const v = draw(cur.current);
    cur.current = v;
    setS(v);
    setInput("");
    setGiven(null);
    watch.start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draw]);
  useEffect(() => next(), [next]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const root = document.querySelector(".bl-read") as HTMLElement | null;
      if (!root || !root.offsetParent || e.metaKey || e.ctrlKey || e.altKey) return;
      if (/^[0-9]$/.test(e.key)) pressRef.current(e.key);
      else if (e.key === "Backspace") pressRef.current("⌫");
      else if (e.key === "Enter") pressRef.current("OK");
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (s === null) return <div className="quiz bl-read" />;
  const done = given !== null;
  const isOut = s.startsWith("o:");
  const answer = (g: Spot) => {
    setTime(watch.stop());
    setGiven(g);
    add(g === s);
  };
  const press = (k: string) => {
    if (k === "OK") {
      if (done) return next();
      if (isOut || !input) return;
      return answer(numSpot(Number(input)));
    }
    if (done || isOut) return;
    if (k === "⌫") return setInput((v) => v.slice(0, -1));
    setInput((v) => {
      const nv = (v + k).replace(/^0+(?=\d)/, "");
      return Number(nv) > 36 || nv.length > 2 ? v : nv;
    });
  };
  pressRef.current = press;
  const keys = ["1", "2", "3", "⌫", "4", "5", "6", "0", "7", "8", "9", "OK"];
  return (
    <div className="quiz bl-quiz bl-read">
      <ScoreBar s={score} onReset={() => { reset(); next(); }} />
      <div className="qcard bl-card">
        <p className="qtext bl-ask">{isOut ? "Ô viền vàng là ô cược nào?" : "Ô viền vàng là số mấy?"}</p>
        <BlindBoard colors={colors} marks={{ [s]: done ? (given === s ? "ok" : "bad") : "ask" }} reveal={done ? [s] : []} label="Ô viền vàng là gì?" />
        <div className="bl-answer">
          {!isOut && (
            <div className={`chip-input bl-input${done ? (given === s ? " in-ok" : " in-bad") : ""}`} role="status" aria-label="Câu trả lời">
              {input || <span className="chip-ph">số</span>}
            </div>
          )}
          <div className="qfb" aria-live="polite">
            {done && (
              <>
                <b className={given === s ? "good" : "bad"}>{given === s ? "✓ Đúng!" : `✗ Chưa đúng, đây là ô ${spotName(s)}`}</b>
                <span className="qhint">
                  {describe(s)} · {sec(time)} giây
                </span>
              </>
            )}
          </div>
        </div>
        {isOut ? (
          <>
            <div className="bl-outopts" role="group" aria-label="Chọn ô cược ngoài">
              {OUTS.map((o) => {
                const os = outSpot(o.id);
                return (
                  <button
                    key={o.id}
                    type="button"
                    className={done ? (os === s ? "bo-ok" : os === given ? "bo-bad" : undefined) : undefined}
                    disabled={done}
                    onClick={() => answer(os)}
                  >
                    {o.name.split(" (")[0]}
                  </button>
                );
              })}
            </div>
            <button type="button" className="qnext" onClick={next} disabled={!done}>
              Câu tiếp theo →
            </button>
          </>
        ) : (
          <div className="keypad bl-keypad">
            {keys.map((k) => (
              <button
                key={k}
                type="button"
                className={k === "⌫" ? "k-del" : k === "OK" ? "k-ok" : undefined}
                aria-label={k === "⌫" ? "Xóa" : k === "OK" ? (done ? "Câu tiếp theo" : "Trả lời") : k}
                disabled={done && k !== "OK"}
                onClick={() => press(k)}
              >
                {k === "OK" ? (done ? "Tiếp →" : "OK") : k}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------- 3. Đặt cược ---------- */

const KIND_WEIGHT: [Kind, number][] = [
  ["straight", 2],
  ["split", 3],
  ["street", 2],
  ["corner", 3],
  ["line", 2],
  ["column", 1],
  ["dozen", 1],
  ["even", 1],
];
const BY_KIND = {} as Record<Kind, Bet[]>;
BETS.forEach((b) => (BY_KIND[b.kind] ??= []).push(b));

function pickBet(kinds: Set<Kind>, avoid?: string): Bet {
  const pool = KIND_WEIGHT.filter(([k]) => kinds.has(k));
  const total = pool.reduce((s, [, w]) => s + w, 0);
  for (;;) {
    let r = Math.random() * total;
    const kind = pool.find(([, w]) => (r -= w) < 0)![0];
    const b = rand(BY_KIND[kind]);
    if (b.key !== avoid) return b;
  }
}

/** Chỗ đặt chip gần chỗ bấm nhất. Vạch và góc trên dãy số được ưu tiên khi bấm sát chúng. */
function nearest(x: number, y: number): Bet | null {
  let best: Bet | null = null,
    d = Infinity;
  for (const b of GRID_BETS) {
    const dd = Math.hypot(b.x - x, b.y - y);
    if (dd < d) {
      d = dd;
      best = b;
    }
  }
  if (d <= W * 0.32) return best;
  const o = OUTS.find((b) => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h);
  if (o) return OUT_BETS.find((b) => b.out === o.id)!;
  return d <= W * 0.6 ? best : null;
}

function BetQuiz({ colors }: { colors: boolean }) {
  const [score, add, reset] = useScore();
  const watch = useStopwatch();
  const [kinds, setKinds] = useState<Set<Kind>>(() => new Set(KIND_WEIGHT.map(([k]) => k)));
  const [q, setQ] = useState<Bet | null>(null);
  const [pick, setPick] = useState<Bet | null>(null);
  const [done, setDone] = useState(false);
  const [time, setTime] = useState(0);
  const next = useCallback(
    (ks: Set<Kind> = kinds) => {
      setQ((p) => pickBet(ks, p?.key));
      setPick(null);
      setDone(false);
      watch.start();
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [kinds],
  );
  useEffect(() => next(), []); // eslint-disable-line react-hooks/exhaustive-deps

  const confirm = useCallback(() => {
    if (!q || !pick || done) return;
    setTime(watch.stop());
    setDone(true);
    add(pick.key === q.key);
  }, [q, pick, done, add, watch]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const root = document.querySelector(".bl-bet") as HTMLElement | null;
      if (!root || !root.offsetParent || e.key !== "Enter") return;
      e.preventDefault();
      if (done) next();
      else confirm();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [done, next, confirm]);

  if (!q) return <div className="quiz bl-bet" />;
  const right = done && pick?.key === q.key;
  const toggle = (k: Kind) => {
    const s = new Set(kinds);
    if (s.has(k)) {
      if (s.size === 1) return;
      s.delete(k);
    } else s.add(k);
    setKinds(s);
    next(s);
  };
  const chips = done
    ? [
        ...(right ? [] : [{ x: q.x, y: q.y, tone: "ans" as const }]),
        ...(pick ? [{ x: pick.x, y: pick.y, tone: right ? ("ok" as const) : ("bad" as const) }] : []),
      ]
    : pick
      ? [{ x: pick.x, y: pick.y, tone: "pick" as const }]
      : [];
  const marks: Record<Spot, Mark> = {};
  const reveal: Spot[] = [];
  if (done) {
    const show = (b: Bet, m: Mark) => {
      if (b.out) {
        marks[outSpot(b.out)] ??= m;
        reveal.push(outSpot(b.out));
      } else
        b.nums.forEach((n) => {
          marks[numSpot(n)] ??= m;
          reveal.push(numSpot(n));
        });
    };
    show(q, "ok");
    if (!right) show(pick!, "bad");
  }
  return (
    <div className="quiz bl-quiz bl-bet">
      <div className="seg bl-kinds" role="group" aria-label="Loại cược">
        {KIND_WEIGHT.map(([k]) => (
          <button key={k} aria-pressed={kinds.has(k)} onClick={() => toggle(k)}>
            {KIND_BTN[k]}
          </button>
        ))}
      </div>
      <ScoreBar s={score} onReset={() => { reset(); next(); }} />
      <div className="qcard bl-card">
        <p className="qtext bl-ask">
          Đặt chip: <b className="bl-target">{betName(q)}</b>
        </p>
        <BlindBoard
          colors={colors}
          marks={marks}
          reveal={reveal}
          chips={chips}
          onPoint={done ? undefined : (x, y) => setPick(nearest(x, y))}
          label={`Đặt chip ${betName(q)}`}
        />
        <div className="qfb" aria-live="polite">
          {done ? (
            <>
              <b className={right ? "good" : "bad"}>{right ? "✓ Đúng vị trí!" : `✗ Bạn đặt ${betName(pick!)}`}</b>
              <span className="qhint">
                {KIND_VI[q.kind]} · {sec(time)} giây{!right && " · chip xanh là vị trí đúng"}
              </span>
            </>
          ) : (
            <span className="qhint">{pick ? "Bấm chỗ khác để dời chip, rồi bấm Xác nhận" : "Bấm vào ô, vạch, góc, mép hoặc ô cược ngoài để đặt chip"}</span>
          )}
        </div>
        <button type="button" className="qnext" onClick={done ? () => next() : confirm} disabled={!done && !pick}>
          {done ? "Câu tiếp theo →" : "Xác nhận"}
        </button>
      </div>
    </div>
  );
}

/* ---------- Tab Layout mù ---------- */

export default function BlindLayout() {
  const [mode, setMode] = useState<Mode>("find");
  const [colors, setColors] = useState(false);
  const [withOut, setWithOut] = useState(true);
  const pool = useMemo(() => (withOut ? [...NUM_SPOTS, ...OUT_SPOTS] : NUM_SPOTS), [withOut]);
  const body = useMemo(() => {
    switch (mode) {
      case "read":
        return <ReadQuiz key={`r${withOut}`} colors={colors} pool={pool} />;
      case "bet":
        return <BetQuiz colors={colors} />;
      default:
        return <FindQuiz key={`f${withOut}`} colors={colors} pool={pool} />;
    }
  }, [mode, colors, pool, withOut]);
  return (
    <section className="view blind-view">
      <div className="toolbar bl-toolbar">
        <div className="seg bl-modes">
          {MODES.map((m) => (
            <button key={m.key} aria-pressed={mode === m.key} onClick={() => setMode(m.key)}>
              {m.label}
            </button>
          ))}
        </div>
        <SidePicker />
        <div className="bl-checks">
          {mode !== "bet" && (
            <label className="bl-colors">
              <input type="checkbox" checked={withOut} onChange={(e) => setWithOut(e.target.checked)} /> Hỏi cả ô cược ngoài
            </label>
          )}
          <label className="bl-colors">
            <input type="checkbox" checked={colors} onChange={(e) => setColors(e.target.checked)} /> Hiện màu đỏ/đen
          </label>
        </div>
      </div>
      {body}
    </section>
  );
}
