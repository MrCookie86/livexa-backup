import "server-only";
import { getLiveKitAdminClient } from "./livekit-admin";
import { requireSuperAdmin } from "./admin-auth";

export async function getVerifiedActiveLiveRooms(): Promise<number | null> {
    try {
        const { supabase } = await requireSuperAdmin();

        const { data, error } = await supabase.rpc(
            "admin_get_active_live_hosts"
        );

        if (error || !Array.isArray(data)) {
            return null;
        }

        const client = getLiveKitAdminClient();
        const rooms = await client.listRooms();

        const verified = await Promise.all(
            rooms.map(async (room) => {
                const hosts = data.filter(
                    row => row.room_name === room.name
                );

                if (!hosts.length || !room.numParticipants) {
                    return false;
                }

                const participants = await client.listParticipants(room.name);

                return participants.some(
                    p => p.state === 2 &&
                    p.permission?.canPublish === true &&
                    hosts.some(h => h.host_id === p.identity)
                );
            })
        );

        return verified.filter(Boolean).length;

    } catch (error) {
        console.error("[Admin LIVE Counter]", error);
        return null;
    }
}
