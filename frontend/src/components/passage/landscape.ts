import { Point, Scenery } from "./Scenery";

const tau=Math.PI*2;
const ring=(x:number,y:number,z:number,r:number,a:number):Point=>[x+r*Math.cos(a),y,z+r*Math.sin(a)];

// The level centre is walkable. The slightly irregular rim slopes to the sea.
function shore(s:Scenery,hot:boolean) {
    const edge=(j:number)=>ring(0,-.37,0,6.18+.19*Math.sin(j*7),j*tau/48);
    const sand=hot?"#43202a":"#f5bd83";
    for(let j=0;j<48;j++){
        const a=ring(0,0,0,5.13,j*tau/48), b=ring(0,0,0,5.13,(j+1)*tau/48);
        s.face([0,0,0],a,b,[0,0,0],sand,1);
        s.face(a,edge(j),edge(j+1),b,hot?"#84282a":"#d99368",.84+.08*(j%4));
    }
}

function crag(s:Scenery,x:number,z:number,r:number,h:number,color:string,y=-.21) {
    const tip:Point=[x+r*.18,h,z-.13*r];
    for(let j=0;j<7;j++) {
        const p=(k:number,t:number)=>ring(x,y+(h-y)*t,z,r*(1-t*.86),k*tau/7);
        s.face(p(j,0),p(j+1,0),p(j+1,.67),p(j,.67),color,.58+.12*j);
        s.face(p(j,.67),p(j+1,.67),tip,tip,color,1.23+.1*j);
    }
}

export const palms=[[-2.65,-1,2.6,.46],[2.9,-2.13,2.13,-.32],[-3.7,1.83,1.83,.19],[2.34,2.91,2.4,.54]];
function palm(s:Scenery,x:number,z:number,h:number,lean:number) {
    const crown=x+lean;
    for(let j=0;j<9;j++){
        const root=x+lean*(j/9)**1.45;
        const r=.14-j*.005;
        s.box(root,(j+.5)*h/9,z,r,h/9+.015,r,j%2?"#703c39":"#824439",.44);
        s.box(root,(j+1)*h/9,z,r+.019,.026,r+.019,"#492939",.44);
    }
    for(let j=0;j<11;j++){
        const a=j*tau/11;
        const length=h*(.39+.053*(j%4));
        const leaf=(t:number,w:number):Point=>[
            crown+Math.cos(a)*length*t-Math.sin(a)*w,
            h+length*(t*(1.27-t*1.53)+(j%3-1)*.32*t)-Math.abs(w)*.64,
            z+Math.sin(a)*length*t+Math.cos(a)*w];
        for(let i=0;i<5;i++){
            const a=i/5,b=(i+1)/5;
            for(const k of [-1,1]) {
                const width=(t:number)=>k*.15*length*Math.sin(Math.PI*t);
                s.face(leaf(a,0),leaf(a,width(a)),leaf(b,width(b)),leaf(b,0),
                    k===1?"#2c795a":"#155057",.69+.2*(j%4));
            }
        }
        if(j%4===0) s.box(crown+.12*Math.cos(a),h-.1,z+.12*Math.sin(a),.15,.16,.15,"#67322a",a);
    }
    for(let j=0;j<13;j++) s.box(x+.042*j,.001,z+.1*j,.13+.004*j,.002,.15,"#d5976d",-.4);
}

