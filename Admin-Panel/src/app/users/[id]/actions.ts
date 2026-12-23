"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getLiveKitAdminClient } from "../../../lib/livekit-admin";
import { requireSuperAdmin } from "../../../lib/admin-auth";

export async function updateUserBan(formData: FormData) {
    const { supabase } = await requireSuperAdmin();

    const userId = String(formData.get("userId") ?? "");
    const action = String(formData.get("action") ?? "");
    const reason = String(formData.get("reason") ?? "").trim();

    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userId)) {
        throw new Error("Invalid User ID");
    }

    const path = `/users/${userId}`;

    if (!["ban", "unban"].includes(action)) {
        redirect(`${path}?result=invalid_action`);
    }

    if (reason.length < 5 || reason.length > 500) {
        redirect(`${path}?result=invalid_reason`);
    }

    const { error } = await supabase.rpc("admin_set_user_ban", {
        p_user_id: userId,
        p_banned: action === "ban",
        p_reason: reason
    });

    if (error) {
        redirect(`${path}?result=failed`);
    }

    // ADMIN_BAN_LIVE_DISCONNECT_V1
    if (action === "ban") {
        try {
            const livekit = getLiveKitAdminClient();
            const rooms = await livekit.listRooms();

            const results = await Promise.allSettled(
                rooms.map(async (room) => {
                    const participants =
                        await livekit.listParticipants(room.name);

                    if (participants.some(p => p.identity === userId)) {
                        await livekit.removeParticipant(
                            room.name,
                            userId
                        );
                    }
                })
            );

            if (results.some(r => r.status === "rejected")) {
                throw new Error("Incomplete LIVE disconnection");
            }
        } catch (error) {
            console.error("[AdminBan] LIVE disconnection failed", error);

            revalidatePath("/users");
            revalidatePath(path);

            redirect(`${path}?result=banned_disconnect_failed`);
        }
    }

    revalidatePath("/users");
    revalidatePath(path);

    redirect(`${path}?result=${action === "ban" ? "banned" : "unbanned"}`);
}
