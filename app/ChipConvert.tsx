"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/* Luyện đổi chip 250.000đ ↔ tiền.
   Quy tắc: 4 chip = 1 triệu  →  số chip = số triệu × 4;  số tiền = số chip ÷ 4 (triệu). */

const CHIP = 250_000;
type Dir = "money2chip" | "chip2money";
type DirMode = Dir | "mix";
type Level = 1 | 2 | 3;
const LEVELS: { id: Level; label: string; maxChips: number; hint: string }[] = [
  { id: 1, label: "Dễ", maxChips: 40, hint: "đến 10 triệu" },
  { id: 2, label: "Vừa", maxChips: 200, hint: "đến 50 triệu" },
  { id: 3, label: "Khó", maxChips: 1000, hint: "đến 250 triệu" },
];

const fmt = (v: number) => v.toLocaleString("vi-VN");

/** Đọc số tiền theo cách nói: 31.250.000 → "31 triệu 250 nghìn" */
export function speakMoney(v: number) {
  const ty = Math.floor(v / 1e9);
  const tr = Math.floor((v % 1e9) / 1e6);
  const ng = Math.floor((v % 1e6) / 1e3);
  const parts: string[] = [];
  if (ty) parts.push(`${ty} tỷ`);
  if (tr) parts.push(`${tr} triệu`);
  if (ng) parts.push(`${ng} nghìn`);
  return parts.join(" ") || "0";
}

/** Giải thích từng bước như cách dealer tính nhẩm */
export function explain(chips: number) {
  const tr = Math.floor(chips / 4);
  const du = chips % 4;
  const lines: string[] = [];
  lines.push(`4 chip 250k = 1 triệu`);
  if (du === 0) lines.push(`${chips} chip ÷ 4 = ${tr} → ${tr} triệu`);
  else
    lines.push(
      `${chips} chip = ${tr * 4} chip (${tr} triệu) + ${du} chip (${fmt(du * CHIP)}đ)`,
    );
  return lines;
}

type Q = { dir: Dir; chips: number };

function makeQ(dir: DirMode, level: Level, prev?: Q): Q {
  const max = LEVELS.find((l) => l.id === level)!.maxChips;
  const d: Dir = dir === "mix" ? (Math.random() < 0.5 ? "money2chip" : "chip2money") : dir;
  let chips: number;
  do {
    // Nửa số câu là số tiền chẵn triệu (ví dụ 15 triệu), nửa còn lại lẻ 250k / 500k / 750k
    if (Math.random() < 0.5) chips = 4 * (1 + Math.floor((Math.random() * max) / 4));
    else chips = 1 + Math.floor(Math.random() * max);
    chips = Math.min(chips, max);
  } while (prev && prev.chips === chips);
  return { dir: d, chips };
}

type Score = { ok: number; bad: number; streak: number; best: number };

