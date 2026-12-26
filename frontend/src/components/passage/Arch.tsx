import { useContext, useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { CuboidCollider, RapierCollider, RigidBody, useBeforePhysicsStep } from "@react-three/rapier";
import { AdditiveBlending, CanvasTexture, DoubleSide, Float32BufferAttribute, Group, RepeatWrapping, Shape, SRGBColorSpace, Texture } from "three";
import { Model, Point, Scenery } from "./Scenery";
import { glow, grainCanvas } from "./Door";
import { Navigation } from "./Navigation";
import { archHeight as h, archWidth, Gate, linked, passable } from "./travel";

const r=archWidth/2, spring=h-r, jamb=.042, swing=2.06;
const sides=[-1,1];
const bronze="#884b2e", iron="#322624";
// Clear the full sweep of the right leaf, including the handle.
const dialX=.73, dialZ=.19;

function grain() {
    const map=new CanvasTexture(grainCanvas("#d6c3ac"));
    map.colorSpace=SRGBColorSpace;
    map.wrapS=map.wrapT=RepeatWrapping;
    map.anisotropy=4;
    return map;
}

function Timber({make,map,offset=0}:{make:()=>Scenery;map:Texture;offset?:number}) {
    const geometry=useMemo(()=>{
        const {solid}=make().build();
        const p=solid.getAttribute("position"), uv=[];
        for(let i=0;i<p.count;i++){
            const x=p.getX(i), y=p.getY(i), z=p.getZ(i);
            const rail=make===leaf && Math.abs(z)>=.019 && x> .0621 &&
                (Math.abs(y-.238)<.04 || Math.abs(y-.543)<.04);
            // Turn the grain with the horizontal rails.
            uv.push((rail?y:x)*2.6+offset,(rail?x:y)+.45*z);
        }
        solid.setAttribute("uv",new Float32BufferAttribute(uv,2));
        solid.computeVertexNormals();
        return solid;
    },[make,offset]);
    useEffect(()=>()=>geometry.dispose(),[geometry]);
    return <mesh geometry={geometry}>
        <meshLambertMaterial map={map} vertexColors side={DoubleSide} emissive="#402318"
            emissiveMap={map} fog={false} toneMapped={false}/>
    </mesh>;
}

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
                arc(r+.008,b,d*1.02),arc(r+.008,a,d*1.02),"#b97842");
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
    plank(.001,.062,.021,"#8c4d30");
    for (let i=0;i<4;i++){
        const x=.063+i*.0565;
        plank(x,x+.055,.014,["#aa6b4c","#985839","#a36544","#99593c"][i]);
    }
    for(const y of [.238,.543]){
        s.box(.175,y,0,.225,.077,.04,bronze);
        s.box(.175,y+.036,0,.225,.003,.042,"#b5744b");
        for (const x of [.079,.266]) s.box(x,y,0,.009,.009,.045,"#63412b");
    }
    return s;
}

function Wing({side,gate,map}:{side:number; gate:Gate;map:Texture}) {
    const nav=useContext(Navigation);
    const hinge=useRef<Group>(null!);
    useFrame(()=>{
        const t=linked(gate,nav.destination)?nav.progress[gate.id]:0;
        hinge.current.rotation.y=side*swing*t*t*(3-2*t);
    },-1);
    return <group position-x={side*r} ref={hinge}>
        <group position-x={-side*r} scale-x={side}>
            <Timber make={leaf} map={map} offset={side*.23}/>
            {sides.map(face=><group key={face} position={[.035,.436,face*.026]}>
                <mesh rotation-x={Math.PI/2}><cylinderGeometry args={[.025,.025,.012,12]} /><meshBasicMaterial color={iron}/></mesh>
                <mesh position={[0,-.021,.016*face]}>
                    <torusGeometry args={[.023,.005,6,16]}/><meshStandardMaterial color="#6b5851" roughness={.42} metalness={.45} emissive="#211918"/>
                </mesh>
                <mesh position-z={.01*face}><sphereGeometry args={[.011,10,8]}/><meshBasicMaterial color="#685545"/></mesh>
            </group>)}
        </group>
    </group>;
}

