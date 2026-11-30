"use client";

import { useState } from "react";

/* Layout roulette châu Âu nhìn từ phía dealer:
   số 0 bên phải (sát bánh xe), ô 2 to 1 bên trái, hàng 1-4-7…34 trên cùng,
   Dozen và các cửa 1:1 ở phía trên (phía khách). */

const RED = [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36];
const W = 46; // rộng một ô số
const H = 46; // cao một ô số
const COLW = 50; // rộng ô 2 to 1
const XL = 4 + COLW; // mép trái dãy số
const ZX = XL + 12 * W; // mép trái ô 0
const OH = 40; // cao các ô cược ngoài
const EY = 4; // hàng 1-18 / Even / Red…
const DY = EY + OH + 4; // hàng Dozen
const GY = DY + OH + 4; // mép trên dãy số
const VB_W = ZX + 50 + 4;
const VB_H = GY + 3 * H + 4;

const range = (a: number, b: number, step = 1) => {
  const o: number[] = [];
  for (let i = a; i <= b; i += step) o.push(i);
  return o;
};
const isRed = (n: number) => RED.includes(n);

/** Góc trên-trái của ô số n */
function pos(n: number) {
  const c = Math.ceil(n / 3) - 1;
  const r = n % 3 === 1 ? 0 : n % 3 === 2 ? 1 : 2;
  return { x: XL + (11 - c) * W, y: GY + r * H };
}

type Box = { id: string; x: number; y: number; w: number; h: number; label: string };

const COLUMN_BOXES: Box[] = [0, 1, 2].map((r) => ({
  // c0 = hàng 3-6-9…36 (sát dealer), c2 = hàng 1-4-7…34
  id: `c${r}`,
  x: 4,
  y: GY + (2 - r) * H,
  w: COLW,
  h: H,
  label: "2 to 1",
}));
const DOZEN_BOXES: Box[] = ["1st 12", "2nd 12", "3rd 12"].map((label, i) => ({
  id: `d${i}`,
  x: XL + (8 - 4 * i) * W,
  y: DY,
  w: 4 * W,
  h: OH,
  label,
}));
const EVEN_BOXES: Box[] = ["1-18", "Even", "Red", "Black", "Odd", "19-36"].map((label, i) => ({
  id: `e${i}`,
  x: XL + (10 - 2 * i) * W,
  y: EY,
  w: 2 * W,
  h: OH,
  label,
}));
const BOXES = [...COLUMN_BOXES, ...DOZEN_BOXES, ...EVEN_BOXES];

type Bet = {
  key: string;
  name: string;
  pay: string;
  cells: number[];
  where: string;
  chip?: [number, number];
  box?: string;
};

const INSIDE: Bet[] = [
  {
    key: "straight",
    name: "Straight-up",
    pay: "35:1",
    cells: [17],
    where: "1 số. Chip đặt chính giữa ô số.",
    chip: [pos(17).x + W / 2, pos(17).y + H / 2],
  },
  {
    key: "split",
    name: "Split",
    pay: "17:1",
    cells: [17, 20],
    where: "2 số liền nhau. Chip đặt trên vạch chung giữa 2 ô.",
    chip: [XL + 6 * W, pos(17).y + H / 2],
  },
  {
    key: "street",
    name: "Street",
    pay: "11:1",
    cells: [13, 14, 15],
    where: "3 số một cột dọc. Chip đặt trên vạch ngoài của cột, chỗ giáp ô Dozen.",
    chip: [XL + 7 * W + W / 2, GY],
  },
  {
    key: "corner",
    name: "Corner",
    pay: "8:1",
    cells: [17, 18, 20, 21],
    where: "4 số. Chip đặt ở giao điểm của 4 ô.",
    chip: [XL + 6 * W, GY + 2 * H],
  },
  {
    key: "six",
    name: "Six line",
    pay: "5:1",
    cells: range(13, 18),
    where: "6 số (2 street cạnh nhau). Chip đặt ở giao điểm trên vạch ngoài, chỗ giáp ô Dozen.",
    chip: [XL + 7 * W, GY],
  },
];

