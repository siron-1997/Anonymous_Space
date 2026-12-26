import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { Scenery, Model } from "./Scenery";
import { Gate, lakeGate, height, width } from "./travel";

const angle = 2.22;
const leafX = width/2 - width/2*Math.cos(angle), leafZ = width/2*Math.sin(angle);

function doorway(title: string) {
    const s = new Scenery();
    const box = s.box.bind(s);
    const ink = "#10233c", jade = "#247779", mint = "#84ffe3", brass = "#ffcf82";
    for (const side of [-1,1]) {
        const x = side*(width/2+.055);
        box(x,height/2,0,.11,height,.12,ink);
        box(x,height/2,0,.059,height,.132,jade);
        box(side*(width/2+.012),height/2,0,.019,height,.14,mint);
        for (const y of [.08, height-.08]) box(x,y,0,.136,.15,.16,brass);
        s.sign(0,height+.09,side*.091,width,.148,title,brass,ink,side>0?0:Math.PI);
    }
    box(0,height+.09,0,width+.27,.18,.17,ink);
    box(0,height+.18,0,width+.32,.025,.2,brass);
    box(0,height+.008,0,width,.016,.18,mint);
    box(0,.006,0,width,.012,.15,mint);

    // The open, panelled leaf and its brass handle rotate about the right jamb.
    function panel(x:number,y:number,z:number,w:number,h:number,d:number,color:string) {
        box(leafX+x*Math.cos(angle)+z*Math.sin(angle),y,leafZ-x*Math.sin(angle)+z*Math.cos(angle),
            w,h,d,color,angle);
    }
    panel(0,height/2,0,width,height-.04,.06,ink);
    for(const side of [-1,1]) {
        panel(0,height/2,side*.032,width-.09,height-.13,.008,jade);
        for(const [y,h] of [[.4,.54],[1.14,.69]]) {
            panel(0,y,side*.04,width-.24,h,.012,brass);
            panel(0,y,side*.048,width-.266,h-.026,.01,ink);
            panel(0,y,side*.055,width-.34,h-.11,.015,"#215459");
        }
        panel(-.43,.736,side*.06,.065,.16,.05,ink);
        panel(-.39,.758,side*.097,.16,.042,.04,brass);
    }
    return s;
}
const toCity = () => doorway("灯 街   /   AKARI");
const toLake = () => doorway("湖 畔   /   LAKE");

export function Door({gate}:{gate:Gate}) {
    return <RigidBody type="fixed" colliders={false} position={[gate.x,0,gate.z]} rotation={[0,gate.yaw,0]}>
        <Model make={gate===lakeGate ? toCity : toLake} />
        {[-1,1].map(side=><CuboidCollider key={side} args={[.055,height/2,.06]}
            position={[side*(width/2+.055),height/2,0]} />)}
        <CuboidCollider args={[width/2,.09,.085]} position={[0,height+.09,0]} />
        <CuboidCollider args={[width/2,height/2,.03]} position={[leafX,height/2,leafZ]} rotation={[0,angle,0]} />
    </RigidBody>;
}
