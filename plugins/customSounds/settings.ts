/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 ByQuique28
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { definePluginSettings } from "@api/Settings";
import { OptionType } from "@utils/types";

import { SettingsPanel } from "./components";

export const settings = definePluginSettings({
    sounds: {
        type: OptionType.COMPONENT,
        description: "Sonidos",
        component: SettingsPanel
    },
    volume: {
        type: OptionType.SLIDER,
        description: "Volumen general de los sonidos personalizados",
        markers: [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100],
        default: 60,
        stickToMarkers: false
    },
    maxDuration: {
        type: OptionType.NUMBER,
        description: "Cortar el sonido después de X segundos (0 = reproducir la canción entera)",
        default: 10
    },
    muteDiscordSound: {
        type: OptionType.BOOLEAN,
        description: "Quitar el sonido de Discord cuando suena uno tuyo (así no suenan los dos a la vez)",
        default: true
    },
    perUserInServers: {
        type: OptionType.BOOLEAN,
        description: "Si una persona con sonido propio te menciona en un servidor, usar su sonido en vez del de menciones",
        default: true
    },
    perUserInGroups: {
        type: OptionType.BOOLEAN,
        description: "Si una persona con sonido propio escribe en un grupo, usar su sonido en vez del de grupos",
        default: true
    },
    ignoreBots: {
        type: OptionType.BOOLEAN,
        description: "No reproducir sonidos personalizados para mensajes de bots",
        default: false
    },
    stopOnFocus: {
        type: OptionType.BOOLEAN,
        description: "Detener el sonido al abrir el chat que lo hizo sonar",
        default: true
    }
});
