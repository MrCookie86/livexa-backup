const UUID =
  '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';

const accountPattern = new RegExp(`^${UUID}$`, 'i');

const mediaPattern = new RegExp(
  `^lx1:(${UUID}):([0-9a-f]{64})$`,
  'i'
);

export function resolveLiveAccountId(
  identity: unknown
): string | null {
  if (typeof identity !== 'string') return null;

  if (accountPattern.test(identity)) {
    return identity.toLowerCase();
  }

  const match = mediaPattern.exec(identity);

  return match ? match[1].toLowerCase() : null;
}

export function matchesLiveAccount(
  identity: unknown,
  accountId: unknown
): boolean {
  if (typeof accountId !== 'string') return false;

  const resolved = resolveLiveAccountId(identity);

  return resolved !== null &&
    resolved === accountId.toLowerCase();
}