const colors=["#4b9ccc","#cc5132","#dfa037"];
function pedestal() {
    const s=new Scenery();
    s.box(0,.244,0,.056,.506,.058,"#533224");
    for (const y of [.075,.421]) s.box(0,y,0,.066,.016,.068,"#9e6337");
    s.box(0,.027,0,.085,.08,.09,"#312428");
    s.box(0,.005,0,.132,.046,.135,"#433433");
    return s;
}
function Dial({world}:{world:number}) {
    return <group position={[dialX,.54,dialZ]}>
        <group position-y={-.54}><Model make={pedestal}/></group>
        <mesh rotation-x={Math.PI/2}><cylinderGeometry args={[.109,.109,.066,32]}/><meshBasicMaterial color={iron}/></mesh>
        {sides.map(side=><group key={side} rotation-y={side<0?Math.PI:0} position-z={side*.034}>
            <mesh><ringGeometry args={[.094,.106,36]}/><meshBasicMaterial color="#a16a3b"/></mesh>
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
    const map=useMemo(grain,[]);
    const halo=useMemo(glow,[]);
    useEffect(()=>()=>{map.dispose();halo.dispose();},[map,halo]);
    const shut=useRef<RapierCollider>(null);
    const wings=useRef<(RapierCollider|null)[]>([]);
    useBeforePhysicsStep(()=>{
        const open=linked(gate,nav.destination)&&nav.progress[gate.id]>=passable;
        if (shut.current?.isEnabled()===open) shut.current.setEnabled(!open);
        for(const wing of wings.current) if(wing?.isEnabled()===!open) wing.setEnabled(open);
    });
    return <RigidBody type="fixed" colliders={false} position={[gate.x,gate.y,gate.z]} rotation={[0,gate.yaw,0]}>
        <Timber make={frame} map={map}/>
        <Dial world={gate.world}/>
        {sides.map((side,i)=><group key={side}>
            <Wing gate={gate} side={side} map={map}/>
            <CuboidCollider args={[jamb/2,spring/2,.041]} position={[side*(r+jamb/2),spring/2,0]}/>
            <CuboidCollider ref={el=>{wings.current[i]=el;}} args={[r/2,.41,.022]}
                position={[side*r*(1-Math.cos(swing)/2),.41,r*Math.sin(swing)/2]} rotation={[0,side*swing,0]}/>
        </group>)}
        <CuboidCollider args={[.065,.235,.055]} position={[dialX,.235,dialZ]}/>
        <CuboidCollider args={[.109,.1,.04]} position={[dialX,.54,dialZ]}/>
        <CuboidCollider args={[r,.027,.042]} position={[0,h,0]}/>
        <CuboidCollider ref={shut} args={[r,h/2,.021]} position={[0,h/2,0]}/>
        <group position-y={h+.077}>
            <mesh><boxGeometry args={[.154,.052,.082]}/><meshBasicMaterial color={iron}/></mesh>
            <mesh position-y={.031}><boxGeometry args={[.185,.014,.105]}/><meshBasicMaterial color="#563725"/></mesh>
            <mesh><boxGeometry args={[.131,.032,.085]}/><meshBasicMaterial color="#ffefbf" toneMapped={false}/></mesh>
            <mesh position-y={-.03}><boxGeometry args={[.064,.019,.063]}/><meshBasicMaterial color={iron}/></mesh>
            {sides.map(side=><sprite key={side} position-z={side*.045} scale={[.45,.33,1]}>
                <spriteMaterial map={halo} transparent opacity={gate.world===0 ? .72 : .4}
                    blending={AdditiveBlending} depthWrite={false} toneMapped={false}/>
            </sprite>)}
            <pointLight position-z={.24} color="#ffbb7b" distance={1.65} intensity={.44}/>
        </group>
    </RigidBody>;
}
