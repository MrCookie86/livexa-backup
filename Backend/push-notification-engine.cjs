"use strict";

const {
    initializeApp,
    applicationDefault,
    getApps
} = require("firebase-admin/app");

const {
    getMessaging
} = require("firebase-admin/messaging");

const {
    createPushLiveVerification
} = require("./push-live-verification.cjs");

function createPushEngine(
    supabaseAdmin,
    livekitRoomService,
    options = {}
) {
    if (!supabaseAdmin) {
        throw new Error("Supabase Admin client required");
    }

    // D4: Cloud caller supplies a verified messaging client. Node ADC remains unchanged.
    const messaging = options.messaging || (() => {
        const appName = "livexa-push";
        const app = getApps().find(a => a.name === appName)
            || initializeApp({
                credential: applicationDefault(),
                projectId: "livexa"
            }, appName);
        return getMessaging(app);
    })();

    const { verifyLiveEvent } =
        createPushLiveVerification(
            supabaseAdmin,
            livekitRoomService
        );

    let running = false;

    // LIVEXA_PUSH_RETRY_SECURITY_V1
    const permanentFirebaseErrors = new Set([
        "messaging/invalid-argument",
        "messaging/invalid-recipient",
        "messaging/invalid-payload",
        "messaging/invalid-data-payload-key",
        "messaging/payload-size-limit-exceeded",
        "messaging/invalid-options",
        "messaging/mismatched-credential",
        "messaging/authentication-error",
        "messaging/third-party-auth-error",
        "app/invalid-credential"
    ]);

    async function rpc(name, args) {
        const { data, error } = await supabaseAdmin.rpc(
            name, args
        );

        if (error) {
            throw new Error("Database operation failed: " + name);
        }

        return data;
    }

    async function finish(job, result, error = null) {
        const completed = await rpc(
            "livexa_finish_push_job",
            {
                p_job_id: job.id,
                p_claim_id: job.claim_id,
                p_result: result,
                p_error: error
            }
        );

        if (completed !== true) {
            throw new Error("Push job claim expired");
        }
    }

    async function saveDelivery(job, device, status, extra = {}) {

        const saved = await rpc(
            "livexa_save_push_delivery_v2",
            {
                p_job_id: job.id,
                p_claim_id: job.claim_id,
                p_binding_version: device.binding_version,
                p_installation_id: device.installation_id,
                p_session_id: device.session_id,
                p_status: status,
                p_attempts: extra.attempts,
                p_firebase_message_id:
                    extra.firebase_message_id || null,
                p_error: extra.last_error || null
            }
        );

        if (saved !== true) {
            throw new Error("Delivery ledger claim rejected");
        }
    }

    async function processJob(job) {

        if (job.event_type === "following_live") {

            const liveResult = await verifyLiveEvent(job);

            if (liveResult === "retry") {
                await finish(
                    job,
                    "retry",
                    "LIVE presence verification pending"
                );
                return;
            }

            if (liveResult !== "eligible") {
                await finish(
                    job,
                    "skipped",
                    "LIVE session unavailable or expired"
                );
                return;
            }
        }
        const devices = await rpc(
            "livexa_get_push_job_devices_v2",
            {
                p_job_id: job.id,
                p_claim_id: job.claim_id
            }
        );

        if (!devices?.length) {
            await finish(job, "skipped", "No eligible devices");
            return;
        }

        // PUSHIMG01: optional image for the verified DM sender or existing LIVE host.
        // Do not load private media, message attachments, or caller-provided URLs.
        let liveHostName = null;
        let notificationAvatar = null;
        const isLivePush = job.event_type === "following_live";
        const isDMPush = job.event_type === "direct_message";

        if (isLivePush || isDMPush) {
            let profile = null;
            try {
                let profileQuery = supabaseAdmin
                    .from("profiles")
                    .select(isDMPush ? "id,avatar_url" : "id,display_name,username,avatar_url")
                    .eq("id", job.sender_id);

                // Optional DM photo lookup must remain bounded on a weak link.
                if (isDMPush) {
                    profileQuery = profileQuery.abortSignal(AbortSignal.timeout(1500));
                }
                const result = await profileQuery.maybeSingle();

                if (result.error) {
                    throw new Error("Push profile lookup failed");
                }
                profile = result.data;
            } catch (error) {
                // Preserve LIVE job retry behavior; DM image is optional and
                // must not block normal text delivery if lookup fails.
                if (isLivePush) throw error;
            }

            if (profile?.id === job.sender_id) {
                try {
                    const avatar = new URL(
                        String(profile.avatar_url || "").trim()
                    );
                    const storage = new URL(supabaseAdmin.supabaseUrl);
                    const publicPrefix = "/storage/v1/object/public/Live%20Social/";
                    const trustedOrigin = avatar.origin === storage.origin;

                    // Current PROFILE_AVATAR_UPLOAD_V2 uses
                    // <sender UUID>/avatars/<filename>.<image extension>.
                    // Keep old LIVE avatar compatibility; DM only accepts the
                    // sender's own public avatar directory, never another object.
                    const dmPrefix = publicPrefix + job.sender_id + "/avatars/";
                    const ownDMAvatar =
                        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(job.sender_id) &&
                        avatar.pathname.startsWith(dmPrefix) &&
                        /^[A-Za-z0-9_-][A-Za-z0-9_.-]{0,120}\.(?:jpe?g|png|webp)$/i
                            .test(avatar.pathname.slice(dmPrefix.length));

                    if (
                        avatar.pathname.startsWith(publicPrefix) &&
                        (!isDMPush || ownDMAvatar) &&
                        !avatar.username &&
                        !avatar.password &&
                        !avatar.search &&
                        !avatar.hash &&
                        avatar.href.length <= 1500 &&
                        avatar.protocol === "https:" &&
                        trustedOrigin
                    ) {
                        notificationAvatar = avatar.href;
                    }
                } catch {
                    // Missing, unsupported or untrusted photo: text-only fallback.
                }

                if (isLivePush) {
                    const name =
                        String(profile.display_name || "").trim() ||
                        String(profile.username || "").trim();

                    liveHostName = Array.from(
                        name.replace(/[\u0000-\u001F\u007F\u202A-\u202E\u2066-\u2069]/g, "")
                    ).slice(0, 60).join("").trim() || null;
                }
            }
        }

        let sent = 0;
        let retry = false;

        for (const device of devices) {
            const { data: previous, error } = await supabaseAdmin
                .from("livexa_push_device_deliveries_v2")
                .select("status,attempts")
                .eq("job_id", job.id)
                .eq("binding_version", device.binding_version)
                .maybeSingle();

            if (error) {
                throw new Error("Delivery ledger lookup failed");
            }

            if (previous?.status === "sent") {
                sent++;
                continue;
            }

            if (["invalid", "failed", "skipped"]
                .includes(previous?.status)) {
                continue;
            }

            if (job.event_type === "following_live") {

                const latestLiveResult =
                    await verifyLiveEvent(job);

                if (latestLiveResult === "retry") {
                    retry = true;
                    break;
                }

                if (latestLiveResult !== "eligible") {
                    break;
                }
            }

            const currentDevices = await rpc(
                "livexa_get_push_job_devices_v2",
                {
                    p_job_id: job.id,
                    p_claim_id: job.claim_id
                }
            );

            const eligible = currentDevices?.some(d =>
                d.token === device.token &&
                d.binding_version === device.binding_version &&
                d.installation_id === device.installation_id &&
                d.session_id === device.session_id
            );

            if (!eligible) {
                continue;
            }

            if ((previous?.attempts || 0) >= 5) {

                await saveDelivery(job, device, "failed", {
                    attempts: 5,
                    last_error: "Device retry limit reached"
                });

                continue;
            }

            const attempts = (previous?.attempts || 0) + 1;

            let firebaseId;

            {
                const eventConfig = {
                    direct_message: {
                        body: "You have a new message",
                        channel: "livexa-messages",
                        ttl: 3600000
                    },
                    follow: {
                        body: "You have a new follower",
                        channel: "livexa-social",
                        ttl: 3600000
                    },
                    post_like: {
                        body: "Someone liked your video",
                        channel: "livexa-social",
                        ttl: 3600000
                    },
                    post_comment: {
                        body: "Someone commented on your video",
                        channel: "livexa-social",
                        ttl: 3600000
                    },
                    story_reaction: {
                        body: "Someone reacted to your story",
                        channel: "livexa-stories",
                        ttl: 1800000
                    },
                    following_live: {
                        body: liveHostName
                            ? liveHostName + " is LIVE now! Tap to watch."
                            : "A host you follow is LIVE",
                        channel: "livexa-live",
                        ttl: 600000
                    },
                    following_post: {
                        body: "Someone you follow posted a video",
                        channel: "livexa-posts",
                        ttl: 3600000
                    }
                };

                const config = eventConfig[job.event_type];

                if (!config) {
                    await saveDelivery(job, device, "skipped", {
                        attempts,
                        last_error: "Unsupported event"
                    });
                    continue;
                }

                const expiresAt =
                    new Date(job.created_at).getTime() + config.ttl;

                const remainingTTL = expiresAt - Date.now();

                if (!Number.isFinite(remainingTTL) ||
                    remainingTTL <= 0) {
                    await saveDelivery(job, device, "skipped", {
                        attempts,
                        last_error: "Notification expired"
                    });
                    continue;
                }

                const payload = {
                    type: String(job.event_type),
                    eventId: String(job.id),
                    entityId: String(job.entity_id || ""),
                    actorId: String(job.sender_id),
                    recipientId: String(job.recipient_id),
                    sessionId: String(device.session_id),
                    installationId: String(device.installation_id),
                    bindingVersion: String(device.binding_version)
                };

                if (job.message_id) {
                    payload.messageId = String(job.message_id);
                }

                if (job.conversation_id) {
                    payload.conversationId =
                        String(job.conversation_id);
                }

                if (job.notification_id) {
                    payload.notificationId =
                        String(job.notification_id);
                }

                try {
                    firebaseId = await messaging.send({
                    token: device.token,

                    notification: {
                        title: "LIVEXA",
                        body: config.body
                    },

                    data: payload,

                    android: {
                        priority:
                            job.event_type === "direct_message" ||
                            job.event_type === "following_live"
                                ? "high"
                                : "normal",

                        ttl: Math.floor(remainingTTL),

                        notification: {
                            channelId: config.channel,
                            sound: "default",
                            tag: "livexa-" + job.id,
                            visibility: "private",
                            ...(notificationAvatar
                                ? { imageUrl: notificationAvatar }
                                : {})
                        }
                    }
                });

            } catch (error) {
                const code = String(
                    error?.code || "messaging/unknown-error"
                );

                const invalid =
                    code === "messaging/registration-token-not-registered" ||
                    code === "messaging/invalid-registration-token";

                if (invalid) {
                    await rpc(
                        "livexa_disable_invalid_push_device_v2",
                        {
                            p_token: device.token,
                            p_user_id: job.recipient_id,
                            p_binding_version: device.binding_version
                        }
                    );

                    await saveDelivery(job, device, "invalid", {
                        attempts,
                        last_error: code
                    });

                } else {
                    const permanent =
                        permanentFirebaseErrors.has(code);

                    const exhausted =
                        permanent || attempts >= 5;

                    if (!exhausted) {
                        retry = true;
                    }

                    await saveDelivery(
                        job,
                        device,
                        exhausted ? "failed" : "pending",
                        {
                            attempts,
                            last_error: code
                        }
                    );
                }

                continue;
            }

            }

            await saveDelivery(job, device, "sent", {
                attempts,
                firebase_message_id: firebaseId,
                last_error: null
            });

            sent++;
        }

        if (retry) {
            await finish(job, "retry", "Device delivery retry");
        } else if (sent > 0) {
            await finish(job, "sent");
        } else {
            await finish(job, "skipped", "No successful devices");
        }
    }

    async function runOnce() {
        if (running) return {busy:false};

        running = true;

        try {
            const jobs = await rpc(
                "livexa_claim_push_jobs",
                { p_limit: 1 }
            );

            for (const job of jobs || []) {
                try {
                    await processJob(job);
                } catch {
                    console.error("[LIVEXA Push] Job processing failed");

                    try {
                        await finish(
                            job,
                            "retry",
                            "Job processing interrupted"
                        );
                    } catch {
                        console.error("[LIVEXA Push] Lease recovery required");
                    }
                }
            }

            return {busy: Boolean(jobs?.length)};
        } finally {
            running = false;
        }
    }

    return { runOnce };
}

module.exports = { createPushEngine };