export type Position = { x: number; y: number; z: number };
export type Pose = { position: Position; quaternion: Position & { w: number } };
export type Visitor = Pose & { id: string };
export type LastMessage = { my_id: string; visitor_info: Visitor[] };
export type Update = ({ type: "snapshot" } & LastMessage)
  | { type: "delta"; changed: Visitor[]; left: string[] };
export type SendJsonMessage = (pose: Pose) => boolean;

export function applyUpdate(previous: LastMessage | null, update: Update): LastMessage {
  if (update.type === "snapshot") {
    if (!update.visitor_info.some(v => v.id === update.my_id)) throw Error("Missing visitor");
    return { my_id: update.my_id, visitor_info: update.visitor_info };
  }
  if (!previous || update.type !== "delta") throw Error("Expected snapshot");
  const members = new Map(previous.visitor_info.map(v => [v.id, v]));
  update.left.forEach(id => members.delete(id));
  update.changed.forEach(v => members.set(v.id, v));
  return { my_id: previous.my_id, visitor_info: [...members.values()] };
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
