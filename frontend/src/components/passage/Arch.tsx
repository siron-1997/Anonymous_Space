import { useContext, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { CuboidCollider, RapierCollider, RigidBody, useBeforePhysicsStep } from "@react-three/rapier";
import { Group, Shape } from "three";
import { Model, Point, Scenery } from "./Scenery";
import { Navigation } from "./Navigation";
import { archHeight as h, archWidth, Gate, linked, passable } from "./travel";

const r=archWidth/2, spring=h-r, jamb=.042, swing=2.06;
const sides=[-1,1];
const bronze="#af7137", iron="#372e30";
const arc=(radius:number,a:number,z:number):Point=>[radius*Math.cos(a),spring+radius*Math.sin(a),z];
export const aperture=new Shape();
aperture.moveTo(-r,0);
aperture.lineTo(r,0);
aperture.lineTo(r,spring);
aperture.absarc(0,spring,r,0,Math.PI,false);
aperture.closePath();

function frame() {
    const s=new Scenery();
    for (const side of sides) {
        s.box(side*(r+jamb/2),spring/2-.021,0,jamb,spring+.042,.083,"#894925");
        s.box(side*(r+.02),spring/2,0,.029,spring,.09,bronze);
        s.box(side*(r+.02),.031,0,.061,.062,.096,iron);
    }
    for (let i=0;i<32;i++) {
        const a=i*Math.PI/32,b=(i+1)*Math.PI/32;
        for (const side of sides) {
            const d=.043*side;
            s.face(arc(r,a,d),arc(r,b,d),arc(r+jamb,b,d),arc(r+jamb,a,d),bronze,.93+.15*Math.sin(a));
            s.face(arc(r+.004,a,d*1.02),arc(r+.004,b,d*1.02),
                arc(r+.008,b,d*1.02),arc(r+.008,a,d*1.02),"#e9b765");
        }
        for (const radius of [r,r+jamb]) s.face(arc(radius,a,-.043),arc(radius,b,-.043),
            arc(radius,b,.043),arc(radius,a,.043),"#75421f");
    }
    s.box(0,-.021,0,archWidth,.046,.091,"#643b26");
    return s;
}

// Build one half from vertical boards cut along the circular arch. Mirror
// this geometry at the opposite hinge, with the same rails on both faces.
function leaf() {
    const s=new Scenery();
    const top=(x:number)=>spring+Math.sqrt(Math.max(0,r*r-x*x));
    function plank(left:number,right:number,depth:number,color:string) {
        for (let j=0;j<10;j++) {
            const a=left+(right-left)*j/10,b=left+(right-left)*(j+1)/10;
            for (const side of sides) {
                const z=depth*side;
                s.face([a,.004,z],[b,.004,z],[b,top(b),z],[a,top(a),z],color,1-.015*(j%3));
            }
            s.face([a,top(a),depth],[b,top(b),depth],[b,top(b),-depth],[a,top(a),-depth],"#995425");
        }
        for(const x of [left,right]) s.face([x,.004,depth],[x,top(x),depth],[x,top(x),-depth],[x,.004,-depth],"#633920");
    }
    plank(.001,.062,.021,"#aa652e");
    for (let i=0;i<4;i++){
        const x=.063+i*.0565;
        plank(x,x+.055,.014,["#d69b58","#cf904d","#e1ad65","#ca8a47"][i]);
    }
    for(const y of [.238,.543]){
        s.box(.175,y,0,.225,.077,.04,bronze);
        s.box(.175,y+.036,0,.225,.003,.042,"#d8974c");
        for (const x of [.079,.266]) s.box(x,y,0,.009,.009,.045,"#63412b");
    }
    return s;
}

function Wing({side,gate}:{side:number; gate:Gate}) {
    const nav=useContext(Navigation);
    const hinge=useRef<Group>(null!);
    useFrame(()=>{
        const t=linked(gate,nav.destination)?nav.progress[gate.id]:0;
        hinge.current.rotation.y=side*swing*t*t*(3-2*t);
    },-1);
    return <group position-x={side*r} ref={hinge}>
        <group position-x={-side*r} scale-x={side}>
            <Model make={leaf}/>
            {sides.map(face=><group key={face} position={[.035,.436,face*.026]}>
                <mesh rotation-x={Math.PI/2}><cylinderGeometry args={[.025,.025,.012,12]} /><meshBasicMaterial color={iron}/></mesh>
                <mesh position={[0,-.021,.016*face]}>
                    <torusGeometry args={[.023,.005,6,16]}/><meshBasicMaterial color="#30282a"/>
                </mesh>
                <mesh position-z={.01*face}><sphereGeometry args={[.011,10,8]}/><meshBasicMaterial color="#685545"/></mesh>
            </group>)}
        </group>
    </group>;
}

const colors=["#64caff","#ff6338","#ffc351"];
function Dial({world}:{world:number}) {
    return <group position={[r+.115,.56,0]}>
        <mesh position-y={-.28}><boxGeometry args={[.045,.59,.05]}/><meshBasicMaterial color="#754423"/></mesh>
        <mesh rotation-x={Math.PI/2}><cylinderGeometry args={[.109,.109,.066,32]}/><meshBasicMaterial color={iron}/></mesh>
        {sides.map(side=><group key={side} rotation-y={side<0?Math.PI:0} position-z={side*.034}>
            <mesh><ringGeometry args={[.094,.106,36]}/><meshBasicMaterial color="#e9ad59"/></mesh>
            {colors.map((color,i)=><mesh key={color} rotation-z={Math.PI/6-i*2*Math.PI/3+.04}>
                <ringGeometry args={[.026,.088,14,1,0,2*Math.PI/3-.08]}/>
                <meshBasicMaterial color={world && world!==i+1?"#695049":color} toneMapped={false}/>
            </mesh>)}
            <Needle index={world}/>
        </group>)}
    </group>;
}

function Needle({index}:{index:number}) {
    const nav=useContext(Navigation);
    const needle=useRef<Group>(null!);
    useFrame(()=>{needle.current.rotation.z=-((index||nav.destination)-1)*2*Math.PI/3;},-1);
    return <group ref={needle} position-z={.007}>
        <mesh position-y={.033}><boxGeometry args={[.016,.079,.008]}/><meshBasicMaterial color="#39262a"/></mesh>
        <mesh position={[0,.038,.005]}><boxGeometry args={[.007,.068,.004]}/><meshBasicMaterial color="#fff4c0" toneMapped={false}/></mesh>
        <mesh><sphereGeometry args={[.018,12,8]}/><meshBasicMaterial color="#f7c169"/></mesh>
    </group>;
}

export function Arch({gate}:{gate:Gate}) {
    const nav=useContext(Navigation);
    const shut=useRef<RapierCollider>(null);
    const wings=useRef<(RapierCollider|null)[]>([]);
    useBeforePhysicsStep(()=>{
        const open=linked(gate,nav.destination)&&nav.progress[gate.id]>=passable;
        if (shut.current?.isEnabled()===open) shut.current.setEnabled(!open);
        for(const wing of wings.current) if(wing?.isEnabled()===!open) wing.setEnabled(open);
    });
    return <RigidBody type="fixed" colliders={false} position={[gate.x,gate.y,gate.z]} rotation={[0,gate.yaw,0]}>
        <Model make={frame}/>
        <Dial world={gate.world}/>
        {sides.map((side,i)=><group key={side}>
            <Wing gate={gate} side={side}/>
            <CuboidCollider args={[jamb/2,spring/2,.041]} position={[side*(r+jamb/2),spring/2,0]}/>
            <CuboidCollider ref={el=>{wings.current[i]=el;}} args={[r/2,.41,.022]}
                position={[side*r*(1-Math.cos(swing)/2),.41,r*Math.sin(swing)/2]} rotation={[0,side*swing,0]}/>
        </group>)}
        <CuboidCollider args={[.072,.33,.035]} position={[r+.11,.33,0]}/>
        <CuboidCollider args={[r,.027,.042]} position={[0,h,0]}/>
        <CuboidCollider ref={shut} args={[r,h/2,.021]} position={[0,h/2,0]}/>
        {gate.world===0 && <pointLight position={[0,h+.03,.28]} color="#ffc375" distance={2} intensity={1.2}/>}
    </RigidBody>;
}
