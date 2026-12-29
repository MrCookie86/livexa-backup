import { supabase } from '../supabaseClient';
import { LiveTokenError, retryableHttp, retryableAuthError } from './LivexaLiveRecoveryPolicy';

const TOKEN_API_URL = (process.env.EXPO_PUBLIC_LIVEXA_TOKEN_API_URL || '').replace(/\/+$/, '');

export type LiveKitConnection = {
  token: string;
  wsUrl: string;
  role: 'host' | 'viewer' | 'guest';
  roomName: string;
  originRoomName?: string;
  originHostId?: string;
  matchId?: string | null;
};

export type LiveViewerRequest = {
  hostId: string;
  streamHint?: string;
};

export async function getLiveKitConnection(
  roomName: string,
  viewer?: LiveViewerRequest,
  signal?: AbortSignal
): Promise<LiveKitConnection> {
  const assertActive = () => { if (signal?.aborted) throw new Error('LIVE request cancelled'); };
  assertActive();
  const { data, error } = await supabase.auth.getSession();
  assertActive();

  if (retryableAuthError(error)) throw new LiveTokenError('LIVE authorization temporarily unavailable', true);
  if (error || !data.session?.access_token) {
    throw new Error('Please sign in again.');
  }

  const uid = data.session.user.id;
  const body = JSON.stringify({ roomName, ...(viewer ? { purpose: "viewer", streamHint: viewer.streamHint } : {}) });
  const request = async (accessToken: string) => {
    assertActive();
    const controller = new AbortController();
    const cancel = () => controller.abort();
    signal?.addEventListener('abort', cancel);
    if (signal?.aborted) controller.abort();
    const timer = setTimeout(() => controller.abort(), 20000);
    try {
      const response = await fetch(`${TOKEN_API_URL}/api/livekit/token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
        body,
        signal: controller.signal,
      });
      const result = await response.json().catch(() => null);
      assertActive();
      return { response, result };
    } finally {
      signal?.removeEventListener('abort', cancel);
      clearTimeout(timer);
    }
  };
  let { response, result } = await request(data.session.access_token);
  if (response.status === 401) {
    assertActive();
    const current = await supabase.auth.getSession();
    assertActive();
    if (retryableAuthError(current.error)) throw new LiveTokenError('LIVE authorization temporarily unavailable', true);
    if (current.error || current.data.session?.user.id !== uid) throw new Error('LIVE account changed');
    const refreshed = await supabase.auth.refreshSession();
    assertActive();
    if (retryableAuthError(refreshed.error)) {
      throw new LiveTokenError('LIVE authorization temporarily unavailable', true);
    }
    if (refreshed.error || refreshed.data.session?.user.id !== uid || !refreshed.data.session.access_token) {
      throw new Error('Please sign in again.');
    }
    ({ response, result } = await request(refreshed.data.session.access_token));
  }
  const latest = await supabase.auth.getSession();
  assertActive();
  if (retryableAuthError(latest.error)) throw new LiveTokenError('LIVE authorization temporarily unavailable', true);
  if (latest.error || latest.data.session?.user.id !== uid) throw new Error('LIVE account changed');

  if (!response.ok) {
    throw new LiveTokenError(typeof result?.error === 'string' ? result.error : 'Unable to join LIVE room', retryableHttp(response.status));
  }

  if (!result?.token || !result?.wsUrl) {
    throw new LiveTokenError('Invalid LiveKit token response', false);
  }

  if (viewer && (
    result.role !== 'viewer' ||
    result.originRoomName !== roomName ||
    result.originHostId !== viewer.hostId ||
    typeof result.roomName !== 'string' ||
    (result.matchId !== null && typeof result.matchId !== 'string')
  )) {
    throw new LiveTokenError('LIVE viewer route verification failed', false);
  }

  return {
    token: result.token,
    wsUrl: result.wsUrl,
    role: result.role,
    roomName: result.roomName,
    ...(viewer ? {
      originRoomName: result.originRoomName,
      originHostId: result.originHostId,
      matchId: result.matchId,
    } : {}),
  };
}

// LIVE_CONNECTED_HOST_IDS_V1
// Only IDs verified by the authenticated LiveKit backend.
export type ConnectedLiveHostIds = Set<string> & {
  rooms: ReadonlyMap<string, {roomId: string; roomName: string; hostId: string}>;
};
export async function getConnectedLiveHostIds(): Promise<ConnectedLiveHostIds> {
  const { data, error } = await supabase.auth.getSession();

  if (error || !data.session?.access_token) {
    throw new Error('Please sign in again.');
  }

  const response = await fetch(
    `${TOKEN_API_URL}/api/livekit/active-hosts`,
    {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${data.session.access_token}`,
      },
    }
  );

  if (!response.ok) {
    throw new Error('Unable to verify connected LIVE hosts.');
  }

  const result = await response.json();

  if (
    !Array.isArray(result?.hostIds) ||
    !result.hostIds.every((id: unknown) => typeof id === 'string') ||
    !Array.isArray(result?.rooms)
  ) {
    throw new Error('Invalid LIVE verification response.');
  }

  const rooms = new Map<string, {roomId: string; roomName: string; hostId: string}>();
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  for (const room of result.rooms) {
    if (!room || typeof room.roomId !== 'string' || !uuid.test(room.roomId) ||
        typeof room.hostId !== 'string' || !uuid.test(room.hostId) ||
        typeof room.roomName !== 'string' || !/^live-social-[a-zA-Z0-9-]{3,110}$/.test(room.roomName) ||
        !result.hostIds.includes(room.hostId) || rooms.has(room.roomId)) {
      throw new Error('Invalid exact LIVE room verification');
    }
    rooms.set(room.roomId, {roomId: room.roomId, roomName: room.roomName, hostId: room.hostId});
  }
  const latest = await supabase.auth.getSession();
  if (latest.error || latest.data.session?.user.id !== data.session.user.id)
    throw new Error('LIVE account changed');
  return Object.assign(new Set<string>(Array.from(rooms.values(), room => room.hostId)), { rooms });
}

