import { useEffect, useMemo } from "react";
import { BufferGeometry, CanvasTexture, Color, DoubleSide, Float32BufferAttribute, SRGBColorSpace } from "three";

export type Point = [number, number, number];
type Label = { x:number; y:number; z:number; w:number; h:number; yaw:number; text:string; color:string; bg:string };

// Batch the static solid faces and a single atlas of lettering into two draws.
export class Scenery {
    positions: number[] = [];
    colors: number[] = [];
    labels: Label[] = [];

    constructor(private lighting?: (p:Point, normal:Point, tint:Color) => Color) {}

    face(a:Point,b:Point,c:Point,d:Point, color:string, shade=1) {
        this.positions.push(...a,...b,...c,...a,...c,...d);
        const tint = new Color(color);
        if (!this.lighting) {
            tint.multiplyScalar(shade);
            for(let i=0;i<6;i++) this.colors.push(tint.r,tint.g,tint.b);
            return;
        }
        const ux=b[0]-a[0], uy=b[1]-a[1], uz=b[2]-a[2];
        const vx=d[0]-a[0], vy=d[1]-a[1], vz=d[2]-a[2];
        const x=uy*vz-uz*vy, y=uz*vx-ux*vz, z=ux*vy-uy*vx;
        const n=Math.hypot(x,y,z) || 1;
        const normal:Point=[x/n,y/n,z/n];
        for(const p of [a,b,c,a,c,d]){
            const lit=this.lighting(p,normal,tint.clone());
            this.colors.push(lit.r,lit.g,lit.b);
        }
    }

    box(x:number,y:number,z:number,w:number,h:number,d:number,color:string,yaw=0) {
        const co = Math.cos(yaw), si = Math.sin(yaw);
        const pt = (i:number,j:number,k:number):Point =>
            [x+(i*w*co+k*d*si)/2, y+j*h/2, z+(k*d*co-i*w*si)/2];
        const a=pt(-1,-1,1), b=pt(1,-1,1), c=pt(1,1,1), e=pt(-1,1,1);
        const f=pt(-1,-1,-1), g=pt(1,-1,-1), j=pt(1,1,-1), k=pt(-1,1,-1);
        this.face(a,b,c,e,color);
        this.face(g,f,k,j,color,.78);
        this.face(b,g,j,c,color,.66);
        this.face(f,a,e,k,color,.84);
        this.face(e,c,j,k,color,1.3);
        this.face(f,g,b,a,color,.55);
    }

    sign(x:number,y:number,z:number,w:number,h:number,text:string,color:string,bg:string,yaw=0) {
        this.labels.push({x,y,z,w,h,text,color,bg,yaw});
    }

    build() {
        const solid = new BufferGeometry();
        solid.setAttribute("position",new Float32BufferAttribute(this.positions,3));
        solid.setAttribute("color",new Float32BufferAttribute(this.colors,3));
        if (!this.labels.length) return {solid,letters:null,map:null};
        const canvas=document.createElement("canvas");
        const cols=Math.min(4,Math.max(1,this.labels.length));
        const rows=Math.max(1,Math.ceil(this.labels.length/cols));
        const tileWidth = 384;
        canvas.width=cols*tileWidth;
        canvas.height=rows*128;
        const ctx=canvas.getContext("2d")!;
        const vertices:number[]=[], uvs:number[]=[];
        this.labels.forEach(({x,y,z,w,h,yaw,text,color,bg},i)=>{
            const col=i%cols,row=Math.floor(i/cols);
            ctx.save();
            ctx.translate(col*tileWidth,row*128);
            ctx.fillStyle=bg;
            ctx.fillRect(0,0,tileWidth,128);
            ctx.fillStyle=color;
            ctx.textAlign="center";
            ctx.textBaseline="middle";
            const vertical=h>w*1.4;
            const letters=vertical ? Array.from(text) : [text];
            const step=112/letters.length;
            if (vertical) {
                ctx.translate(tileWidth,0);
                ctx.rotate(Math.PI/2);
                ctx.scale(128/w,tileWidth/h);
            } else ctx.scale(tileWidth/w,128/h);
            const px=Math.min(h*.76/letters.length,w*.87/(vertical ? 1 : text.length*(/[^ -~]/.test(text) ? 1 : .66)));
            ctx.scale(px/80,px/80);
            ctx.font="bold 80px 'Yu Gothic',system-ui,sans-serif";
            letters.forEach((l,j)=>ctx.fillText(l,w*40/px,(8+step*(j+.5))*h/128*80/px,w*74/px));
            ctx.restore();
            for (const [u,v] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]) {
                vertices.push(x+(u-.5)*w*Math.cos(yaw),y+(v-.5)*h,z-(u-.5)*w*Math.sin(yaw));
                const tx=vertical?v:u, ty=vertical?u:1-v;
                uvs.push((col+.008+tx*.984)/cols,1-(row+.008+ty*.984)/rows);
            }
        });
        const letters=new BufferGeometry();
        letters.setAttribute("position",new Float32BufferAttribute(vertices,3));
        letters.setAttribute("uv",new Float32BufferAttribute(uvs,2));
        const map=new CanvasTexture(canvas);
        map.colorSpace=SRGBColorSpace;
        map.anisotropy=4;
        return {solid,letters,map};
    }
}

export function Model({ make }: {make:()=>Scenery}) {
    const {solid,letters,map}=useMemo(()=>make().build(),[make]);
    useEffect(()=>()=>{solid.dispose();letters?.dispose();map?.dispose();},[solid,letters,map]);
    return <>
        <mesh geometry={solid}>
            <meshBasicMaterial vertexColors side={DoubleSide} fog={false} toneMapped={false} />
        </mesh>
        {letters && <mesh geometry={letters}>
            <meshBasicMaterial map={map} fog={false} toneMapped={false} />
        </mesh>}
    </>;
}
