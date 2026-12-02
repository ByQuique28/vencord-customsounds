/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 ByQuique28
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import * as DataStore from "@api/DataStore";
import { Logger } from "@utils/Logger";
import { ChannelType } from "@vencord/discord-types/enums";
import { ChannelStore, RestAPI, SnowflakeUtils, useEffect, useReducer, UserStore } from "@webpack/common";

import { settings } from "./settings";

export const logger = new Logger("Rachas");

const DATA_KEY = "Rachas_history";
const PAGE_SIZE = 100;
// Safety cap for the first scan of a very long streak (~1-2 pages per day)
const MAX_PAGES = 1000;
// Pause between requests to Discord so we never hammer the API
const REQUEST_GAP = 500;

export interface Streak {
    /** Day this was calculated for ("YYYY-MM-DD", local time) */
    day: string;
    /** Minimum messages per person it was calculated with */
    min: number;
    /** Days in a row, including today if today already counts */
    days: number;
    /** Today already counts */
    today: boolean;
    /** Messages sent today by you and by them */
    me: number;
    them: number;
}

/** What's settled for good about past days in a DM, so old days are only downloaded once */
interface History {
    min: number;
    /** Past days where both of you reached the minimum */
    ok: string[];
    /** Most recent past day that broke the streak */
    broken?: string;
}

interface RawMessage {
    id: string;
    type: number;
    timestamp: string;
    author: { id: string; };
}

/** Only real messages count (normal and replies), not calls, pins and other system messages */
export const isRealMessage = (type: number) => type === 0 || type === 19;

let histories: Record<string, History> = {};
let loaded: Promise<void> | null = null;

const streaks = new Map<string, Streak>();
const scanning = new Set<string>();
const rescan = new Set<string>();
const listeners = new Map<string, Set<() => void>>();

const pad = (n: number) => String(n).padStart(2, "0");

