/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 ByQuique28
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import "./styles.css";

import { addMemberListDecorator, removeMemberListDecorator } from "@api/MemberListDecorators";
import { addMessageDecoration, removeMessageDecoration } from "@api/MessageDecorations";
import definePlugin from "@utils/types";
import type { User } from "@vencord/discord-types";
import { ChannelType } from "@vencord/discord-types/enums";
import { ChannelStore, UserStore } from "@webpack/common";

import { StreakFlame } from "./components";
import { settings } from "./settings";
import { isRealMessage, loadHistory, onMessage, unloadHistory } from "./streaks";

const displayName = (user: User) => user.globalName || user.username;

/** Streak next to someone's name anywhere: it's always the streak of your DM with them */
function UserStreak({ user }: { user?: User; }) {
    if (!user || user.bot || user.id === UserStore.getCurrentUser()?.id) return null;
    return <StreakFlame channelId={ChannelStore.getDMFromUserId(user.id)} name={displayName(user)} />;
}

export default definePlugin({
    name: "Rachas",
    description: "Rachas como en TikTok: si los dos os mandáis al menos 5 mensajes al día por MD, aparece un 🔥 con los días seguidos al lado de su nombre. La llama cambia de color a los 7, 30, 100, 200 y 365 días.",
    authors: [{ name: "ByQuique28", id: 0n }],
    tags: ["Friends", "Fun", "Appearance"],
    dependencies: ["MessageDecorationsAPI", "MemberListDecoratorsAPI"],
    settings,

    flux: {
        MESSAGE_CREATE({ message, optimistic }: { message: { channel_id: string; type: number; author?: { id: string; }; }; optimistic: boolean; }) {
            if (optimistic || !message?.author || !isRealMessage(message.type)) return;
            if (ChannelStore.getChannel(message.channel_id)?.type !== ChannelType.DM) return;
            onMessage(message.channel_id, message.author.id);
        }
    },

    start() {
        loadHistory();

        if (settings.store.showInMessages) {
            addMessageDecoration("Rachas", ({ message }) => <UserStreak user={message?.author} />);
        }
        if (settings.store.showInDmList) {
            addMemberListDecorator("Rachas", ({ user, channel }) => {
                if (!user || channel?.type !== ChannelType.DM) return null;
                return <StreakFlame channelId={channel.id} name={displayName(user)} />;
            }, "dms");
        }
    },

    stop() {
        removeMessageDecoration("Rachas");
        removeMemberListDecorator("Rachas");
        unloadHistory();
    }
});
