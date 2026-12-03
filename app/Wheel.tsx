"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  WHEEL,
  isRed,
  colorName,
  neighbours,
  wheelStep,
  SECTIONS,
  sectionByKey,
  mainSectionOf,
  inJeu0,
  chipCount,
  placementLabel,
  callOut,
  type Section,
  type SectionKey,
  type Placement,
} from "./roulette";

type Mode = "learn" | "next" | "neigh" | "section" | "chips";
const MODES: { key: Mode; label: string; short: string }[] = [
  { key: "learn", label: "Xem bánh xe", short: "Bánh xe" },
  { key: "next", label: "Số kế tiếp", short: "Kế tiếp" },
  { key: "neigh", label: "Hàng xóm", short: "Hàng xóm" },
  { key: "section", label: "Thuộc vùng nào", short: "Vùng" },
  { key: "chips", label: "Đặt chip vùng", short: "Đặt chip" },
];

const rand = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const shuffle = <T,>(a: T[]) => {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
};

/* ======================= Bánh xe (SVG) ======================= */

const C = 200; // tâm
const STEP = 360 / 37;
const rad = (d: number) => (d * Math.PI) / 180;
const pt = (r: number, a: number): [number, number] => [C + r * Math.sin(rad(a)), C - r * Math.cos(rad(a))];
function wedge(r1: number, r2: number, a1: number, a2: number) {
  const [x1, y1] = pt(r2, a1);
  const [x2, y2] = pt(r2, a2);
  const [x3, y3] = pt(r1, a2);
  const [x4, y4] = pt(r1, a1);
  return `M${x1} ${y1} A${r2} ${r2} 0 0 1 ${x2} ${y2} L${x3} ${y3} A${r1} ${r1} 0 0 0 ${x4} ${y4}Z`;
}
const angleOf = (n: number) => WHEEL.indexOf(n) * STEP;

const SECTION_CLASS: Record<SectionKey, string> = {
  voisins: "ws-voisins",
  jeu0: "ws-jeu0",
  tiers: "ws-tiers",
  orphelins: "ws-orphelins",
};

/** Góc giữa của một đoạn số liên tiếp trên bánh xe */
function midAngle(nums: number[]) {
  const a = angleOf(nums[0]);
  let b = angleOf(nums[nums.length - 1]);
  if (b < a) b += 360;
  return ((a + b) / 2) % 360;
}

