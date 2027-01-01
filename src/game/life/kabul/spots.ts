/** Where each thing to do in Kabul stands. Life.stand() takes the nearest free place beside a road; the makers of the map's tiles keep these places free of carts, mats and heaps (valley/village.worker.ts). */
export const SPOTS: Record<string, [number, number]> = {
  tea_kote: [-1301.3, 1237.2],
  bakery_kote: [-1240.8, 1177.7],
  bolani_kote: [-1223.1, 1266.7],
  fruit_kote: [-1260.4, 1208.9],
  room_kote: [-1197.1, 1753.1],
  fruit_mandawi: [4274.7, 869.8],
  bolani_mandawi: [4258.6, 881.9],
  room_river: [3926.5, 511],
  tea_maiwand: [4395.9, 1104.6],
  bolani_maiwand: [4190.1, 1127.4],
  fruit_maiwand: [4544.1, 1123.3],
  bakery_naw: [3270.3, -745.7],
  fruit_naw: [3165.5, -984],
  bolani_naw: [3234.3, -1064.4],
  tea_naw: [3289.4, -1083.9],
  room_naw: [3073.2, -995],
  tea_surkh: [1123.1, 1988.1],
  meet_kote: [-1284.7, 1190.2],
  meet_surkh: [1135.6, 2206.3],
  meet_mandawi: [4197.7, 919.1],
  meet_maiwand: [4300.4, 1114.5],
  meet_murad: [4682.1, 497.4],
  meet_chicken: [3469.1, -265.5],
  meet_naw: [3346.8, -1034.4],
};
/** Is this within reach of one of them? */
export const kept = (x: number, z: number) => Object.values(SPOTS).some(([a, b]) => Math.abs(a - x) < 3.4 && Math.abs(b - z) < 3.4);
