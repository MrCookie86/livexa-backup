import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  Alert,
  StatusBar,
  Modal,
  StyleSheet,
  ActivityIndicator,
  SafeAreaView,
} from 'react-native';

import { Ionicons } from '@expo/vector-icons';

import CoinsWalletScreen from './CoinsWalletScreen';
import LivexaAccountSettingsScreen from './LivexaAccountSettingsScreen';
import LivexaPrivacySettingsScreen from './LivexaPrivacySettingsScreen';
import LivexaIdentityScreen from './LivexaIdentityScreen';
import LivexaNotificationSettingsScreen from './LivexaNotificationSettingsScreen';
import LivexaAboutScreen from './LivexaAboutScreen';
import LivexaCommunityGuidelinesScreen from './LivexaCommunityGuidelinesScreen';
import LivexaPrivacyPolicyScreen from './LivexaPrivacyPolicyScreen';
import LivexaTermsConditionsScreen from './LivexaTermsConditionsScreen';
import LivexaLanguageScreen from './LivexaLanguageScreen';
import LivexaActivityCenterScreen from './LivexaActivityCenterScreen';
import LivexaLiveSettingsScreen from './LivexaLiveSettingsScreen';
import LivexaContentPreferencesScreen from './LivexaContentPreferencesScreen';
import { useLivexaLanguage } from './LivexaLanguageEngine';

type Props = {
  visible: boolean;
  onClose: () => void;
  onLogout: () => Promise<void> | void;
  onShareProfile?: () => Promise<void> | void;
};

type Route = 'account' | 'privacy' | 'identity' | 'wallet' | 'notifications' | 'about' | 'share' | 'security' | 'language' | 'liveSettings' | 'contentPreferences' | 'activity' | 'communityGuidelines' | 'privacyPolicy' | 'termsConditions';

type SettingItem = {
  label: string;
  icon: React.ComponentProps<typeof Ionicons>['name'];
  route?: Route;
};

type SettingSection = {
  title: string;
  items: SettingItem[];
};

const SECTIONS: SettingSection[] = [
  {
    title: 'ACCOUNT',
    items: [
      { label: 'Account', icon: 'person-outline', route: 'account' },
      { label: 'Privacy', icon: 'lock-closed-outline', route: 'privacy' },
      {
        label: 'Security & Permissions',
        icon: 'shield-checkmark-outline',
        route: 'security',
      },
      { label: 'Age & Identity Verification', icon: 'shield-checkmark-outline', route: 'identity' },
      { label: 'Balance & Wallet', icon: 'wallet-outline', route: 'wallet' },
      { label: 'Share Profile', icon: 'share-social-outline', route: 'share' },
    ],
  },
  {
    title: 'CONTENT & DISPLAY',
    items: [
      { label: 'Notifications', icon: 'notifications-outline', route: 'notifications' },
      { label: 'LIVE Settings', icon: 'radio-outline', route: 'liveSettings' },
      { label: 'Activity Center', icon: 'time-outline', route: 'activity' },
      { label: 'Content Preferences', icon: 'options-outline', route: 'contentPreferences' },
      {
        label: 'Language',
        icon: 'language-outline',
        route: 'language',
      },
    ],
  },
  {
    title: 'SUPPORT & ABOUT',
    items: [
      { label: 'Help & Support', icon: 'help-circle-outline' },
      { label: 'Community Guidelines', icon: 'shield-checkmark-outline', route: 'communityGuidelines' },
      { label: 'Privacy Policy', icon: 'document-text-outline', route: 'privacyPolicy' },
      { label: 'Terms & Conditions', icon: 'document-text-outline', route: 'termsConditions' },
      { label: 'About LIVEXA', icon: 'information-circle-outline', route: 'about' },
    ],
  },
];

