/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 ByQuique28
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { Button } from "@components/Button";
import { Heading } from "@components/Heading";
import { Paragraph } from "@components/Paragraph";
import { classNameFactory } from "@utils/css";
import type { RenderModalProps } from "@vencord/discord-types";
import { Modal, openModal, showToast, useEffect, useRef, useState } from "@webpack/common";

import { settings } from "./settings";
import { getSound, playSound, SavedSound, setSound, SoundKey, stopSound, useSounds } from "./store";

const cl = classNameFactory("vc-customsounds-");

const MAX_FILE_MB = 25;

const KEY_ICONS: Record<string, string> = { user: "👤", channel: "👥", guild: "🏠" };
const MODAL_TITLES: Record<string, string> = {
    user: "Cuando esta persona te escriba",
    channel: "Cuando alguien escriba en este grupo",
    guild: "Cuando te mencionen en este servidor (o con cada mensaje si lo tienes en «Todos los mensajes»)"
};

function preview(key: string, sound: SavedSound) {
    // ignore the length limit so you can hear the whole thing while testing
    playSound(key, sound, settings.store.volume, 0);
}

export function SoundEditor({ soundKey, title, description, label }: {
    soundKey: SoundKey;
    title: string;
    description?: string;
    /** Saved together with the sound so the settings list can show who it belongs to */
    label?: string;
}) {
    useSounds();
    const sound = getSound(soundKey);

    const fileInput = useRef<HTMLInputElement>(null);
    const [url, setUrl] = useState("");
    const [volume, setVolume] = useState(sound?.volume ?? 100);

    useEffect(() => setVolume(sound?.volume ?? 100), [sound]);

    async function onFile(file: File | undefined) {
        if (!file) return;
        if (!file.type.startsWith("audio/") && !file.type.startsWith("video/")) {
            showToast({ text: "Ese archivo no es de audio", variant: "critical" });
            return;
        }
        if (file.size > MAX_FILE_MB * 1024 * 1024) {
            showToast({ text: `El archivo pesa más de ${MAX_FILE_MB} MB, recórtalo un poco`, variant: "critical" });
            return;
        }

        await setSound(soundKey, { name: file.name, file, volume, label });
        showToast({ text: `Sonido guardado: ${file.name}`, variant: "success" });
    }

    async function onUrl() {
        const link = url.trim();
        if (!/^https?:\/\//.test(link)) {
            showToast({ text: "Pega un link que empiece por https://", variant: "critical" });
            return;
        }
        if (/cdn\.discordapp\.com|media\.discordapp\.net/.test(link)) {
            showToast({ text: "Ojo: los links de archivos de Discord caducan en ~24h. Mejor sube el archivo desde tu PC." });
        }

        await setSound(soundKey, { name: link.split("/").pop()!.split("?")[0] || link, url: link, volume, label });
        setUrl("");
        showToast({ text: "Sonido guardado", variant: "success" });
    }

    function commitVolume() {
        if (sound && sound.volume !== volume) setSound(soundKey, { ...sound, volume });
    }

    return (
        <div className={cl("editor")}>
            <div className={cl("editor-header")}>
                <Heading tag="h4">{title}</Heading>
                {description && <Paragraph className={cl("muted")}>{description}</Paragraph>}
            </div>

            {sound
                ? (
                    <div className={cl("current")}>
                        <span className={cl("name")} title={sound.name}>🎵 {sound.name}</span>
                        <Button size="small" variant="secondary" onClick={() => preview(soundKey, { ...sound, volume })}>▶ Probar</Button>
                        <Button size="small" variant="secondary" onClick={stopSound}>■ Parar</Button>
                        <Button size="small" variant="dangerSecondary" onClick={() => setSound(soundKey, null)}>Quitar</Button>
                    </div>
                )
                : <Paragraph className={cl("muted")}>Sin sonido personalizado (suena el de Discord).</Paragraph>}

            {sound && (
                <label className={cl("volume")}>
                    <span>Volumen de este sonido: {volume}%</span>
                    <input
                        type="range"
                        min={0}
                        max={100}
                        value={volume}
                        onChange={e => setVolume(Number(e.currentTarget.value))}
                        onPointerUp={commitVolume}
                        onKeyUp={commitVolume}
                    />
                </label>
            )}

            <div className={cl("row")}>
                <Button size="small" onClick={() => fileInput.current?.click()}>
                    {sound ? "Cambiar archivo…" : "Subir canción o audio…"}
                </Button>
                <input
                    ref={fileInput}
                    type="file"
                    accept="audio/*,video/mp4,video/webm"
                    style={{ display: "none" }}
                    onChange={e => {
                        onFile(e.currentTarget.files?.[0]);
                        e.currentTarget.value = "";
                    }}
                />
                <input
                    className={cl("input")}
                    placeholder="…o pega un link directo a un .mp3/.ogg"
                    value={url}
                    onChange={e => setUrl(e.currentTarget.value)}
                    onKeyDown={e => e.key === "Enter" && onUrl()}
                />
                <Button size="small" variant="secondary" disabled={!url.trim()} onClick={onUrl}>Usar link</Button>
            </div>
        </div>
    );
}

