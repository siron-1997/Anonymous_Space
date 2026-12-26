import { PerspectiveCamera, Plane, Vector4 } from "three";
import { advanceDoor, lakeArch, dialId, doorsBeyond, doorsIn, pairs, cityX, gateOf, gates, islandX, volcanoX, crossed, exitOf, frameGate, guideStep, height, makeScissor, previewSize, through, width, worldPoint } from "./travel";
import { caldera, island } from "./landscape";
import { district } from "./district";

describe.each(pairs.flat())("portal at $x", gate=>{
    const other=pairs[gate.id].find(g=>g!==gate)!;
    const point=(x:number,z:number,y=.15)=>worldPoint({x,y,z},gate);
    it("connects the nearest door to the matching return door",()=>{
        expect(gateOf(point(0,1))).toBe(gate);
        expect(gateOf(through(point(0,-1),gate))).toBe(exitOf(gate));
        expect(exitOf(gate)).toBe(other);
        expect(exitOf(other)).toBe(gate);
    });
    it("keeps all destination doors except the coincident exit in the preview",()=>{
        const exit=exitOf(gate);
        const preview=doorsBeyond(gate);
        expect(preview).toEqual(doorsIn(exit.world).filter(other=>other!==exit));
        expect(preview.length).toBeLessThanOrEqual(3);
    });
    it("detects the swept capsule crossing, excluding the door frame",()=>{
        expect(crossed(point(.22,.1),point(-.4,-.2),gate)).toBe(true);
        expect(crossed(point(.04,-.1),point(.01,.3),gate)).toBe(true);
        expect(crossed(point(.43,-.1),point(.5,.3),gate)).toBe(false);
        expect(crossed(point(0,-.1),point(0,-.2),gate)).toBe(false);
        expect(crossed(point(0,-.1,height),point(0,.3,height),gate)).toBe(false);
    });
    it("waits to close until the threshold is clear",()=>{
        expect(advanceDoor(1,false,point(0,.04),.5)).toBe(1);
        expect(advanceDoor(1,false,point(0,.42),.5)).toBe(0);
        expect(advanceDoor(0,true,point(0,.42),.5)).toBe(1);
    });
    it("helps a slightly off-centre approach fit the opening",()=>{
        const v=point(.12,0).sub(point(.12,.4)).multiplyScalar(5);
        guideStep(point(.12,.4),v,1/60);
        expect(point(.12,.4).addScaledVector(v,.2).distanceTo(point(0,0))).toBeLessThan(.001);
    });
    it("preserves position on a round trip",()=>{
        const p=point(.21,1.34,.57);
        expect(through(through(p,gate),other).distanceTo(p)).toBeLessThan(1e-8);
    });
    it.each([3,-2,.04,-.03])("matches screen coordinates on both sides at depth %f",z=>{
        const eye=new PerspectiveCamera(45,16/9,.01,82);
        eye.position.copy(point(.12,z,.56));
        eye.lookAt(point(.11,0,.56));
        eye.updateMatrixWorld();
        const virtual=new PerspectiveCamera(), clip=new Plane();
        frameGate(virtual,eye,gate,clip);
        const p=point(-width/2,0,height);
        expect(through(p,gate).project(virtual).distanceTo(p.project(eye))).toBeLessThan(1e-7);
        expect(clip.distanceToPoint(virtual.position)).toBeCloseTo(-Math.abs(z));
        expect(clip.distanceToPoint(through(point(0,-z),gate))).toBeCloseTo(Math.abs(z));
        const rect=new Vector4();
        const visible=makeScissor();
        expect(visible(eye,gate,1920,1080,rect)).toBe(true);
        if(Math.abs(z)<.1) expect(rect.toArray()).toEqual([0,0,1920,1080]);
        else expect(rect.z*rect.w).toBeLessThan(1920*1080*.5);
        eye.lookAt(point(.12,2*z,.56));
        eye.updateMatrixWorld();
        expect(visible(eye,gate,1920,1080,rect)).toBe(false);
    });
});
it("places the only arch and dial at the lake",()=>{
    expect(gates.filter(g=>g.id===dialId)).toEqual([lakeArch]);
    expect(doorsIn(0)).toContain(lakeArch);
});
it.each([1,2,3])("arrives in world %i without a return arch",destination=>{
    const exit=exitOf(lakeArch,destination);
    expect(exit.world).toBe(destination);
    expect(gates).not.toContain(exit);
    expect(doorsBeyond(lakeArch,destination)).toEqual(doorsIn(destination));
    expect(doorsIn(destination).length).toBeLessThanOrEqual(3);
    const eye=worldPoint({x:.09,y:.44,z:.43},lakeArch);
    const step=worldPoint({x:.09,y:.15,z:-.08},lakeArch);
    expect(crossed(eye,step,lakeArch)).toBe(true);
    const nearest=gateOf(through(step,lakeArch,undefined,destination));
    expect(nearest.world).toBe(destination);
    expect(nearest.id).not.toBe(dialId);
    expect(exitOf(nearest).world).toBe(destination===1 ? 0 : 1);
});

it.each([[1,2],[2,1]])("keeps the opposite door centred through side entrance %i", (from,to)=>{
    const gate=pairs[from][1], opposite=pairs[to][0];
    const eye=new PerspectiveCamera(45,16/9,.01,82);
    eye.position.copy(worldPoint({x:0,y:height/2,z:.8},gate));
    eye.lookAt(worldPoint({x:0,y:height/2,z:0},gate));
    const preview=new PerspectiveCamera(), clip=new Plane();
    frameGate(preview,eye,gate,clip);
    expect(doorsBeyond(gate)).toContain(opposite);
    const center=worldPoint({x:0,y:height/2,z:0},opposite);
    expect(clip.distanceToPoint(center)).toBeGreaterThan(0);
    expect(center.project(preview).x).toBeCloseTo(0);
    expect(makeScissor()(preview,opposite,640,360,new Vector4())).toBe(true);
});
it("routes right to the volcano and left to the island when facing the tower",()=>{
    const destination=(side:number)=>exitOf(gateOf({x:cityX+side*5,y:.15,z:-1.82}));
    expect(destination(1).x).toBe(volcanoX);
    expect(destination(-1).x).toBe(islandX);
});
it.each([island,caldera])("keeps the new static landscape in one small batch",make=>{
    const scene=make();
    expect(scene.positions.every(Number.isFinite)).toBe(true);
    expect(scene.positions.length/9).toBeLessThan(12000);
    expect(scene.labels).toHaveLength(0);
});
it("keeps native resolution up to the preview pixel budget",()=>{
    expect(previewSize(1920,1080)).toEqual([1920,1080]);
    expect(previewSize(3840,2160)).toEqual([2560,1440]);
});
it("batches the town within a small static geometry budget",()=>{
    const model=district();
    expect(model.positions.length/9).toBeLessThan(30000);
    expect(model.positions.length).toBe(model.colors.length);
    expect(model.colors.every(Number.isFinite)).toBe(true);
    expect(model.labels.length).toBeLessThanOrEqual(32);
});
