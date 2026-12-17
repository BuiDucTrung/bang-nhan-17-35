"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { isRed } from "./roulette";
import { ScoreBar, useScore } from "./Wheel";
import { LayoutFooter, Mirror, SidePicker, useSide } from "./tableSide";

/* Layout mù: lưới layout roulette không in số, nhìn từ phía dealer
   (giống tab Wheel: số 0 bên phải, hàng 1-4-7…34 ở phía khách, hàng 3-6-9…36 ở phía dealer). */

type Mode = "find" | "read" | "bet";
const MODES: { key: Mode; label: string; short: string }[] = [
  { key: "find", label: "Tìm số", short: "Tìm số" },
  { key: "read", label: "Đọc số", short: "Đọc số" },
  { key: "bet", label: "Đặt cược", short: "Đặt cược" },
];

/* ---------- Hình học layout (đơn vị của viewBox) ---------- */
const W = 46,
  H = 62,
  X0 = 6,
  Y0 = 24, // chừa chỗ phía trên để bấm vào mép ngoài (street, six line)
  ZW = 54,
  ZX = X0 + 12 * W,
  VW = ZX + ZW + 6,
  VH = Y0 + 3 * H + 8;

const colOf = (n: number) => Math.ceil(n / 3) - 1; // 0..11
const rowOf = (n: number) => (n % 3 === 1 ? 0 : n % 3 === 2 ? 1 : 2); // 0 = phía khách
const cellX = (n: number) => X0 + (11 - colOf(n)) * W;
const cellY = (n: number) => Y0 + rowOf(n) * H;

type Kind = "straight" | "split" | "street" | "corner" | "line";
type Bet = { key: string; kind: Kind; nums: number[]; x: number; y: number };

const KIND_VI: Record<Kind, string> = {
  straight: "Thẳng (straight)",
  split: "Đôi (split)",
  street: "Hàng 3 số (street)",
  corner: "Góc (corner)",
  line: "6 số (six line)",
};

function mk(kind: Kind, nums: number[], x: number, y: number): Bet {
  const s = [...nums].sort((a, b) => a - b);
  return { key: `${kind}:${s.join("-")}`, kind, nums: s, x, y };
}

/** Mọi vị trí đặt cược trong (trừ các cược ghép với số 0) */
const BETS: Bet[] = (() => {
  const out: Bet[] = [mk("straight", [0], ZX + ZW / 2, Y0 + 1.5 * H)];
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
    out.push(mk("street", [a, a + 1, a + 2], cellX(a) + W / 2, Y0));
    if (c < 11) out.push(mk("line", [a, a + 1, a + 2, a + 3, a + 4, a + 5], cellX(a), Y0));
  }
  return out;
})();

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
  }
}

const rand = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
function shuffle<T>(a: T[]) {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}
const ALL = Array.from({ length: 37 }, (_, i) => i);

