import firebase from './cloud-firebase.cjs';
import worker from './cloud-worker.mjs';
import { createClient } from '@supabase/supabase-js';
import { RoomServiceClient } from 'livekit-server-sdk';

export { LivexaPresence, LivexaLifecycle } from './cloud-worker.mjs';

export default {
    ...worker,

    async fetch(request,env,ctx) {
        if (new URL(request.url).pathname !== '/__cw08_verify')
            return worker.fetch(request,env,ctx);

        if (!env.LIVEXA_CW08_TOKEN ||
            request.headers.get('Authorization') !==
                'Bearer '+env.LIVEXA_CW08_TOKEN)
            return new Response('Not found',{status:404});

        const result = {
            supabase:false,
            livekit:false,
            durable_objects:false
        };

        try {
            const settings = await fetch(
                env.SUPABASE_URL+'/auth/v1/settings',
                {headers:{apikey:env.SUPABASE_PUBLISHABLE_KEY}}
            );

            const db = createClient(
                env.SUPABASE_URL,
                env.SUPABASE_SERVICE_ROLE_KEY,
                {auth:{persistSession:false,autoRefreshToken:false}}
            );

            const gifts = await db.from('gift_catalog')
                .select('gift_id',{head:true,count:'exact'});

            const auth = await db.auth.admin.listUsers({
                page:1,perPage:1
            });

            result.supabase = settings.ok &&
                !gifts.error && gifts.count===130 && !auth.error;

            const rooms = new RoomServiceClient(
                env.LIVEKIT_WS_URL.replace(/^wss:/,'https:'),
                env.LIVEKIT_API_KEY,
                env.LIVEKIT_API_SECRET
            );

            result.livekit = Array.isArray(await rooms.listRooms());
            result.durable_objects =
                !!env.LIVE_PRESENCE && !!env.LIVE_LIFECYCLE;

            const id = crypto.randomUUID();
            const presence = env.LIVE_PRESENCE.get(
                env.LIVE_PRESENCE.idFromName('cw09-test-'+id));
            const lifecycle = env.LIVE_LIFECYCLE.get(
                env.LIVE_LIFECYCLE.idFromName('cw09-test-'+id));

            result.presence_rpc = await presence.reservePublisher(id) === true;
            result.lifecycle_safety = await lifecycle.ensure('live') === false;

            const messaging = firebase.createCloudMessaging(
        env.LIVEXA_FIREBASE_SERVICE_ACCOUNT
    );
    result.firebase_oauth = !!(await messaging.getAccessToken());
} catch {}

        return Response.json({
            ...result,
            status:Object.values(result).every(Boolean)
                ? 'PASSED':'FAILED'
        });
    }
};


