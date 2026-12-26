import { memo, useContext, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Effects } from "./effects";
import { AdditiveBlending, Color, PointLight } from "three";
import type { TimePoint } from "@/types/weather";
import { screen, terminal } from "./projection";

const vertexShader = `
    varying vec2 vUv;
    void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
    }
`;

const halo = `
    varying vec2 vUv;
    uniform vec3 leftTint;
    uniform vec3 rightTint;
    uniform float power;
    void main() {
        vec2 p = abs(vUv - .5) * vec2(7.2, 5.52);
        vec2 outside = max(p - vec2(2., 1.16), vec2(0.));
        float d = length(outside);
        float bloom = (.48 * exp(-d * 12.) + .22 * exp(-d * 3.5)) * (1. - smoothstep(.8, 1.55, d));
        vec3 tint = mix(leftTint, rightTint, smoothstep(.2, .8, vUv.x));
        gl_FragColor = vec4(tint, bloom * power);
    }
`;

// The water shader does not receive standard lights. Add a soft, broken pool
// of reflected light just above the water, depth-tested against the shore.
const shimmer = `
    varying vec2 vUv;
    uniform vec3 leftTint;
    uniform vec3 rightTint;
    uniform float power;
    uniform float seconds;
    void main() {
        float y = vUv.y;
        float x = vUv.x * 2. - 1.;
        float phase = y * 170. + seconds * 1.4;
        float wave = sin(phase + 2. * sin(8. * x + y * 37. + seconds)) * .5 + .5;
        float width = .62 + .065 * sin(phase * .57 + seconds);
        float pool = (1. - smoothstep(.06, width, abs(x))) * smoothstep(0., .8, y);
        pool *= 1. - smoothstep(.93, 1., y);
        vec3 tint = mix(leftTint, rightTint, smoothstep(.2, .8, vUv.x));
        gl_FragColor = vec4(tint, power * pool * (.12 + .23 * pow(wave, 5.)));
    }
`;

type Props = { timePoint: TimePoint; playing?: boolean };
export const ScreenLight = memo(function ScreenLight({ timePoint, playing }: Props) {
    const night = timePoint === "night" ? 1 : timePoint === "evening" ? 0.5 : 0.12;
    const power = night * (playing ? 1 : playing === false ? 0.7 : 0.45);
    const tint = playing === undefined ? "#73e9ff" : "#aecaff";
    const fx = useContext(Effects);
    const lights = useRef<Array<PointLight | null>>([]);
    const fallback = useMemo(() => new Color(tint), [tint]);
    const uniforms = useMemo(() => ({
        leftTint: { value: new Color() }, rightTint: { value: new Color() },
        power: { value: 0 }, seconds: { value: 0 },
    }), []);
    useFrame(({ clock }, delta) => {
        const t = clock.elapsedTime;
        fx.night = timePoint === "night";
        const ease = 1 - Math.exp(-delta * 5);
        const level = power * (playing && !fx.colors ? 1 + 0.07*Math.sin(t*0.81) + 0.04*Math.sin(t*1.7) : 1);
        uniforms.power.value = level;
        uniforms.seconds.value = t;
        for (let i = 0; i < 2; i++) {
            const color = (i === 0 ? uniforms.leftTint : uniforms.rightTint).value;
            color.lerp(fx.colors?.[i] ?? fallback, ease);
            const light = lights.current[i];
            if (light) {
                light.color.copy(color);
                light.intensity = level * 6;
            }
        }
    });
    return <>
        <mesh position={[screen.x, screen.y, screen.z - 0.062]}>
            <planeGeometry args={[7.2, 5.52]} />
            <shaderMaterial transparent depthWrite={false} blending={AdditiveBlending}
                uniforms={uniforms} vertexShader={vertexShader} fragmentShader={halo} />
        </mesh>
        <mesh position={[screen.x, -0.09, screen.z + 1.78]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[6.4, 3.8]} />
            <shaderMaterial transparent depthWrite={false} blending={AdditiveBlending}
                uniforms={uniforms} vertexShader={vertexShader} fragmentShader={shimmer} />
        </mesh>
        {[-1, 1].map((side, i) => (
            <pointLight ref={node => { lights.current[i] = node; }} key={side} position={[screen.x + side * 1.48, 1.1, screen.z + 0.54]}
                color={tint} intensity={power * 6} distance={5.6} decay={2} />
        ))}
        <pointLight position={[terminal.x, 0.4, terminal.z + 0.22]} distance={1.65}
            color={playing === undefined ? "#67ffe1" : "#ffc187"} intensity={night * 0.58} />
    </>;
});
