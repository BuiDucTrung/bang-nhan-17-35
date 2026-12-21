"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/* Luyện đổi chip ↔ tiền, chip mệnh giá 250.000đ hoặc 100.000đ.
   250k: 4 chip = 1 triệu   →  số chip = số triệu × 4
   100k: 10 chip = 1 triệu  →  số chip = số triệu × 10
   Tiền → tiền + chip: khách đổi tổng T, lấy C tiền mặt, phần còn lại đổi chip → (T − C) ÷ mệnh giá.
   Chip → tiền + chip: khách có N chip, lấy C tiền mặt → trả lại N − C ÷ mệnh giá chip. */

type Denom = 250_000 | 100_000;
const DENOMS: { v: Denom; label: string }[] = [
  { v: 250_000, label: "Chip 250k" },
  { v: 100_000, label: "Chip 100k" },
];
const perMillion = (d: Denom) => 1_000_000 / d; // 4 hoặc 10
const dLabel = (d: Denom) => `${d / 1000}k`;

type Dir = "money2chip" | "chip2money" | "mixed" | "cashout";
const DIRS: { id: Dir; label: string }[] = [
  { id: "money2chip", label: "Tiền → chip" },
  { id: "chip2money", label: "Chip → tiền" },
  { id: "mixed", label: "Tiền → tiền + chip" },
  { id: "cashout", label: "Chip → tiền + chip" },
];

type Level = 1 | 2 | 3;
const LEVELS: { id: Level; label: string; maxMoney: number; hint: string }[] = [
  { id: 1, label: "Dễ", maxMoney: 10_000_000, hint: "đến 10 triệu" },
  { id: 2, label: "Vừa", maxMoney: 50_000_000, hint: "đến 50 triệu" },
  { id: 3, label: "Khó", maxMoney: 250_000_000, hint: "đến 250 triệu" },
];

const fmt = (v: number) => v.toLocaleString("vi-VN");
const rnd = (n: number) => Math.floor(Math.random() * n); // 0 … n−1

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

/** Tách số chip thành phần chẵn triệu + phần lẻ, như cách dealer tính nhẩm */
export function explain(chips: number, denom: Denom = 250_000) {
  const per = perMillion(denom);
  const tr = Math.floor(chips / per);
  const du = chips % per;
  if (du === 0) return `${chips} chip ÷ ${per} = ${tr} → ${tr} triệu`;
  if (tr === 0) return `${chips} chip × ${dLabel(denom)} = ${fmt(chips * denom)}đ`;
  return `${chips} chip = ${tr * per} chip (${tr} triệu) + ${du} chip (${fmt(du * denom)}đ)`;
}

/** Tiền mặt → số chip: 80.500.000đ, chip 250k → "80 triệu × 4 + 2 chip (500.000đ) = 322 chip" */
export function cashToChips(cash: number, denom: Denom) {
  const per = perMillion(denom);
  const tr = Math.floor(cash / 1e6);
  const rest = cash % 1e6;
  const n = cash / denom;
  if (tr === 0) return `${fmt(cash)}đ = ${n} chip`;
  if (rest === 0) return `${tr} triệu × ${per} = ${n} chip`;
  return `${tr} triệu × ${per} + ${rest / denom} chip (${fmt(rest)}đ) = ${n} chip`;
}

/* chips: số chip khách nhận (money2chip, chip2money, mixed) hoặc số chip khách đang có (cashout) */
type Q = { dir: Dir; denom: Denom; chips: number; cash: number };

function makeQ(dir: Dir, level: Level, denom: Denom, prev?: Q): Q {
  const maxMoney = LEVELS.find((l) => l.id === level)!.maxMoney;
  const d = dir;
  const per = perMillion(denom);
  // Phần đổi chip: tối đa cả hạn mức, riêng Chip + tiền thì tối đa 70% (còn chỗ cho tiền mặt)
  const maxChips = Math.round(((d === "mixed" ? 0.7 : 1) * maxMoney) / denom);
  let chips: number;
  let cash = 0;
  if (d === "cashout") {
    // Khách có N chip; lấy C tiền mặt (bội 500k, nửa số câu chẵn triệu), luôn còn ít nhất 1 chip để trả
    const minChips = 500_000 / denom + 1;
    do {
      chips = minChips + rnd(Math.max(1, Math.round(maxMoney / denom) - minChips));
      const maxUnits = Math.floor((chips * denom - denom) / 500_000); // số "tờ 500k" tối đa
      let units = 1 + rnd(maxUnits);
      if (Math.random() < 0.5 && units >= 2) units -= units % 2; // chẵn triệu
      cash = units * 500_000;
    } while (prev && prev.chips === chips && prev.denom === denom);
    return { dir: d, denom, chips, cash };
  }
  do {
    // Nửa số câu chip ra chẵn triệu, nửa còn lại lẻ
    if (Math.random() < 0.5) chips = per * (1 + rnd(Math.max(1, Math.floor(maxChips / per))));
    else chips = 1 + rnd(maxChips);
    chips = Math.min(chips, maxChips);
    if (d === "mixed") {
      // Tiền mặt là bội của 500k (tờ 500.000đ), ít nhất 500k
      const maxCash = Math.max(1, Math.floor((maxMoney - chips * denom) / 500_000));
      cash = 500_000 * (1 + rnd(maxCash));
    }
  } while (prev && prev.chips === chips && prev.denom === denom);
  return { dir: d, denom, chips, cash };
}

type Score = { ok: number; bad: number; streak: number; best: number };

