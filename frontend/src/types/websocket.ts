import type { CinemaCommand, Clock, Screening } from "./cinema";

export type Position = { x: number; y: number; z: number };
export type Pose = { position: Position; quaternion: Position & { w: number } };
export type Visitor = Pose & { id: string };
export type Dial = { destination:number; open:boolean; closing:boolean };
export type LastMessage = { my_id: string; visitor_info: Visitor[]; cinema?: Screening; busy?: number; doors?: boolean[]; dial?: Dial };
export type Update = ({ type: "snapshot"; cinema?: Clock | null } & Omit<LastMessage, "cinema">)
  | { type: "cinema"; cinema: Clock | null }
  | { type: "cinema_busy" }
  | { type: "delta"; changed: Visitor[]; left: string[]; doors?: boolean[]; dial?: Dial };
export type SendJsonMessage = (pose: Pose | CinemaCommand | {type:"dial"; destination:number; open?:boolean} | { type: "door"; gate: number; open: boolean }) => boolean;

export function applyUpdate(previous: LastMessage | null, update: Update): LastMessage {
  const clock = (state?: Clock | null) => state ? { ...state, received: performance.now() } : undefined;
  if (update.type === "snapshot") {
    if (!update.visitor_info.some(v => v.id === update.my_id)) throw Error("Missing visitor");
    return { dial:update.dial, doors: update.doors, my_id: update.my_id, visitor_info: update.visitor_info, cinema: clock(update.cinema) };
  }
  if (!previous) throw Error("Expected snapshot");
  if (update.type === "cinema") return { ...previous, cinema: clock(update.cinema) };
  if (update.type === "cinema_busy") return { ...previous, busy: performance.now() };
  if (update.type !== "delta") throw Error("Unexpected message");
  const members = new Map(previous.visitor_info.map(v => [v.id, v]));
  update.left.forEach(id => members.delete(id));
  update.changed.forEach(v => members.set(v.id, v));
  return { ...previous, dial:update.dial ?? previous.dial, doors: update.doors ?? previous.doors, visitor_info: [...members.values()] };
}

export function socketUrl(location: Pick<Location, "protocol" | "host">) {
  return (location.protocol === "https:" ? "wss://" : "ws://") + location.host + "/ws";
}

export function poseChanged(last: Pose | null, pose: Pose) {
  if (!last) return true;
  const a = last.position, b = pose.position;
  const p = last.quaternion, q = pose.quaternion;
  return Math.hypot(a.x-b.x, a.y-b.y, a.z-b.z) >= 0.001 ||
    Math.abs(p.x*q.x + p.y*q.y + p.z*q.z + p.w*q.w) < 0.999999;
}
