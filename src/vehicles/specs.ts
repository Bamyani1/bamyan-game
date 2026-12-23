import type { VehicleKind, Surface } from '../core/types';
export interface Spec {
  file: string; mass: number; /** centre of mass height, z shift */ comY: number; comZ: number;
  /** peak wheel force N, power W, top speed m/s */ force: number; power: number; top: number; brake: number; /** share of drive at the rear */ rear: number;
  steer: number; grip: number; k: number; rest: number; travel: number; roll: number; hp: number; clear: number; gears: number[];
  /** Stand-in sizes, replaced by the model's own box: width, height, length, wheel radius, track/2, front z, rear z */ size: [number, number, number, number, number, number, number];
  seat: [number, number, number]; cargo: [number, number, number]; cabin: [number, number] /** z range of the cabin */; belt: number; bike?: boolean; colors: number[];
}
const cars = [0xd9d6cc, 0xc9c5b8, 0x9a9da0, 0x5c6066, 0x7d1f1d, 0x24324a, 0x8d8468, 0x3c4a3e, 0xe4e0d4];
const corolla: Spec = { file: 'corolla', mass: 1150, comY: 0.44, comZ: 0.06, force: 5600, power: 88e3, top: 39, brake: 9.5, rear: 0.62, steer: 0.6, grip: 1, k: 34, rest: 0.3, travel: 0.16, roll: 0.75, hp: 100, clear: 0.2, gears: [9, 17, 26, 34, 45], size: [1.7, 1.38, 4.2, 0.292, 0.71, 1.25, -1.11], seat: [0.36, 0.42, 0.12], cargo: [0, 0.75, -1.6], cabin: [-1.45, 0.95], belt: 0.86, colors: cars };
const hilux: Spec = { file: 'hilux', mass: 1750, comY: 0.62, comZ: 0.12, force: 9000, power: 112e3, top: 37, brake: 9, rear: 0.6, steer: 0.56, grip: 0.98, k: 29, rest: 0.36, travel: 0.22, roll: 0.62, hp: 150, clear: 0.36, gears: [8, 15, 23, 31, 42], size: [1.75, 1.8, 4.95, 0.33, 0.724, 1.616, -1.365], seat: [0.37, 0.78, 0.25], cargo: [0, 0.82, -1.55], cabin: [-0.75, 1.2], belt: 1.05, colors: [0xcfcabc, 0x9fa3a4, 0x7a2320, 0x5e5a4d, 0x2c3a4c] };
export const SPECS: Record<VehicleKind, Spec> = {
  corolla, taxi: { ...corolla, colors: [0xd8a11c] }, hilux, police: { ...hilux, power: 135e3, force: 10500, top: 41, colors: [0x24503a] },
  van: { file: 'van', mass: 1700, comY: 0.62, comZ: 0.05, force: 7200, power: 88e3, top: 32, brake: 8.8, rear: 0.7, steer: 0.62, grip: 0.95, k: 31, rest: 0.32, travel: 0.17, roll: 0.62, hp: 130, clear: 0.22, gears: [7, 14, 22, 30, 38], size: [1.7, 2.05, 4.4, 0.325, 0.705, 1.254, -1.044], seat: [-0.38, 0.85, 1.0], cargo: [0, 0.7, -1.2], cabin: [-2.1, 1.75], belt: 1.15, colors: [0xe0ddd2, 0xd2cfc4, 0xa9b0b4, 0xb8b09a, 0x6b7f8c] },
  truck: { file: 'truck', mass: 6800, comY: 0.95, comZ: -0.3, force: 24000, power: 190e3, top: 24, brake: 7.2, rear: 1, steer: 0.6, grip: 0.92, k: 26, rest: 0.42, travel: 0.2, roll: 0.42, hp: 320, clear: 0.55, gears: [4, 8, 13, 18, 26], size: [2.5, 3.2, 7.4, 0.55, 1.2, 2.2, -2.62], seat: [0.55, 1.55, 2.35], cargo: [0, 1.5, -1.4], cabin: [-3.4, 3.0], belt: 1.6, colors: [0x1f5a7a, 0x8a2b1c, 0x2d6a48, 0xb8862c] },
  motorbike: { file: 'motorbike', mass: 215, comY: 0.3, comZ: -0.05, force: 1080, power: 13e3, top: 30, brake: 8.2, rear: 1, steer: 0.62, grip: 0.95, k: 36, rest: 0.26, travel: 0.13, roll: 0, hp: 60, clear: 0.2, gears: [7, 12, 18, 25, 34], size: [0.75, 1.1, 2.0, 0.3, 0.3, 0.68, -0.63], seat: [0, 0.8, -0.25], cargo: [0, 0.85, -0.7], cabin: [-0.6, 0.4], belt: 0.75, bike: true, colors: [0x7a1512, 0x15181c, 0x1c2f55, 0x8a1a16] },
  zarang: { file: 'zarang', mass: 480, comY: 0.36, comZ: -0.12, force: 1750, power: 12.5e3, top: 17, brake: 7.5, rear: 1, steer: 0.6, grip: 0.9, k: 32, rest: 0.26, travel: 0.13, roll: 0.4, hp: 70, clear: 0.2, gears: [5, 9, 14, 20], size: [1.3, 1.75, 2.7, 0.23, 0.54, 1.1, -0.89], seat: [0, 0.62, 0.35], cargo: [0, 0.7, -0.7], cabin: [-1.1, 0.75], belt: 0.9, colors: [0x1c5a8c, 0x9c2018, 0x23703e, 0xc79418] },
};
/** Tyre friction, rolling drag (m/s2), dust 0..1. */
export const GRIP: Record<Surface, [number, number, number]> = { asphalt: [1.12, 0.12, 0.12], dirt: [0.8, 0.22, 1], gravel: [0.72, 0.3, 0.75], grass: [0.66, 0.5, 0.25], rock: [0.84, 0.3, 0.45], water: [0.5, 2.4, 0], wood: [0.95, 0.14, 0.1] };
export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const wrap = (a: number) => { a = (a + Math.PI) % (Math.PI * 2); return a < 0 ? a + Math.PI : a - Math.PI; };
