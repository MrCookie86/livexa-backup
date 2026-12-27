import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  ScrollView,
  Modal,
  Image,
} from 'react-native';
import { supabase } from './supabaseClient';

type AuthMode = 'login' | 'signup';

type RegistrationPolicy = {
  id: string;
  policy_type: string;
  version: string;
  title: string;
  content_text: string;
};

export default function AuthScreen() {
  const [mode, setMode] = useState<AuthMode>('login');
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  // LIVEXA_REGISTRATION_POLICY_UI_V1
  const [policies, setPolicies] =
    useState<RegistrationPolicy[]>([]);
  const [policyState, setPolicyState] =
    useState<'loading' | 'ready' | 'error'>('loading');
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [policiesAccepted, setPoliciesAccepted] = useState(false);
  const [policyPreview, setPolicyPreview] =
    useState<RegistrationPolicy | null>(null);
  const [policyReload, setPolicyReload] = useState(0);

  useEffect(() => {
    if (mode !== 'signup') return;

    let cancelled = false;

    setPolicyState('loading');
    setPolicies([]);
    setAgeConfirmed(false);
    setPoliciesAccepted(false);
    setPolicyPreview(null);

    const loadPolicies = async () => {
      try {
        // LIVEXA_POLICY_MASTER_SWITCH_V1
        const {
          data: enforcementEnabled,
          error: enforcementError
        } = await supabase.rpc(
          'livexa_policy_enforcement_enabled'
        );

        if (cancelled) return;

        if (
          enforcementError ||
          typeof enforcementEnabled !== 'boolean'
        ) {
          throw new Error('Policy status unavailable.');
        }

        if (!enforcementEnabled) {
          setPolicies([]);
          setPolicyState('ready');
          return;
        }
        const { data, error } = await supabase
          .from('livexa_policy_versions')
          .select('id,policy_type,version,title,content_text')
          .eq('status', 'published')
          .order('policy_type');

        if (cancelled) return;

        if (error) throw error;

        const rows = (data ?? []) as RegistrationPolicy[];

        if (
          rows.length !== 3 ||
          rows.some(row => !row.content_text?.trim())
        ) {
          throw new Error('Policies are temporarily unavailable.');
        }

        setPolicies(rows);
        setPolicyState('ready');
      } catch {
        if (!cancelled) setPolicyState('error');
      }
    };

    void loadPolicies();

    return () => {
      cancelled = true;
    };
  }, [mode, policyReload]);

  const requiresConsent = policies.length === 3;

  const registrationBlocked =
    mode === 'signup' &&
    (
      policyState !== 'ready' ||
      (
        requiresConsent &&
        (!ageConfirmed || !policiesAccepted)
      )
    );

  const handleAuth = async () => {
    if (registrationBlocked || loading) return;
    setMessage('');

    const cleanEmail = email.trim().toLowerCase();
    const cleanUsername = username.trim().toLowerCase();
    const cleanName = displayName.trim();

    if (!cleanEmail || !password) {
      setMessage('Please enter your email and password.');
      return;
    }

    if (mode === 'signup') {
      if (!cleanName || !cleanUsername) {
        setMessage('Please enter your name and username.');
        return;
      }
      // Match the DB trigger; existing usernames are not migrated.
      if (!/^[a-z0-9._-]{3,32}$/.test(cleanUsername) ||
          cleanUsername.startsWith('anon_')) {
        setMessage('Username must be 3-32 letters, numbers, dots, underscores or hyphens. Choose a username not starting with anon_.');
        return;
      }
      if ([...cleanName].length > 100 || /[\u0000-\u001f\u007f-\u009f]/.test(cleanName)) {
        setMessage('Please enter a display name of up to 100 characters.');
        return;
      }

      if (password.length < 6) {
        setMessage('Password must be at least 6 characters.');
        return;
      }

      if (password !== confirmPassword) {
        setMessage('Passwords do not match.');
        return;
      }
    }

    setLoading(true);

    try {
      if (mode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });

        if (error) {
          setMessage(error.message);
          return;
        }

        return;
      }

      if (password.length < 8) {
        throw new Error('Password must be at least 8 characters.');
      }
      // LIVEXA_BF04_ATOMIC_SIGNUP: do not create an account on an unprepared server.
      const { data: signupReady, error: signupReadyError } =
        await supabase.rpc('livexa_signup_profile_ready_bf04');
      if (signupReadyError || signupReady !== true) {
        setMessage('Registration is temporarily unavailable. Please try again later.');
        return;
      }

      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          data: {
            livexa_signup_identity_v1: true,
            username: cleanUsername,
            display_name: cleanName,
            ...(requiresConsent ? {
              livexa_registration_consent: {
                age_confirmed: ageConfirmed,
                policies_accepted: policiesAccepted,
                policy_version_ids: policies.map(p => p.id),
              },
            } : {}),
          },
        },
      });

      if (error) {
        setMessage(error.message);
        return;
      }

      if (!data.user) {
        setMessage('Account could not be created.');
        return;
      }

      if (!data.session) {
        setMessage(
          'Account created. Please check your email to confirm your account, then log in.'
        );
        return;
      }

      // The AFTER INSERT auth trigger has already created this account's
      // profile transactionally. Never upsert or overwrite an existing profile.

      setMessage('Account created successfully.');
    } catch (error: any) {
      setMessage(error?.message ?? 'Something went wrong.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.logoRow}>
          <Image
            source={require('./assets/livexa-brand-splash.png')}
            style={{ width: 180, height: 180 }}
            resizeMode="contain"
            accessibilityLabel="LIVEXA"
          />
        </View>

        <Text style={styles.title}>
          {mode === 'login' ? 'Welcome back' : 'Create your account'}
        </Text>

        <Text style={styles.subtitle}>
          {mode === 'login'
            ? 'Sign in to continue to LIVEXA'
            : 'Join LIVEXA and connect with creators'}
        </Text>

        {mode === 'signup' && (
          <>
            <TextInput
              value={displayName}
              onChangeText={setDisplayName}
              placeholder="Display name"
              placeholderTextColor="#68747D"
              style={styles.input}
              autoCapitalize="words"
            />

            <TextInput
              value={username}
              onChangeText={setUsername}
              placeholder="Username"
              placeholderTextColor="#68747D"
              style={styles.input}
              autoCapitalize="none"
            />
          </>
        )}

        <TextInput
          value={email}
          onChangeText={setEmail}
          placeholder="Email"
          placeholderTextColor="#68747D"
          style={styles.input}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
        />

        <TextInput
          value={password}
          onChangeText={setPassword}
          placeholder="Password"
          placeholderTextColor="#68747D"
          style={styles.input}
          secureTextEntry
          autoCapitalize="none"
        />

        {mode === 'signup' && (
          <TextInput
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            placeholder="Confirm password"
            placeholderTextColor="#68747D"
            style={styles.input}
            secureTextEntry
            autoCapitalize="none"
          />
        )}

        {mode === 'signup' && (
          <>
            {policyState === 'loading' && (
              <ActivityIndicator
                color="#19F45B"
                style={{ marginVertical: 12 }}
              />
            )}

            {policyState === 'error' && (
              <Pressable
                onPress={() => setPolicyReload(v => v + 1)}
                style={styles.policyCard}
              >
                <Text style={styles.policyText}>
                  Unable to load policies.
                </Text>
                <Text style={styles.policyLink}>
                  Tap to retry
                </Text>
              </Pressable>
            )}

            {policyState === 'ready' && requiresConsent && (
              <View style={styles.policyCard}>
                <Text style={styles.policyHeading}>
                  Before you join
                </Text>

                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: ageConfirmed }}
                  disabled={loading}
                  onPress={() => setAgeConfirmed(v => !v)}
                  style={styles.consentRow}
                >
                  <View style={[
                    styles.checkBox,
                    ageConfirmed && styles.checkBoxActive
                  ]}>
                    {ageConfirmed && (
                      <Text style={styles.checkMark}>✓</Text>
                    )}
                  </View>
                  <Text style={styles.policyText}>
                    I confirm that I am at least 18 years old.
                  </Text>
                </Pressable>

                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: policiesAccepted }}
                  disabled={loading}
                  onPress={() => setPoliciesAccepted(v => !v)}
                  style={styles.consentRow}
                >
                  <View style={[
                    styles.checkBox,
                    policiesAccepted && styles.checkBoxActive
                  ]}>
                    {policiesAccepted && (
                      <Text style={styles.checkMark}>✓</Text>
                    )}
                  </View>
                  <Text style={styles.policyText}>
                    I agree to the Terms & Conditions and
                    Community Guidelines, and acknowledge
                    the Privacy Policy.
                  </Text>
                </Pressable>

                {policies.map(policy => (
                  <Pressable
                    key={policy.id}
                    onPress={() => setPolicyPreview(policy)}
                    style={styles.policyLinkRow}
                  >
                    <Text style={styles.policyLink}>
                      {policy.title}
                    </Text>
                    <Text style={styles.policyVersion}>
                      v{policy.version}
                    </Text>
                  </Pressable>
                ))}
              </View>
            )}
          </>
        )}

        {!!message && (
          <Text style={styles.message}>
            {message}
          </Text>
        )}

        <Pressable
          onPress={handleAuth}
          disabled={loading || registrationBlocked}
          style={({ pressed }) => [
            styles.primaryButton,
            pressed && styles.pressed,
            (loading || registrationBlocked) && styles.disabled,
          ]}
        >
          {loading ? (
            <ActivityIndicator color="#031008" />
          ) : (
            <Text style={styles.primaryText}>
              {mode === 'login' ? 'LOGIN' : 'CREATE ACCOUNT'}
            </Text>
          )}
        </Pressable>

        <View style={styles.switchRow}>
          <Text style={styles.switchText}>
            {mode === 'login'
              ? "Don't have an account?"
              : 'Already have an account?'}
          </Text>

          <Pressable
            onPress={() => {
              setMessage('');
              setPolicyState('loading');
              setPolicies([]);
              setAgeConfirmed(false);
              setPoliciesAccepted(false);
              setPolicyPreview(null);
              setMode(mode === 'login' ? 'signup' : 'login');
            }}
          >
            <Text style={styles.switchButton}>
              {mode === 'login' ? ' Create Account' : ' Login'}
            </Text>
          </Pressable>
        </View>
      </ScrollView>

      <Modal
        visible={policyPreview !== null}
        animationType="slide"
        onRequestClose={() => setPolicyPreview(null)}
      >
        <View style={styles.policyModal}>
          <View style={styles.policyModalHeader}>
            <Pressable
              onPress={() => setPolicyPreview(null)}
              accessibilityRole="button"
            >
              <Text style={styles.policyLink}>Close</Text>
            </Pressable>

            <Text style={styles.policyVersion}>
              Version {policyPreview?.version}
            </Text>
          </View>

          <ScrollView
            contentContainerStyle={{ padding: 22 }}
          >
            <Text style={styles.policyModalTitle}>
              {policyPreview?.title}
            </Text>

            <Text style={styles.policyBody}>
              {policyPreview?.content_text}
            </Text>
          </ScrollView>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  policyCard: {
    backgroundColor: '#0D1419',
    borderWidth: 1,
    borderColor: '#263239',
    borderRadius: 16,
    padding: 16,
    marginVertical: 12,
  },
  policyHeading: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '800',
    marginBottom: 16,
  },
  consentRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 16,
    gap: 12,
  },
  checkBox: {
    width: 23,
    height: 23,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: '#68747D',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkBoxActive: {
    backgroundColor: '#19F45B',
    borderColor: '#19F45B',
  },
  checkMark: {
    color: '#031008',
    fontSize: 16,
    fontWeight: '900',
  },
  policyText: {
    flex: 1,
    color: '#DCE3E8',
    fontSize: 13,
    lineHeight: 20,
  },
  policyLinkRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
  },
  policyLink: {
    color: '#19F45B',
    fontSize: 14,
    fontWeight: '700',
  },
  policyVersion: {
    color: '#7E8A92',
    fontSize: 12,
  },
  policyModal: {
    flex: 1,
    backgroundColor: '#020506',
  },
  policyModalHeader: {
    paddingHorizontal: 22,
    paddingTop: 48,
    paddingBottom: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#263239',
  },
  policyModalTitle: {
    color: '#FFFFFF',
    fontSize: 25,
    fontWeight: '900',
    marginBottom: 20,
  },
  policyBody: {
    color: '#DCE3E8',
    fontSize: 14,
    lineHeight: 23,
    paddingBottom: 40,
  },
  container: {
    flex: 1,
    backgroundColor: '#020506',
  },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 28,
    paddingVertical: 40,
  },
  logoRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 34,
  },
  logoLive: {
    color: '#FFFFFF',
    fontSize: 34,
    fontWeight: '900',
  },
  logoSocial: {
    color: '#19F45B',
    fontSize: 34,
    fontWeight: '900',
  },
  title: {
    color: '#FFFFFF',
    fontSize: 28,
    fontWeight: '900',
    textAlign: 'center',
  },
  subtitle: {
    color: '#7E8A92',
    fontSize: 14,
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 28,
  },
  input: {
    height: 54,
    borderRadius: 14,
    backgroundColor: '#0D1419',
    borderWidth: 1,
    borderColor: '#263239',
    color: '#FFFFFF',
    paddingHorizontal: 16,
    fontSize: 15,
    marginBottom: 12,
  },
  message: {
    color: '#FFB4B4',
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 12,
  },
  primaryButton: {
    height: 54,
    borderRadius: 14,
    backgroundColor: '#19F45B',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  primaryText: {
    color: '#031008',
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  pressed: {
    opacity: 0.82,
  },
  disabled: {
    opacity: 0.65,
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 24,
  },
  switchText: {
    color: '#7E8A92',
    fontSize: 13,
  },
  switchButton: {
    color: '#19F45B',
    fontSize: 13,
    fontWeight: '900',
  },
});
