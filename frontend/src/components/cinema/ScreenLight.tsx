import { memo, useContext, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Effects } from "./effects";
import { AdditiveBlending, Color, PointLight, ShaderMaterial } from "three";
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
        vec2 p = abs(vUv - .5) * vec2(8., 6.32);
        vec2 outside = max(p - vec2(2., 1.16), vec2(0.));
        float d = length(outside);
        float bloom = (.72 * exp(-d * 11.) + .46 * exp(-d * 2.1)) * (1. - smoothstep(1., 1.95, d));
        vec3 tint = mix(leftTint, rightTint, smoothstep(.2, .8, vUv.x));
        // Reduce opacity with luminance so dark footage never paints a black border on the sky.
        float peak = max(tint.r, max(tint.g, tint.b));
        vec3 hue = sqrt(tint / max(peak, .0001));
        gl_FragColor = vec4(hue, bloom * power * pow(peak, .32));
    }
`;

type Props = { timePoint: TimePoint; playing?: boolean };
export const ScreenLight = memo(function ScreenLight({ timePoint, playing }: Props) {
    const night = timePoint === "night" ? 1 : timePoint === "evening" ? 0.5 : 0.12;
    const power = night * (playing ? 1 : playing === false ? 0.88 : 0.68);
    const tint = playing === undefined ? "#73e9ff" : "#aecaff";
    const fx = useContext(Effects);
    const glow = useRef<ShaderMaterial>(null);
    const lights = useRef<Array<PointLight | null>>([]);
    const fallback = useMemo(() => new Color(tint), [tint]);
    const initial = useMemo(() => ({
        leftTint: { value: new Color() }, rightTint: { value: new Color() },
        power: { value: 0 },
    }), []);
    useFrame(({ clock }, delta) => {
        if (!glow.current) return;
        const uniforms = glow.current.uniforms;
        const t = clock.elapsedTime;
        fx.night = timePoint === "night";
        const ease = 1 - Math.exp(-delta * 5);
        const level = power * (playing && !fx.colors ? 1 + 0.07*Math.sin(t*0.81) + 0.04*Math.sin(t*1.7) : 1);
        uniforms.power.value = level;
        for (let i = 0; i < 2; i++) {
            const color: Color = (i === 0 ? uniforms.leftTint : uniforms.rightTint).value;
            color.lerp(fx.colors?.[i] ?? fallback, ease);
            const light = lights.current[i];
            if (light) {
                light.color.copy(color);
                // Lift dark scenes while keeping black frames dark.
                const peak = Math.max(color.r, color.g, color.b);
                light.intensity = level * 18 / Math.sqrt(Math.max(0.025, peak));
            }
        }
    });
    return <>
        <group position={[screen.x, screen.y, screen.z]} rotation={[0, screen.yaw, 0]}>
            <mesh position={[0, 0, -0.062]}>
                <planeGeometry args={[8, 6.32]} />
                <shaderMaterial ref={glow} transparent depthWrite={false} blending={AdditiveBlending}
                    uniforms={initial} vertexShader={vertexShader} fragmentShader={halo} />
            </mesh>
            {[-1, 1].map((side, i) => (
                <pointLight ref={node => { lights.current[i] = node; }} key={side}
                    position={[side * 1.28, -0.34, 0.94]} color={tint}
                    intensity={power * 18} distance={7.4} decay={2} />
            ))}
        </group>
        <pointLight position={[terminal.x - 0.22, terminal.y + 0.4, terminal.z]} distance={1.65}
            color={playing === undefined ? "#67ffe1" : "#ffc187"} intensity={night * 0.58} />
    </>;
});