export function SettingsPanel() {
    const sounds = useSounds();
    const custom = Object.entries(sounds).filter(([key]) => /^(user|channel|guild):/.test(key));

    return (
        <div className={cl("panel")}>
            <Paragraph className={cl("muted")}>
                Los archivos se guardan en tu PC, no hace falta subirlos a ningún sitio. Consejo: en Ajustes de usuario → Notificaciones → Sonidos,
                desactiva el sonido «Mensaje» de Discord para que no suenen los dos a la vez.
            </Paragraph>

            <SoundEditor soundKey="dm" title="Mensajes directos" description="Cuando alguien te escribe por privado." />
            <SoundEditor soundKey="groupdm" title="Grupos de MD" description="Cuando alguien escribe en un grupo privado." />
            <SoundEditor soundKey="mention" title="Menciones en servidores" description="Cuando te mencionan (o a un rol tuyo, o @everyone) en un servidor." />

            <Heading tag="h3" className={cl("section")}>Sonidos por persona, grupo y servidor</Heading>
            <Paragraph className={cl("muted")}>
                Haz clic derecho sobre una persona, un grupo de la lista de MD o el icono de un servidor → «Sonido de notificación…».
                El sonido de un servidor suena cuando te mencionan allí, o con cada mensaje si en Discord tienes ese servidor en «Todos los mensajes».
            </Paragraph>

            {custom.length === 0 && <Paragraph className={cl("muted")}>Todavía no has puesto ninguno.</Paragraph>}
            {custom.map(([key, sound]) => (
                <div key={key} className={cl("current")}>
                    <span className={cl("who")}>{KEY_ICONS[key.split(":")[0]]} {sound.label ?? key}</span>
                    <span className={cl("name")} title={sound.name}>🎵 {sound.name}</span>
                    <Button size="small" variant="secondary" onClick={() => preview(key, sound)}>▶ Probar</Button>
                    <Button size="small" variant="secondary" onClick={stopSound}>■ Parar</Button>
                    <Button size="small" variant="dangerSecondary" onClick={() => setSound(key as SoundKey, null)}>Quitar</Button>
                </div>
            ))}
        </div>
    );
}

function SoundModal({ modalProps, soundKey, label }: { modalProps: RenderModalProps; soundKey: SoundKey; label: string; }) {
    return (
        <Modal
            {...modalProps}
            size="md"
            title="Sonido de notificación"
            subtitle={label}
            actions={[{ text: "Listo", variant: "primary", onClick: modalProps.onClose }]}
        >
            <SoundEditor
                soundKey={soundKey}
                label={label}
                title={MODAL_TITLES[soundKey.split(":")[0]]}
            />
        </Modal>
    );
}

export function openSoundModal(soundKey: SoundKey, label: string) {
    openModal(props => <SoundModal modalProps={props} soundKey={soundKey} label={label} />);
}
