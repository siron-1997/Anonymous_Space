type My_Id = string;
type Visitor = {
  channel_name: string;
  id: string;
  position: { x: number, y: number, z: number };
  quaternion: { x: number, y: number, z: number, w: number };
}
type VisitorInfo = Visitor[];
type LastMessageData = {
  my_id: My_Id;
  visitor_info: VisitorInfo;
}

export const initialLastMessageData: LastMessageData = {
  my_id: "unknown",
  visitor_info: [
      {
          channel_name: "unknown",
          id: "unknown",
          position: { x: 0, y: 0.3, z: 10 },
          quaternion: { x: 0, y: 0, z: 0, w: 0 },
      }
  ]
}