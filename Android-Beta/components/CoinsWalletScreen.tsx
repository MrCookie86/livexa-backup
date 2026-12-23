import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../supabaseClient';
import LivexaCreatorFinanceScreen from './LivexaCreatorFinanceScreen';

type Props = {
  visible: boolean;
  onClose: () => void;
};

type Recharge = {
  recharge_id: string;
  coin_amount: number;
  status: string;
  created_at: string;
};

const PACKAGES = [70, 350, 700, 1400, 3500, 7000];

export default function CoinsWalletScreen({ visible, onClose }: Props) {
  const [financeVisible, setFinanceVisible] = useState(false);
  const [balance, setBalance] = useState(0);
  const [history, setHistory] = useState<Recharge[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const loadWallet = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const { data: auth, error: authError } =
        await supabase.auth.getUser();

      if (authError || !auth.user) {
        throw new Error('Please sign in to view your wallet.');
      }

      const [walletResult, historyResult] = await Promise.all([
        supabase
          .from('gift_wallets')
          .select('coin_balance')
          .eq('user_id', auth.user.id)
          .maybeSingle(),

        supabase
          .from('coin_recharges')
          .select('recharge_id, coin_amount, status, created_at')
          .eq('user_id', auth.user.id)
          .order('created_at', { ascending: false })
          .limit(20),
      ]);

      if (walletResult.error) throw walletResult.error;
      if (historyResult.error) throw historyResult.error;

      setBalance(Number(walletResult.data?.coin_balance ?? 0));
      setHistory((historyResult.data ?? []) as Recharge[]);
    } catch (err: any) {
      setError(err?.message ?? 'Unable to load wallet.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!visible) {
      setFinanceVisible(false);
      return;
    }
    void loadWallet();
  }, [visible, loadWallet]);

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.screen}>
        <View style={styles.header}>
          <Pressable onPress={onClose} hitSlop={12}>
            <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
          </Pressable>

          <Text style={styles.headerTitle}>Balance & Wallet</Text>

          <Pressable onPress={() => void loadWallet()} hitSlop={12}>
            <Ionicons name="refresh" size={22} color="#EFC66B" />
          </Pressable>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.content}
        >
          <View style={styles.walletCards}>
            <View style={styles.walletMiniCard}>
              <Ionicons name="star" size={25} color="#F6C453" />
              <Text style={styles.miniLabel}>My Coins</Text>
              {loading ? (
                <ActivityIndicator color="#19F45B" />
              ) : (
                <Text style={styles.miniValue}>
                  {error ? '--' : balance.toLocaleString('en-US')}
                </Text>
              )}
              <Text style={styles.miniHint}>Available balance</Text>
            </View>

            <View style={styles.walletMiniCard}>
              <Ionicons name="diamond" size={25} color="#D6A0FF" />
              <Text style={styles.miniLabel}>Diamonds</Text>
              <Text style={styles.miniPending}>Not available</Text>
              <Text style={styles.miniHint}>Connection pending</Text>
            </View>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Creator Earnings and Withdrawals"
            onPress={() => setFinanceVisible(true)}
            style={styles.earningsPanel}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Ionicons name="cash-outline" size={27} color="#EFC66B" />
              <View style={{ flex: 1 }}>
                <Text style={styles.panelTitle}>Creator Earnings &amp; Withdrawals</Text>
                <Text style={styles.miniHint}>USD earnings, withdrawal history and payment providers</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color="#EFC66B" />
            </View>
          </Pressable>

          <Text style={styles.sectionTitle}>Creator Center</Text>

          <View style={styles.creatorGrid}>
            {[
              ['gift-outline', 'LIVE Rewards'],
              ['bar-chart-outline', 'Monetization'],
              ['ribbon-outline', 'Campaigns'],
              ['people-outline', 'Subscriptions'],
            ].map(([icon, label]) => (
              <View key={label} style={styles.creatorTile}>
                <Ionicons
                  name={icon as any}
                  size={25}
                  color="#19F45B"
                />
                <Text style={styles.creatorTileText}>
                  {label}
                </Text>
                <Text style={styles.creatorSoon}>Coming soon</Text>
              </View>
            ))}
          </View>
          {!!error && <Text style={styles.error}>{error}</Text>}

          <Text style={styles.heading}>Recharge Coins</Text>
          <Text style={styles.subheading}>
            Select a package
          </Text>

          <View style={styles.packages}>
            {PACKAGES.map((amount) => (
              <View key={amount} style={styles.package}>
                <View style={styles.packageTop}>
                  <Ionicons
                    name="star"
                    size={19}
                    color="#F2C65F"
                  />
                  <Text style={styles.packageAmount}>
                    {amount.toLocaleString('en-US')}
                  </Text>
                </View>

                <Text style={styles.packageLabel}>Coins</Text>

                <View style={styles.unavailable}>
                  <Text style={styles.unavailableText}>
                    Coming Soon
                  </Text>
                </View>
              </View>
            ))}
          </View>

          <View style={styles.historyHeader}>
            <Text style={styles.heading}>Recharge History</Text>
            <Ionicons
              name="receipt-outline"
              size={20}
              color="#A3A3A3"
            />
          </View>

          {history.length === 0 ? (
            <Text style={styles.empty}>
              No recharge transactions yet
            </Text>
          ) : (
            history.map((item) => (
              <View key={item.recharge_id} style={styles.historyRow}>
                <View>
                  <Text style={styles.historyCoins}>
                    {Number(item.coin_amount).toLocaleString('en-US')} Coins
                  </Text>
                  <Text style={styles.historyDate}>
                    {new Date(item.created_at).toLocaleDateString()}
                  </Text>
                </View>

                <Text style={styles.historyStatus}>
                  {item.status.toUpperCase()}
                </Text>
              </View>
            ))
          )}

          <Text style={styles.disclaimer}>
            Coin purchases are not yet enabled. Coins will only
            be credited after verified payment.
          </Text>
        </ScrollView>
        <LivexaCreatorFinanceScreen
          visible={visible && financeVisible}
          onClose={() => setFinanceVisible(false)}
        />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  earningsHero: {
    alignItems: 'center',
    paddingVertical: 32,
    paddingHorizontal: 16,
  },
  earningsCaption: {
    color: '#AAB3C2',
    fontSize: 14,
  },
  earningsUnavailable: {
    color: '#FFFFFF',
    fontSize: 25,
    fontWeight: '800',
    marginTop: 15,
    textAlign: 'center',
  },
  earningsCurrency: {
    color: '#8993A5',
    fontSize: 12,
    marginTop: 9,
    textAlign: 'center',
  },
  walletCards: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  walletMiniCard: {
    width: '48.5%',
    backgroundColor: '#191F2C',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#293243',
    padding: 16,
    minHeight: 160,
  },
  miniLabel: {
    color: '#DDE2EB',
    fontSize: 14,
    marginTop: 12,
  },
  miniValue: {
    color: '#FFFFFF',
    fontSize: 26,
    fontWeight: '900',
    marginTop: 7,
  },
  miniPending: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
    marginTop: 12,
  },
  miniHint: {
    color: '#919BAD',
    fontSize: 11,
    marginTop: 8,
  },
  earningsPanel: {
    backgroundColor: '#191F2C',
    borderRadius: 18,
    padding: 17,
    marginBottom: 24,
  },
  panelTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 10,
  },
  earningsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: '#293243',
  },
  rowLabel: {
    color: '#C3CAD6',
    fontSize: 13,
    flexShrink: 1,
  },
  rowPending: {
    color: '#8C96A7',
    fontSize: 12,
    flexShrink: 1,
    textAlign: 'right',
  },
  sectionTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 14,
  },
  creatorGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 25,
  },
  creatorTile: {
    width: '48.5%',
    backgroundColor: '#191F2C',
    borderRadius: 16,
    padding: 16,
    marginBottom: 10,
    minHeight: 116,
  },
  creatorTileText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
    marginTop: 12,
  },
  creatorSoon: {
    color: '#8691A3',
    fontSize: 10,
    marginTop: 5,
  },
  screen: {
    flex: 1,
    backgroundColor: '#080B12',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 52,
    paddingBottom: 18,
    borderBottomWidth: 1,
    borderBottomColor: '#24242A',
  },
  headerTitle: {
    color: '#FFFFFF',
    fontSize: 19,
    fontWeight: '800',
  },
  content: {
    padding: 18,
    paddingBottom: 50,
  },
  balanceCard: {
    alignItems: 'center',
    paddingVertical: 28,
    borderRadius: 22,
    backgroundColor: '#211B13',
    borderWidth: 1,
    borderColor: '#73582C',
    marginBottom: 25,
  },
  coinIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#F4C766',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  balanceLabel: {
    color: '#D4C19C',
    fontSize: 14,
  },
  balance: {
    color: '#FFD77B',
    fontSize: 38,
    fontWeight: '900',
    marginTop: 6,
  },
  balanceHint: {
    color: '#AFA18A',
    fontSize: 12,
    marginTop: 6,
  },
  heading: {
    color: '#FFFFFF',
    fontSize: 19,
    fontWeight: '800',
  },
  subheading: {
    color: '#9999A2',
    fontSize: 13,
    marginTop: 5,
    marginBottom: 16,
  },
  packages: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 28,
  },
  package: {
    width: '31.5%',
    backgroundColor: '#19191F',
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#3C3428',
    alignItems: 'center',
    paddingVertical: 15,
    marginBottom: 10,
  },
  packageTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  packageAmount: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
  },
  packageLabel: {
    color: '#BABAC2',
    fontSize: 12,
    marginTop: 4,
  },
  unavailable: {
    marginTop: 12,
    backgroundColor: '#353139',
    borderRadius: 12,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  unavailableText: {
    color: '#AFA9B2',
    fontSize: 10,
    fontWeight: '700',
  },
  historyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  empty: {
    color: '#888892',
    textAlign: 'center',
    paddingVertical: 25,
  },
  historyRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#292930',
  },
  historyCoins: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  historyDate: {
    color: '#888892',
    fontSize: 12,
    marginTop: 4,
  },
  historyStatus: {
    color: '#DCC27E',
    fontSize: 11,
    fontWeight: '700',
  },
  disclaimer: {
    color: '#777782',
    fontSize: 11,
    lineHeight: 17,
    textAlign: 'center',
    marginTop: 24,
  },
  error: {
    color: '#FF7777',
    marginBottom: 15,
    textAlign: 'center',
  },
});