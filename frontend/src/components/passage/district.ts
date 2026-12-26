import { Color } from "three";
import { Point, Scenery } from "./Scenery";

export const blocks = [-1,1].flatMap(side => [-7.65,-4.8,1.15,4.0,6.85].map((z,i)=>({
    side, z, x:side*4.1, h:[3.65,5.6,3.2,4.4,2.55][i]+(side===1 ? .55 : 0)
})));
export const cars = [[-1.12,1.35],[1.12,-5.7],[-1.12,-7.8]];
export const lamps=[-8.8,-3.08,-.53,3.23,7.82];
export const trees=[-8,-5,-.65,2.5,5.6,8.9];
export const shops=[
    ["喫茶 月","COFFEE","#ffd38b"],["青 空","BOOKS","#7bfcff"],["灯 ラーメン","食堂","#ff7164"],
    ["洋 菓 子","BAKERY","#ffc7ec"],["夜行堂","HOTEL","#bfa0ff"],["音 楽","RECORDS","#ff91c0"],
    ["天 文 台","MUSEUM","#ffc271"],["花 屋","FLOWER","#85ffd9"],["映 画 館","CINEMA","#f67878"],["水 色","SODA","#78cfff"]
];

// Midday sun is local to the city. Bake light, sky fill and distance haze
// into vertex colours once, so the lake can keep its own time and weather.
const haze = new Color("#b1dcf5");
function shade([x,y,z]:Point, [nx,ny,nz]:Point, tint:Color) {
    const distance = Math.hypot(x,z);
    if (distance>24) return tint.setRGB(.88+.12*ny,.96+.04*ny,1);
    const sun = Math.max(0,.51*nx+.75*ny+.42*nz);
    const sky = .36 + .23*Math.min(y/2.2,1) + .15*ny;
    tint.r *= sky*.75 + sun*1.64;
    tint.g *= sky*.93 + sun*1.39;
    tint.b *= sky*1.24 + sun*1.02;
    if (distance>12 && distance<24) tint.lerp(haze,Math.min(.66,(distance-12)*.084));
    return tint;
}

