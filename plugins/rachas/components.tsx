/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 ByQuique28
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { classes } from "@utils/misc";
import { Tooltip } from "@webpack/common";

import { settings } from "./settings";
import { useStreak } from "./streaks";

interface Level {
    days: number;
    name: string;
    /** Light and dark colour of the flame */
    colors: [string, string];
    glow?: boolean;
}

export const LEVELS: Level[] = [
    { days: 1, name: "naranja", colors: ["#FFC23D", "#FF6A00"] },
    { days: 7, name: "roja", colors: ["#FF8A7A", "#E0001B"] },
    { days: 30, name: "rosa", colors: ["#FF9BE0", "#D4179F"] },
    { days: 100, name: "morada", colors: ["#CDA6FF", "#7A2BE8"] },
    { days: 200, name: "azul", colors: ["#8EDCFF", "#1767FF"] },
    { days: 365, name: "dorada", colors: ["#FFF6A8", "#E3A600"], glow: true }
];

function levelFor(days: number) {
    return LEVELS.findLast(l => days >= l.days) ?? LEVELS[0];
}

export function FlameIcon({ level }: { level: Level; }) {
    const id = `vc-rachas-gradient-${level.days}`;
    return (
        <svg className="vc-rachas-icon" viewBox="0 0 24 24" aria-hidden="true">
            <defs>
                <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor={level.colors[0]} />
                    <stop offset="1" stopColor={level.colors[1]} />
                </linearGradient>
            </defs>
            <path
                fill={`url(#${id})`}
                d="M12.6 1.5c.7 3.3-.9 5.4-2.6 7.3C8.3 10.7 6 12.8 6 16c0 3.6 2.7 6.5 6 6.5s6-2.9 6-6.5c0-2.8-1.4-4.9-2.8-6.4-.3 1.5-1 2.7-2.2 3.3.5-4-.3-8.2-.4-11.4z"
            />
            <path
                fill="#fff"
                opacity=".55"
                d="M12 22.5c-1.9 0-3.3-1.5-3.3-3.5 0-1.6 1-2.8 2-3.8.2 1 .8 1.8 1.6 2.1 0-1.3.4-2.5 1.2-3.4.9 1.2 1.8 2.7 1.8 4.7 0 2.3-1.4 3.9-3.3 3.9z"
            />
        </svg>
    );
}

export function StreakFlame({ channelId, name }: { channelId: string | undefined; name: string; }) {
    const streak = useStreak(channelId);
    if (!streak || streak.days === 0) return null;

    const pending = !streak.today;
    if (pending && !settings.store.showPending) return null;

    const { days, min } = streak;
    const level = levelFor(days);
    const next = LEVELS.find(l => l.days > days);

    const lines = [`🔥 Racha de ${days} ${days === 1 ? "día" : "días"} con ${name}`];
    if (pending) {
        lines.push(
            `Hoy todavía no cuenta: tú ${Math.min(streak.me, min)}/${min} · ${name} ${Math.min(streak.them, min)}/${min}`,
            "¡Hablad antes de medianoche o se perderá!"
        );
    } else {
        lines.push("Hoy ya cuenta ✅");
    }
    if (next) lines.push(`Llama ${next.name} a los ${next.days} días`);

    return (
        <Tooltip text={lines.map(l => <div key={l}>{l}</div>)}>
            {props => (
                <span
                    {...props}
                    className={classes("vc-rachas", pending && "vc-rachas-pending", level.glow && "vc-rachas-glow")}
                >
                    <FlameIcon level={level} />
                    <span className="vc-rachas-count" style={{ color: level.colors[1] }}>{days}</span>
                </span>
            )}
        </Tooltip>
    );
}

export function Legend() {
    return (
        <div className="vc-rachas-legend">
            {LEVELS.map(level => (
                <div key={level.days} className="vc-rachas-legend-row">
                    <span className={classes("vc-rachas", level.glow && "vc-rachas-glow")}>
                        <FlameIcon level={level} />
                    </span>
                    <span>
                        {level.days === 1 ? "Desde el primer día" : `A partir de ${level.days} días`}: llama {level.name}
                    </span>
                </div>
            ))}
            <div className="vc-rachas-legend-note">
                Un día cuenta cuando los dos os mandáis al menos el mínimo de mensajes por MD.
                Si hoy todavía no habéis llegado, la llama sale apagada; si se acaba el día sin llegar, la racha vuelve a empezar.
            </div>
        </div>
    );
}
