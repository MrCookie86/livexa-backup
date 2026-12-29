import { AppState } from "react-native";
import * as Crypto from "expo-crypto";
import { supabase } from "../supabaseClient";

export function startOnlinePresence(userId: string) {
    const sessionId = Crypto.randomUUID();
    console.log("[OnlinePresence] Engine started", AppState.currentState);
    let stopped = false;
    let running = false;
    let pending: boolean | undefined;
    let inFlight: boolean | undefined;

    const drain = async () => {
        if (running) return;
        running = true;
        try {
            while (pending !== undefined) {
                const online = pending;
                pending = undefined;
                inFlight = online;
                try {
                    const { data } = await supabase.auth.getSession();
                    if (data.session?.user.id !== userId) continue;
                    if (online && (stopped || AppState.currentState !== "active")) continue;
                    console.log("[OnlinePresence] Sending", online ? "heartbeat" : "offline");
                    const { error } = await supabase.rpc(
                        online ? "user_presence_heartbeat" : "user_presence_offline",
                        { p_session_id: sessionId }
                    );
                    if (error) console.warn("[OnlinePresence]", error.message);
                } catch (error) {
                    console.warn("[OnlinePresence]", error);
                } finally {
                    inFlight = undefined;
                }
            }
        } finally {
            running = false;
        }
    };

    const update = (online: boolean) => {
        if (online && stopped) return;
        // Keep only the latest desired state, not an unbounded heartbeat queue.
        // Retain one pending heartbeat for recovery after a slow request.
        if (!online && inFlight === false && pending === undefined) return;
        pending = online;
        void drain();
    };

    const heartbeat = () => {
        if (!stopped && AppState.currentState === "active") {
            update(true);
        }
    };

    const subscription = AppState.addEventListener(
        "change",
        state => {
            if (state === "active") {
                heartbeat();
            } else {
                update(false);
            }
        }
    );

    heartbeat();

    const timer = setInterval(heartbeat, 30000);

    return () => {
        stopped = true;
        clearInterval(timer);
        subscription.remove();
        update(false);
    };
}