export type ViewerCoHostSession = {
  roomName: string;
  hostId: string;
  opponentId: string;
};

export async function getViewerCoHostSession(
  hostId: string
): Promise<ViewerCoHostSession | null> {
  const { data, error } = await supabase.auth.getSession();

  if (error || !data.session?.access_token) {
    throw new Error('Viewer authentication required');
  }

  const response = await fetch(
    `${TOKEN_API_URL}/api/livekit/viewer-cohost-session?hostId=${encodeURIComponent(hostId)}`,
    {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${data.session.access_token}`,
      },
    }
  );

  if (!response.ok) {
    throw new Error(`Viewer Co-host lookup failed: HTTP ${response.status}`);
  }

  const result: { session?: ViewerCoHostSession | null } =
    await response.json();

  const session = result.session;

  if (
    !session ||
    typeof session.roomName !== 'string' ||
    typeof session.hostId !== 'string' ||
    typeof session.opponentId !== 'string'
  ) {
    return null;
  }

  return session;
}


export type ViewerPKState = {
  matchId: string;
  roomName: string;
  hostId: string;
  opponentId: string;
  status: 'active';
  startedAt: string;
  timeMakerSeconds?: number;
  endedAt: string | null;
  hostScore: number;
  opponentScore: number;
  hostWinStreak: number;
  opponentWinStreak: number;
  hostTop3?: {
    sender_id: string;
    points: number;
    gifts: number;
  }[];
  opponentTop3?: {
    sender_id: string;
    points: number;
    gifts: number;
  }[];
};

export type ViewerPKResultState = Omit<ViewerPKState, 'status'> & { status: 'active' | 'ended' };

// VIEWER_PK_STATE_CLIENT_V1
export function getViewerPKState(hostId: string): Promise<ViewerPKState | null>;
export function getViewerPKState(hostId: string, includeResult: true): Promise<ViewerPKResultState | null>;
export async function getViewerPKState(
  hostId: string, includeResult = false
): Promise<ViewerPKResultState | null> {
  const { data, error } = await supabase.auth.getSession();

  if (error || !data.session?.access_token) {
    throw new Error('Viewer authentication required');
  }

  const response = await fetch(
    `${TOKEN_API_URL}/api/livekit/viewer-pk-state?hostId=${encodeURIComponent(hostId)}${includeResult ? '&includeResult=1' : ''}`,
    {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${data.session.access_token}`,
      },
    }
  );

  if (!response.ok) {
    throw new Error(`Viewer PK lookup failed: HTTP ${response.status}`);
  }

  const result: { pk?: ViewerPKResultState | null } = await response.json();
  const pk = result.pk;

  if (!pk) return null;

  if (
    typeof pk.matchId !== 'string' ||
    typeof pk.roomName !== 'string' ||
    typeof pk.hostId !== 'string' ||
    typeof pk.opponentId !== 'string' ||
    (pk.status !== 'active' && !(includeResult && pk.status === 'ended' && typeof pk.endedAt === 'string' && Number.isFinite(Date.parse(pk.endedAt)))) ||
    typeof pk.startedAt !== 'string' ||
    !Number.isFinite(pk.hostScore) ||
    !Number.isFinite(pk.opponentScore)
  ) {
    throw new Error('Invalid Viewer PK response');
  }

  return pk;
}

