// What the wasm generator returns (Home.info()). Mirrors crates/core/src/house.rs.
export interface PartInfo { mat: string; tint: string | null; room: number; light: 0 | 1 | 2 | 3; mover: number; cat: string; v: number; nv: number; i: number; ni: number }
export interface RoomInfo { id: string; name: string; kind: string; outdoor: boolean; lo: Vec3; hi: Vec3; grid: [number, number, number] }
export interface ItemInfo { m: string; mat: number[]; room: number; tint: Record<string, string>; collide: boolean }
export interface LampInfo { p: Vec3; dir: Vec3; lm: number; k: number; cone: number; fire: boolean; room: number; /** index of the item that carries it (filled in by Home) */ item?: number }
export interface MoverInfo { kind: 'hinge' | 'slide'; origin: Vec3; axis: Vec3; amount: number; rest: number; center: Vec3; auto: boolean; /** in an outside wall (filled in by Home) */ outside?: boolean }
export interface PaneInfo { a: Vec3; b: Vec3; n: Vec3; room: number; kind: string; entry: boolean; /** a sloping upper edge: its heights at a and at b */ top?: [number, number] }
export type Vec3 = [number, number, number];
export interface HomeInfo { parts: PartInfo[]; atlas: [number, number]; rooms: RoomInfo[]; /** for each room the first of the rooms that are one open space with it */ views: number[]; items: ItemInfo[]; lamps: LampInfo[]; movers: MoverInfo[]; panes: PaneInfo[]; lo: Vec3; hi: Vec3; ground: { rect: [number, number, number, number]; atlas: [number, number, number, number] } }
