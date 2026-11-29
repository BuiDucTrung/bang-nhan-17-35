export type Table = 17 | 35;
export type Fact = [Table, number];

export const factKey = (a: Table, n: number) => `${a}x${n}`;