export function district() {
    const s=new Scenery(shade);
    const box=s.box.bind(s), sign=s.sign.bind(s);
    let seed=61;
    const random=()=> (seed=seed*16807%2147483647)/2147483647;
    const road="#7e8996", sidewalk="#d7cdbd", line="#fff9ec", dark="#253d55";
    box(0,-.105,0,24,.2,23,road);
    // Two streets with a central junction and painted crossings.
    for(const side of [-1,1]){
        for(const [mid,depth] of [[-7.4,8.2],[5.94,11.1]]){
            box(side*6.8,.003,mid,10.6,.02,depth,sidewalk);
            box(side*1.52,.014,mid,.07,.028,depth,"#8a96b1");
            for(let t=mid-depth/2;t<mid+depth/2;t+=.7) box(side*2,.014,t,.87,.003,.012,"#354160");
        }
        for(const z of [-3.3,-.34]) box(side*6.5,.015,z,10,.022,.05,"#8893ad");
        for(const z of [-3.75,.1]) for(let j=0;j<6;j++)
            box(side*(.12+.23*j),.002,z,.135,.008,.57,line);
        for(let j=0;j<11;j++) box(side*1.98,.002,-3.03+j*.24,.58,.008,.13,line);
        for(const z of [-4.26,.58]) box(side*.76,.001,z,1.28,.007,.052,line);
    }
    for(let j=-10;j<11;j+=1) {
        if(j<-4 || j>0 && j<5 || j>7) box(0,0,j,.045,.006,.54,"#ffbc68");
        if(Math.abs(j)>2 && Math.abs(j)!==7) box(j,0,-1.82,.52,.006,.04,"#ffbc68");
    }
    for(let i=0;i<blocks.length;i++){
        const {side,x,z,h}=blocks[i], [title,english,accent]=shops[i];
        const base=["#f6be91","#e4edf1","#ffdaae","#fff6df","#b8e2e9"][i%5];
        box(x,h/2,z,3.2,h,2.82,base);
        box(x,h,z,3.28,.09,2.86,"#fff2d2");
        box(x+.31,h+.19,z,.89,.35,.73,"#95b0b7");
        box(x,h-.12,z,3.22,.03,2.84,accent);
        for(let floor=1.5;floor<h-.25;floor+=.5){
            box(side*2.494,floor,z,.025,.32,2.79,dark);
            for(let j=0;j<6;j++){
                const a=z-1.15+j*.46;
                const lit=random()>.46;
                const color=lit ? (random()>.5 ? "#b3eaff" : "#71c6ed") : "#4284ab";
                s.face([side*2.477,floor-.106,a-.16],[side*2.477,floor-.106,a+.16],
                    [side*2.477,floor+.106,a+.16],[side*2.477,floor+.106,a-.16],color);
                if(lit) box(side*2.47,floor-.1,a,.01,.018,.32,accent);
                if(i%5===1 || i%5===4) for(const dir of [-1,1]){
                    const l=x-1.24+j*.49,b=z+dir*1.418;
                    s.face([l-.14,floor-.11,b],[l+.14,floor-.11,b],[l+.14,floor+.11,b],[l-.14,floor+.11,b],
                        random()>.54 ? color : dark);
                }
            }
        }
        box(side*2.46,.58,z,.1,1.16,2.76,dark);
        box(side*2.395,.48,z,.04,.75,2.54,i%2 ? "#69c7e9" : "#a6e1f6");
        for(let j=0;j<=6;j++) box(side*2.36,.47,z-1.26+j*.42,.055,.9,.045,dark);
        box(side*2.35,.8,z,.09,.03,2.63,dark);
        box(side*2.33,.95,z,.38,.08,2.79,accent);
        box(side*2.33,.897,z,.34,.026,2.73,"#1a1d33");
        box(side*2.34,.086,z,.32,.17,2.79,base);
        for(const end of [-1,1]) box(side*2.39,.64,z+end*1.33,.31,1.28,.135,base);
        sign(side*2.374,1.13,z,2.64,.31,english,accent,dark,-side*Math.PI/2);
        const sx=side*2.13, sz=z+.87;
        box(sx,1.83,sz,.46,1.37,.15,accent);
        for(const dir of [-1,1]) sign(sx,1.83,sz+dir*.079,.405,1.29,title.replaceAll(" ",""),dark,accent,dir===1?0:Math.PI);
        if (i%2===0) {
            box(side*2.13,.42,z-.81,.35,.83,.55,"#fa4945");
            for(let j=0;j<3;j++) box(side*1.948,.72-j*.11,z-.81,.02,.075,.46,"#c2fbff");
            box(side*1.948,.18,z-.81,.02,.09,.36,dark);
        }
    }
    // A second row leaves walkable alleys behind the shop fronts.
    for(const side of [-1,1]){
        for(let i=0;i<8;i++){
            const h=2+random()*4;
            box(side*10.25,h/2,-9+i*2.66,2.35,h,2.57,"#e5dcd2");
            for(let j=.5;j<h;j+=.55)
                box(side*9.06,j,-9+i*2.66,.03,.16,2.31,j>1 && random()>.5 ? "#90cff3" : "#375b7f");
        }
        for(const z of lamps) {
            const x=side*1.74;
            box(x,.79,z,.046,1.58,.046,dark);
            box(x,.14,z,.13,.28,.13,"#343151");
            box(x-side*.145,1.61,z,.36,.045,.07,dark);
            box(x-side*.29,1.55,z,.17,.09,.14,"#eaf7ff");
            if(z===-3.08 || z===-.53){
                box(x,1.23,z,.135,.36,.14,dark);
                for(let t=0;t<3;t++) box(x,1.34-t*.105,z,.081,.078,.15,
                    t===(side===1?0:2)?(side===1?"#ff474d":"#50fbd2"):"#373651");
            }
        }
        for(const z of trees){
            const x=side*7.76;
            box(x,.15,z,1.04,.27,.86,"#cebfac");
            box(x,.61,z,.12,1.1,.12,"#432f47");
            box(x,1.31,z,.85,.78,.93,"#479c4c",.45);
            box(x+.13,1.63,z,.68,.47,.7,"#9ccc44",-.27);
        }
    }
    cars.forEach(([x,z],i)=>{
        const paint=["#ffa82e","#38b9c9","#ef444a"][i];
        box(x,.205,z,.57,.25,1.2,paint);
        box(x,.397,z,.505,.23,.69,"#34628a");
        box(x,.52,z,.53,.05,.7,paint);
        box(x,.19,z+.606,.24,.085,.02,dark);
        box(x,.112,z+.61,.51,.043,.04,"#363955");
        box(x,.31,z+.468,.56,.026,.22,paint);
        for(const side of [-1,1]) {
            box(x+side*.25,.412,z+.31,.04,.19,.024,paint);
            box(x+side*.25,.412,z-.02,.04,.19,.024,paint);
            box(x+side*.29,.38,z+.3,.085,.055,.063,paint);
        }
        for(const t of [-1,1]){
            box(x+t*.19,.24,z+.61,.12,.062,.02,"#fff5c2");
            box(x+t*.19,.24,z-.61,.12,.062,.02,"#ff383f");
            for(const n of [-1,1]) box(x+t*.26,.105,z+n*.37,.095,.2,.22,"#101323");
        }
    });
    // Skyline and observation tower at the end of the avenue.
    for(let i=0;i<48;i++){
        const a=i*Math.PI/24, r=16+random()*4, h=2.9+random()*(Math.abs(Math.sin(a))<.24?1.35:6.8);
        const x=r*Math.sin(a), z=r*Math.cos(a);
        box(x,h/2,z,2.27,h,2.22,i%2 ? "#c6d8e4" : "#88afce",a);
        for(let j=1;j<h;j+=.65) {
            const co=Math.cos(a), si=Math.sin(a);
            const px=x-1.12*si, pz=z-1.12*co;
            for(let n=-2;n<=2;n++){
                const l=n*.4-.114, u=n*.4+.114;
                s.face([px+co*l,j,pz-si*l],[px+co*u,j,pz-si*u],[px+co*u,j+.19,pz-si*u],[px+co*l,j+.19,pz-si*l],
                    random()>.68 ? (random()>.5?"#eefaff":"#a1cdee"):"#527ca6");
            }
        }
        if(i%3===0) box(x,h+.11,z,.09,.22,.09,"#ff6764");
    }
    for(const i of [-1,1]) {
        box(i*6,1.22,-10.98,9.4,2.44,.7,"#e1d8c1");
        box(i*5.65,1.2,10.4,11.3,2.4,.7,"#e1d8c1");
        for(const z of [-10.61,10.04]) for(let n=2;n<11;n++)
            box(i*n,1.39,z,.75,.37,.04,n%3?"#a6ccf3":"#f6b598");
    }
    for(let j=0;j<14;j++){
        const r=1.12*Math.pow(.8,j)+.085;
        box(0,j*.42+.21,-11.98,r*1.8,.42,r*1.8,j%2?"#fff4df":"#ff5933",.785);
        box(0,j*.42+.41,-11.98,r*1.86,.045,r*1.86,"#ffe2a2",.785);
    }
    box(0,3.4,-11.98,1.56,.42,1.56,"#312a4b");
    box(0,3.4,-11.98,1.59,.15,1.59,"#fff5c9");
    box(0,6.3,-11.98,.075,1.23,.075,"#ff765b");
    box(0,6.95,-11.98,.12,.12,.12,"#ffe1a3");
    box(0,.26,-10.45,2.84,.52,.69,dark);
    sign(0,.28,-10.095,2.71,.38,"灯街  /  AKARI","#ffdd92",dark);
    // Sunlit, stepped banks of cloud above the skyline, in the same batch.
    for(let i=0;i<18;i++){
        const a=i*Math.PI/9+.13, r=31;
        const x=Math.sin(a)*r,z=Math.cos(a)*r;
        const y=i===9?10.2:8+random()*9;
        for(let j=-2;j<=2;j++){
            const h=(3-Math.abs(j))*(.65+random()*.6);
            box(x+Math.cos(a)*j*1.6, y+h/2, z-Math.sin(a)*j*1.6,2.7,h,2.6,"#ffffff",a);
        }
    }
    return s;
}
