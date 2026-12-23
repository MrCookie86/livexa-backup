import { Platform } from 'react-native';

const STORAGE_KEY = 'livexa.push.installation.v1';

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const SECRET_PATTERN = /^[0-9a-f]{64}$/;

type InstallationIdentity = {
  installationId: string;
  installationSecret: string;
  installationSecretHash: string;
};

let identityTask: Promise<InstallationIdentity> | null = null;

async function loadOrCreateIdentity(): Promise<InstallationIdentity> {

  if (Platform.OS !== 'android') {
    throw new Error('Unsupported installation platform');
  }

  const SecureStore =
    require('expo-secure-store') as typeof import('expo-secure-store');

  const Crypto =
    require('expo-crypto') as typeof import('expo-crypto');

  if (!(await SecureStore.isAvailableAsync())) {
    throw new Error('Secure installation storage unavailable');
  }

  const options = {
    keychainService: 'livexa.push.identity.v1',
    requireAuthentication: false,
  };

  const stored = await SecureStore.getItemAsync(
    STORAGE_KEY,
    options
  );

  let installationId: string;
  let installationSecret: string;

  if (stored !== null) {

    const parsed = JSON.parse(stored);

    if (
      typeof parsed?.installationId !== 'string' ||
      !UUID_PATTERN.test(parsed.installationId) ||
      typeof parsed?.installationSecret !== 'string' ||
      !SECRET_PATTERN.test(parsed.installationSecret)
    ) {
      throw new Error('Invalid stored installation identity');
    }

    installationId = parsed.installationId;
    installationSecret = parsed.installationSecret;

  } else {

    installationId = Crypto.randomUUID();

    const bytes = await Crypto.getRandomBytesAsync(32);

    installationSecret = Array.from(bytes)
      .map(byte => byte.toString(16).padStart(2, '0'))
      .join('');

    if (
      !UUID_PATTERN.test(installationId) ||
      !SECRET_PATTERN.test(installationSecret)
    ) {
      throw new Error('Installation identity generation failed');
    }

    await SecureStore.setItemAsync(
      STORAGE_KEY,
      JSON.stringify({
        installationId,
        installationSecret,
      }),
      options
    );
  }

  const installationSecretHash =
    await Crypto.digestStringAsync(
      Crypto.CryptoDigestAlgorithm.SHA256,
      installationSecret,
      {
        encoding: Crypto.CryptoEncoding.HEX,
      }
    );

  if (!SECRET_PATTERN.test(installationSecretHash)) {
    throw new Error('Installation hash generation failed');
  }

  return {
    installationId,
    installationSecret,
    installationSecretHash,
  };
}

export function getLivexaPushInstallationIdentity():
  Promise<InstallationIdentity> {

  if (!identityTask) {

    identityTask = loadOrCreateIdentity()
      .catch(error => {
        identityTask = null;
        throw error;
      });
  }

  return identityTask;
}

export function createLivexaPushRequestId(): string {

  const Crypto =
    require('expo-crypto') as typeof import('expo-crypto');

  return Crypto.randomUUID();
}