export default function ChipConvert() {
  const [dir, setDir] = useState<DirMode>("mix");
  const [level, setLevel] = useState<Level>(1);
  const [q, setQ] = useState<Q | null>(null);
  const [input, setInput] = useState("");
  const [result, setResult] = useState<{ ok: boolean; given: number } | null>(null);
  const [score, setScore] = useState<Score>({ ok: 0, bad: 0, streak: 0, best: 0 });
  const [showTable, setShowTable] = useState(false);
  const pressRef = useRef<((k: string) => void) | null>(null);

  useEffect(() => setQ(makeQ("mix", 1)), []);

  const next = useCallback(
    (d: DirMode = dir, l: Level = level) => {
      setQ((p) => makeQ(d, l, p ?? undefined));
      setInput("");
      setResult(null);
    },
    [dir, level],
  );

  // Gõ bằng bàn phím máy tính (chỉ khi tab đang hiện)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const root = document.querySelector(".chip-view") as HTMLElement | null;
      if (!root || !root.offsetParent || e.metaKey || e.ctrlKey || e.altKey) return;
      if (/^[0-9]$/.test(e.key)) pressRef.current?.(e.key);
      else if (e.key === "Backspace") pressRef.current?.("⌫");
      else if (e.key === "Enter") pressRef.current?.("OK");
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (!q) return <section className="view chip-view" />;

  const money = q.chips * CHIP;
  const expected = q.dir === "money2chip" ? q.chips : money;
  const answered = result !== null;
  const maxLen = q.dir === "money2chip" ? 4 : 10;

  const submit = () => {
    if (answered) return next();
    if (!input) return;
    const given = Number(input);
    const ok = given === expected;
    setResult({ ok, given });
    setScore((s) => {
      const streak = ok ? s.streak + 1 : 0;
      return { ok: s.ok + (ok ? 1 : 0), bad: s.bad + (ok ? 0 : 1), streak, best: Math.max(s.best, streak) };
    });
  };

  const press = (k: string) => {
    if (k === "OK") return submit();
    if (answered) return;
    if (k === "⌫") return setInput((v) => v.slice(0, -1));
    if (k === "C") return setInput("");
    setInput((v) => {
      const nv = (v + k).replace(/^0+(?=\d)/, "");
      return nv.length > maxLen ? v : nv;
    });
  };

  pressRef.current = press;
  const keys = ["1", "2", "3", "⌫", "4", "5", "6", q.dir === "chip2money" ? "000" : "C", "7", "8", "9", "OK", "0"];
  const shown = input ? fmt(Number(input)) : "";

  return (
    <section className="view chip-view">
      <div className="toolbar chip-toolbar">
        <div className="seg chip-dir">
          <button aria-pressed={dir === "mix"} onClick={() => { setDir("mix"); next("mix", level); }}>
            Trộn
          </button>
          <button aria-pressed={dir === "money2chip"} onClick={() => { setDir("money2chip"); next("money2chip", level); }}>
            Tiền → chip
          </button>
          <button aria-pressed={dir === "chip2money"} onClick={() => { setDir("chip2money"); next("chip2money", level); }}>
            Chip → tiền
          </button>
        </div>
        <div className="seg chip-level">
          {LEVELS.map((l) => (
            <button key={l.id} aria-pressed={level === l.id} title={l.hint} onClick={() => { setLevel(l.id); next(dir, l.id); }}>
              {l.label}
            </button>
          ))}
        </div>
      </div>

      <div className="qscore">
        <span>Đúng <b>{score.ok}</b></span>
        <span>Sai <b>{score.bad}</b></span>
        <span>Chuỗi <b>{score.streak}</b></span>
        <span>Kỷ lục <b>{score.best}</b></span>
        <button type="button" className="qreset" onClick={() => { setScore({ ok: 0, bad: 0, streak: 0, best: 0 }); next(); }}>
          Làm lại
        </button>
      </div>

      <div className="card chip-card">
        <div className="chip-q" aria-live="polite">
          {q.dir === "money2chip" ? (
            <>
              <span className="chip-big">{fmt(money)}đ</span>
              <span className="chip-say">({speakMoney(money)})</span>
              <span className="chip-ask">= bao nhiêu chip 250k?</span>
            </>
          ) : (
            <>
              <span className="chip-big">
                {q.chips} <span className="chip-unit">chip 250k</span>
              </span>
              <span className="chip-ask">= bao nhiêu tiền?</span>
            </>
          )}
        </div>

        <div
          className={`chip-input${answered ? (result!.ok ? " in-ok" : " in-bad") : ""}`}
          aria-label="Câu trả lời"
          role="status"
        >
          {shown || <span className="chip-ph">{q.dir === "money2chip" ? "số chip" : "số tiền"}</span>}
          {shown && <span className="chip-suf">{q.dir === "money2chip" ? " chip" : "đ"}</span>}
        </div>

        <div className={`feedback${answered ? (result!.ok ? " ok" : " bad") : ""}`} aria-live="polite">
          {answered && (
            <>
              <span className="fb-main">
                {result!.ok ? "✓ Đúng! " : "✗ Chưa đúng. "}
                {q.chips} chip = {fmt(money)}đ
              </span>
              <span className="fb-split">{explain(q.chips).slice(1).join(" · ")}</span>
            </>
          )}
        </div>

        <div className="keypad chip-keypad">
          {keys.map((k) => (
            <button
              key={k}
              type="button"
              className={k === "⌫" ? "k-del" : k === "OK" ? "k-ok ck-ok" : k === "0" ? "ck-zero" : undefined}
              aria-label={k === "⌫" ? "Xóa" : k === "C" ? "Xóa hết" : k === "OK" ? (answered ? "Câu tiếp theo" : "Trả lời") : k}
              disabled={answered && k !== "OK"}
              onClick={() => press(k)}
            >
              {k === "OK" ? (answered ? "Tiếp →" : "OK") : k}
            </button>
          ))}
        </div>
      </div>

      <div className="wager-info">
        <button type="button" className="chip-tbl-btn" aria-expanded={showTable} onClick={() => setShowTable((v) => !v)}>
          {showTable ? "Ẩn" : "Xem"} cách tính và bảng tra nhanh
        </button>
        {showTable && (
          <>
            <ul className="chip-rules">
              <li><b>4 chip = 1 triệu.</b> Tiền → chip: lấy số triệu × 4. Ví dụ 15 triệu × 4 = 60 chip.</li>
              <li>Chip → tiền: lấy số chip ÷ 4 ra số triệu. Ví dụ 125 chip ÷ 4 = 31 dư 1 → 31 triệu + 250 nghìn = 31.250.000đ.</li>
              <li>Phần dư: dư 1 chip = 250 nghìn · dư 2 chip = 500 nghìn · dư 3 chip = 750 nghìn.</li>
              <li>Mẹo nhẩm nhanh: 40 chip = 10 triệu · 100 chip = 25 triệu · 400 chip = 100 triệu.</li>
            </ul>
            <table className="chip-table">
              <thead>
                <tr><th>Chip 250k</th><th>Tiền</th><th>Chip 250k</th><th>Tiền</th></tr>
              </thead>
              <tbody>
                {[[1, 20], [2, 40], [3, 60], [4, 80], [8, 100], [10, 120], [12, 200], [16, 400]].map(([a, b]) => (
                  <tr key={a}>
                    <td>{a}</td><td>{fmt(a * CHIP)}</td><td>{b}</td><td>{fmt(b * CHIP)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </div>
    </section>
  );
}