function describe(n: number) {
  if (n === 0) return "0 · xanh";
  const color = isRed(n) ? "đỏ" : "đen";
  const col = n % 3 === 1 ? 1 : n % 3 === 2 ? 2 : 3;
  const doz = Math.ceil(n / 12);
  return `${n} · ${color} · ${n % 2 ? "lẻ" : "chẵn"} · ${n <= 18 ? "1–18" : "19–36"} · cột ${col} · tá ${doz}`;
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

/** Đồng hồ từng câu */
function useStopwatch() {
  const t0 = useRef(0);
  return { start: () => (t0.current = performance.now()), stop: () => (performance.now() - t0.current) / 1000 };
}
const sec = (s: number) => s.toFixed(1).replace(".", ",");

/* ---------- Bàn layout mù ---------- */

type CellMark = "ok" | "bad" | "ask";

function BlindBoard({
  colors,
  marks,
  reveal,
  chips,
  onCell,
  onPoint,
  label,
}: {
  colors: boolean;
  marks: Record<number, CellMark>;
  /** các ô được hiện số (sau khi trả lời) */
  reveal: number[];
  chips?: { x: number; y: number; tone: "pick" | "ok" | "bad" | "ans" }[];
  onCell?: (n: number) => void;
  onPoint?: (x: number, y: number) => void;
  label: string;
}) {
  const svgRef = useRef<SVGSVGElement>(null);
  const left = useSide() === "left";
  const shown = new Set(reveal);
  const clickable = !!(onCell || onPoint);

  const handle = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!clickable) return;
    const svg = svgRef.current!;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const p = pt.matrixTransform(svg.getScreenCTM()!.inverse());
    if (left) p.x = VW - p.x; // bàn tay trái: layout lật gương
    if (onPoint) return onPoint(p.x, p.y);
    if (p.x >= ZX && p.x <= ZX + ZW && p.y >= Y0 && p.y <= Y0 + 3 * H) return onCell!(0);
    const c = 11 - Math.floor((p.x - X0) / W);
    const r = Math.floor((p.y - Y0) / H);
    if (c < 0 || c > 11 || r < 0 || r > 2) return;
    onCell!(3 * c + r + 1);
  };

  const fill = (n: number) => (!colors ? "bl-cell" : n === 0 ? "bl-cell bl-green" : isRed(n) ? "bl-cell bl-red" : "bl-cell bl-black");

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
        <rect x={ZX} y={Y0} width={ZW} height={3 * H} rx={8} className={fill(0)} />
        {marks[0] && <rect x={ZX + 3} y={Y0 + 3} width={ZW - 6} height={3 * H - 6} rx={6} className={`bl-mark bl-${marks[0]}`} />}
        {shown.has(0) && (
          <text x={ZX + ZW / 2} y={Y0 + 1.5 * H + 7} className="lo-num">
            0
          </text>
        )}
        {Array.from({ length: 36 }, (_, i) => i + 1).map((n) => (
          <g key={n}>
            <rect x={cellX(n)} y={cellY(n)} width={W} height={H} className={fill(n)} />
            {marks[n] && <rect x={cellX(n) + 3} y={cellY(n) + 3} width={W - 6} height={H - 6} rx={4} className={`bl-mark bl-${marks[n]}`} />}
            {shown.has(n) && (
              <text x={cellX(n) + W / 2} y={cellY(n) + H / 2 + 7} className="lo-num">
                {n}
              </text>
            )}
          </g>
        ))}
        <line x1={X0} y1={Y0} x2={ZX} y2={Y0} className="bl-edge" />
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

/* ---------- 1. Tìm số ---------- */

