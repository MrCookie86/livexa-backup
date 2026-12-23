"use strict";

const {
    randomBytes,
    createHash
} = require("node:crypto");

const UUID_PATTERN =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function createPushDeviceVerification(
    supabaseAdmin,
    messaging
) {
    if (!supabaseAdmin ||
        typeof supabaseAdmin.rpc !== "function") {
        throw new Error("Supabase admin client required");
    }

    if (!messaging ||
        typeof messaging.send !== "function") {
        throw new Error("Firebase messaging required");
    }

    async function requestChallenge({
        userId,
        sessionId,
        installationId,
        installationSecretHash,
        requestId,
        token
    }) {

        if (!UUID_PATTERN.test(userId || "") ||
            !UUID_PATTERN.test(sessionId || "") ||
            !UUID_PATTERN.test(installationId || "") ||
            typeof installationSecretHash !== "string" ||
            !/^[0-9a-f]{64}$/.test(installationSecretHash) ||
            !UUID_PATTERN.test(requestId || "") ||
            typeof token !== "string" ||
            token.length < 20 ||
            token.length > 4096 ||
            /\s/.test(token)) {

            throw new Error("Invalid verification request");
        }

        const secret = randomBytes(32).toString("hex");

        const challengeHash = createHash("sha256")
            .update(secret, "utf8")
            .digest("hex");

        const {
            data: challengeId,
            error
        } = await supabaseAdmin.rpc(
            "livexa_create_push_challenge",
            {
                p_user_id: userId,
                p_session_id: sessionId,
                p_installation_id: installationId,
                p_token: token,
                p_challenge_hash: challengeHash,
                p_installation_secret_hash: installationSecretHash
            }
        );

        if (error || !challengeId) {
            console.warn("[LIVEXA_PUSH] Challenge RPC failed", {
                code: /^[A-Z0-9]{5}$/.test(String(error?.code || ""))
                    ? error.code
                    : "UNKNOWN",
                hasChallenge: Boolean(challengeId)
            });
            throw new Error(
                "Device verification request rejected"
            );
        }

        try {

            await messaging.send({
                token,

                data: {
                    type: "livexa_device_verification",
                    challengeId: String(challengeId),
                    installationId,
                    requestId,
                    recipientId: userId,
                    sessionId,
                    secret
                },

                android: {
                    priority: "normal",
                    ttl: 120000
                }
            });

        } catch (firebaseError) {
            const code = String(firebaseError?.code || "");

            console.warn("[LIVEXA_PUSH] Firebase delivery failed", {
                code: /^(messaging|app|auth)\/[a-z0-9-]+$/.test(code)
                    ? code
                    : "UNKNOWN"
            });

            await supabaseAdmin
                .from("livexa_push_device_challenges")
                .update({
                    consumed_at: new Date().toISOString()
                })
                .eq("id", challengeId)
                .is("consumed_at", null);

            throw new Error(
                "Device verification delivery failed"
            );
        }

        return {
            accepted: true,
            requestId,
            challengeId: String(challengeId),
            expiresInSeconds: 120
        };
    }

    async function cleanupExpiredChallenges() {

        const { data, error } = await supabaseAdmin.rpc(
            "livexa_cleanup_push_challenges"
        );

        if (error) {
            throw new Error(
                "Challenge cleanup failed"
            );
        }

        return data;
    }

    return {
        requestChallenge,
        cleanupExpiredChallenges
    };
}

module.exports = {
    createPushDeviceVerification
};