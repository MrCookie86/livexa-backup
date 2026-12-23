import React, { useRef, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  ScrollView,
  Modal,
  SafeAreaView,
  StatusBar,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from 'react-native';

import { Ionicons } from '@expo/vector-icons';

import {
  LIVEXA_PASSWORD_CHANGE_ENABLED,
  changeLivexaPassword,
  validateLivexaPasswordChange,
} from './LivexaPasswordChangeEngine';

type Props = {
  expectedUserId: string;
  onClose: () => void;
};

type PasswordFieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  editable: boolean;
  current?: boolean;
};

function PasswordField({
  label,
  value,
  onChange,
  editable,
  current = false,
}: PasswordFieldProps) {
  const [show, setShow] = useState(false);

  return (
    <View style={s.field}>
      <Text style={s.label}>{label}</Text>

      <View style={s.inputRow}>
        <Ionicons
          name="lock-closed-outline"
          size={19}
          color="#929BA9"
        />

        <TextInput
          accessibilityLabel={label}
          value={value}
          onChangeText={onChange}
          placeholder={label}
          placeholderTextColor="#687482"
          secureTextEntry={!show}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete={
            current ? 'current-password' : 'new-password'
          }
          editable={editable}
          style={s.input}
        />

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            show ? `Hide ${label}` : `Show ${label}`
          }
          onPress={() => setShow(value => !value)}
          disabled={!editable}
          style={s.eyeButton}
        >
          <Ionicons
            name={show ? 'eye-off-outline' : 'eye-outline'}
            size={22}
            color="#929BA9"
          />
        </Pressable>
      </View>
    </View>
  );
}

function Requirement({
  passed,
  label,
}: {
  passed: boolean;
  label: string;
}) {
  return (
    <View style={s.requirement}>
      <Ionicons
        name={
          passed
            ? 'checkmark-circle'
            : 'ellipse-outline'
        }
        size={18}
        color={passed ? '#19F45B' : '#929BA9'}
      />
      <Text
        style={[
          s.requirementText,
          passed && s.requirementPassed,
        ]}
      >
        {label}
      </Text>
    </View>
  );
}

