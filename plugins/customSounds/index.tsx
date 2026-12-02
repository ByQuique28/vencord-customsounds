/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 ByQuique28
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import "./styles.css";

import { NavContextMenuPatchCallback } from "@api/ContextMenu";
import definePlugin from "@utils/types";
import type { Channel, Guild, User } from "@vencord/discord-types";
import { ChannelType } from "@vencord/discord-types/enums";
import { findByCodeLazy } from "@webpack";
import { ChannelStore, GuildMemberStore, Menu, SelectedChannelStore, UserStore } from "@webpack/common";

import { openSoundModal } from "./components";
import { settings } from "./settings";
import { getSound, loadSounds, logger, playSound, SavedSound, SoundKey, stopSound, unloadSounds } from "./store";

// Discord's own check for "should this message notify me?" (mutes, Do Not Disturb, notification settings...)
const discordShouldNotify = findByCodeLazy(".SUPPRESS_NOTIFICATIONS))return!1");

interface IncomingMessage {
    id: string;
    channel_id: string;
    author: { id: string; bot?: boolean; };
    mentions?: ({ id: string; } | string)[];
    mention_roles?: string[];
    mention_everyone?: boolean;
}

let lastSoundChannelId: string | null = null;

function isMentioned(message: IncomingMessage, myId: string, guildId: string) {
    if (message.mention_everyone) return true;
    if (message.mentions?.some(u => (typeof u === "string" ? u : u.id) === myId)) return true;

    if (message.mention_roles?.length) {
        const myRoles = GuildMemberStore.getMember(guildId, myId)?.roles;
        if (myRoles?.some(r => message.mention_roles!.includes(r))) return true;
    }

    return false;
}

function shouldDiscordNotify(message: IncomingMessage) {
    try {
        return discordShouldNotify(message, message.channel_id);
    } catch (e) {
        // Discord changed something, don't block sounds because of it
        logger.error("Discord notify check failed", e);
        return true;
    }
}

function pickSound(message: IncomingMessage, channel: Channel): [SoundKey, SavedSound] | null {
    const userKey: SoundKey = `user:${message.author.id}`;
    const userSound = getSound(userKey);
    const myId = UserStore.getCurrentUser().id;

    const candidates: SoundKey[] = [];
    switch (channel.type) {
        case ChannelType.DM:
            candidates.push(userKey, "dm");
            break;
        case ChannelType.GROUP_DM:
            candidates.push(`channel:${channel.id}`);
            if (settings.store.perUserInGroups) candidates.push(userKey);
            candidates.push("groupdm");
            break;
        default: {
            if (!channel.guild_id) return null;
            const mentioned = isMentioned(message, myId, channel.guild_id);
            if (mentioned && settings.store.perUserInServers && userSound) candidates.push(userKey);
            // Rings whenever Discord would notify: mentions, or every message if the server is set to "All messages"
            candidates.push(`guild:${channel.guild_id}`);
            if (mentioned) candidates.push("mention");
        }
    }

    for (const key of candidates) {
        const sound = getSound(key);
        if (sound) return [key, sound];
    }
    return null;
}

/** The sound this plugin will play for a message, or null if it leaves it to Discord */
function findSound(message: IncomingMessage) {
    if (!message?.author) return null;

    const me = UserStore.getCurrentUser();
    if (!me || message.author.id === me.id) return null;
    if (message.author.bot && settings.store.ignoreBots) return null;

    const channel = ChannelStore.getChannel(message.channel_id);
    if (!channel) return null;

    // You're already looking at this chat, no need to ring
    if (SelectedChannelStore.getChannelId() === channel.id) return null;

    if (!shouldDiscordNotify(message)) return null;

    const picked = pickSound(message, channel);
    return picked && { channelId: channel.id, key: picked[0], sound: picked[1] };
}

