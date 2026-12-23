import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  Pressable,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  SafeAreaView,
  Modal,
} from 'react-native';
import { supabase } from '../supabaseClient';

type Policy = {
  id: string;
  policy_type: string;
  title: string;
  version: string;
  content_text: string;
};

type Props = {
  onAccepted: () => void;
  onLogout: () => void;
};

export default function LivexaPolicyAcceptanceScreen({
  onAccepted,
  onLogout,
}: Props) {
  const [policies, setPolicies] = useState<Policy[]>([]);
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [reload, setReload] = useState(0);
  const [preview, setPreview] = useState<Policy | null>(null);

  useEffect(() => {
    let cancelled = false;

    setLoading(true);
    setMessage('');
    setPolicies([]);
    setAgeConfirmed(false);
    setAccepted(false);
    setPreview(null);

    const load = async () => {
      try {
        const { data, error } = await supabase
          .from('livexa_policy_versions')
          .select('id,policy_type,title,version,content_text')
          .eq('status', 'published')
          .order('policy_type');

        if (cancelled) return;
        if (error) throw error;

        const rows = (data ?? []) as Policy[];

        if (
          rows.length !== 3 ||
          rows.some(p => !p.content_text?.trim())
        ) {
          throw new Error('Policies are temporarily unavailable.');
        }

        setPolicies(rows);
      } catch {
        if (!cancelled) {
          setMessage('Unable to load policies. Please retry.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void load();

    return () => {
      cancelled = true;
    };
  }, [reload]);

  const canContinue =
    !loading &&
    !saving &&
    policies.length === 3 &&
    ageConfirmed &&
    accepted;

  const submit = async () => {
    if (!canContinue) return;

    setSaving(true);
    setMessage('');

    try {
      const { data, error } = await supabase.rpc(
        'livexa_accept_current_policies',
        {
          p_policy_version_ids: policies.map(p => p.id),
          p_age_confirmed: ageConfirmed,
        }
      );

      if (error) throw error;
      if (data?.accepted !== true) {
        throw new Error('Acceptance could not be verified.');
      }

      const result = await supabase.rpc(
        'livexa_get_policy_access_state'
      );

      if (result.error) throw result.error;

      if (result.data?.access_allowed !== true) {
        throw new Error('Policy access could not be verified.');
      }

      onAccepted();
    } catch {
      setAgeConfirmed(false);
      setAccepted(false);
      setMessage(
        'Unable to confirm acceptance. Reload policies and try again.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.root}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.brand}>LIVEXA</Text>
        <Text style={styles.tag}>COMMUNITY & SAFETY</Text>

        <Text style={styles.title}>
          Before you continue
        </Text>

        <Text style={styles.subtitle}>
          Please review our current policies and confirm
          your eligibility to continue using LIVEXA.
        </Text>

        {loading && (
          <ActivityIndicator
            color="#19F45B"
            size="large"
            style={{ marginVertical: 28 }}
          />
        )}

        {policies.map(policy => (
          <Pressable
            key={policy.id}
            style={styles.policyRow}
            onPress={() => setPreview(policy)}
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.policyTitle}>
                {policy.title}
              </Text>
              <Text style={styles.version}>
                Version {policy.version}
              </Text>
            </View>
            <Text style={styles.link}>Review</Text>
          </Pressable>
        ))}

        {policies.length === 3 && (
          <View style={styles.consentCard}>
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: ageConfirmed }}
              disabled={saving}
              style={styles.checkRow}
              onPress={() => setAgeConfirmed(v => !v)}
            >
              <View style={[
                styles.checkbox,
                ageConfirmed && styles.checked
              ]}>
                {ageConfirmed && (
                  <Text style={styles.checkMark}>✓</Text>
                )}
              </View>

              <Text style={styles.body}>
                I confirm that I am at least 18 years old.
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: accepted }}
              disabled={saving}
              style={styles.checkRow}
              onPress={() => setAccepted(v => !v)}
            >
              <View style={[
                styles.checkbox,
                accepted && styles.checked
              ]}>
                {accepted && (
                  <Text style={styles.checkMark}>✓</Text>
                )}
              </View>

              <Text style={styles.body}>
                I agree to the Terms & Conditions and
                Community Guidelines, and acknowledge
                the Privacy Policy.
              </Text>
            </Pressable>
          </View>
        )}

        {!!message && (
          <>
            <Text style={styles.error}>{message}</Text>
            <Pressable
              disabled={saving || loading}
              onPress={() => setReload(v => v + 1)}
            >
              <Text style={styles.retry}>
                Reload policies
              </Text>
            </Pressable>
          </>
        )}

        <Pressable
          disabled={!canContinue}
          onPress={submit}
          style={[
            styles.button,
            !canContinue && styles.disabled
          ]}
        >
          {saving ? (
            <ActivityIndicator color="#031008" />
          ) : (
            <Text style={styles.buttonText}>
              Accept & Continue
            </Text>
          )}
        </Pressable>

        <Pressable
          disabled={saving}
          onPress={onLogout}
          style={styles.logout}
        >
          <Text style={styles.logoutText}>
            Log out
          </Text>
        </Pressable>
      </ScrollView>

      <Modal
        visible={preview !== null}
        animationType="slide"
        onRequestClose={() => setPreview(null)}
      >
        <SafeAreaView style={styles.root}>
          <View style={styles.modalHeader}>
            <Pressable onPress={() => setPreview(null)}>
              <Text style={styles.link}>Close</Text>
            </Pressable>
            <Text style={styles.version}>
              Version {preview?.version}
            </Text>
          </View>

          <ScrollView contentContainerStyle={styles.content}>
            <Text style={styles.title}>
              {preview?.title}
            </Text>
            <Text style={styles.policyBody}>
              {preview?.content_text}
            </Text>
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#080B12',
  },
  content: {
    flexGrow: 1,
    padding: 24,
    paddingTop: 48,
    paddingBottom: 48,
  },
  brand: {
    color: '#19F45B',
    fontSize: 32,
    fontWeight: '900',
    letterSpacing: 2,
    marginBottom: 24,
  },
  tag: {
    color: '#19F45B',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.5,
    marginBottom: 12,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 28,
    fontWeight: '900',
    marginBottom: 14,
  },
  subtitle: {
    color: '#9CA8B5',
    fontSize: 14,
    lineHeight: 22,
    marginBottom: 24,
  },
  policyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#141923',
    borderRadius: 16,
    padding: 18,
    marginBottom: 10,
  },
  policyTitle: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  version: {
    color: '#84919F',
    fontSize: 12,
    marginTop: 5,
  },
  link: {
    color: '#19F45B',
    fontSize: 14,
    fontWeight: '800',
  },
  consentCard: {
    backgroundColor: '#141923',
    borderRadius: 16,
    padding: 18,
    marginTop: 14,
    marginBottom: 20,
    gap: 20,
  },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: '#84919F',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checked: {
    backgroundColor: '#19F45B',
    borderColor: '#19F45B',
  },
  checkMark: {
    color: '#031008',
    fontWeight: '900',
    fontSize: 16,
  },
  body: {
    flex: 1,
    color: '#DCE3E8',
    fontSize: 14,
    lineHeight: 22,
  },
  button: {
    backgroundColor: '#19F45B',
    height: 56,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
  },
  buttonText: {
    color: '#031008',
    fontSize: 16,
    fontWeight: '900',
  },
  disabled: {
    opacity: 0.4,
  },
  logout: {
    alignItems: 'center',
    padding: 20,
  },
  logoutText: {
    color: '#9CA8B5',
    fontSize: 14,
    fontWeight: '700',
  },
  error: {
    color: '#FFB4B4',
    fontSize: 13,
    lineHeight: 20,
  },
  retry: {
    color: '#19F45B',
    fontWeight: '700',
    marginVertical: 12,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 44,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#263239',
  },
  policyBody: {
    color: '#DCE3E8',
    fontSize: 14,
    lineHeight: 24,
  },
});