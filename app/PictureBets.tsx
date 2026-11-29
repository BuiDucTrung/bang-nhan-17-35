"use client";

import { useState } from "react";

/* Minh hoạ picture bet trên phần layout gần số 0 (1st 12), nhìn từ phía dealer:
   số 0 bên phải, hàng 1-4-7-10 trên cùng (sát ô Dozen), hàng 3-6-9-12 sát dealer. */

const RED = [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36];
const W = 64; // rộng một ô số
const H = 58; // cao một ô số
const XL = 8; // mép trái dãy số
const ZW = 60; // rộng ô 0
const ZX = XL + 4 * W; // mép trái ô 0
const DY = 4; // ô 1st 12
const DH = 44;
const GY = DY + DH + 4; // mép trên dãy số
const VB_W = ZX + ZW + 6;
const VB_H = GY + 3 * H + 6;

type Kind = "straight" | "split" | "street" | "corner" | "six";
const PAY: Record<Kind, number> = { straight: 35, split: 17, street: 11, corner: 8, six: 5 };
const KIND_NAME: Record<Kind, string> = {
  straight: "Straight",
  split: "Split",
  street: "Street",
  corner: "Corner",
  six: "Six line",
};
const KINDS: Kind[] = ["straight", "split", "street", "corner", "six"];

type Bet = [Kind, number[]];
type Picture = { id: string; title?: string; name?: string; focus: number | null; bets: Bet[] };

/** Góc trên-trái của ô số n (1–12) */
function pos(n: number) {
  const c = Math.ceil(n / 3) - 1;
  const r = n % 3 === 1 ? 0 : n % 3 === 2 ? 1 : 2;
  return { x: XL + (3 - c) * W, y: GY + r * H };
}

/** Vị trí đặt chip cho một cược */
function chipAt([kind, nums]: Bet): [number, number] {
  if (kind === "straight" && nums[0] === 0) return [ZX + ZW / 2, GY + 1.5 * H - 26]; // giữa ô 0, nhích lên để không che số
  const cells = nums.filter((n) => n > 0).map(pos);
  const minX = Math.min(...cells.map((p) => p.x));
  const maxX = Math.max(...cells.map((p) => p.x)) + W;
  const minY = Math.min(...cells.map((p) => p.y));
  const maxY = Math.max(...cells.map((p) => p.y)) + H;
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  if (nums.includes(0)) {
    // Cược có số 0: chip nằm trên vạch giữa ô 0 và dãy số
    if (kind === "corner") return [ZX, GY]; // first four 0-1-2-3: góc ngoài
    return [ZX, cy]; // split 0/x, street 0-1-2 / 0-2-3
  }
  if (kind === "street" || kind === "six") return [cx, GY]; // vạch ngoài, giáp ô Dozen
  return [cx, cy]; // straight: giữa ô; split: giữa vạch chung; corner: giao điểm
}

const total = (p: Picture) => p.bets.reduce((s, [k]) => s + PAY[k], 0);

