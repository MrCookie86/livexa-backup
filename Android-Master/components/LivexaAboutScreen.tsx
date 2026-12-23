import React from 'react';
import {
  View,
  Text,
  Modal,
  Pressable,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';

type Props = {
  visible: boolean;
  onClose: () => void;
};

export default function LivexaAboutScreen({
  visible,
  onClose,
}: Props) {
  const version = Constants.expoConfig?.version;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
    >
      <SafeAreaView style={s.root}>
        <StatusBar barStyle="light-content" />

        <View style={s.header}>
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            style={s.back}
          >
            <Ionicons name="arrow-back" size={24} color="#F5F7FA" />
          </Pressable>

          <Text style={s.headerTitle}>About LIVEXA</Text>

          <View style={s.headerSpacer} />
        </View>

        <ScrollView contentContainerStyle={s.content}>
          <View style={s.brandCard}>
            <View style={s.brandIcon}>
              <Ionicons
                name="radio-outline"
                size={42}
                color="#19F45B"
              />
            </View>

            <Text style={s.brand}>LIVEXA</Text>

            <Text style={s.tagline}>
              The Future of Live Connection
            </Text>

            <Text style={s.description}>
              Discover creators, connect with people, share moments,
              and experience live entertainment.
            </Text>
          </View>

          <View style={s.infoCard}>
            <View style={s.infoRow}>
              <Ionicons
                name="information-circle-outline"
                size={22}
                color="#19F45B"
              />

              <Text style={s.infoLabel}>App version</Text>

              <Text style={s.infoValue}>
                {version || 'Unavailable'}
              </Text>
            </View>
          </View>
        </ScrollView>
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
  back: {
    width: 42,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    flex: 1,
    textAlign: 'center',
    color: '#F5F7FA',
    fontSize: 18,
    fontWeight: '800',
  },
  headerSpacer: {
    width: 42,
  },
  content: {
    padding: 16,
    paddingBottom: 40,
    gap: 20,
  },
  brandCard: {
    backgroundColor: '#141923',
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#252C38',
    paddingVertical: 34,
    paddingHorizontal: 22,
    alignItems: 'center',
  },
  brandIcon: {
    width: 84,
    height: 84,
    borderRadius: 24,
    backgroundColor: 'rgba(25,244,91,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(25,244,91,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  brand: {
    color: '#19F45B',
    fontSize: 32,
    fontWeight: '900',
    letterSpacing: 5,
    marginTop: 22,
  },
  tagline: {
    color: '#F5F7FA',
    fontSize: 15,
    fontWeight: '600',
    marginTop: 8,
    textAlign: 'center',
  },
  description: {
    color: '#929BA9',
    fontSize: 13,
    lineHeight: 21,
    textAlign: 'center',
    marginTop: 18,
  },
  infoCard: {
    backgroundColor: '#141923',
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#252C38',
  },
  infoRow: {
    minHeight: 65,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  infoLabel: {
    flex: 1,
    color: '#F5F7FA',
    fontSize: 15,
    fontWeight: '600',
  },
  infoValue: {
    color: '#19F45B',
    fontSize: 14,
    fontWeight: '600',
  },
});