export function island() {
    const s=new Scenery();
    shore(s,false);
    for(const [x,z,h,lean] of palms) palm(s,x,z,h,lean);
    for(let i=0;i<15;i++){
        const a=i*tau/15;
        if (Math.sin(a)<-.88) continue;
        crag(s,Math.cos(a)*29,Math.sin(a)*29,4+i%4,1.2+(i%5)*.63,"#73466a");
    }
    for(let i=0;i<32;i++){
        const a=i*2.4;
        const x=Math.sin(a)*29,z=Math.cos(a)*29;
        const y=2.2+(i%7)*1.48;
        const len=2+i%6;
        for(let k=0;k<3;k++){
            const shift=k*.52;
            s.box(x+Math.cos(a)*shift,y+.21*k,z-Math.sin(a)*shift,
                len*(1-.22*k),.24,.95,k===0?"#ffa080":"#ffd299",a);
        }
    }
    for(let i=0;i<28;i++){
        const a=i*tau/28;
        if(Math.cos(a)<-.86) continue;
        crag(s,Math.sin(a)*5.21,Math.cos(a)*5.21,.19+.12*(i%3),.08+.12*(i%4),"#a06b60");
    }
    // Driftwood and scattered flecks of coral in the sand.
    for(let i=0;i<64;i++){
        const a=i*2.399,r=.45+4.35*((i*53)%64)/64;
        s.box(Math.sin(a)*r,.001,Math.cos(a)*r,.018+.011*(i%4),.003,.014,
            i%3?"#db996c":"#ffdfae",a);
    }
    // A striped parasol and two towels beside the sunset.
    const x=1.88,z=-.2;
    s.box(x,.6,z,.035,1.2,.035,"#a3633e");
    for(let j=0;j<12;j++){
        const a=ring(x,.002,z+1.06,.72,j*tau/12);
        const b=ring(x,.002,z+1.06,.72,(j+1)*tau/12);
        s.face([x,.002,z+1.06],a,b,[x,.002,z+1.06],"#ce8a62");
    }
    for(let i=0;i<12;i++){
        const tip:Point=[x,1.27,z];
        const a=ring(x,.98,z,.76,i*tau/12),b=ring(x,.98,z,.76,(i+1)*tau/12);
        const color=i%2?"#ff694b":"#fff1ce";
        s.face(tip,a,b,tip,color);
        s.face(a,b,[b[0],.91,b[2]],[a[0],.91,a[2]],color,.64);
    }
    for(const j of [-1,1]){
        s.box(x+j*.36,.004,z,.44,.006,1,j>0?"#45ada1":"#e75c53",.08);
        for(const k of [-1,1]) s.box(x+j*.36+k*.03,.009,z+k*.4,.441,.005,.05,"#fff1c6",.08);
    }
    return s;
}

export const vents=[[-2.52,-2.28,.49,1.47],[2.84,-.89,.67,1.1],[-3.4,1.38,.66,.94],[2.54,2.66,.41,1.69]];
export function caldera() {
    const s=new Scenery();
    shore(s,true);
    for(let i=0;i<36;i++){
        const a=i*tau/36;
        crag(s,Math.sin(a)*29,Math.cos(a)*29,4+i%4,3+(i*7%9)*.67,"#712131");
        if(Math.cos(a)>-.82 && i%2===0)
            crag(s,Math.sin(a)*12,Math.cos(a)*12,1.33+(i%3),1+(i*3%7)*.57,"#3c1a2a");
        if (i%3 && Math.cos(a)>-.87) {
            const x=Math.sin(a)*5.09,z=Math.cos(a)*5.09,h=.12+(i%5)*.18;
            s.box(x,h*.5,z,.52,h,.64,"#2b1823",a);
            s.box(x,h+.007,z,.53,.019,.65,"#7c3438",a);
        }
    }
    for(const [x,z,r,h] of vents) {
        for(let i=0;i<5;i++){
            const a=i*tau/5,dx=x+Math.sin(a)*r*.55,dz=z+Math.cos(a)*r*.55;
            const y=h*(.45+.143*i);
            s.box(dx,y/2,dz,r*.63,y,r*.63,"#291522",a);
            s.box(dx,y+.009,dz,r*.64,.02,r*.64,"#9a3732",a);
            s.box(dx,y*.66,dz,r*.635,.023,r*.635,"#ff651c",a);
        }
    }
    for(let i=0;i<64;i++){
        const a=i*2.4,r=1.15+(i%10)*.36;
        s.box(Math.sin(a)*r,.004,Math.cos(a)*r,.1+.03*(i%5),.009,.075,"#713139",a);
    }
    return s;
}