// Các thế cược quanh số 5 (giống tài liệu), riêng 116, 141, 165 quanh số 0 và số 2
const PICTURES: Picture[] = [
  { id: "21", name: "Legal age", focus: 5, bets: [["street", [4, 5, 6]], ["six", [1, 2, 3, 4, 5, 6]], ["six", [4, 5, 6, 7, 8, 9]]] },
  { id: "25", name: "Straight in", focus: 5, bets: [["corner", [1, 2, 4, 5]], ["split", [2, 5]]] },
  { id: "30", name: "Dirty thirty", focus: null, bets: [["six", [1, 2, 3, 4, 5, 6]], ["split", [1, 4]], ["corner", [1, 2, 4, 5]]] },
  { id: "33", name: "Jesus age", focus: 5, bets: [["corner", [1, 2, 4, 5]], ["split", [2, 5]], ["corner", [2, 3, 5, 6]]] },
  { id: "42", name: "Outside L", focus: 2, bets: [["split", [1, 2]], ["corner", [1, 2, 4, 5]], ["split", [2, 5]]] },
  { id: "43", name: "Corner pocket", focus: 5, bets: [["straight", [5]], ["corner", [1, 2, 4, 5]]] },
  { id: "51a", name: "V pattern (Mickey Mouse, Area 51)", title: "51 · 2 corner", focus: 5, bets: [["straight", [5]], ["corner", [1, 2, 4, 5]], ["corner", [4, 5, 7, 8]]] },
  { id: "51b", title: "51 · 3 split", focus: 5, bets: [["split", [2, 5]], ["split", [5, 8]], ["split", [5, 6]]] },
  { id: "52", name: "Full deck", focus: 5, bets: [["straight", [5]], ["split", [4, 5]]] },
  { id: "60", name: "Inside L", focus: 5, bets: [["straight", [5]], ["split", [2, 5]], ["corner", [1, 2, 4, 5]]] },
  { id: "67", title: "67 · X", name: "X pattern", focus: 5, bets: [["straight", [5]], ["corner", [1, 2, 4, 5]], ["corner", [4, 5, 7, 8]], ["corner", [2, 3, 5, 6]], ["corner", [5, 6, 8, 9]]] },
  { id: "67b", title: "67 · Bowl", name: "Bowl", focus: 5, bets: [["split", [2, 5]], ["split", [5, 8]], ["split", [5, 6]], ["corner", [2, 3, 5, 6]], ["corner", [5, 6, 8, 9]]] },
  { id: "68", focus: 5, bets: [["straight", [5]], ["split", [2, 5]], ["corner", [1, 2, 4, 5]], ["corner", [2, 3, 5, 6]]] },
  { id: "69", name: "Dinner for two", focus: 5, bets: [["straight", [5]], ["split", [4, 5]], ["split", [5, 6]]] },
  { id: "77", name: "Box", focus: 5, bets: [["straight", [5]], ["split", [2, 5]], ["split", [4, 5]], ["corner", [1, 2, 4, 5]]] },
  { id: "80", focus: 5, bets: [["straight", [5]], ["split", [4, 5]], ["split", [5, 6]], ["street", [4, 5, 6]]] },
  { id: "86", name: "T pattern", focus: 5, bets: [["straight", [5]], ["split", [2, 5]], ["split", [5, 8]], ["split", [4, 5]]] },
  { id: "100", name: "Picture frame", focus: 5, bets: [["split", [2, 5]], ["split", [5, 8]], ["split", [4, 5]], ["split", [5, 6]], ["corner", [1, 2, 4, 5]], ["corner", [4, 5, 7, 8]], ["corner", [2, 3, 5, 6]], ["corner", [5, 6, 8, 9]]] },
  { id: "101", name: "H pattern", focus: 5, bets: [["straight", [5]], ["split", [2, 5]], ["split", [5, 8]], ["corner", [1, 2, 4, 5]], ["corner", [4, 5, 7, 8]], ["corner", [2, 3, 5, 6]], ["corner", [5, 6, 8, 9]]] },
  { id: "102", name: "Railroad", focus: 5, bets: [["straight", [5]], ["split", [2, 5]], ["split", [5, 8]], ["split", [4, 5]], ["corner", [1, 2, 4, 5]], ["corner", [4, 5, 7, 8]]] },
  { id: "103", name: "Plus pattern", focus: 5, bets: [["straight", [5]], ["split", [2, 5]], ["split", [5, 8]], ["split", [4, 5]], ["split", [5, 6]]] },
  { id: "116", title: "116 · số 0", focus: 0, bets: [["straight", [0]], ["split", [0, 1]], ["split", [0, 2]], ["split", [0, 3]], ["street", [0, 1, 2]], ["street", [0, 2, 3]], ["corner", [0, 1, 2, 3]]] },
  { id: "135", name: "Full house", focus: 5, bets: [["straight", [5]], ["split", [2, 5]], ["split", [5, 8]], ["split", [4, 5]], ["split", [5, 6]], ["corner", [1, 2, 4, 5]], ["corner", [4, 5, 7, 8]], ["corner", [2, 3, 5, 6]], ["corner", [5, 6, 8, 9]]] },
  { id: "141", title: "141 · số 2", focus: 2, bets: [["straight", [2]], ["split", [0, 2]], ["split", [1, 2]], ["split", [2, 3]], ["split", [2, 5]], ["corner", [1, 2, 4, 5]], ["corner", [2, 3, 5, 6]], ["street", [0, 1, 2]], ["street", [0, 2, 3]]] },
  { id: "156", name: "Complete bet", focus: 5, bets: [["straight", [5]], ["split", [2, 5]], ["split", [5, 8]], ["split", [4, 5]], ["split", [5, 6]], ["corner", [1, 2, 4, 5]], ["corner", [4, 5, 7, 8]], ["corner", [2, 3, 5, 6]], ["corner", [5, 6, 8, 9]], ["street", [4, 5, 6]], ["six", [1, 2, 3, 4, 5, 6]], ["six", [4, 5, 6, 7, 8, 9]]] },
  { id: "165", title: "165 · số 2", focus: 2, bets: [["straight", [2]], ["split", [0, 2]], ["split", [1, 2]], ["split", [2, 3]], ["split", [2, 5]], ["corner", [1, 2, 4, 5]], ["corner", [2, 3, 5, 6]], ["street", [0, 1, 2]], ["street", [0, 2, 3]], ["street", [1, 2, 3]], ["corner", [0, 1, 2, 3]], ["six", [1, 2, 3, 4, 5, 6]]] },
];