export function dayKey(time: number) {
    const d = new Date(time);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function dayStart(day: string) {
    const [y, m, d] = day.split("-").map(Number);
    return new Date(y, m - 1, d).getTime();
}

function dayEnd(day: string) {
    const [y, m, d] = day.split("-").map(Number);
    return new Date(y, m - 1, d + 1).getTime();
}

function previousDay(day: string) {
    return dayKey(dayStart(day) - 12 * 60 * 60 * 1000);
}

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

// One request at a time, with a pause between them
let queue: Promise<unknown> = Promise.resolve();
function fetchMessages(channelId: string, before?: string): Promise<RawMessage[]> {
    const request = async () => {
        for (let attempt = 0; ; attempt++) {
            try {
                const res = await RestAPI.get({
                    url: `/channels/${channelId}/messages`,
                    query: before ? { limit: PAGE_SIZE, before } : { limit: PAGE_SIZE }
                });
                return res.body as RawMessage[];
            } catch (e: any) {
                if (e?.status !== 429 || attempt >= 3) throw e;
                await sleep((e.body?.retry_after ?? 5) * 1000);
            }
        }
    };

    const result = queue.then(request);
    queue = result.then(() => sleep(REQUEST_GAP), () => sleep(REQUEST_GAP));
    return result;
}

/**
 * Walks the DM backwards one day at a time. A day counts when both of you sent at least `min` messages.
 * Today never breaks the streak (it isn't over yet). As soon as a day reaches the minimum, it jumps
 * straight to the previous day instead of reading the rest of the messages.
 */
async function scan(channelId: string, otherId: string, min: number): Promise<Streak> {
    const myId = UserStore.getCurrentUser().id;
    if (histories[channelId]?.min !== min) histories[channelId] = { min, ok: [] };
    const history = histories[channelId];
    const ok = new Set(history.ok);

    const today = dayKey(Date.now());
    const streak: Streak = { day: today, min, days: 0, today: false, me: 0, them: 0 };

    let day = today;
    let counts = [0, 0];
    let before: string | undefined;
    let jumped = false;

    // Moves to the previous day, skipping days already known to count. False once the streak can't go further
    function goBack() {
        day = previousDay(day);
        counts = [0, 0];
        while (ok.has(day)) {
            streak.days++;
            day = previousDay(day);
            jumped = true;
        }
        if (jumped) before = SnowflakeUtils.fromTimestamp(dayEnd(day));
        return day !== history.broken;
    }

    // The day we're on is over without reaching the minimum
    function dayFailed() {
        jumped = false;
        if (day !== today) {
            history.broken = day;
            return false;
        }
        // Today isn't over yet, the streak can still go on from yesterday
        [streak.me, streak.them] = counts;
        return goBack();
    }

    function dayCounted() {
        jumped = false;
        streak.days++;
        if (day === today) {
            streak.today = true;
            [streak.me, streak.them] = counts;
        } else {
            ok.add(day);
        }
        const more = goBack();
        before = SnowflakeUtils.fromTimestamp(dayEnd(day));
        return more;
    }

    scan: for (let page = 0; page < MAX_PAGES; page++) {
        const messages = await fetchMessages(channelId, before);

        for (const message of messages) {
            const d = dayKey(Date.parse(message.timestamp));
            while (d < day) {
                if (!dayFailed()) break scan;
                if (jumped) continue scan;
            }
            if (d !== day || !isRealMessage(message.type)) continue;

            if (message.author.id === myId) counts[0]++;
            else if (message.author.id === otherId) counts[1]++;

            if (counts[0] >= min && counts[1] >= min) {
                if (!dayCounted()) break scan;
                // Rest of the page is still that day: skip it and ask for the previous day directly
                const oldest = messages[messages.length - 1];
                if (messages.length === PAGE_SIZE && dayKey(Date.parse(oldest.timestamp)) > day) continue scan;
            }
        }

        if (messages.length < PAGE_SIZE) {
            // Start of the chat: the day we're on is over, and so is everything before it
            if (!dayFailed()) break;
            if (!jumped) {
                dayFailed();
                break;
            }
            continue;
        }

        before = messages[messages.length - 1].id;
    }

    history.ok = [...ok].filter(d => !history.broken || d > history.broken);
    DataStore.set(DATA_KEY, histories).catch(e => logger.error("Could not save streak history", e));

    return streak;
}

function emptyStreak(min: number): Streak {
    return { day: dayKey(Date.now()), min, days: 0, today: false, me: 0, them: 0 };
}

async function refresh(channelId: string) {
    if (scanning.has(channelId)) {
        rescan.add(channelId);
        return;
    }

    const channel = ChannelStore.getChannel(channelId);
    const otherId = channel?.recipients?.[0];
    if (!channel || channel.type !== ChannelType.DM || !otherId || UserStore.getUser(otherId)?.bot) return;

    const { minMessages: min } = settings.store;

    // Nothing sent since before yesterday: no streak, no need to ask Discord
    const today = dayKey(Date.now());
    const last = channel.lastMessageId;
    if (!last || dayKey(SnowflakeUtils.extractTimestamp(last)) < previousDay(today)) {
        streaks.set(channelId, emptyStreak(min));
        emit(channelId);
        return;
    }

    scanning.add(channelId);
    try {
        await loaded;
        streaks.set(channelId, await scan(channelId, otherId, min));
    } catch (e) {
        logger.error("Could not calculate streak for", channelId, e);
        streaks.set(channelId, emptyStreak(min));
    } finally {
        scanning.delete(channelId);
    }
    emit(channelId);

    if (rescan.delete(channelId)) refresh(channelId);
}

function emit(channelId: string) {
    listeners.get(channelId)?.forEach(l => l());
}

export function getStreak(channelId: string) {
    const streak = streaks.get(channelId);
    if (!streak || streak.day !== dayKey(Date.now()) || streak.min !== settings.store.minMessages) {
        if (!scanning.has(channelId)) refresh(channelId);
    }
    return streak ?? null;
}

export function useStreak(channelId: string | undefined) {
    const [, forceUpdate] = useReducer((x: number) => x + 1, 0);

    useEffect(() => {
        if (!channelId) return;
        let set = listeners.get(channelId);
        if (!set) listeners.set(channelId, set = new Set());
        set.add(forceUpdate);
        return () => void set.delete(forceUpdate);
    }, [channelId]);

    return channelId ? getStreak(channelId) : null;
}

/** Counts a new message live, without asking Discord again */
export function onMessage(channelId: string, authorId: string) {
    const streak = streaks.get(channelId);
    if (!streak) return;

    if (scanning.has(channelId) || streak.day !== dayKey(Date.now())) {
        refresh(channelId);
        return;
    }

    if (authorId === UserStore.getCurrentUser()?.id) streak.me++;
    else streak.them++;

    if (!streak.today && streak.me >= streak.min && streak.them >= streak.min) {
        streak.today = true;
        streak.days++;
    }
    emit(channelId);
}

export function loadHistory() {
    loaded = DataStore.get<Record<string, History>>(DATA_KEY)
        .then(h => { histories = h ?? {}; })
        .catch(e => logger.error("Could not load streak history", e));
}

export function unloadHistory() {
    streaks.clear();
    rescan.clear();
}