function WheelSvg({
  selected,
  marked,
  focus,
  hubText,
  onPick,
}: {
  selected: number | null;
  marked: number[];
  focus: SectionKey | null;
  hubText?: string;
  onPick?: (n: number) => void;
}) {
  const focusNums = focus ? sectionByKey(focus).numbers : null;
  const orph = sectionByKey("orphelins").numbers;
  const labels: { text: string; a: number; r: number }[] = [
    { text: "Voisins du Zéro", a: midAngle(sectionByKey("voisins").numbers), r: 92 },
    { text: "Jeu 0", a: 0, r: 133 },
    { text: "Tiers du Cylindre", a: midAngle(sectionByKey("tiers").numbers), r: 98 },
    { text: "Orphelins", a: midAngle(orph.slice(0, 3)), r: 104 },
    { text: "Orphelins", a: midAngle(orph.slice(3)), r: 104 },
  ];
  return (
    <svg viewBox="0 0 400 400" className="wheel-svg" role="img" aria-label="Bánh xe roulette châu Âu">
      {/* Vòng các vùng */}
      {WHEEL.map((n) => {
        const a = angleOf(n);
        const s = mainSectionOf(n);
        const dim = focusNums && !focusNums.includes(n);
        return (
          <path
            key={`s${n}`}
            d={wedge(58, 148, a - STEP / 2 - 0.2, a + STEP / 2 + 0.2)}
            className={`${SECTION_CLASS[s.key]}${dim ? " ws-dim" : ""}`}
          />
        );
      })}
      {/* Dải Jeu 0 */}
      {sectionByKey("jeu0").numbers.map((n) => {
        const a = angleOf(n);
        const dim = focusNums && !focusNums.includes(n);
        return (
          <path
            key={`j${n}`}
            d={wedge(118, 148, a - STEP / 2 - 0.2, a + STEP / 2 + 0.2)}
            className={`ws-jeu0${dim ? " ws-dim" : ""}`}
          />
        );
      })}
      {labels.map((l, i) => {
        const [x, y] = pt(l.r, l.a);
        const hide = focus && !(l.text.startsWith(sectionByKey(focus).short.split(" ")[0]) || (focus === "jeu0" && l.text === "Jeu 0"));
        return (
          <text key={i} x={x} y={y + 4} className={`ws-label${hide ? " ws-dim-text" : ""}`}>
            {l.text}
          </text>
        );
      })}
      {/* Các ô số */}
      {WHEEL.map((n) => {
        const a = angleOf(n);
        const [tx, ty] = pt(173, a);
        const isSel = n === selected;
        const isMark = marked.includes(n);
        const dim = focusNums && !focusNums.includes(n);
        return (
          <g
            key={n}
            className={`wp${onPick ? " wp-click" : ""}${dim ? " wp-dim" : ""}`}
            onClick={onPick ? () => onPick(n) : undefined}
          >
            <path
              d={wedge(150, 196, a - STEP / 2, a + STEP / 2)}
              className={n === 0 ? "wp-green" : isRed(n) ? "wp-red" : "wp-black"}
            />
            <text x={tx} y={ty + 5.5} transform={`rotate(${a} ${tx} ${ty})`} className="wp-num">
              {n}
            </text>
            {(isSel || isMark) && (
              <path
                d={wedge(151.5, 194.5, a - STEP / 2 + 0.4, a + STEP / 2 - 0.4)}
                className={isSel ? "wp-sel" : "wp-mark"}
              />
            )}
          </g>
        );
      })}
      <circle cx={C} cy={C} r={56} className="wheel-hub" />
      {selected !== null ? (
        <>
          <text x={C} y={C + 14} className={`hub-num ${selected === 0 ? "hub-green" : isRed(selected) ? "hub-red" : "hub-black"}`}>
            {selected}
          </text>
        </>
      ) : (
        <text x={C} y={C + 5} className={hubText ? "hub-sec" : "hub-hint"}>
          {hubText ?? "Bấm một số"}
        </text>
      )}
    </svg>
  );
}

/* ======================= Layout có chip của một vùng ======================= */

const LW = 46,
  LH = 46,
  LX = 4,
  LZX = LX + 12 * LW,
  LY = 4;
function lpos(n: number) {
  const c = Math.ceil(n / 3) - 1;
  const r = n % 3 === 1 ? 0 : n % 3 === 2 ? 1 : 2;
  return { x: LX + (11 - c) * LW, y: LY + r * LH };
}
function chipXY(p: Placement): [number, number] {
  if (p.kind === "straight" && p.nums[0] === 0) return [LZX + 25, LY + 1.5 * LH];
  const cells = p.nums.filter((n) => n > 0).map(lpos);
  const cx = (Math.min(...cells.map((c) => c.x)) + Math.max(...cells.map((c) => c.x)) + LW) / 2;
  const cy = (Math.min(...cells.map((c) => c.y)) + Math.max(...cells.map((c) => c.y)) + LH) / 2;
  if (p.nums.includes(0)) return [LZX, cy];
  return [cx, cy];
}

