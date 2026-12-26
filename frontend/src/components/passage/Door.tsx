import { useContext, useEffect, useMemo, useRef } from "react";
import { AdditiveBlending, CanvasTexture, Group, SRGBColorSpace } from "three";
import { useFrame } from "@react-three/fiber";
import { Navigation } from "./Navigation";
import { CuboidCollider, RapierCollider, RigidBody, useBeforePhysicsStep } from "@react-three/rapier";
import { Scenery, Model } from "./Scenery";
import { Gate, lakeGate, height, passable, width } from "./travel";

const angle = 2.26;
const leafX = width/2 - width/2*Math.cos(angle), leafZ = width/2*Math.sin(angle);
const jamb = .032;

function frame(day:boolean) {
    const s = new Scenery();
    const box = s.box.bind(s);
    const trim = day ? "#643923" : "#48281f";
    const edge = day ? "#98593a" : "#7c4730";
    for (const side of [-1,1]) {
        const x = side*(width+jamb)/2;
        box(x,height/2-.018,0,jamb,height+.036,.048,trim);
        box(x,height/2,0,jamb*.75,height,.054,edge);
    }
    box(0,height+jamb/2,0,width+jamb*2,jamb,.052,edge);
    box(0,-.015,0,width,.032,.05,trim);
    // A low bronze fitting, mounted on the lintel.
    box(0,height+.04,0,.12,.016,.064,"#49312a");
    box(0,height+.064,0,.16,.035,.078,"#fff0bf");
    box(0,height+.087,0,.18,.013,.096,"#5d3928");
    for(const side of [-1,1]) box(side*.079,height+.064,0,.008,.04,.08,"#533529");
    return s;
}

const daylight = () => frame(true);
const lakeside = () => frame(false);

// Paint the vertical grain and bevels once. Both faces use the same texture.
export function grainCanvas(base:string) {
    const canvas=document.createElement("canvas");
    canvas.width=256;
    canvas.height=512;
    const ctx=canvas.getContext("2d")!;
    ctx.fillStyle=base;
    ctx.fillRect(0,0,256,512);
    let seed=75;
    const random=()=> (seed=seed*16807%2147483647)/2147483647;
    for(let i=0;i<1300;i++) {
        const x=random()*256, y=random()*720-208;
        ctx.strokeStyle=random()>.48?"#32180e33":"#ffc28821";
        ctx.lineWidth=.18+random()**4*2.6;
        ctx.beginPath();
        for(let j=0;j<23;j++){
            const v=y+j*10;
            ctx.lineTo(x+2.5*Math.sin(v*.021+x*.09)+.3*Math.sin(v*.11),v);
        }
        ctx.stroke();
    }
    return canvas;
}

function wood() {
    const canvas=grainCanvas("#874c31");
    const ctx=canvas.getContext("2d")!;
    for(const top of [32,280]) {
        for(let j=0;j<12;j++){
            const x=32+j,y=top+j,w=192-2*j,h=202-2*j;
            const bevel=j>2 && j<8;
            ctx.fillStyle=bevel?"#ffba805c":"#30170e88";
            ctx.fillRect(x,y,w,1);
            ctx.fillRect(x,y,1,h);
            ctx.fillStyle=bevel?"#36170d91":"#ffc7913a";
            ctx.fillRect(x+w,y,1,h);
            ctx.fillRect(x,y+h,w,1);
        }
        ctx.fillStyle="#27130829";
        ctx.fillRect(44,top+12,169,179);
    }
    const light=ctx.createRadialGradient(256,0,0,256,0,425);
    light.addColorStop(0,"#ffbd6477");
    light.addColorStop(.56,"#ffb05d0b");
    light.addColorStop(1,"#2b111033");
    ctx.fillStyle=light;
    ctx.fillRect(0,0,256,512);
    const map=new CanvasTexture(canvas);
    map.colorSpace=SRGBColorSpace;
    map.anisotropy=4;
    return map;
}

export function glow() {
    const canvas=document.createElement("canvas");
    canvas.width=canvas.height=64;
    const ctx=canvas.getContext("2d")!;
    const light=ctx.createRadialGradient(32,32,0,32,32,32);
    light.addColorStop(0,"#ffdb92ee");
    light.addColorStop(.29,"#ffa44380");
    light.addColorStop(1,"#ff8a2300");
    ctx.fillStyle=light;
    ctx.fillRect(0,0,64,64);
    const map=new CanvasTexture(canvas);
    map.colorSpace=SRGBColorSpace;
    return map;
}

export function Door({gate}:{gate:Gate}) {
    const lake=gate===lakeGate;
    const travel=useContext(Navigation);
    const hinge=useRef<Group>(null!);
    const shut=useRef<RapierCollider>(null);
    const opened=useRef<RapierCollider>(null);
    useFrame(()=>{
        const t=travel.progress[gate.id];
        hinge.current.rotation.y=angle*t*t*(3-2*t);
    });
    useBeforePhysicsStep(()=>{
        const clear=travel.progress[gate.id]>=passable;
        if (shut.current?.isEnabled()===clear) shut.current.setEnabled(!clear);
        if (opened.current?.isEnabled()===!clear) opened.current.setEnabled(clear);
    });
    const grain=useMemo(wood,[]);
    const halo=useMemo(glow,[]);
    useEffect(()=>()=>{grain.dispose();halo.dispose();},[grain,halo]);
    return <RigidBody type="fixed" colliders={false} position={[gate.x,gate.y,gate.z]} rotation={[0,gate.yaw,0]}>
        <Model make={lake ? lakeside : daylight} />
        <group ref={hinge} position={[width/2,height/2,0]}>
            <group position-x={-width/2}>
                <mesh>
                    <boxGeometry args={[width,height-.012,.022]} />
                    <meshBasicMaterial map={grain} color={lake?"#e0cad0":"#ffffff"} toneMapped={false} fog={false} />
                </mesh>
                <mesh position={[-.166,-.018,0]} rotation-x={Math.PI/2}>
                    <cylinderGeometry args={[.013,.013,.05,16]} />
                    <meshBasicMaterial color="#45332e" />
                </mesh>
                {[-1,1].map(side=><mesh key={side} position={[-.166,-.018,side*.029]}>
                    <sphereGeometry args={[.018,16,12]} />
                    <meshStandardMaterial metalness={.62} roughness={.24} color="#ededed" emissive="#46444a" />
                </mesh>)}
            </group>
        </group>
        <pointLight position={[0,height+.055,.106]} color="#ffb455" intensity={lake?1.65:.38} distance={1.65} decay={2} />
        {[-1,1].map(side=><sprite key={side} position={[0,height+.064,side*.045]} scale={[.52,.39,1]}>
            <spriteMaterial map={halo} transparent opacity={lake ? .93 : .48} blending={AdditiveBlending}
                depthWrite={false} toneMapped={false} fog={false} />
        </sprite>)}
        {[-1,1].map(side=><CuboidCollider key={side} args={[jamb/2,height/2,.024]}
            position={[side*(width+jamb)/2,height/2,0]} />)}
        <CuboidCollider args={[width/2,jamb/2,.026]} position={[0,height+jamb/2,0]} />
        <CuboidCollider ref={shut} args={[width/2,height/2,.011]} position={[0,height/2,0]} />
        <CuboidCollider ref={opened} args={[width/2,height/2,.011]} position={[leafX,height/2,leafZ]} rotation={[0,angle,0]} />
    </RigidBody>;
}
