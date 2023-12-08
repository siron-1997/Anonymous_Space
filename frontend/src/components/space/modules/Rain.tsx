import React, { useRef, useEffect } from "react";
import { useWindowSize } from "../../../hooks";
import { getRainState } from "../../../utils/environments";
import { BREAK_POINT_MB } from "../../../data/break-points";
import "bootstrap/dist/css/bootstrap.min.css";

type Props = {
    currentWeathers: any;
    data: any;
}

const Rain: React.FC<Props> = ({ currentWeathers, data }) => {
    const canvasRef = useRef<any>(null);
    const { width, height } = useWindowSize();
    const windSpeed: number = data?.wind?.speed;

    const currentWeather: any = currentWeathers.filter((w: any) => 
        w.main === "Clouds" || w.main === "Rain" || w.main === "Drizzle" || w.main === "Thunderstorm" || w.main === "Clear"
    )[0];

    useEffect(() => {
        if (data && canvasRef) {
            const canvas = canvasRef.current;
            canvas.width = window.outerWidth;
            canvas.height = window.outerHeight;
    
            const { color, lineWidth, xSpeed, ySpeed } = getRainState({
                currentWeather,
                lineWidth: 2.5,
                xSpeed: width < BREAK_POINT_MB ? 1.5 : 2,
                ySpeed: width < BREAK_POINT_MB ? 15 : 20
            });
            // 雨粒の落下速度
            const rainFall: number = data.rain ? data.rain["1h"] * (width < BREAK_POINT_MB ? 180 : 250) : 0;
            
            if (canvas.getContext) {
                const ctx = canvas.getContext("2d");
                const w: number = canvas.width,
                      h: number = canvas.height;
                ctx.strokeStyle = color;
                ctx.lineWidth = lineWidth;
                ctx.lineCap = "round";
                const init: any = [];
                const maxParts = rainFall;
                // 雨粒の位置、速度、長さの値をランダムに生成
                for (let i: number = 0; i < maxParts; i ++) {
                    const { length } = getRainState({ currentWeather, length: 1.2 });
                    init.push({
                        x: Math.random() * w,
                        y: Math.random() * h,
<<<<<<< HEAD
                        l: Math.random() * Number(length),
                        xs: - 4 + Math.random() * Number(xSpeed) + 1,
                        ys: Math.random() * 10 + Number(ySpeed)
=======
                        l: Math.random() * (length ?? 0),
                        xs: - 4 + Math.random() * (xSpeed ?? 0)+ 1,
                        ys: Math.random() * 10 + (ySpeed ?? 0)
>>>>>>> 35947fa318cb09ae395524ed2982de4359b9d4dd
                    });
                }
    
                const particles: any = [];
                for (let i: number = 0; i < maxParts; i ++) {
                    particles[i] = init[i];
                }
    
                const move = (): void => {
                    for (let i: number = 0; i < particles.length; i ++) {
                        var p: any = particles[i];
                        p.x += p.xs;
                        p.y += p.ys;
    
                        if (p.x > w || p.y > h) {
                            p.x = Math.random() * w;
                            p.y = - 30;
                        }
                    }
                }
    
                const draw = (): void => {
                    ctx.clearRect(0, 0, w, h);
                    for (let i = 0; i < particles.length; i ++) {
                        const p = particles[i];
                        ctx.beginPath(); // 新しいパスを作成
                        ctx.moveTo(p.x, p.y); // サブパスの開始点
                        ctx.lineTo(p.x + p.l * p.xs, p.y + p.l * p.ys); // サブパスの終点
                        ctx.stroke();
                    }
                    move();
                    requestAnimationFrame(draw);
                }
                draw();
            }
        }
    }, [canvasRef, currentWeather, data, width, height]);

    return (
        <div className="fixed-top vw-100 vh-100 overflow-hidden" style={{ zIndex: 20 }}>
            <canvas
                ref={canvasRef}
                className="position-relative"
                style={{ transform: `rotateZ(${windSpeed}deg)` }}
            />
        </div>
    );
}

export default Rain;