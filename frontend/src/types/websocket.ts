export type MyId = string;

export type Visitor = {
    channel_name: string;
    id: string;
    position: { x: number, y: number, z: number };
    quaternion: { x: number, y: number, z: number, w: number };
}

export type VisitorInfo = Visitor[];

export type SendJsonMessage = any;

export type LastMessage = {
    my_id: MyId;
    visitor_info: VisitorInfo;
}