// Cược trong có số 0: chip nằm trên vạch giữa ô 0 và dãy số
const ZERO: Bet[] = [
  {
    key: "z01",
    name: "Split 0/1",
    pay: "17:1",
    cells: [0, 1],
    where: "Số 0 và số 1. Chip đặt trên vạch giữa ô 0 và ô số 1.",
    chip: [ZX, GY + H / 2],
  },
  {
    key: "z02",
    name: "Split 0/2",
    pay: "17:1",
    cells: [0, 2],
    where: "Số 0 và số 2. Chip đặt trên vạch giữa ô 0 và ô số 2.",
    chip: [ZX, GY + 1.5 * H],
  },
  {
    key: "z03",
    name: "Split 0/3",
    pay: "17:1",
    cells: [0, 3],
    where: "Số 0 và số 3. Chip đặt trên vạch giữa ô 0 và ô số 3.",
    chip: [ZX, GY + 2.5 * H],
  },
  {
    key: "z012",
    name: "Street 0-1-2",
    pay: "11:1",
    cells: [0, 1, 2],
    where: "Trio 0, 1, 2. Chip đặt ở giao điểm giữa ô 0, số 1 và số 2.",
    chip: [ZX, GY + H],
  },
  {
    key: "z023",
    name: "Street 0-2-3",
    pay: "11:1",
    cells: [0, 2, 3],
    where: "Trio 0, 2, 3. Chip đặt ở giao điểm giữa ô 0, số 2 và số 3.",
    chip: [ZX, GY + 2 * H],
  },
  {
    key: "z0123",
    name: "First four",
    pay: "8:1",
    cells: [0, 1, 2, 3],
    where: "Corner 0, 1, 2, 3. Chip đặt ở góc 0/1 trên vạch ngoài phía khách, chỗ giáp ô 1st 12.",
    chip: [ZX, GY],
  },
];

const OUTSIDE: Bet[] = [
  { key: "col", name: "Column", pay: "2:1", cells: range(3, 36, 3), box: "c0", where: "12 số một hàng ngang. Chip đặt giữa ô 2 to 1." },
  { key: "doz", name: "Dozen", pay: "2:1", cells: range(13, 24), box: "d1", where: "12 số. Chip đặt giữa ô 1st 12, 2nd 12 hoặc 3rd 12." },
  { key: "low", name: "1-18", pay: "1:1", cells: range(1, 18), box: "e0", where: "Số nhỏ 1 đến 18. Chip đặt giữa ô." },
  { key: "high", name: "19-36", pay: "1:1", cells: range(19, 36), box: "e5", where: "Số lớn 19 đến 36. Chip đặt giữa ô." },
  { key: "odd", name: "Odd", pay: "1:1", cells: range(1, 35, 2), box: "e4", where: "Số lẻ. Chip đặt giữa ô." },
  { key: "even", name: "Even", pay: "1:1", cells: range(2, 36, 2), box: "e1", where: "Số chẵn. Chip đặt giữa ô." },
  { key: "red", name: "Red", pay: "1:1", cells: RED, box: "e2", where: "Số đỏ. Chip đặt giữa ô." },
  { key: "black", name: "Black", pay: "1:1", cells: range(1, 36).filter((n) => !isRed(n)), box: "e3", where: "Số đen. Chip đặt giữa ô." },
];

const ALL = [...INSIDE, ...ZERO, ...OUTSIDE];