function SectionLayout({ section }: { section: Section }) {
  const cover = new Set(section.numbers);
  return (
    <figure className="layout-fig sec-fig">
      <div className="layout-side">Phía khách · layout nhìn từ phía dealer</div>
      <svg viewBox={`0 0 ${LZX + 54} ${LY + 3 * LH + 4}`} className="layout-svg" role="img" aria-label={`Cách đặt chip ${section.name}`}>
        <rect x={LZX} y={LY} width={50} height={3 * LH} rx={6} className="lo-zero" />
        <text x={LZX + 25} y={LY + 1.5 * LH + 7} className="lo-num">
          0
        </text>
        {cover.has(0) && <rect x={LZX + 2.5} y={LY + 2.5} width={45} height={3 * LH - 5} rx={4} className="lo-hit" />}
        {Array.from({ length: 36 }, (_, i) => i + 1).map((n) => {
          const p = lpos(n);
          return (
            <g key={n} className={cover.has(n) ? undefined : "lo-faded"}>
              <rect x={p.x} y={p.y} width={LW} height={LH} className={isRed(n) ? "lo-red" : "lo-black"} />
              <text x={p.x + LW / 2} y={p.y + LH / 2 + 7} className="lo-num">
                {n}
              </text>
            </g>
          );
        })}
        {[...cover].filter((n) => n > 0).map((n) => {
          const p = lpos(n);
          return <rect key={`h${n}`} x={p.x + 2.5} y={p.y + 2.5} width={LW - 5} height={LH - 5} className="lo-hit" />;
        })}
        {section.placements.map((p, i) => {
          const [x, y] = chipXY(p);
          return (
            <g key={i}>
              <circle cx={x} cy={y} r={12} className="lo-chip" />
              <circle cx={x} cy={y} r={6.5} className="lo-chip-in" />
              {p.chips > 1 && (
                <text x={x + 13} y={y - 9} className="chip-x2">
                  ×{p.chips}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      <div className="layout-side bottom">
        <span>Phía dealer</span>
        <span>Bánh xe ở bên phải →</span>
      </div>
    </figure>
  );
}

/* ======================= Bàn chọn số 0–36 ======================= */

function NumberPad({
  picked,
  marks,
  disabled,
  onPick,
  layout = false,
  center,
}: {
  picked: number[];
  marks: Record<number, "ok" | "bad" | "miss">;
  disabled: boolean;
  onPick: (n: number) => void;
  /** Xếp số giống layout trên bàn, nhìn từ phía dealer (0 bên phải, hàng 1-4-7…34 ở trên) */
  layout?: boolean;
  /** số đang được hỏi, tô viền vàng trên layout */
  center?: number;
}) {
  if (layout) {
    return (
      <div className="npad-wrap">
        <div className="layout-side">Phía khách</div>
        <div className="npad npad-layout" role="group" aria-label="Chọn số trên layout">
          {Array.from({ length: 37 }, (_, n) => n).map((n) => {
            const col = n === 0 ? 13 : 12 - (Math.ceil(n / 3) - 1);
            const row = n === 0 ? "1 / span 3" : String(n % 3 === 1 ? 1 : n % 3 === 2 ? 2 : 3);
            return (
              <button
                key={n}
                type="button"
                style={{ gridColumn: col, gridRow: row }}
                className={`npad-b ${n === 0 ? "nb-green" : isRed(n) ? "nb-red" : "nb-black"}${
                  picked.includes(n) ? " nb-picked" : ""
                }${marks[n] ? ` nb-${marks[n]}` : ""}${n === center ? " nb-center" : ""}`}
                aria-pressed={picked.includes(n)}
                aria-label={n === center ? `${n} (số đang hỏi)` : String(n)}
                disabled={disabled}
                onClick={() => onPick(n)}
              >
                {n}
              </button>
            );
          })}
        </div>
        <div className="layout-side bottom">
          <span>Phía dealer</span>
          <span>Bánh xe ở bên phải →</span>
        </div>
      </div>
    );
  }
  return (
    <div className="npad" role="group" aria-label="Chọn số">
      {Array.from({ length: 37 }, (_, n) => n).map((n) => (
        <button
          key={n}
          type="button"
          className={`npad-b ${n === 0 ? "nb-green npad-zero" : isRed(n) ? "nb-red" : "nb-black"}${
            picked.includes(n) ? " nb-picked" : ""
          }${marks[n] ? ` nb-${marks[n]}` : ""}`}
          aria-pressed={picked.includes(n)}
          disabled={disabled}
          onClick={() => onPick(n)}
        >
          {n}
        </button>
      ))}
    </div>
  );
}

/* ======================= Phần luyện tập ======================= */

type Score = { ok: number; bad: number; streak: number; best: number };
const ZERO_SCORE: Score = { ok: 0, bad: 0, streak: 0, best: 0 };

function useScore() {
  const [s, set] = useState<Score>(ZERO_SCORE);
  const add = useCallback(
    (good: boolean) =>
      set((p) => {
        const streak = good ? p.streak + 1 : 0;
        return { ok: p.ok + (good ? 1 : 0), bad: p.bad + (good ? 0 : 1), streak, best: Math.max(p.best, streak) };
      }),
    [],
  );
  return [s, add, () => set(ZERO_SCORE)] as const;
}

function ScoreBar({ s, onReset }: { s: Score; onReset: () => void }) {
  return (
    <div className="qscore">
      <span>
        Đúng <b>{s.ok}</b>
      </span>
      <span>
        Sai <b>{s.bad}</b>
      </span>
      <span>
        Chuỗi <b>{s.streak}</b>
      </span>
      <span>
        Kỷ lục <b>{s.best}</b>
      </span>
      <button type="button" className="qreset" onClick={onReset}>
        Làm lại
      </button>
    </div>
  );
}

function Seq({ nums, mid, answer }: { nums: number[]; mid: number; answer?: number[] }) {
  return (
    <span className="seq">
      {nums.map((n, i) => (
        <span
          key={i}
          className={`seq-n ${n === 0 ? "nb-green" : isRed(n) ? "nb-red" : "nb-black"}${n === mid ? " seq-mid" : ""}${
            answer?.includes(n) ? " seq-ans" : ""
          }`}
        >
          {n}
        </span>
      ))}
    </span>
  );
}

/* --- Số kế tiếp --- */
function NextQuiz() {
  const [score, add, reset] = useScore();
  const make = (prev?: number) => {
    let n = rand(WHEEL);
    while (n === prev) n = rand(WHEEL);
    return { n, dir: (Math.random() < 0.5 ? 1 : -1) as 1 | -1 };
  };
  const [q, setQ] = useState(() => make());
  const [pick, setPick] = useState<number | null>(null);
  const answer = wheelStep(q.n, q.dir);
  const done = pick !== null;
  const next = () => {
    setQ(make(q.n));
    setPick(null);
  };
  const choose = (n: number) => {
    if (done) return;
    setPick(n);
    add(n === answer);
  };
  return (
    <div className="quiz">
      <ScoreBar s={score} onReset={() => { reset(); next(); }} />
      <div className="qcard">
        <p className="qtext">
          Trên bánh xe, đi <b>{q.dir === 1 ? "theo chiều kim đồng hồ ↻" : "ngược chiều kim đồng hồ ↺"}</b>, số nằm ngay cạnh{" "}
          <span className={`qnum ${q.n === 0 ? "nb-green" : isRed(q.n) ? "nb-red" : "nb-black"}`}>{q.n}</span> là số nào?
        </p>
        <div className="qfb" aria-live="polite">
          {done && (
            <>
              <b className={pick === answer ? "good" : "bad"}>
                {pick === answer ? "✓ Đúng!" : `✗ Chưa đúng, đáp án là ${answer}`}
              </b>
              <Seq nums={neighbours(q.n, 2)} mid={q.n} answer={[answer]} />
            </>
          )}
        </div>
        <NumberPad
          picked={pick !== null ? [pick] : []}
          marks={done ? { [answer]: "ok", ...(pick !== answer && pick !== null ? { [pick]: "bad" } : {}) } : {}}
          disabled={done}
          onPick={choose}
        />
        <button type="button" className="qnext" onClick={next} disabled={!done}>
          Câu tiếp theo →
        </button>
      </div>
    </div>
  );
}

/* --- Hàng xóm --- */
type Scope = "all" | "right" | "left";
// Nửa phải: theo chiều kim đồng hồ từ 0 tới 23 (18 số). Nửa trái: từ 10 tới 26 (19 số).
const HALF_RIGHT = WHEEL.slice(0, WHEEL.indexOf(23) + 1);
const HALF_LEFT = WHEEL.slice(WHEEL.indexOf(10));
const SCOPES: { key: Scope; label: string; pool: number[]; seqText: string }[] = [
  { key: "all", label: "Cả bánh xe", pool: WHEEL, seqText: WHEEL.join(" · ") },
  { key: "right", label: "Nửa phải (0 → 23)", pool: HALF_RIGHT, seqText: HALF_RIGHT.join(" · ") },
  { key: "left", label: "Nửa trái (10 → 26)", pool: HALF_LEFT, seqText: HALF_LEFT.join(" · ") },
];

function NeighQuiz() {
  const [score, add, reset] = useScore();
  const [scope, setScope] = useState<Scope>("all");
  const pool = SCOPES.find((x) => x.key === scope)!.pool;
  // Bốc lần lượt hết các số trong phạm vi (không lặp) rồi mới xáo lại lượt mới
  const [bag, setBag] = useState<number[]>(() => shuffle(WHEEL));
  const [n, setN] = useState<number>(() => bag[0]);
  const [round, setRound] = useState(1);
  const [picked, setPicked] = useState<number[]>([]);
  const [done, setDone] = useState(false);
  const [showSeq, setShowSeq] = useState(false);
  const seq = neighbours(n, 2);
  const answer = seq.filter((x) => x !== n);
  const good = done && picked.every((p) => answer.includes(p));
  const pos = pool.length - bag.length + 1;

  const start = (sc: Scope) => {
    const nb = shuffle(SCOPES.find((x) => x.key === sc)!.pool);
    setScope(sc);
    setBag(nb);
    setN(nb[0]);
    setRound(1);
    setPicked([]);
    setDone(false);
  };
  const next = () => {
    let rest = bag.slice(1);
    if (rest.length === 0) {
      rest = shuffle(pool);
      if (rest[0] === n && rest.length > 1) rest.push(rest.shift()!);
      setRound((r) => r + 1);
    }
    setBag(rest);
    setN(rest[0]);
    setPicked([]);
    setDone(false);
  };
  const choose = (x: number) => {
    if (done || x === n) return;
    const nextPicked = picked.includes(x) ? picked.filter((p) => p !== x) : [...picked, x];
    setPicked(nextPicked);
    if (nextPicked.length === 4) {
      setDone(true);
      add(nextPicked.every((p) => answer.includes(p)));
    }
  };
  const marks: Record<number, "ok" | "bad" | "miss"> = {};
  if (done) {
    answer.forEach((a) => (marks[a] = picked.includes(a) ? "ok" : "miss"));
    picked.filter((p) => !answer.includes(p)).forEach((p) => (marks[p] = "bad"));
  }
  const cur = SCOPES.find((x) => x.key === scope)!;
  return (
    <div className="quiz">
      <div className="seg neigh-scope" role="group" aria-label="Phạm vi luyện hàng xóm">
        {SCOPES.map((x) => (
          <button key={x.key} aria-pressed={scope === x.key} onClick={() => { start(x.key); reset(); }}>
            {x.label}
          </button>
        ))}
      </div>
      <ScoreBar s={score} onReset={() => { reset(); start(scope); }} />
      <div className="qcard">
        <p className="qtext">
          Chọn <b>4 hàng xóm</b> của số <span className={`qnum ${n === 0 ? "nb-green" : isRed(n) ? "nb-red" : "nb-black"}`}>{n}</span>{" "}
          trên bánh xe: 2 số bên trái và 2 số bên phải.{" "}
          <span className="qhint">
            Đã chọn {picked.length}/4 · Số {pos}/{pool.length}
            {round > 1 ? ` · lượt ${round}` : ""}
          </span>
        </p>
        <div className="qfb" aria-live="polite">
          {done && (
            <>
              <b className={good ? "good" : "bad"}>{good ? "✓ Đúng! Đây là cược " + n + " và 2 hàng xóm" : "✗ Chưa đúng. Thứ tự đúng:"}</b>
              <Seq nums={seq} mid={n} />
            </>
          )}
        </div>
        <NumberPad picked={picked} marks={marks} disabled={done} onPick={choose} layout center={n} />
        <button type="button" className="qnext" onClick={next} disabled={!done}>
          Câu tiếp theo →
        </button>
      </div>
      <div className="wager-info neigh-ref">
        <button type="button" className="chip-tbl-btn" aria-expanded={showSeq} onClick={() => setShowSeq((v) => !v)}>
          {showSeq ? "Ẩn" : "Xem"} dãy số {scope === "all" ? "cả bánh xe" : scope === "right" ? "nửa phải" : "nửa trái"}
        </button>
        {showSeq && (
          <p className="neigh-seq">
            {cur.seqText}
            {scope !== "all" && (
              <span className="wcover">
                {" "}
                (hàng xóm của số ở hai đầu có thể nằm ở nửa bên kia: {scope === "right" ? "26, 3 bên trái số 0 · 10, 5 bên phải số 23" : "23, 8 bên trái số 10 · 0, 32 bên phải số 26"})
              </span>
            )}
          </p>
        )}
      </div>
    </div>
  );
}

/* --- Thuộc vùng nào --- */
const MAIN: SectionKey[] = ["voisins", "tiers", "orphelins"];
function SectionQuiz() {
  const [score, add, reset] = useScore();
  const [n, setN] = useState(() => rand(WHEEL));
  const [pick, setPick] = useState<SectionKey | null>(null);
  const answer = mainSectionOf(n).key;
  const done = pick !== null;
  const next = () => {
    let m = rand(WHEEL);
    while (m === n) m = rand(WHEEL);
    setN(m);
    setPick(null);
  };
  return (
    <div className="quiz">
      <ScoreBar s={score} onReset={() => { reset(); next(); }} />
      <div className="qcard">
        <p className="qtext">
          Số <span className={`qnum ${n === 0 ? "nb-green" : isRed(n) ? "nb-red" : "nb-black"}`}>{n}</span> thuộc vùng nào trên bánh xe?
        </p>
        <div className="qopts">
          {MAIN.map((k) => {
            const s = sectionByKey(k);
            const cls = done ? (k === answer ? " opt-ok" : k === pick ? " opt-bad" : "") : "";
            return (
              <button
                key={k}
                type="button"
                className={`qopt${cls}`}
                disabled={done}
                onClick={() => {
                  setPick(k);
                  add(k === answer);
                }}
              >
                {s.name}
              </button>
            );
          })}
        </div>
        <div className="qfb" aria-live="polite">
          {done && (
            <>
              <b className={pick === answer ? "good" : "bad"}>
                {pick === answer ? "✓ Đúng!" : `✗ Chưa đúng, ${n} thuộc ${sectionByKey(answer).name}`}
              </b>
              {inJeu0(n) && <span>Số {n} còn nằm trong Jeu 0 (phần sát số 0 của Voisins).</span>}
              <Seq nums={neighbours(n, 2)} mid={n} />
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

/* --- Đặt chip theo vùng --- */
type ChipQ = { text: string; options: string[]; answer: string; explain: string };
function makeChipQ(): ChipQ {
  const t = Math.floor(Math.random() * 4);
  if (t === 0) {
    // Cược này thuộc vùng nào
    const s = sectionByKey(rand(MAIN));
    const p = rand(s.placements);
    return {
      text: `Khi khách gọi một vùng, cược "${placementLabel(p)}" thuộc vùng nào?`,
      options: MAIN.map((k) => sectionByKey(k).name),
      answer: s.name,
      explain: `${placementLabel(p)} là một trong các cược của ${s.name}.`,
    };
  }
  if (t === 1) {
    // Bao nhiêu chip
    const s = rand(SECTIONS);
    return {
      text: `${s.name} đặt tổng cộng bao nhiêu chip?`,
      options: shuffle(["9", "6", "5", "4"]),
      answer: String(chipCount(s)),
      explain: `${s.name} = ${s.placements.map(placementLabel).join(" + ")} = ${chipCount(s)} chip.`,
    };
  }
  if (t === 2) {
    // Cược nào thuộc vùng S
    const s = rand(SECTIONS);
    const correct = rand(s.placements);
    const pool = SECTIONS.filter((x) => x.key !== s.key && !(s.key === "jeu0" && x.key === "voisins") && !(s.key === "voisins" && x.key === "jeu0"))
      .flatMap((x) => x.placements)
      .filter((p) => !s.placements.some((q) => q.kind === p.kind && q.nums.join() === p.nums.join()));
    const label = placementLabel({ ...correct, chips: 1 });
    // Bỏ trùng (ví dụ Split 12/15 có ở cả Voisins lẫn Jeu 0) để không có 2 đáp án giống nhau
    const wrong = shuffle([...new Set(pool.map((p) => placementLabel({ ...p, chips: 1 })))].filter((l) => l !== label)).slice(0, 3);
    return {
      text: `Cược nào sau đây nằm trong ${s.name}?`,
      options: shuffle([label, ...wrong]),
      answer: label,
      explain: `${s.name}: ${s.placements.map(placementLabel).join(", ")}.`,
    };
  }
  // Vị trí đặt 2 chip / straight
  const sub = Math.floor(Math.random() * 3);
  if (sub === 0)
    return {
      text: "Trong Voisins du Zéro, 2 chỗ nào đặt 2 chip?",
      options: shuffle([
        "Trio 0-2-3 và Corner 25/26/28/29",
        "Split 0/3 và Corner 25/26/28/29",
        "Trio 0-2-3 và Split 32/35",
        "Straight 26 và Trio 0-2-3",
      ]),
      answer: "Trio 0-2-3 và Corner 25/26/28/29",
      explain: "Voisins: Trio 0-2-3 ×2, Corner 25/26/28/29 ×2, cộng 5 split 4/7, 12/15, 18/21, 19/22, 32/35 = 9 chip.",
    };
  if (sub === 1)
    return {
      text: "Orphelins có 1 chip đặt straight-up. Số đó là số nào?",
      options: shuffle(["1", "17", "26", "9"]),
      answer: "1",
      explain: "Orphelins: Straight 1 + Split 6/9, 14/17, 17/20, 31/34 = 5 chip.",
    };
  return {
    text: "Jeu 0 có 1 chip đặt straight-up. Số đó là số nào?",
    options: shuffle(["26", "0", "3", "32"]),
    answer: "26",
    explain: "Jeu 0: Split 0/3, 12/15, 32/35 + Straight 26 = 4 chip.",
  };
}
function ChipsQuiz() {
  const [score, add, reset] = useScore();
  const [q, setQ] = useState<ChipQ | null>(null);
  const [pick, setPick] = useState<string | null>(null);
  useEffect(() => setQ(makeChipQ()), []);
  const next = () => {
    let nq = makeChipQ();
    while (q && nq.text === q.text && nq.answer === q.answer) nq = makeChipQ();
    setQ(nq);
    setPick(null);
  };
  if (!q) return null;
  const done = pick !== null;
  return (
    <div className="quiz">
      <ScoreBar s={score} onReset={() => { reset(); next(); }} />
      <div className="qcard">
        <p className="qtext">{q.text}</p>
        <div className="qopts qopts-col">
          {q.options.map((o) => {
            const cls = done ? (o === q.answer ? " opt-ok" : o === pick ? " opt-bad" : "") : "";
            return (
              <button
                key={o}
                type="button"
                className={`qopt${cls}`}
                disabled={done}
                onClick={() => {
                  setPick(o);
                  add(o === q.answer);
                }}
              >
                {o}
              </button>
            );
          })}
        </div>
        <div className="qfb" aria-live="polite">
          {done && (
            <>
              <b className={pick === q.answer ? "good" : "bad"}>{pick === q.answer ? "✓ Đúng!" : `✗ Chưa đúng, đáp án: ${q.answer}`}</b>
              <span>{q.explain}</span>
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

/* ======================= Xem bánh xe ======================= */

function Learn() {
  const [sel, setSel] = useState<number | null>(17);
  const [focus, setFocus] = useState<SectionKey | null>(null);
  const section = focus ? sectionByKey(focus) : null;
  const nb = sel !== null ? neighbours(sel, 2) : [];
  const info = sel !== null ? callOut(sel) : [];
  return (
    <div className="wheel-learn">
      <div className="wheel-box">
        <WheelSvg
          selected={section ? null : sel}
          marked={!section && sel !== null ? nb.filter((x) => x !== sel) : []}
          focus={focus}
          hubText={section ? section.short : undefined}
          onPick={(n) => {
            setSel(n);
            setFocus(null);
          }}
        />
        <p className="wheel-tip">Bấm vào số trên bánh xe để xem 2 hàng xóm mỗi bên. Số 0 ở trên cùng, đi theo chiều kim đồng hồ: 0 → 32 → 15 → 19…</p>
      </div>

      <div className="wheel-side">
        {sel !== null && !section && (
          <div className="wager-info">
            <div className="wager-title">
              <b>Số {sel}</b>
              <span className="wager-odds">{colorName(sel)}</span>
            </div>
            <p className="wcall">{info.join(" · ")}</p>
            <p>
              Vùng: <b>{mainSectionOf(sel).name}</b>
              {inJeu0(sel) ? " (và Jeu 0)" : ""}
            </p>
            <div className="wnb">
              <span>Hàng xóm (neighbours):</span>
              <Seq nums={nb} mid={sel} />
            </div>
          </div>
        )}

        <div>
          <p className="wager-group">Các vùng cược theo bánh xe (call bets)</p>
          <div className="seg wager-seg sec-seg">
            {SECTIONS.map((s) => (
              <button key={s.key} aria-pressed={focus === s.key} onClick={() => setFocus(focus === s.key ? null : s.key)}>
                {s.short} <span className="wager-pay">{chipCount(s)} chip</span>
              </button>
            ))}
          </div>
        </div>

        {section && (
          <div className="wager-info">
            <div className="wager-title">
              <b>{section.name}</b>
              <span className="wager-odds">{chipCount(section)} chip</span>
            </div>
            <p className="wcover">{section.vi}</p>
            <p>
              <b>{section.numbers.length} số</b> trên bánh xe: <span className="wcover">{section.numbers.join(" · ")}</span>
            </p>
            <ul className="sec-list">
              {section.placements.map((p, i) => (
                <li key={i}>
                  <span>{placementLabel({ ...p, chips: 1 })}</span>
                  <b>
                    {p.chips} chip{p.kind === "street" ? " (trả 11:1)" : p.kind === "corner" ? " (trả 8:1)" : p.kind === "split" ? " (trả 17:1)" : " (trả 35:1)"}
                  </b>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      {section && <SectionLayout section={section} />}

      <div className="wager-info wtips">
        <b>Mẹo nhớ bánh xe</b>
        <ul>
          <li>Học theo từng vùng thay vì cả 37 số: Voisins (22 → 25) · Orphelins (17-34-6) · Tiers (27 → 33) · Orphelins (1-20-14-31-9).</li>
          <li>Sau số 0, màu đỏ và đen xen kẽ nhau suốt vòng: 32 đỏ, 15 đen, 19 đỏ…</li>
          <li>Jeu 0 là 7 số sát số 0: 12-35-3-26-0-32-15, đặt 4 chip.</li>
          <li>Số chip cần nhớ: Voisins 9 · Tiers 6 · Orphelins 5 · Jeu 0 4.</li>
        </ul>
      </div>
    </div>
  );
}

/* ======================= Tab Wheel ======================= */

export default function Wheel() {
  const [mode, setMode] = useState<Mode>("learn");
  const body = useMemo(() => {
    switch (mode) {
      case "next":
        return <NextQuiz />;
      case "neigh":
        return <NeighQuiz />;
      case "section":
        return <SectionQuiz />;
      case "chips":
        return <ChipsQuiz />;
      default:
        return <Learn />;
    }
  }, [mode]);
  return (
    <section className="view wheel-view">
      <div className="seg wheel-modes">
        {MODES.map((m) => (
          <button key={m.key} aria-pressed={mode === m.key} aria-label={m.label} onClick={() => setMode(m.key)}>
            <span className="m-long">{m.label}</span>
            <span className="m-short">{m.short}</span>
          </button>
        ))}
      </div>
      {body}
    </section>
  );
}