export default function ChipConvert() {
  const [denom, setDenom] = useState<Denom>(250_000);
  const [dir, setDir] = useState<Dir>("money2chip");
  const [level, setLevel] = useState<Level>(1);
  const [q, setQ] = useState<Q | null>(null);
  const [input, setInput] = useState("");
  const [result, setResult] = useState<{ ok: boolean; given: number } | null>(null);
  const [score, setScore] = useState<Score>({ ok: 0, bad: 0, streak: 0, best: 0 });
  const pressRef = useRef<((k: string) => void) | null>(null);

  useEffect(() => setQ(makeQ("money2chip", 1, 250_000)), []);

  const next = useCallback(
    (d: Dir = dir, l: Level = level, m: Denom = denom) => {
      setQ((p) => makeQ(d, l, m, p ?? undefined));
      setInput("");
      setResult(null);
    },
    [dir, level, denom],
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

  const chipMoney = q.chips * q.denom;
  const total = chipMoney + q.cash;
  const asksChips = q.dir !== "chip2money";
  const cashChips = q.cash / q.denom; // số chip tương ứng phần tiền mặt (cashout)
  const backChips = q.chips - cashChips;
  const expected = q.dir === "cashout" ? backChips : asksChips ? q.chips : chipMoney;
  const answered = result !== null;
  const maxLen = asksChips ? 5 : 10;

  const submit = () => {
    if (answered) return next();
    if (!input) return;
    const given = Number(input);
    const ok = given === expected;
    setResult({ ok, given });
    // Lời giải dài có thể đẩy nút "Tiếp →" xuống dưới mép màn hình (iPhone mini): cuộn nhẹ cho thấy trọn nút
    requestAnimationFrame(() => {
      const btn = document.querySelector(".chip-view .ck-ok");
      if (btn && btn.getBoundingClientRect().bottom > window.innerHeight)
        btn.scrollIntoView({ block: "nearest", behavior: "smooth" });
    });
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
  const keys = ["1", "2", "3", "⌫", "4", "5", "6", asksChips ? "C" : "000", "7", "8", "9", "OK", "0"];
  const shown = input ? fmt(Number(input)) : "";
  const dl = dLabel(q.denom);

  return (
    <section className="view chip-view">
      <div className="toolbar chip-toolbar">
        <div className="seg chip-denom">
          {DENOMS.map((m) => (
            <button key={m.v} aria-pressed={denom === m.v} onClick={() => { setDenom(m.v); next(dir, level, m.v); }}>
              {m.label}
            </button>
          ))}
        </div>
        <div className="seg chip-dir">
          {DIRS.map((x) => (
            <button key={x.id} aria-pressed={dir === x.id} onClick={() => { setDir(x.id); next(x.id, level); }}>
              {x.label}
            </button>
          ))}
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
          {q.dir === "money2chip" && (
            <>
              <span className="chip-big">{fmt(chipMoney)}đ</span>
              <span className="chip-say">({speakMoney(chipMoney)})</span>
              <span className="chip-ask">= bao nhiêu chip {dl}?</span>
            </>
          )}
          {q.dir === "chip2money" && (
            <>
              <span className="chip-big">
                {q.chips} <span className="chip-unit">chip {dl}</span>
              </span>
              <span className="chip-ask">= bao nhiêu tiền?</span>
            </>
          )}
          {q.dir === "mixed" && (
            <>
              <span className="chip-tag">Khách đổi tổng</span>
              <span className="chip-big">{fmt(total)}đ</span>
              <span className="chip-say">({speakMoney(total)})</span>
              <span className="chip-cash">
                Lấy <b>{fmt(q.cash)}đ</b> tiền mặt, còn lại đổi chip
              </span>
              <span className="chip-ask">= bao nhiêu chip {dl}?</span>
            </>
          )}
          {q.dir === "cashout" && (
            <>
              <span className="chip-tag">Khách có</span>
              <span className="chip-big">
                {q.chips} <span className="chip-unit">chip {dl}</span>
              </span>
              <span className="chip-cash">
                Lấy <b>{fmt(q.cash)}đ</b> tiền mặt <span className="chip-say">({speakMoney(q.cash)})</span>
              </span>
              <span className="chip-ask">= trả lại bao nhiêu chip {dl}?</span>
            </>
          )}
        </div>

        <div
          className={`chip-input${answered ? (result!.ok ? " in-ok" : " in-bad") : ""}`}
          aria-label="Câu trả lời"
          role="status"
        >
          {shown || <span className="chip-ph">{asksChips ? "số chip" : "số tiền"}</span>}
          {shown && <span className="chip-suf">{asksChips ? " chip" : "đ"}</span>}
        </div>

        <div className={`feedback${answered ? (result!.ok ? " ok" : " bad") : ""}`} aria-live="polite">
          {answered && (
            <>
              <span className="fb-main">
                {result!.ok ? "✓ Đúng! " : "✗ Chưa đúng. "}
                {q.dir === "cashout"
                  ? `Trả ${backChips} chip + ${fmt(q.cash)}đ`
                  : q.dir === "mixed"
                    ? `${q.chips} chip ${dl}`
                    : `${q.chips} chip = ${fmt(chipMoney)}đ`}
              </span>
              {q.dir === "mixed" && (
                <span className="fb-split">
                  {fmt(total)} − {fmt(q.cash)} = {fmt(chipMoney)}đ
                </span>
              )}
              {q.dir === "cashout" ? (
                <>
                  <span className="fb-split">
                    {cashToChips(q.cash, q.denom)}
                  </span>
                  <span className="fb-split">
                    {q.chips} − {cashChips} = {backChips} chip
                  </span>
                </>
              ) : (
                <span className="fb-split">{explain(q.chips, q.denom)}</span>
              )}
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
    </section>
  );
}
