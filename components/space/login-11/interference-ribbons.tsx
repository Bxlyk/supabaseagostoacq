"use client";

import { useEffect, useRef } from "react";
import { useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";

type RGB = [number, number, number];

const hexToRgb = (hex: string): RGB => {
  const value = parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
};

const paletteAt = (palette: RGB[], t: number): RGB => {
  const scaled = (((t % 1) + 1) % 1) * palette.length;
  const index = Math.floor(scaled);
  const mix = scaled - index;
  const from = palette[index % palette.length];
  const to = palette[(index + 1) % palette.length];
  return [
    from[0] + (to[0] - from[0]) * mix,
    from[1] + (to[1] - from[1]) * mix,
    from[2] + (to[2] - from[2]) * mix,
  ];
};

const defaultColors = ["#ff4fa3", "#a855f7", "#3b82f6"];

type InterferenceRibbonsProps = {
  className?: string;
  /** Colours blended across the ribbon. */
  colors?: string[];
  backgroundColor?: string;
  /** Number of wires in the ribbon. */
  wires?: number;
  /** Tilt in degrees. Negative rises left to right. */
  angle?: number;
  /** Drift speed. The ribbon travels from left to right. */
  speed?: number;
  /** How far the ribbon swings, as a fraction of the height. */
  amplitude?: number;
  /** Half width of the ribbon, as a fraction of the height. */
  ribbonWidth?: number;
  /** How fast the cross section rolls over. */
  twist?: number;
};

/**
 * A ribbon of fine glowing wires that drifts left to right, swings, and twists.
 * Each wire sits at a spot across the ribbon. As the ribbon rolls, wires on
 * the far side fade and thin, and at the edge-on turns they stack into
 * bright knots. Canvas 2D, paused off screen, still frame for reduced motion.
 */
export const InterferenceRibbons = ({
  className,
  colors = defaultColors,
  backgroundColor = "#0a0a0a",
  wires = 64,
  angle = -22,
  speed = 0.5,
  amplitude = 0.16,
  ribbonWidth = 0.3,
  twist = 1,
}: InterferenceRibbonsProps) => {
  const reduce = useReducedMotion();
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const palette = colors.map(hexToRgb);
    const rotation = (angle * Math.PI) / 180;
    // Fewer, longer segments: each chunk is drawn as one path.
    const columns = 48;
    const chunk = 4;
    const strokes = Math.min(wires, 40);
    let width = 0;
    let height = 0;
    let frame = 0;
    let visible = true;
    let start = performance.now();

    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 1.25);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = Math.max(1, Math.floor(width * ratio));
      canvas.height = Math.max(1, Math.floor(height * ratio));
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    };

    const xs = new Float32Array(columns + 1);
    const ys = new Float32Array(columns + 1);
    const fronts = new Float32Array(columns + 1);

    const draw = (time: number) => {
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
      ctx.fillStyle = backgroundColor;
      ctx.fillRect(0, 0, width, height);

      const span = Math.hypot(width, height);
      const half = ribbonWidth * height;
      const swing = amplitude * height;

      ctx.save();
      ctx.translate(width / 2, height / 2);
      ctx.rotate(rotation);
      ctx.globalCompositeOperation = "lighter";
      ctx.lineCap = "round";

      for (let wire = 0; wire < strokes; wire++) {
        const v = (wire / (strokes - 1)) * 2 - 1;
        const [r, g, b] = paletteAt(palette, wire / strokes + time * 0.02);
        ctx.strokeStyle = `rgb(${r | 0},${g | 0},${b | 0})`;

        for (let column = 0; column <= columns; column++) {
          const u = column / columns;
          const phase = u * Math.PI * 2 * 1.4 - time * speed * 1.6;
          const centre =
            Math.sin(phase) * swing + Math.sin(phase * 0.5 + 1.3) * swing * 0.5;
          const roll = u * Math.PI * 3 * twist - time * speed * 1.1 + v * 0.55;
          xs[column] = (u - 0.5) * span;
          ys[column] = centre + v * half * Math.cos(roll);
          fronts[column] = (Math.sin(roll) * v + 1) / 2;
        }

        for (let from = 0; from < columns; from += chunk) {
          const to = Math.min(from + chunk, columns);
          const front = (fronts[from] + fronts[to]) / 2;
          const alpha = 0.07 + 0.5 * front * front;

          ctx.beginPath();
          ctx.moveTo(xs[from], ys[from]);
          for (let column = from + 1; column <= to; column++) {
            ctx.lineTo(xs[column], ys[column]);
          }

          // Soft wide pass on every other wire keeps the glow cheap.
          if (wire % 2 === 0) {
            ctx.globalAlpha = alpha * 0.3;
            ctx.lineWidth = 4 + 3 * front;
            ctx.stroke();
          }
          ctx.globalAlpha = Math.min(1, alpha * 1.6);
          ctx.lineWidth = 0.6 + 0.8 * front;
          ctx.stroke();
        }
      }
      ctx.restore();
    };

    const tick = (now: number) => {
      if (visible) draw((now - start) / 1000);
      frame = requestAnimationFrame(tick);
    };

    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    const visibility = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    });
    visibility.observe(canvas);

    if (reduce) {
      draw(4);
    } else {
      start = performance.now();
      frame = requestAnimationFrame(tick);
    }

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      visibility.disconnect();
    };
  }, [
    reduce,
    colors,
    backgroundColor,
    wires,
    angle,
    speed,
    amplitude,
    ribbonWidth,
    twist,
  ]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={cn("pointer-events-none absolute inset-0 size-full", className)}
    />
  );
};
