import { createContext } from "react";
import { Color } from "three";
import { screen, screenDepth } from "./projection";

export function acoustics(distance: number, behind: boolean, blocked: boolean) {
    const d = Math.max(0, distance - 1);
    const volume = Math.max(0, 1 - d / 19) / (1 + d * 0.06);
    return {
        volume: volume * (behind ? 0.48 : 1) * (blocked ? 0.6 : 1),
        cutoff: Math.max(650, 18000 * Math.exp(-0.12 * d) * (behind ? 0.38 : 1) * (blocked ? 0.24 : 1)),
    };
}

// Shared by the DOM player and the Three scene, local to one browser.
export class CinemaEffects {
    colors?: [Color, Color];
    audio?: AudioContext;
    night = false;
    master = 0.8;
    attenuation = 1;
    local?: (x: number, y: number, z: number, cutoff: number, level: number) => void;

    startAudio() {
        this.audio ??= new AudioContext();
        if (this.audio.state === "suspended") void this.audio.resume();
        return this.audio;
    }

    update(x: number, y: number, z: number, yaw: number, blocked: boolean) {
        const dx = screen.x - x, dy = screen.y - y, dz = screen.z - z;
        const {volume, cutoff} = acoustics(Math.hypot(dx, dy, dz), screenDepth(x, z) < 0, blocked);
        this.attenuation = volume;
        // Express the screen in listener coordinates. The Web Audio listener faces -Z.
        const c = Math.cos(yaw), s = Math.sin(yaw);
        this.local?.(dx*c - dz*s, dy, dx*s + dz*c, cutoff, this.master * volume);
    }
}

// Undefined shows the shared room. A private file may be playing or paused.
export const PersonalPlayback = createContext<boolean | undefined>(undefined);
// Keep a single media element for playback, screen lighting and the 3D texture.
export const FilmContext = createContext<readonly [
    HTMLVideoElement | null, (element: HTMLVideoElement | null) => void
]>([null, () => {}]);
export const Effects = createContext(new CinemaEffects());

// Optional, locally synthesized wind and water noise. No microphone or remote assets.
export function breeze(fx: CinemaEffects) {
    const ctx = fx.startAudio();
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 5, ctx.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random()*2 - 1;
    const wind = ctx.createBufferSource();
    wind.buffer = buffer;
    wind.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.Q.value = 0.55;
    const volume = ctx.createGain();
    volume.gain.value = 0;
    const vary = () => {
        const t = ctx.currentTime;
        filter.frequency.setTargetAtTime((fx.night ? 460 : 950) + Math.sin(t*0.5)*180, t, 0.3);
        volume.gain.setTargetAtTime((0.055 + 0.022*Math.sin(t*0.8)) * fx.master, t, 0.12);
    };
    wind.connect(filter).connect(volume).connect(ctx.destination);
    vary();
    wind.start();
    const timer = window.setInterval(vary, 250);
    return () => {
        clearInterval(timer);
        wind.stop();
        wind.disconnect();
        filter.disconnect();
        volume.disconnect();
    };
}

export function connectFilm(fx: CinemaEffects, video: HTMLVideoElement) {
    const ctx = fx.startAudio();
    const source = ctx.createMediaElementSource(video);
    const lowpass = ctx.createBiquadFilter();
    lowpass.type = "lowpass";
    const spatial = ctx.createPanner();
    spatial.panningModel = "HRTF";
    spatial.rolloffFactor = 0; // gain below is shared with the YouTube distance curve
    const gain = ctx.createGain();
    gain.gain.value = 0;
    const echo = ctx.createDelay(0.25);
    echo.delayTime.value = 0.082;
    const reflected = ctx.createGain();
    reflected.gain.value = 0.065;
    source.connect(lowpass).connect(spatial).connect(gain).connect(ctx.destination);
    gain.connect(echo).connect(reflected).connect(ctx.destination);
    fx.local = (x,y,z,cutoff,level) => {
        const move = (param: AudioParam, value: number) => param.setTargetAtTime(value, ctx.currentTime, 0.07);
        move(spatial.positionX, x);
        move(spatial.positionY, y);
        move(spatial.positionZ, z);
        move(lowpass.frequency, cutoff);
        move(gain.gain, level);
    };
    return () => {
        fx.local = undefined;
        for (const node of [source, lowpass, spatial, gain, echo, reflected]) node.disconnect();
    };
}
