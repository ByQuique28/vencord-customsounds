/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 ByQuique28
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import * as DataStore from "@api/DataStore";
import { Logger } from "@utils/Logger";
import { useEffect, useState } from "@webpack/common";

export const logger = new Logger("CustomSounds");

/**
 * Keys:
 *  "dm"            -> any direct message
 *  "groupdm"       -> any group DM message
 *  "mention"       -> mention in a server
 *  "user:<id>"     -> messages from a specific person
 *  "channel:<id>"  -> a specific group DM
 *  "guild:<id>"    -> a specific server
 */
export type SoundKey = "dm" | "groupdm" | "mention" | `user:${string}` | `channel:${string}` | `guild:${string}`;

export interface SavedSound {
    /** File name or URL shown in the UI */
    name: string;
    /** Who or what this sound is for, only used for user/channel sounds */
    label?: string;
    /** Audio uploaded from the computer */
    file?: Blob;
    /** Direct link to an audio file */
    url?: string;
    /** 0 - 100, multiplied by the global volume */
    volume: number;
}

const DATA_KEY = "CustomSounds_sounds";

let sounds: Record<string, SavedSound> = {};
const objectUrls = new Map<string, string>();
const listeners = new Set<() => void>();

function emitChange() {
    listeners.forEach(l => l());
}

function revokeUrl(key: string) {
    const url = objectUrls.get(key);
    if (url) URL.revokeObjectURL(url);
    objectUrls.delete(key);
}

export async function loadSounds() {
    sounds = await DataStore.get(DATA_KEY) ?? {};
    emitChange();
}

export function unloadSounds() {
    for (const key of objectUrls.keys()) revokeUrl(key);
    stopSound();
}

export function getSound(key: SoundKey): SavedSound | undefined {
    return sounds[key];
}

export function getAllSounds() {
    return sounds;
}

export async function setSound(key: SoundKey, sound: SavedSound | null) {
    revokeUrl(key);
    sounds = { ...sounds };
    if (sound) sounds[key] = sound;
    else delete sounds[key];

    emitChange();
    await DataStore.set(DATA_KEY, sounds);
}

export function useSounds() {
    const [, setTick] = useState(0);
    useEffect(() => {
        const listener = () => setTick(t => t + 1);
        listeners.add(listener);
        return () => void listeners.delete(listener);
    }, []);
    return sounds;
}

function getSource(key: string, sound: SavedSound) {
    if (sound.url) return sound.url;
    if (!sound.file) return null;

    let url = objectUrls.get(key);
    if (!url) {
        url = URL.createObjectURL(sound.file);
        objectUrls.set(key, url);
    }
    return url;
}

let currentAudio: HTMLAudioElement | null = null;
let currentKey: string | null = null;
let stopTimer: ReturnType<typeof setTimeout> | undefined;

export function stopSound() {
    clearTimeout(stopTimer);
    if (currentAudio) {
        currentAudio.pause();
        currentAudio.src = "";
        currentAudio = null;
    }
    currentKey = null;
}

/**
 * @param key Key used to cache the object url. Pass a unique throwaway key for unsaved previews.
 * @param globalVolume 0 - 100
 * @param maxSeconds Stops the sound after this many seconds. 0 plays it to the end.
 */
export function playSound(key: string, sound: SavedSound, globalVolume: number, maxSeconds: number, restartIfPlaying = true) {
    // Several messages in a row would otherwise restart the song over and over
    if (!restartIfPlaying && currentAudio && currentKey === key) return;

    const src = getSource(key, sound);
    if (!src) return;

    stopSound();

    const audio = new Audio(src);
    audio.volume = Math.min(1, Math.max(0, (globalVolume / 100) * (sound.volume / 100)));
    audio.addEventListener("ended", () => {
        if (currentAudio !== audio) return;
        currentAudio = null;
        currentKey = null;
    });
    audio.play().catch(e => logger.error("Could not play sound", sound.name, e));
    currentAudio = audio;
    currentKey = key;

    if (maxSeconds > 0) stopTimer = setTimeout(stopSound, maxSeconds * 1000);
}

export function isPlaying() {
    return currentAudio != null;
}
