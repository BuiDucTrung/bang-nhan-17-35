"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { Fact, Table, factKey } from "./facts";
import { useFitKeypad } from "./useFitKeypad";

// Hai tab minh hoạ rất nhẹ nên gộp luôn vào trang: chuyển tab hiện ngay, không phải chờ tải
import WagerView from "./Wager";
import PictureView from "./PictureBets";
import WheelView from "./Wheel";
import ChipView from "./ChipConvert";
import BlindView from "./BlindLayout";
import { SidePicker } from "./tableSide";

type Tab = "test" | "wager" | "picture" | "wheel" | "chip" | "blind";
type TestSet = "17" | "35" | "both";
type Result = { ok: boolean; fact: Fact; given: number } | null;

const BEST_KEY = "best17-35";
const HASH: Record<Tab, string> = { test: "", wager: "wager", picture: "picture-bet", wheel: "wheel", chip: "chip", blind: "layout-mu" };

export default function Trainer() {
  const [tab, setTabState] = useState<Tab>("test");
  // Tab đã mở thì giữ lại (chỉ ẩn đi) để không mất kết quả đang làm khi chuyển qua lại
  const [visited, setVisited] = useState<Record<Tab, boolean>>({ test: true, wager: false, picture: false, wheel: false, chip: false, blind: false });
  useEffect(() => setVisited((v) => (v[tab] ? v : { ...v, [tab]: true })), [tab]);


  useEffect(() => {
    // Mở đúng tab theo #wager / #picture-bet, kể cả khi đổi địa chỉ lúc trang đang mở
    const sync = () => {
      const h = window.location.hash.slice(1);
      const t = (Object.keys(HASH) as Tab[]).find((k) => HASH[k] === h) ?? "test";
      setTabState(t);
    };
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);

  const setTab = (t: Tab) => {
    setTabState(t);
    try {
      history.replaceState(null, "", HASH[t] ? `#${HASH[t]}` : window.location.pathname);
    } catch {
      /* bỏ qua */
    }
    window.scrollTo({ top: 0 });
  };

  return (
    <div className="wrap">
      <div className="topbar">
        <span className="brand">
          <span className="chip c17 mini">17</span>
          <span className="chip c35 mini">35</span>
          rolexnomistake
        </span>
        <SidePicker />
      </div>

      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={tab === "test"} onClick={() => setTab("test")}>
          Test
        </button>
        <button
          role="tab"
          aria-selected={tab === "wager"}
          onClick={() => setTab("wager")}
        >
          Wager
        </button>
        <button role="tab" aria-selected={tab === "picture"} onClick={() => setTab("picture")}>
          Picture<span className="long"> bet</span>
        </button>
        <button role="tab" aria-selected={tab === "wheel"} onClick={() => setTab("wheel")}>
          Wheel
        </button>
        <button role="tab" aria-selected={tab === "chip"} onClick={() => setTab("chip")}>
          <span className="long">Đổi </span>Chip
        </button>
        <button role="tab" aria-selected={tab === "blind"} onClick={() => setTab("blind")}>
          Layout<span className="long"> mù</span>
        </button>
      </div>

      <div className="tabpanel" hidden={tab !== "test"}>
        <TestView active={tab === "test"} />
      </div>
      {visited.wager && (
        <div className="tabpanel" hidden={tab !== "wager"}>
          <WagerView />
        </div>
      )}
      {visited.picture && (
        <div className="tabpanel" hidden={tab !== "picture"}>
          <PictureView />
        </div>
      )}
      {visited.wheel && (
        <div className="tabpanel" hidden={tab !== "wheel"}>
          <WheelView />
        </div>
      )}
      {visited.chip && (
        <div className="tabpanel" hidden={tab !== "chip"}>
          <ChipView />
        </div>
      )}
      {visited.blind && (
        <div className="tabpanel" hidden={tab !== "blind"}>
          <BlindView />
        </div>
      )}
    </div>
  );
}

/* ---------------- Chế độ test ---------------- */

function readBest(): number {
  try {
    const v = localStorage.getItem(BEST_KEY);
    return v ? Number(JSON.parse(v)) || 0 : 0;
  } catch {
    return 0;
  }
}

function saveBest(v: number) {
  try {
    localStorage.setItem(BEST_KEY, JSON.stringify(v));
  } catch {
    /* bỏ qua nếu trình duyệt chặn lưu */
  }
}

function pickFact(set: TestSet, range: number, misses: Record<string, number>, last: Fact | null): Fact {
  const tables: Table[] = set === "both" ? [17, 35] : [Number(set) as Table];
  const pool: Fact[] = [];
  tables.forEach((a) => {
    for (let n = 1; n <= range; n++) pool.push([a, n]);
  });
  // Phép từng làm sai được hỏi lại thường hơn
  const weighted: Fact[] = [];
  pool.forEach((f) => {
    const w = 1 + (misses[factKey(f[0], f[1])] || 0) * 3;
    for (let i = 0; i < w; i++) weighted.push(f);
  });
  let f: Fact;
  do {
    f = weighted[Math.floor(Math.random() * weighted.length)];
  } while (pool.length > 1 && last && f[0] === last[0] && f[1] === last[1]);
  return f;
}

function TestView({ active }: { active: boolean }) {
  const [set, setSet] = useState<TestSet>("17");
  const [range, setRange] = useState(20);
  const [cur, setCur] = useState<Fact | null>(null);
  const [input, setInput] = useState("");
  const [result, setResult] = useState<Result>(null);
  const [ok, setOk] = useState(0);
  const [bad, setBad] = useState(0);
  const [streak, setStreak] = useState(0);
  const [best, setBest] = useState(0);
  const [misses, setMisses] = useState<Record<string, number>>({});
  const [flash, setFlash] = useState<"" | "flash-ok" | "flash-bad">("");

  const inputRef = useRef<HTMLInputElement>(null);
  const goRef = useRef<HTMLButtonElement>(null);
  // Trên điện thoại dùng bàn số của trang, không bật bàn phím iOS (tránh che màn hình và nhảy layout)
  const [touch, setTouch] = useState(false);
  const touchRef = useRef(false);
  const answered = result !== null;
  useFitKeypad(active);

  const next = useCallback(
    (s: TestSet = set, r: number = range, m: Record<string, number> = misses) => {
      setCur((last) => pickFact(s, r, m, last));
      setInput("");
      setResult(null);
      setFlash("");
      if (!touchRef.current) {
        requestAnimationFrame(() => inputRef.current?.focus({ preventScroll: true }));
      }
    },
    [set, range, misses]
  );

  useEffect(() => {
    const isTouch = window.matchMedia("(pointer: coarse)").matches || navigator.maxTouchPoints > 0;
    touchRef.current = isTouch;
    setTouch(isTouch);
    setBest(readBest());
    next();
    // chỉ chạy một lần khi mở chế độ test
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (answered && !touchRef.current) goRef.current?.focus({ preventScroll: true });
  }, [answered]);

  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    if (!cur) return;
    if (answered) {
      next();
      return;
    }
    const v = input.trim();
    if (!v) return;
    const [a, n] = cur;
    const right = a * n;
    const k = factKey(a, n);
    const isOk = Number(v) === right;

    if (isOk) {
      setOk((x) => x + 1);
      const s = streak + 1;
      setStreak(s);
      if (s > best) {
        setBest(s);
        saveBest(s);
      }
      if (misses[k]) setMisses({ ...misses, [k]: misses[k] - 1 });
    } else {
      setBad((x) => x + 1);
      setStreak(0);
      setMisses({ ...misses, [k]: (misses[k] || 0) + 1 });
    }
    setResult({ ok: isOk, fact: cur, given: Number(v) });
    setFlash(isOk ? "flash-ok" : "flash-bad");
  };

  const press = (t: string) => {
    if (answered) {
      if (t === "OK") submit();
      return;
    }
    if (t === "Xóa") setInput((v) => v.slice(0, -1));
    else if (t === "OK") submit();
    else setInput((v) => (v.length < 4 ? v + t : v));
  };

  const changeSet = (s: TestSet) => {
    setSet(s);
    next(s, range);
  };
  const changeRange = (r: number) => {
    setRange(r);
    next(set, r);
  };
  const reset = () => {
    setOk(0);
    setBad(0);
    setStreak(0);
    setMisses({});
    next(set, range, {});
  };

  const missList = Object.keys(misses).filter((k) => misses[k] > 0);
  const modeLabel = set === "both" ? "Test nâng cao · bảng 17 hoặc 35" : `Test bảng ${set}`;

  return (
    <section className={`view test-view${touch ? " is-touch" : ""}`}>
      <div className="toolbar">
        <div className="seg seg-mode">
          <button aria-pressed={set === "17"} onClick={() => changeSet("17")}>
            <span className="long">Test </span>Bảng 17
          </button>
          <button aria-pressed={set === "35"} onClick={() => changeSet("35")}>
            <span className="long">Test </span>Bảng 35
          </button>
          <button className="adv" aria-pressed={set === "both"} onClick={() => changeSet("both")}>
            ★ <span className="long">Test </span>Nâng cao<span className="long"> (17 + 35)</span>
          </button>
        </div>
        <div className="seg seg-range">
          <button aria-pressed={range === 10} onClick={() => changeRange(10)}>
            ×1–10
          </button>
          <button aria-pressed={range === 20} onClick={() => changeRange(20)}>
            ×1–20
          </button>
        </div>
      </div>

      <div className="stats">
        <Stat label="Đúng" value={ok} />
        <Stat label="Sai" value={bad} />
        <Stat label="Chuỗi" value={streak} />
        <Stat label="Kỷ lục" value={best} />
      </div>

      <div className={`card ${flash}`}>
        <div className="mode-label">{modeLabel}</div>
        <div className="q" aria-live="polite">
          <span style={{ color: cur?.[0] === 35 ? "var(--chip35)" : "var(--chip17)" }}>
            {cur ? cur[0] : "–"}
          </span>
          <span className="x">×</span>
          <span>{cur ? cur[1] : "–"}</span>
        </div>

        <form className="answer-row" onSubmit={submit} autoComplete="off">
          <input
            id="answer"
            ref={inputRef}
            inputMode={touch ? "none" : "numeric"}
            pattern="[0-9]*"
            maxLength={4}
            placeholder="?"
            aria-label="Kết quả"
            value={input}
            readOnly={answered}
            onChange={(e) => setInput(e.target.value.replace(/\D/g, ""))}
            style={answered ? { borderColor: result.ok ? "var(--ok)" : "var(--bad)" } : undefined}
          />
          <button className="go" type="submit" ref={goRef}>
            {answered ? "Tiếp theo →" : "Trả lời"}
          </button>
        </form>

        <div className={`feedback${result ? (result.ok ? " ok" : " bad") : ""}`} aria-live="polite">
          {result && (
            <>
              <span className="fb-main">
                {result.ok ? "✓ Đúng! " : "✗ Chưa đúng. "}
                {result.fact[0]} × {result.fact[1]} = {result.fact[0] * result.fact[1]}
              </span>
              {!result.ok && <span className="fb-split">Bạn trả lời {result.given}</span>}
            </>
          )}
        </div>

        <div className="keypad">
          {["1", "2", "3", "4", "5", "6", "7", "8", "9", "Xóa", "0", "OK"].map((t) => {
            const isOk = t === "OK";
            const label = t === "Xóa" ? "⌫" : isOk ? (answered ? "Tiếp →" : "OK") : t;
            return (
              <button
                key={t}
                type="button"
                className={isOk ? "k-ok" : t === "Xóa" ? "k-del" : undefined}
                aria-label={t === "Xóa" ? "Xóa" : isOk ? (answered ? "Câu tiếp theo" : "Trả lời") : t}
                disabled={answered && !isOk}
                onClick={() => press(t)}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="misses">
        <h3>Các phép cần ôn lại</h3>
        <div className="misslist">
          {missList.length === 0 ? (
            <span className="empty">Chưa có phép nào sai. Tiếp tục nhé!</span>
          ) : (
            missList.map((k) => {
              const [a, n] = k.split("x").map(Number);
              return (
                <span key={k}>
                  {a} × {n} = <b>{a * n}</b>
                </span>
              );
            })
          )}
        </div>
      </div>

      <div>
        <button className="reset" onClick={reset}>
          Làm lại từ đầu
        </button>
      </div>
    </section>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="stat">
      <span>{label}</span>
      <b>{value}</b>
    </div>
  );
}