export default function LiveSocialSettingsScreen({
  visible,
  onClose,
  onLogout,
  onShareProfile,
}: Props) {
  const [route, setRoute] = useState<Route | null>(null);
  const { t, rtl } = useLivexaLanguage();
  const [loggingOut, setLoggingOut] = useState(false);
  const logoutLock = useRef(false);

  useEffect(() => {
    if (!visible) {
      setRoute(null);
    }
  }, [visible]);

  const closeSettings = () => {
    if (logoutLock.current) return;

    if (route !== null) {
      setRoute(null);
      return;
    }

    onClose();
  };

  const performLogout = async () => {
    if (logoutLock.current) return;

    logoutLock.current = true;
    setLoggingOut(true);

    try {
      await onLogout();
    } catch {
      Alert.alert(
        'Unable to log out',
        'Please try again.'
      );
    } finally {
      logoutLock.current = false;
      setLoggingOut(false);
    }
  };

  const confirmLogout = () => {
    if (logoutLock.current) return;

    Alert.alert(
      'Log out?',
      'Are you sure you want to log out of LIVEXA?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Log out',
          style: 'destructive',
          onPress: () => {
            void performLogout();
          },
        },
      ]
    );
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={closeSettings}
    >
      <SafeAreaView style={s.root}>
        <StatusBar barStyle="light-content" />

        <View style={s.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            onPress={closeSettings}
            disabled={loggingOut}
            style={s.backButton}
          >
            <Ionicons
              name="arrow-back"
              size={24}
              color="#F5F7FA"
            />
          </Pressable>

          <Text style={s.headerTitle}>
            {t('Settings and privacy')}
          </Text>

          <View style={s.headerIcon}>
            <Ionicons
              name="settings-outline"
              size={22}
              color="#19F45B"
            />
          </View>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={s.content}
        >
          {SECTIONS.map(section => (
            <View key={section.title} style={s.section}>
              <Text style={[s.sectionTitle, rtl && { textAlign: "right" }]}>
                {t(section.title)}
              </Text>

              <View style={s.card}>
                {section.items.map((item, index) => (
                  <Pressable
                    key={item.label}
                    accessibilityRole="button"
                    accessibilityLabel={t(item.label)}
                    accessibilityState={{
                      disabled: loggingOut || !item.route ||
                        (item.route === 'share' && !onShareProfile),
                    }}
                    disabled={loggingOut || !item.route ||
                      (item.route === 'share' && !onShareProfile)}
                    onPress={() => {
                      if (item.route === 'share') {
                        void onShareProfile?.();
                        return;
                      }

                      if (item.route) setRoute(item.route);
                    }}
                    style={({ pressed }) => [
                      s.item, rtl && { flexDirection: "row-reverse" },
                      index < section.items.length - 1
                        && s.itemDivider,
                      pressed && s.pressed,
                    ]}
                  >
                    <View style={s.iconContainer}>
                      <Ionicons
                        name={item.icon}
                        size={22}
                        color="#19F45B"
                      />
                    </View>

                    <Text style={[s.itemLabel, rtl && { textAlign: "right" }]}>
                      {t(item.label)}
                    </Text>

                    {item.route ? (
                      <Ionicons
                        name="chevron-forward"
                        size={18}
                        color="#798492"
                      />
                    ) : (
                      <Text style={s.pendingLabel}>{t('Coming soon')}</Text>
                    )}
                  </Pressable>
                ))}
              </View>
            </View>
          ))}

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Log out"
            disabled={loggingOut}
            onPress={confirmLogout}
            style={({ pressed }) => [
              s.logout,
              pressed && s.pressed,
            ]}
          >
            {loggingOut ? (
              <ActivityIndicator color="#FF536D" />
            ) : (
              <>
                <Ionicons
                  name="log-out-outline"
                  size={21}
                  color="#FF536D"
                />
                <Text style={s.logoutLabel}>{t('Log Out')}</Text>
              </>
            )}
          </Pressable>

          <View style={s.brandContainer}>
            <Text style={s.brand}>LIVEXA</Text>
          </View>
        </ScrollView>

        <LivexaAccountSettingsScreen
          visible={visible && (route === 'account' || route === 'security')}
          securityOnly={route === 'security'}
          onClose={() => setRoute(null)}
        />

        <LivexaPrivacySettingsScreen
          visible={visible && route === 'privacy'}
          onClose={() => setRoute(null)}
        />

        <LivexaIdentityScreen
          visible={visible && route === 'identity'}
          onClose={() => setRoute(null)}
        />

        <LivexaNotificationSettingsScreen
          visible={visible && route === 'notifications'}
          onClose={() => setRoute(null)}
        />

        <LivexaContentPreferencesScreen
          visible={visible && route === 'contentPreferences'}
          onClose={() => setRoute(null)}
        />

        <LivexaLiveSettingsScreen
          visible={visible && route === 'liveSettings'}
          onClose={() => setRoute(null)}
        />

        {visible && route === 'activity' && (
          <LivexaActivityCenterScreen
            onClose={() => setRoute(null)}
          />
        )}

        <LivexaLanguageScreen
          visible={visible && route === 'language'}
          onClose={() => setRoute(null)}
        />

        <LivexaCommunityGuidelinesScreen
          visible={visible && route === 'communityGuidelines'}
          onClose={() => setRoute(null)}
        />

        <LivexaPrivacyPolicyScreen
          visible={visible && route === 'privacyPolicy'}
          onClose={() => setRoute(null)}
        />

        <LivexaTermsConditionsScreen
          visible={visible && route === 'termsConditions'}
          onClose={() => setRoute(null)}
        />

        <LivexaAboutScreen
          visible={visible && route === 'about'}
          onClose={() => setRoute(null)}
        />

        <CoinsWalletScreen
          visible={visible && route === 'wallet'}
          onClose={() => setRoute(null)}
        />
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
  backButton: {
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
  headerIcon: {
    width: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 24,
    paddingBottom: 40,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    color: '#929BA9',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.1,
    marginLeft: 4,
    marginBottom: 11,
  },
  card: {
    backgroundColor: '#141923',
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#252C38',
    overflow: 'hidden',
  },
  item: {
    minHeight: 65,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
  },
  itemDivider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#252C38',
  },
  iconContainer: {
    width: 39,
    height: 39,
    borderRadius: 12,
    backgroundColor: 'rgba(25,244,91,0.07)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemLabel: {
    flex: 1,
    marginLeft: 13,
    marginRight: 8,
    color: '#F5F7FA',
    fontSize: 15,
    fontWeight: '600',
  },
  pendingLabel: {
    color: '#798492',
    fontSize: 11,
    fontWeight: '500',
  },
  pressed: {
    opacity: 0.7,
  },
  logout: {
    minHeight: 58,
    borderRadius: 17,
    backgroundColor: '#141923',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#252C38',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  logoutLabel: {
    color: '#FF536D',
    fontSize: 15,
    fontWeight: '700',
  },
  brandContainer: {
    alignItems: 'center',
    marginTop: 32,
  },
  brand: {
    color: '#19F45B',
    fontSize: 19,
    fontWeight: '900',
    letterSpacing: 5,
  },
});