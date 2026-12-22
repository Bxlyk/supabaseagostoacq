"use client";

import { useEffect, useRef, useState } from "react";

const prefersReducedMotion = () =>
    typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * False on the first paint, true one frame later — lets CSS transitions animate
 * from their "empty" state (width 0, dash 0, opacity 0) to the real values.
 */
export function useEntered() {
    const [entered, setEntered] = useState(false);
    useEffect(() => {
        const id = requestAnimationFrame(() => setEntered(true));
        return () => cancelAnimationFrame(id);
    }, []);
    return entered;
}

/** Counts from 0 up to `target` with an ease-out curve. */
export function useCountUp(target: number, { duration = 1200, delay = 0 } = {}) {
    const [value, setValue] = useState(0);
    const rafRef = useRef(0);

    useEffect(() => {
        if (prefersReducedMotion()) {
            rafRef.current = requestAnimationFrame(() => setValue(target));
            return () => cancelAnimationFrame(rafRef.current);
        }
        let start = 0;
        const tick = (now: number) => {
            if (!start) start = now;
            const progress = Math.min((now - start) / duration, 1);
            const eased = 1 - Math.pow(1 - progress, 3);
            setValue(target * eased);
            if (progress < 1) rafRef.current = requestAnimationFrame(tick);
        };
        const timer = setTimeout(() => {
            rafRef.current = requestAnimationFrame(tick);
        }, delay);
        return () => {
            clearTimeout(timer);
            cancelAnimationFrame(rafRef.current);
        };
    }, [target, duration, delay]);

    return value;
}

type CountUpProps = {
    value: number;
    decimals?: number;
    prefix?: string;
    suffix?: string;
    duration?: number;
    delay?: number;
};

/** Animated number, formatted with thousands separators. */
export function CountUp({ value, decimals = 0, prefix = "", suffix = "", duration, delay }: CountUpProps) {
    const current = useCountUp(value, { duration, delay });
    return (
        <>
            {prefix}
            {current.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}
            {suffix}
        </>
    );
}
