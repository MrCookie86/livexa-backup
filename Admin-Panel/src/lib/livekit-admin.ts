import "server-only";
import { RoomServiceClient } from "livekit-server-sdk";

export function getLiveKitAdminClient() {
    const url = process.env.LIVEKIT_WS_URL;
    const key = process.env.LIVEKIT_API_KEY;
    const secret = process.env.LIVEKIT_API_SECRET;

    if (!url || !key || !secret) {
        throw new Error("LiveKit configuration missing");
    }

    return new RoomServiceClient(
        url.replace(/^ws:/, "http:").replace(/^wss:/, "https:"),
        key,
        secret
    );
}
