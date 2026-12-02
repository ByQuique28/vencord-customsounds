/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 ByQuique28
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { definePluginSettings } from "@api/Settings";
import { OptionType } from "@utils/types";

import { Legend } from "./components";

export const settings = definePluginSettings({
    legend: {
        type: OptionType.COMPONENT,
        description: "Colores de la llama",
        component: Legend
    },
    minMessages: {
        type: OptionType.NUMBER,
        description: "Mensajes que tiene que mandar CADA UNO en un día para que ese día cuente",
        default: 5,
        isValid: (v: number) => v >= 1 || "Tiene que ser al menos 1"
    },
    showPending: {
        type: OptionType.BOOLEAN,
        description: "Mostrar la llama apagada si hoy todavía no habéis llegado al mínimo (para que no se te olvide)",
        default: true
    },
    showInMessages: {
        type: OptionType.BOOLEAN,
        description: "Mostrar la racha al lado de su nombre en los mensajes (MD y servidores)",
        default: true,
        restartNeeded: true
    },
    showInDmList: {
        type: OptionType.BOOLEAN,
        description: "Mostrar la racha en la lista de mensajes directos",
        default: true,
        restartNeeded: true
    }
});