/** Tên hiển thị của một cược con, ví dụ "Split 2/5", "Street 0-1-2", "First four" */
function betLabel([kind, nums]: Bet) {
  if (kind === "corner" && nums.includes(0)) return "Corner 0-1-2-3 (first four)";
  if (kind === "straight") return `Straight ${nums[0]}`;
  if (kind === "split") return `Split ${nums.join("/")}`;
  if (kind === "street") return `Street ${nums.join("-")}`;
  if (kind === "six") return `Six line ${nums[0]}-${nums[nums.length - 1]}`;
  return `Corner ${nums.join("/")}`;
}

export default function PictureBets() {
  const [id, setId] = useState("25");
  const pic = PICTURES.find((p) => p.id === id)!;
  const sum = total(pic);
  const counts = KINDS.map((k) => ({ k, n: pic.bets.filter(([b]) => b === k).length })).filter((x) => x.n > 0);

  return (
    <section className="view wager">
      <div>
        <p className="wager-group">Chọn picture bet</p>
        <div className="seg pic-seg">
          {PICTURES.map((p) => (
            <button key={p.id} className={p.title ? "wide" : undefined} aria-pressed={id === p.id} onClick={() => setId(p.id)}>
              {p.title ?? p.id}
            </button>
          ))}
        </div>
      </div>

      <figure className="layout-fig">
        <div className="layout-side">Phía khách</div>
        <svg
          viewBox={`0 0 ${VB_W} ${VB_H}`}
          className="layout-svg pic-svg"
          role="img"
          aria-label={`Picture bet ${sum}: ${pic.bets.map(betLabel).join(", ")}`}
        >
          <rect x={XL} y={DY} width={4 * W} height={DH} className="lo-out" />
          <text x={XL + 2 * W} y={DY + DH / 2 + 7} className="lo-label">
            1st 12
          </text>
          <rect x={ZX} y={GY} width={ZW} height={3 * H} rx={6} className="lo-zero" />
          <text x={ZX + ZW / 2} y={GY + 1.5 * H + 9} className="lo-num pic-num">
            0
          </text>
          {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => {
            const p = pos(n);
            return (
              <g key={n}>
                <rect x={p.x} y={p.y} width={W} height={H} className={RED.includes(n) ? "lo-red" : "lo-black"} />
                <text x={p.x + W / 2} y={p.y + H / 2 + 9} className="lo-num pic-num">
                  {n}
                </text>
              </g>
            );
          })}
          {/* Số trung tâm của thế cược */}
          {pic.focus === null ? null : pic.focus > 0 ? (
            <rect x={pos(pic.focus).x + 3} y={pos(pic.focus).y + 3} width={W - 6} height={H - 6} className="lo-hit" />
          ) : (
            <rect x={ZX + 3} y={GY + 3} width={ZW - 6} height={3 * H - 6} rx={4} className="lo-hit" />
          )}
          {/* Chip */}
          {pic.bets.map((b, i) => {
            const [x, y] = chipAt(b);
            return (
              <g key={i} className={`pchip pchip-${b[0]}`}>
                <circle cx={x} cy={y} r={11} />
                <circle cx={x} cy={y} r={5.5} className="pchip-in" />
              </g>
            );
          })}
        </svg>
        <div className="layout-side bottom">
          <span>Phía dealer</span>
          <span>Bánh xe ở bên phải →</span>
        </div>
        <div className="pic-legend">
          {KINDS.map((k) => (
            <span key={k}>
              <i className={`dot pchip-${k}`} aria-hidden="true" />
              {KIND_NAME[k]} {PAY[k]}
            </span>
          ))}
        </div>
      </figure>

      <div className="wager-info" aria-live="polite">
        <div className="wager-title">
          <b>{sum}</b>
          {pic.name && <span className="pic-name">{pic.name}</span>}
        </div>
        <p className="wager-odds">{counts.map(({ k, n }) => `${n} ${KIND_NAME[k].toLowerCase()}`).join(" + ")}</p>
        <ul className="pic-sum">
          {counts.map(({ k, n }) => (
            <li key={k}>
              <i className={`dot pchip-${k}`} aria-hidden="true" />
              <span>
                {n} {KIND_NAME[k]} × {PAY[k]}
              </span>
              <b>{n * PAY[k]}</b>
            </li>
          ))}
          <li className="pic-total">
            <span>Tổng trả (chip 1 đơn vị)</span>
            <b>{sum}</b>
          </li>
        </ul>
        <p className="wager-cover">{pic.bets.map(betLabel).join(" · ")}</p>
      </div>
    </section>
  );
}

