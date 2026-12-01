/* Dữ liệu chuẩn của roulette châu Âu (một số 0). Dùng chung cho tab Wheel. */

/** Thứ tự các số trên bánh xe, đi theo chiều kim đồng hồ bắt đầu từ số 0 */
export const WHEEL = [
  0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29,
  7, 28, 12, 35, 3, 26,
];

export const RED = [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36];
export const isRed = (n: number) => RED.includes(n);
export const colorName = (n: number) => (n === 0 ? "xanh" : isRed(n) ? "đỏ" : "đen");

/** Số cách số n `step` ô theo chiều kim đồng hồ (step âm = ngược chiều) */
export function wheelStep(n: number, step: number) {
  const i = WHEEL.indexOf(n);
  return WHEEL[(((i + step) % 37) + 37) % 37];
}

/** k hàng xóm mỗi bên: [trái..., n, phải...] theo thứ tự trên bánh xe (trái = ngược chiều kim đồng hồ) */
export function neighbours(n: number, k = 2) {
  const out: number[] = [];
  for (let s = -k; s <= k; s++) out.push(wheelStep(n, s));
  return out;
}

export type SectionKey = "voisins" | "jeu0" | "tiers" | "orphelins";
export type PlaceKind = "straight" | "split" | "street" | "corner";
export type Placement = { kind: PlaceKind; nums: number[]; chips: number };

export type Section = {
  key: SectionKey;
  name: string;
  short: string;
  vi: string;
  /** các số trên bánh xe, theo chiều kim đồng hồ */
  numbers: number[];
  placements: Placement[];
};

/** Lấy một đoạn liên tiếp trên bánh xe, từ `from` đến `to` theo chiều kim đồng hồ */
function arc(from: number, to: number) {
  const out: number[] = [];
  let i = WHEEL.indexOf(from);
  for (;;) {
    out.push(WHEEL[i]);
    if (WHEEL[i] === to) return out;
    i = (i + 1) % 37;
  }
}

export const SECTIONS: Section[] = [
  {
    key: "voisins",
    name: "Voisins du Zéro",
    short: "Voisins",
    vi: "Hàng xóm số 0",
    numbers: arc(22, 25),
    placements: [
      { kind: "street", nums: [0, 2, 3], chips: 2 },
      { kind: "split", nums: [4, 7], chips: 1 },
      { kind: "split", nums: [12, 15], chips: 1 },
      { kind: "split", nums: [18, 21], chips: 1 },
      { kind: "split", nums: [19, 22], chips: 1 },
      { kind: "split", nums: [32, 35], chips: 1 },
      { kind: "corner", nums: [25, 26, 28, 29], chips: 2 },
    ],
  },
  {
    key: "jeu0",
    name: "Jeu Zéro",
    short: "Jeu 0",
    vi: "Vùng sát số 0 (nằm trong Voisins)",
    numbers: arc(12, 15),
    placements: [
      { kind: "split", nums: [0, 3], chips: 1 },
      { kind: "split", nums: [12, 15], chips: 1 },
      { kind: "split", nums: [32, 35], chips: 1 },
      { kind: "straight", nums: [26], chips: 1 },
    ],
  },
  {
    key: "tiers",
    name: "Tiers du Cylindre",
    short: "Tiers",
    vi: "Một phần ba bánh xe, đối diện số 0 (series 5/8)",
    numbers: arc(27, 33),
    placements: [
      { kind: "split", nums: [5, 8], chips: 1 },
      { kind: "split", nums: [10, 11], chips: 1 },
      { kind: "split", nums: [13, 16], chips: 1 },
      { kind: "split", nums: [23, 24], chips: 1 },
      { kind: "split", nums: [27, 30], chips: 1 },
      { kind: "split", nums: [33, 36], chips: 1 },
    ],
  },
  {
    key: "orphelins",
    name: "Orphelins",
    short: "Orphelins",
    vi: "Mồ côi, gồm 2 đoạn nằm giữa Voisins và Tiers",
    numbers: [...arc(17, 6), ...arc(1, 9)],
    placements: [
      { kind: "straight", nums: [1], chips: 1 },
      { kind: "split", nums: [6, 9], chips: 1 },
      { kind: "split", nums: [14, 17], chips: 1 },
      { kind: "split", nums: [17, 20], chips: 1 },
      { kind: "split", nums: [31, 34], chips: 1 },
    ],
  },
];

export const sectionByKey = (k: SectionKey) => SECTIONS.find((s) => s.key === k)!;
export const chipCount = (s: Section) => s.placements.reduce((a, p) => a + p.chips, 0);

/** Vùng chính của một số (Voisins / Tiers / Orphelins). Jeu 0 nằm bên trong Voisins. */
export function mainSectionOf(n: number): Section {
  return SECTIONS.find((s) => s.key !== "jeu0" && s.numbers.includes(n))!;
}
export const inJeu0 = (n: number) => sectionByKey("jeu0").numbers.includes(n);

/** Tên cược theo cách dealer gọi */
export function placementLabel(p: Placement) {
  const base =
    p.kind === "straight"
      ? `Straight ${p.nums[0]}`
      : p.kind === "split"
        ? `Split ${p.nums.join("/")}`
        : p.kind === "street"
          ? `Trio ${p.nums.join("-")}`
          : `Corner ${p.nums.join("/")}`;
  return p.chips > 1 ? `${base} ×${p.chips}` : base;
}

/** Thông tin dealer đọc khi ra số */
export function callOut(n: number) {
  if (n === 0) return ["Zero (xanh)", "Mọi cược ngoài đều thua"];
  const parts = [
    isRed(n) ? "Đỏ (Red)" : "Đen (Black)",
    n % 2 ? "Lẻ (Odd)" : "Chẵn (Even)",
    n <= 18 ? "Nhỏ (1-18)" : "Lớn (19-36)",
    `Dozen ${n <= 12 ? "1st 12" : n <= 24 ? "2nd 12" : "3rd 12"}`,
    `Cột ${n % 3 === 1 ? "1-4-7…34" : n % 3 === 2 ? "2-5-8…35" : "3-6-9…36"}`,
  ];
  return parts;
}