const UserContextMenuPatch: NavContextMenuPatchCallback = (children, { user }: { user?: User; }) => {
    if (!user || user.id === UserStore.getCurrentUser()?.id) return;

    const label = user.globalName || user.username;
    children.push(
        <Menu.MenuSeparator />,
        <Menu.MenuItem
            id="vc-customsounds-user"
            label={getSound(`user:${user.id}`) ? "Cambiar sonido de notificación…" : "Sonido de notificación…"}
            action={() => openSoundModal(`user:${user.id}`, label)}
        />
    );
};

const GroupDMContextMenuPatch: NavContextMenuPatchCallback = (children, { channel }: { channel?: Channel; }) => {
    if (!channel) return;

    const label = channel.name || channel.recipients
        ?.map(id => UserStore.getUser(id)?.username)
        .filter(Boolean)
        .join(", ") || "Grupo";

    children.push(
        <Menu.MenuSeparator />,
        <Menu.MenuItem
            id="vc-customsounds-group"
            label={getSound(`channel:${channel.id}`) ? "Cambiar sonido del grupo…" : "Sonido de notificación del grupo…"}
            action={() => openSoundModal(`channel:${channel.id}`, label)}
        />
    );
};

const GuildContextMenuPatch: NavContextMenuPatchCallback = (children, { guild }: { guild?: Guild; }) => {
    if (!guild) return;

    children.push(
        <Menu.MenuSeparator />,
        <Menu.MenuItem
            id="vc-customsounds-guild"
            label={getSound(`guild:${guild.id}`) ? "Cambiar sonido del servidor…" : "Sonido de notificación del servidor…"}
            action={() => openSoundModal(`guild:${guild.id}`, guild.name)}
        />
    );
};

export default definePlugin({
    name: "CustomSounds",
    description: "Pon tus propias canciones o audios como sonido de notificación: uno para MD, otro para grupos, otro para menciones y uno especial para cada persona, grupo o servidor.",
    authors: [{ name: "ByQuique28", id: 0n }],
    tags: ["Notifications", "Customisation"],
    settings,

    // Same spots the built-in OnePingPerDM plugin patches, so both can be enabled at once
    patches: [
        {
            find: '"NotificationStore"',
            replacement: [
                {
                    // Notifications set to "never": Discord only plays the sound here
                    match: /\i\.\i\.getDesktopType\(\)===\i\.\i\.NEVER\)/,
                    replace: "$&if($self.silenceDiscordSound(arguments[0]?.message))return;else "
                },
                {
                    // Sound of the desktop notification
                    match: /sound:(?=[^,]{0,250}?\i\?\i:void 0,volume:)/,
                    replace: "sound:$self.silenceDiscordSound(arguments[0]?.message)?void 0:"
                }
            ]
        }
    ],

    silenceDiscordSound(message?: IncomingMessage) {
        try {
            return !!message && settings.store.muteDiscordSound && findSound(message) !== null;
        } catch (e) {
            logger.error("Could not decide whether to silence Discord's sound", e);
            return false;
        }
    },

    contextMenus: {
        "user-context": UserContextMenuPatch,
        "gdm-context": GroupDMContextMenuPatch,
        "guild-context": GuildContextMenuPatch
    },

    flux: {
        MESSAGE_CREATE({ message, optimistic }: { message: IncomingMessage; optimistic: boolean; }) {
            if (optimistic) return;

            const found = findSound(message);
            if (!found) return;

            lastSoundChannelId = found.channelId;
            playSound(found.key, found.sound, settings.store.volume, settings.store.maxDuration, false);
        },

        CHANNEL_SELECT({ channelId }: { channelId: string | null; }) {
            if (settings.store.stopOnFocus && channelId && channelId === lastSoundChannelId) {
                stopSound();
                lastSoundChannelId = null;
            }
        }
    },

    start() {
        loadSounds().catch(e => logger.error("Could not load saved sounds", e));
    },

    stop() {
        unloadSounds();
    }
});
