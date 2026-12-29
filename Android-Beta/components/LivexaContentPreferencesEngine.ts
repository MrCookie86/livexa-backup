import { supabase } from '../supabaseClient';

export const MAX_FEED_KEYWORDS = 30;
export const MAX_KEYWORD_LENGTH = 60;

export function normalizeFeedKeyword(value: string): string {
  return value.normalize('NFKC').trim().toLowerCase();
}

export function matchesFeedKeyword(
  caption: unknown,
  keywords: string[]
): boolean {
  if (typeof caption !== 'string') return false;

  const text = normalizeFeedKeyword(caption);

  return keywords.some(keyword =>
    text.includes(normalizeFeedKeyword(keyword))
  );
}

async function requireOwner(expectedId?: string) {
  const { data, error } = await supabase.auth.getUser();

  if (
    error ||
    !data.user ||
    data.user.is_anonymous ||
    (expectedId && data.user.id !== expectedId)
  ) {
    throw new Error('Account verification failed.');
  }

  return data.user.id;
}

async function verifySession(ownerId: string) {
  const { data, error } = await supabase.auth.getSession();

  if (error || data.session?.user.id !== ownerId) {
    throw new Error('Account session changed.');
  }
}

function parseKeywords(value: unknown): string[] {
  if (
    !Array.isArray(value) ||
    value.length > MAX_FEED_KEYWORDS ||
    value.some(
      item =>
        typeof item !== 'string' ||
        !item.trim() ||
        item.length > MAX_KEYWORD_LENGTH
    )
  ) {
    throw new Error('Invalid keyword preferences.');
  }

  return [...new Set(value.map(normalizeFeedKeyword))]
    .filter(Boolean);
}

export async function getLivexaFeedKeywords(expectedFeedOwner?: string) {
  // Feed reads already have a verified app session; the RPC independently
  // enforces p_expected_user_id. Other callers keep remote getUser verification.
  let ownerId: string;
  let feedToken: string | undefined;
  if (expectedFeedOwner) {
    const { data, error } = await supabase.auth.getSession();
    if (error || !data.session || data.session.user.is_anonymous ||
        data.session.user.id !== expectedFeedOwner) throw new Error('Account verification failed.');
    ownerId = expectedFeedOwner;
    feedToken = data.session.access_token;
  } else {
    ownerId = await requireOwner();
  }

  const { data, error } = await supabase.rpc(
    'livexa_get_feed_keywords',
    { p_expected_user_id: ownerId }
  );

  if (error) {
    throw new Error('Unable to load content preferences.');
  }

  if (feedToken) {
    const { data: current, error: currentError } = await supabase.auth.getSession();
    if (currentError || !current.session || current.session.user.id !== ownerId ||
        current.session.access_token !== feedToken) throw new Error('Account session changed.');
  } else await verifySession(ownerId);

  return {
    ownerId,
    keywords: parseKeywords(data),
  };
}

export async function saveLivexaFeedKeywords(
  ownerId: string,
  keywords: string[]
) {
  await requireOwner(ownerId);

  const normalized = parseKeywords(keywords);

  const { data, error } = await supabase.rpc(
    'livexa_set_feed_keywords',
    {
      p_expected_user_id: ownerId,
      p_keywords: normalized,
    }
  );

  if (error) {
    throw new Error('Unable to save content preferences.');
  }

  await verifySession(ownerId);

  return parseKeywords(data);
}