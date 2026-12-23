import { AppState } from "react-native";
import * as Crypto from "expo-crypto";
import { supabase } from "../supabaseClient";

export function startOnlinePresence(userId: string) {
    const sessionId = Crypto.randomUUID();
    console.log("[OnlinePresence] Engine started", AppState.currentState);
    let stopped = false;
    let queue = Promise.resolve();

    const update = (online: boolean) => {
        queue = queue.then(async () => {
            const { data } = await supabase.auth.getSession();

            if (data.session?.user.id !== userId) return;
            if (online && stopped) return;

            console.log("[OnlinePresence] Sending", online ? "heartbeat" : "offline");
            const { error } = await supabase.rpc(
                online
                    ? "user_presence_heartbeat"
                    : "user_presence_offline",
                { p_session_id: sessionId }
            );

            if (error) {
                console.warn("[OnlinePresence]", error.message);
            }
        }).catch(error => {
            console.warn("[OnlinePresence]", error);
        });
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

