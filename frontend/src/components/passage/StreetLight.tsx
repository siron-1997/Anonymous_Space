import { useEffect, useMemo } from "react";
import { CanvasTexture, SRGBColorSpace } from "three";
import { blocks, cars, lamps, trees } from "./district";
import { cityGate, height, width } from "./travel";

// Static light and contact shadows share a single transparent ground layer.
function paintStreet() {
    const canvas=document.createElement("canvas");
    canvas.width=canvas.height=1024;
    const ctx=canvas.getContext("2d")!;
    ctx.translate(512,512);
    ctx.scale(1024/24,1024/24);

    function pool(x:number,z:number,w:number,d:number,color:string) {
        ctx.save();
        ctx.translate(x,z);
        ctx.scale(w,d);
        const brush=ctx.createRadialGradient(0,0,.03,0,0,1);
        brush.addColorStop(0,color);
        brush.addColorStop(1,color.slice(0,7)+"00");
        ctx.fillStyle=brush;
        ctx.fillRect(-1,-1,2,2);
        ctx.restore();
    }
    function shadow(x:number,z:number,w:number,d:number,h:number) {
        const a=x-w/2,b=z-d/2, dx=-.68*h,dz=-.56*h;
        ctx.beginPath();
        ctx.moveTo(a+w,b+d);
        ctx.lineTo(a,b+d);
        ctx.lineTo(a+dx,b+d+dz);
        ctx.lineTo(a+dx,b+dz);
        ctx.lineTo(a+w+dx,b+dz);
        ctx.lineTo(a+w,b);
        ctx.closePath();
        ctx.fillStyle="#25497688";
        ctx.fill();
        pool(x,z,w*.94+.16,d*.94+.16,"#122e4ed7");
    }

    for(const {x,z,h} of blocks) shadow(x,z,3.31,2.84,h);
    for(const side of [-1,1]) {
        for(const z of trees) shadow(side*7.76,z,1.05,.85,1.6);
        for(const z of lamps) shadow(side*1.74,z,.075,.075,1.6);
    }
    blocks.forEach(({side,z},i)=>{
        if(i%2===0) shadow(side*2.13,z-.81,.35,.55,.83);
    });
    for(const side of [-1,1]) {
        shadow(side*(width/2+.015),cityGate.z,.035,.05,height);
    }
    pool(0,cityGate.z,width*.85,.13,"#1929426e");
    for (const side of [-1,1]) {
        shadow(7*side,-1.82,.052,width+.064,height);
        pool(7*side,-1.82,.14,.36,"#1929427a");
    }
    for(const [x,z] of cars) shadow(x,z,.61,1.24,.52);
    const map=new CanvasTexture(canvas);
    map.colorSpace=SRGBColorSpace;
    map.anisotropy=4;
    return map;
}

export function StreetLight() {
    const map=useMemo(paintStreet,[]);
    useEffect(()=>()=>map.dispose(),[map]);
    return <mesh rotation-x={-Math.PI/2} position-y={.03}>
        <planeGeometry args={[24,24]} />
        <meshBasicMaterial map={map} toneMapped={false} fog={false} transparent depthWrite={false} />
    </mesh>;
}
