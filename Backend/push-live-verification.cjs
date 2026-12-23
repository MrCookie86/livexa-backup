"use strict";

// LIVEXA_PUSH_LIVE_IDENTITY_COMPATIBILITY_V1
const {
    matchesLiveAccount
} = require("./livexa-live-identity.cjs");

function createPushLiveVerification(
    supabaseAdmin,
    livekitRoomService
) {

    if (
        !supabaseAdmin ||
        typeof livekitRoomService?.listParticipants !== "function"
    ) {
        throw new Error("LIVE verification dependencies required");
    }

    async function verifyLiveEvent(job) {

        if (job.event_type !== "following_live") {
            return "eligible";
        }

        const createdAt =
            new Date(job.created_at).getTime();

        if (
            !Number.isFinite(createdAt) ||
            Date.now() - createdAt >= 600000
        ) {
            return "expired";
        }

        const { data: room, error } = await supabaseAdmin
            .from("live_rooms")
            .select("id,room_name,host_id,status,ended_at")
            .eq("id", job.entity_id)
            .eq("host_id", job.sender_id)
            .maybeSingle();

        if (error) {
            return "retry";
        }

        if (
            !room ||
            room.status !== "active" ||
            room.ended_at !== null ||
            !room.room_name
        ) {
            return "inactive";
        }

        try {

            const participants =
                await livekitRoomService.listParticipants(
                    room.room_name
                );

            const hostConnected = participants.some(
                participant =>
                    matchesLiveAccount(participant.identity, room.host_id) &&
                    participant.permission?.canPublish === true
            );

            if (hostConnected) {
                return "eligible";
            }

            const sharedResult = await verifySharedRoom(room.host_id);

            if (sharedResult === "eligible") {
                return "eligible";
            }

            return await verifyPKRoom(room);

        } catch {

            const sharedResult = await verifySharedRoom(room.host_id);

            if (sharedResult === "eligible") {
                return "eligible";
            }

            return await verifyPKRoom(room);
        }
    }

    async function verifySharedRoom(hostId) {

        try {

            const { data: invites, error } = await supabaseAdmin
                .from("live_invites")
                .select("room_name,inviter_id")
                .eq("invitee_id", hostId)
                .eq("invite_type", "cohost")
                .eq("status", "accepted")
                .is("cohost_ended_at", null)
                .limit(10);

            if (error) return "retry";

            for (const invite of invites || []) {

                const {
                    data: sharedRooms,
                    error: roomError
                } = await supabaseAdmin
                    .from("live_rooms")
                    .select("id")
                    .eq("room_name", invite.room_name)
                    .eq("host_id", invite.inviter_id)
                    .eq("status", "active")
                    .is("ended_at", null)
                    .limit(1);

                if (roomError) return "retry";

                if (!sharedRooms?.length) continue;

                try {

                    const participants =
                        await livekitRoomService.listParticipants(
                            invite.room_name
                        );

                    const sharedHost = participants.some(
                        participant =>
                            matchesLiveAccount(participant.identity, hostId) &&
                            participant.permission?.canPublish === true
                    );

                    const primaryHost = participants.some(
                        participant =>
                            matchesLiveAccount(participant.identity, invite.inviter_id) &&
                            participant.permission?.canPublish === true
                    );

                    if (sharedHost && primaryHost) {
                        return "eligible";
                    }

                } catch {
                    continue;
                }
            }

            return "retry";

        } catch {

            return "retry";
        }
    }

    async function verifyPKRoom(originRoom) {

        try {

            const { data: matches, error } = await supabaseAdmin
                .from("pk_matches")
                .select("room_id,host_id,opponent_id,opponent_live_room_id")
                .eq("opponent_id", originRoom.host_id)
                .eq("opponent_live_room_id", originRoom.id)
                .eq("status", "active")
                .limit(10);

            if (error) return "retry";

            for (const match of matches || []) {

                const { data: streamRoom, error: roomError } =
                    await supabaseAdmin
                        .from("live_rooms")
                        .select("id,room_name,host_id")
                        .eq("id", match.room_id)
                        .eq("host_id", match.host_id)
                        .eq("status", "active")
                        .is("ended_at", null)
                        .maybeSingle();

                if (roomError) return "retry";

                if (!streamRoom) continue;

                const { data: invites, error: inviteError } =
                    await supabaseAdmin
                        .from("live_invites")
                        .select("room_name")
                        .eq("room_name", streamRoom.room_name)
                        .eq("inviter_id", match.host_id)
                        .eq("invitee_id", match.opponent_id)
                        .eq("invite_type", "cohost")
                        .eq("status", "accepted")
                        .is("cohost_ended_at", null)
                        .limit(1);

                if (inviteError) return "retry";

                if (!invites?.length) continue;

                try {

                    const participants =
                        await livekitRoomService.listParticipants(
                            streamRoom.room_name
                        );

                    const hostConnected = participants.some(
                        p =>
                            matchesLiveAccount(p.identity, match.host_id) &&
                            p.permission?.canPublish === true
                    );

                    const opponentConnected = participants.some(
                        p =>
                            matchesLiveAccount(p.identity, match.opponent_id) &&
                            p.permission?.canPublish === true
                    );

                    if (hostConnected && opponentConnected) {
                        return "eligible";
                    }

                } catch {
                    continue;
                }
            }

            return "retry";

        } catch {

            return "retry";
        }
    }

    return { verifyLiveEvent };
}

module.exports = { createPushLiveVerification };