export default function Wager() {
  const [key, setKey] = useState("straight");
  const bet = ALL.find((b) => b.key === key)!;
  const box = bet.box ? BOXES.find((b) => b.id === bet.box) : undefined;
  const chip: [number, number] = bet.chip ?? [box!.x + box!.w / 2, box!.y + box!.h / 2];

  return (
    <section className="view wager">
      <div className="wager-groups">
        <div>
          <p className="wager-group">Cược trong (inside)</p>
          <div className="seg wager-seg">
            {INSIDE.map((b) => (
              <button key={b.key} aria-pressed={key === b.key} onClick={() => setKey(b.key)}>
                {b.name} <span className="wager-pay">{b.pay}</span>
              </button>
            ))}
          </div>
        </div>
        <div>
          <p className="wager-group">Cược trong có số 0</p>
          <div className="seg wager-seg">
            {ZERO.map((b) => (
              <button key={b.key} aria-pressed={key === b.key} onClick={() => setKey(b.key)}>
                {b.name} <span className="wager-pay">{b.pay}</span>
              </button>
            ))}
          </div>
        </div>
        <div>
          <p className="wager-group">Cược ngoài (outside)</p>
          <div className="seg wager-seg">
            {OUTSIDE.map((b) => (
              <button key={b.key} aria-pressed={key === b.key} onClick={() => setKey(b.key)}>
                {b.name} <span className="wager-pay">{b.pay}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <figure className="layout-fig">
        <div className="layout-side">Phía khách</div>
        <svg
          viewBox={`0 0 ${VB_W} ${VB_H}`}
          className="layout-svg"
          role="img"
          aria-label={`Layout roulette nhìn từ phía dealer, đang minh hoạ cược ${bet.name}`}
        >
          {/* Ô số 0 */}
          <rect x={ZX} y={GY} width={50} height={3 * H} rx={6} className="lo-zero" />
          <text x={ZX + 25} y={GY + 1.5 * H + 7} className="lo-num">
            0
          </text>

          {/* Dãy số 1–36 */}
          {range(1, 36).map((n) => {
            const p = pos(n);
            return (
              <g key={n}>
                <rect x={p.x} y={p.y} width={W} height={H} className={isRed(n) ? "lo-red" : "lo-black"} />
                <text x={p.x + W / 2} y={p.y + H / 2 + 7} className="lo-num">
                  {n}
                </text>
              </g>
            );
          })}

          {/* Các ô cược ngoài */}
          {BOXES.map((b) => (
            <g key={b.id}>
              <rect x={b.x} y={b.y} width={b.w} height={b.h} className="lo-out" />
              <text x={b.x + b.w / 2} y={b.y + b.h / 2 + 6} className="lo-label">
                {b.label}
              </text>
            </g>
          ))}

          {/* Các số được phủ */}
          {bet.cells.includes(0) && (
            <rect x={ZX + 2.5} y={GY + 2.5} width={45} height={3 * H - 5} rx={4} className="lo-hit" />
          )}
          {bet.cells.filter((n) => n > 0).map((n) => {
            const p = pos(n);
            return <rect key={n} x={p.x + 2.5} y={p.y + 2.5} width={W - 5} height={H - 5} className="lo-hit" />;
          })}
          {box && <rect x={box.x + 2.5} y={box.y + 2.5} width={box.w - 5} height={box.h - 5} className="lo-hit" />}

          {/* Chip */}
          <circle cx={chip[0]} cy={chip[1]} r={12} className="lo-chip" />
          <circle cx={chip[0]} cy={chip[1]} r={6.5} className="lo-chip-in" />
          {box && (
            <text x={chip[0]} y={chip[1] + 6} className="lo-label lo-label-top">
              {box.label}
            </text>
          )}
        </svg>
        <div className="layout-side bottom">
          <span>Phía dealer</span>
          <span>Bánh xe ở bên phải →</span>
        </div>
        <figcaption className="fig-cap">
          <b>{bet.name}</b> · trả <b className="fig-gold">{bet.pay}</b>
        </figcaption>
      </figure>

      <div className="wager-info" aria-live="polite">
        <div className="wager-title">
          <b>{bet.name}</b>
          <span className="wager-odds">trả {bet.pay}</span>
        </div>
        <p>{bet.where}</p>
        <p className="wager-cover">
          Phủ {bet.cells.length} số{bet.cells.length <= 6 ? `: ${bet.cells.join(", ")}` : ""}
        </p>
      </div>
    </section>
  );
}