export default function LivexaPasswordChangeScreen({
  expectedUserId,
  onClose,
}: Props) {
  const [currentPassword, setCurrentPassword] =
    useState('');

  const [newPassword, setNewPassword] =
    useState('');

  const [confirmPassword, setConfirmPassword] =
    useState('');

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const submitLock = useRef(false);

  const clearFields = () => {
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setMessage('');
  };

  const close = () => {
    if (submitLock.current) return;
    clearFields();
    onClose();
  };

  const input = {
    expectedUserId,
    currentPassword,
    newPassword,
    confirmPassword,
  };

  const validationError =
    validateLivexaPasswordChange(input);

  const canSubmit =
    LIVEXA_PASSWORD_CHANGE_ENABLED &&
    !loading &&
    !validationError;

  const submit = async () => {
    if (
      submitLock.current ||
      !LIVEXA_PASSWORD_CHANGE_ENABLED
    ) {
      return;
    }

    const error =
      validateLivexaPasswordChange(input);

    if (error) {
      setMessage(error);
      return;
    }

    submitLock.current = true;
    setLoading(true);
    setMessage('');

    try {
      const result =
        await changeLivexaPassword(input);

      if (!result.success) {
        setCurrentPassword('');
        setMessage(result.message);
        return;
      }

      clearFields();

      Alert.alert(
        'Password updated',
        'Your LIVEXA account password has been changed.',
        [{ text: 'OK', onPress: onClose }],
        { cancelable: false }
      );
    } catch {
      clearFields();

      setMessage(
        'Unable to confirm the password change.'
      );
    } finally {
      submitLock.current = false;
      setLoading(false);
    }
  };

  return (
    <Modal
      visible={LIVEXA_PASSWORD_CHANGE_ENABLED}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={close}
    >
      <SafeAreaView style={s.root}>
        <StatusBar barStyle="light-content" />

        <View style={s.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            onPress={close}
            disabled={loading}
            style={s.headerButton}
          >
            <Ionicons
              name="arrow-back"
              size={24}
              color="#F5F7FA"
            />
          </Pressable>

          <Text style={s.headerTitle}>
            Change password
          </Text>

          <View style={s.headerButton}>
            <Ionicons
              name="shield-checkmark-outline"
              size={24}
              color="#19F45B"
            />
          </View>
        </View>

        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={
            Platform.OS === 'ios'
              ? 'padding'
              : undefined
          }
        >
          <ScrollView
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={s.content}
          >
            <View style={s.hero}>
              <View style={s.heroIcon}>
                <Ionicons
                  name="lock-closed-outline"
                  size={35}
                  color="#19F45B"
                />
              </View>

              <Text style={s.title}>
                Secure your account
              </Text>

              <Text style={s.subtitle}>
                Choose a strong password to protect
                your LIVEXA account.
              </Text>
            </View>

            <PasswordField
              label="Current password"
              value={currentPassword}
              onChange={setCurrentPassword}
              editable={!loading}
              current
            />

            <PasswordField
              label="New password"
              value={newPassword}
              onChange={setNewPassword}
              editable={!loading}
            />

            <PasswordField
              label="Confirm new password"
              value={confirmPassword}
              onChange={setConfirmPassword}
              editable={!loading}
            />

            <View style={s.requirements}>
              <Requirement
                passed={newPassword.length >= 8}
                label="Minimum 8 characters"
              />

              <Requirement
                passed={
                  !!currentPassword &&
                  !!newPassword &&
                  currentPassword !== newPassword
                }
                label="Different from current password"
              />

              <Requirement
                passed={
                  !!newPassword &&
                  newPassword === confirmPassword
                }
                label="New passwords must match"
              />
            </View>

            {!!message && (
              <Text
                accessibilityLiveRegion="polite"
                style={s.error}
              >
                {message}
              </Text>
            )}

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Update password"
              disabled={!canSubmit}
              onPress={() => {
                void submit();
              }}
              style={[
                s.submit,
                !canSubmit && s.submitDisabled,
              ]}
            >
              {loading ? (
                <ActivityIndicator color="#031008" />
              ) : (
                <Text style={s.submitText}>
                  Update password
                </Text>
              )}
            </Pressable>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

const s = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#080B12',
    paddingTop: StatusBar.currentHeight ?? 0,
  },
  header: {
    height: 64,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#252C38',
  },
  headerButton: {
    width: 42,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    flex: 1,
    color: '#F5F7FA',
    fontSize: 18,
    fontWeight: '800',
    textAlign: 'center',
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 40,
  },
  hero: {
    alignItems: 'center',
    marginBottom: 28,
  },
  heroIcon: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: '#141923',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  title: {
    color: '#F5F7FA',
    fontSize: 23,
    fontWeight: '800',
    textAlign: 'center',
  },
  subtitle: {
    color: '#929BA9',
    fontSize: 13,
    lineHeight: 20,
    textAlign: 'center',
    marginTop: 8,
  },
  field: {
    marginBottom: 17,
  },
  label: {
    color: '#F5F7FA',
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
  },
  inputRow: {
    minHeight: 56,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#252C38',
    backgroundColor: '#141923',
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
  },
  input: {
    flex: 1,
    minWidth: 0,
    color: '#F5F7FA',
    fontSize: 15,
    marginLeft: 10,
    paddingVertical: 12,
  },
  eyeButton: {
    width: 38,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  requirements: {
    marginTop: 4,
    marginBottom: 22,
    gap: 10,
  },
  requirement: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  requirementText: {
    flex: 1,
    color: '#929BA9',
    fontSize: 13,
  },
  requirementPassed: {
    color: '#19F45B',
  },
  error: {
    color: '#FF536D',
    fontSize: 13,
    lineHeight: 20,
    marginBottom: 16,
  },
  submit: {
    minHeight: 56,
    borderRadius: 14,
    backgroundColor: '#19F45B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitDisabled: {
    opacity: 0.4,
  },
  submitText: {
    color: '#031008',
    fontSize: 15,
    fontWeight: '800',
  },
});