function FindQuiz({ colors }: { colors: boolean }) {
  const [score, add, reset] = useScore();
  const draw = useBag(ALL);
  const watch = useStopwatch();
  const [n, setN] = useState<number | null>(null);
  const [pick, setPick] = useState<number | null>(null);
  const [time, setTime] = useState(0);
  const cur = useRef<number | undefined>(undefined);
  const next = useCallback(() => {
    const v = draw(cur.current);
    cur.current = v;
    setN(v);
    setPick(null);
    watch.start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draw]);
  useEffect(() => next(), [next]);
  if (n === null) return <div className="quiz" />;
  const done = pick !== null;
  const choose = (x: number) => {
    if (done) return;
    setTime(watch.stop());
    setPick(x);
    add(x === n);
  };
  const marks: Record<number, CellMark> = done ? { [n]: "ok", ...(pick !== n ? { [pick!]: "bad" } : {}) } : {};
  return (
    <div className="quiz bl-quiz">
      <ScoreBar s={score} onReset={() => { reset(); next(); }} />
      <div className="qcard bl-card">
        <p className="qtext bl-ask">
          Bấm vào ô số <span className={`qnum ${!colors ? "bl-plain" : n === 0 ? "nb-green" : isRed(n) ? "nb-red" : "nb-black"}`}>{n}</span>
        </p>
        <BlindBoard colors={colors} marks={marks} reveal={done ? [n, pick!] : []} onCell={done ? undefined : choose} label={`Bấm vào ô số ${n}`} />
        <div className="qfb" aria-live="polite">
          {done && (
            <>
              <b className={pick === n ? "good" : "bad"}>{pick === n ? "✓ Đúng!" : `✗ Bạn bấm vào số ${pick}`}</b>
              <span className="qhint">
                {describe(n)} · {sec(time)} giây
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

function ReadQuiz({ colors }: { colors: boolean }) {
  const [score, add, reset] = useScore();
  const draw = useBag(ALL);
  const watch = useStopwatch();
  const [n, setN] = useState<number | null>(null);
  const [input, setInput] = useState("");
  const [given, setGiven] = useState<number | null>(null);
  const [time, setTime] = useState(0);
  const pressRef = useRef<(k: string) => void>(() => {});
  const cur = useRef<number | undefined>(undefined);
  const next = useCallback(() => {
    const v = draw(cur.current);
    cur.current = v;
    setN(v);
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

  if (n === null) return <div className="quiz bl-read" />;
  const done = given !== null;
  const press = (k: string) => {
    if (k === "OK") {
      if (done) return next();
      if (!input) return;
      const g = Number(input);
      setTime(watch.stop());
      setGiven(g);
      add(g === n);
      return;
    }
    if (done) return;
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
        <p className="qtext bl-ask">Ô viền vàng là số mấy?</p>
        <BlindBoard colors={colors} marks={{ [n]: done ? (given === n ? "ok" : "bad") : "ask" }} reveal={done ? [n] : []} label="Ô viền vàng là số mấy?" />
        <div className="bl-answer">
          <div className={`chip-input bl-input${done ? (given === n ? " in-ok" : " in-bad") : ""}`} role="status" aria-label="Câu trả lời">
            {input || <span className="chip-ph">số</span>}
          </div>
          <div className="qfb" aria-live="polite">
            {done && (
              <>
                <b className={given === n ? "good" : "bad"}>{given === n ? "✓ Đúng!" : `✗ Chưa đúng, đây là số ${n}`}</b>
                <span className="qhint">
                  {describe(n)} · {sec(time)} giây
                </span>
              </>
            )}
          </div>
        </div>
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
];
const BY_KIND: Record<Kind, Bet[]> = { straight: [], split: [], street: [], corner: [], line: [] };
BETS.forEach((b) => BY_KIND[b.kind].push(b));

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

function nearest(x: number, y: number) {
  let best: Bet | null = null,
    d = Infinity;
  for (const b of BETS) {
    const dd = (b.x - x) ** 2 + (b.y - y) ** 2;
    if (dd < d) {
      d = dd;
      best = b;
    }
  }
  return Math.sqrt(d) <= W * 0.6 ? best : null;
}

function BetQuiz({ colors }: { colors: boolean }) {
  const [score, add, reset] = useScore();
  const watch = useStopwatch();
  const [kinds, setKinds] = useState<Set<Kind>>(() => new Set(["straight", "split", "street", "corner", "line"]));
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
  const marks: Record<number, CellMark> = {};
  if (done) {
    q.nums.forEach((n) => (marks[n] = "ok"));
    if (!right) pick!.nums.forEach((n) => (marks[n] ??= "bad"));
  }
  return (
    <div className="quiz bl-quiz bl-bet">
      <div className="seg bl-kinds" role="group" aria-label="Loại cược">
        {KIND_WEIGHT.map(([k]) => (
          <button key={k} aria-pressed={kinds.has(k)} onClick={() => toggle(k)}>
            {KIND_VI[k].split(" (")[0]}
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
          reveal={done ? [...new Set([...q.nums, ...(pick?.nums ?? [])])] : []}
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
            <span className="qhint">{pick ? "Bấm chỗ khác để dời chip, rồi bấm Xác nhận" : "Bấm vào ô, vạch, góc hoặc mép ngoài để đặt chip"}</span>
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
  const body = useMemo(() => {
    switch (mode) {
      case "read":
        return <ReadQuiz colors={colors} />;
      case "bet":
        return <BetQuiz colors={colors} />;
      default:
        return <FindQuiz colors={colors} />;
    }
  }, [mode, colors]);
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
        <label className="bl-colors">
          <input type="checkbox" checked={colors} onChange={(e) => setColors(e.target.checked)} /> Hiện màu đỏ/đen
        </label>
      </div>
      {body}
    </section>
  );
}