// LIVEXA_DEDICATED_PREVIEW_CLIENT_V1
export type LiveKitPreviewConnection = {
  token: string;
  wsUrl: string;
  role: 'preview';
  roomName: string;
};

export async function getLiveKitPreviewConnection(
  roomName: string,
  signal?: AbortSignal
): Promise<LiveKitPreviewConnection> {
  const { data, error } = await supabase.auth.getSession();

  if (error || !data.session?.access_token) {
    throw new Error('Please sign in again.');
  }

  const response = await fetch(
    `${TOKEN_API_URL}/api/livekit/token`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${data.session.access_token}`,
      },
      body: JSON.stringify({
        roomName,
        purpose: 'preview',
      }),
      signal,
    }
  );

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result?.error || 'LIVE preview unavailable');
  }

  if (
    result?.role !== 'preview' ||
    typeof result.token !== 'string' ||
    !result.token ||
    typeof result.wsUrl !== 'string' ||
    !result.wsUrl ||
    typeof result.roomName !== 'string' ||
    !result.roomName
  ) {
    throw new Error('Invalid LIVE preview response');
  }

  return {
    token: result.token,
    wsUrl: result.wsUrl,
    role: 'preview',
    roomName: result.roomName,
  };
}
// PU06B: authenticated existing Token API; no direct gift or scoring RPC.
export async function postPU06Glove(action:'state'|'activate'|'send'|'receipt'|'host-display', body:object, expectedUid?:string){
  const {data,error}=await supabase.auth.getSession();
  const session=data.session;
  if(error||!session?.access_token||!session.user.id||session.user.is_anonymous||(expectedUid&&session.user.id!==expectedUid))throw Error('Sign in again.');
  const uid=session.user.id;
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),10000);
  try{
    const response=await fetch(TOKEN_API_URL+'/api/pk/glove/'+action,{
      method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+session.access_token},
      body:JSON.stringify(body),signal:controller.signal
    });
    const value=await response.json();
    if(!response.ok)throw Error(typeof value?.error==='string'?value.error:'Glove unavailable');
    const check=await supabase.auth.getSession();
    if(check.error||check.data.session?.user.id!==uid)throw Error('Account changed.');
    return {uid,data:value};
  }finally{clearTimeout(timer);}
}

export async function postPKMist(action:'state'|'activate'|'host-display', body:object, expectedUid?:string){
  const {data,error}=await supabase.auth.getSession();
  const session=data.session;
  if(error||!session?.access_token||!session.user.id||session.user.is_anonymous||(expectedUid&&session.user.id!==expectedUid))throw Error('Sign in again.');
  const uid=session.user.id;
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),10000);
  try{
    const response=await fetch(TOKEN_API_URL+'/api/pk/mist/'+action,{
      method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+session.access_token},
      body:JSON.stringify(body),signal:controller.signal
    });
    const value=await response.json();
    if(!response.ok)throw Error(typeof value?.error==='string'?value.error:'Magic Mist unavailable');
    const check=await supabase.auth.getSession();
    if(check.error||check.data.session?.user.id!==uid)throw Error('Account changed.');
    return {uid,data:value};
  }finally{clearTimeout(timer);}
}

export async function postPKTime( body:object, expectedUid?:string){
  const {data,error}=await supabase.auth.getSession();
  const session=data.session;
  if(error||!session?.access_token||!session.user.id||session.user.is_anonymous||(expectedUid&&session.user.id!==expectedUid))throw Error('Sign in again.');
  const uid=session.user.id;
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),10000);
  try{
    const response=await fetch(TOKEN_API_URL+'/api/pk/time/activate',{
      method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+session.access_token},
      body:JSON.stringify(body),signal:controller.signal
    });
    const value=await response.json();
    if(!response.ok)throw Error(typeof value?.error==='string'?value.error:'Time-Maker unavailable');
    const check=await supabase.auth.getSession();
    if(check.error||check.data.session?.user.id!==uid)throw Error('Account changed.');
    return {uid,data:value};
  }finally{clearTimeout(timer);}
}
