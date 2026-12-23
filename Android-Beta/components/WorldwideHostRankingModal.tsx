import React, { useCallback, useEffect, useState } from 'react';
import {
  Modal,
  View,
  Text,
  Pressable,
  ScrollView,
  Image,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../supabaseClient';

type RankingPeriod = 'hourly' | 'weekly';

type HostRank = {
  host_id: string;
  display_name: string | null;
  username: string | null;
  avatar_url: string | null;
  ranking_points: number;
  gifts_received: number;
  rank_position: number;
};

type Props = {
  visible: boolean;
  onClose: () => void;
};

const getNextReset = (period: RankingPeriod) => {
  const date = new Date();

  if (period === 'hourly') {
    date.setUTCHours(date.getUTCHours() + 1, 0, 0, 0);
  } else {
    const days = (8 - date.getUTCDay()) % 7 || 7;
    date.setUTCDate(date.getUTCDate() + days);
    date.setUTCHours(0, 0, 0, 0);
  }

  return date.toISOString();
};

export default function WorldwideHostRankingModal({
  visible,
  onClose,
}: Props) {
  const [period, setPeriod] = useState<RankingPeriod>('hourly');
  const [hosts, setHosts] = useState<HostRank[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  const refresh = useCallback(() => {
    setRefreshKey(v => v + 1);
  }, []);

  useEffect(() => {
    if (!visible) return;

    let active = true;

    const load = async () => {
      setLoading(true);
      setError('');
      setHosts([]);

      try {
        const { data, error: rpcError } = await supabase.rpc(
          'get_worldwide_host_ranking',
          { p_period: period }
        );

        if (!active) return;

        if (rpcError) throw rpcError;

        setHosts((data ?? []) as HostRank[]);
      } catch (e: any) {
        if (active) {
          setError(e?.message ?? 'Could not load ranking');
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    load();

    return () => {
      active = false;
    };
  }, [visible, period, refreshKey]);

  const medals = ['#FFD76B', '#D6DFE8', '#E9A878'];

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={{
        flex: 1,
        justifyContent: 'flex-end',
        backgroundColor: 'rgba(0,0,0,0.65)',
      }}>
        <View style={{
          height: '82%',
          backgroundColor: '#0A0B14',
          borderTopLeftRadius: 26,
          borderTopRightRadius: 26,
          paddingTop: 20,
          paddingHorizontal: 16,
        }}>
          <View style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}>
            <View>
              <Text style={{
                color: '#FFFFFF',
                fontSize: 21,
                fontWeight: '900',
              }}>
                Worldwide Rankings
              </Text>
              <Text style={{
                color: '#ADB1C3',
                fontSize: 12,
                marginTop: 4,
              }}>
                Global LIVE Host Leaderboard
              </Text>
            </View>

            <Pressable onPress={onClose} hitSlop={12}>
              <Ionicons name="close" size={28} color="#FFFFFF" />
            </Pressable>
          </View>

          <View style={{
            flexDirection: 'row',
            marginTop: 22,
            backgroundColor: '#181B2A',
            borderRadius: 16,
            padding: 4,
          }}>
            {(['hourly', 'weekly'] as RankingPeriod[]).map(item => (
              <Pressable
                key={item}
                onPress={() => setPeriod(item)}
                style={{
                  flex: 1,
                  height: 42,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: 13,
                  backgroundColor:
                    period === item ? '#FF2457' : 'transparent',
                }}
              >
                <Text style={{
                  color: '#FFFFFF',
                  fontSize: 14,
                  fontWeight: '800',
                }}>
                  {item === 'hourly' ? 'Hourly' : 'Weekly'}
                </Text>
              </Pressable>
            ))}
          </View>

          <View style={{
            marginTop: 14,
            marginBottom: 12,
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}>
            <Text style={{ color: '#B9B9CE', fontSize: 11 }}>
              Resets: {getNextReset(period).replace('T', ' ').slice(0, 16)} UTC
            </Text>
            <Pressable onPress={refresh}>
              <Ionicons name="refresh" size={21} color="#FFFFFF" />
            </Pressable>
          </View>

          {loading ? (
            <ActivityIndicator
              size="large"
              color="#FF2457"
              style={{ marginTop: 60 }}
            />
          ) : error ? (
            <Text style={{
              color: '#FF8299',
              textAlign: 'center',
              marginTop: 45,
            }}>
              {error}
            </Text>
          ) : hosts.length === 0 ? (
            <View style={{
              alignItems: 'center',
              marginTop: 75,
            }}>
              <Ionicons
                name="trophy-outline"
                size={48}
                color="#777A94"
              />
              <Text style={{
                color: '#FFFFFF',
                fontSize: 16,
                fontWeight: '700',
                marginTop: 15,
              }}>
                No ranked hosts yet
              </Text>
              <Text style={{
                color: '#A3A6BC',
                fontSize: 12,
                marginTop: 8,
              }}>
                Rankings begin with eligible LIVE gifts.
              </Text>
            </View>
          ) : (
            <ScrollView showsVerticalScrollIndicator={false}>
              {hosts.map((host, index) => (
                <View
                  key={host.host_id}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    paddingVertical: 12,
                    borderBottomWidth: 1,
                    borderBottomColor: '#222436',
                  }}
                >
                  <Text style={{
                    width: 35,
                    color: index < 3 ? medals[index] : '#FFFFFF',
                    fontSize: 17,
                    fontWeight: '900',
                  }}>
                    {host.rank_position}
                  </Text>

                  {host.avatar_url ? (
                    <Image
                      source={{ uri: host.avatar_url }}
                      style={{
                        width: 44,
                        height: 44,
                        borderRadius: 22,
                      }}
                    />
                  ) : (
                    <View style={{
                      width: 44,
                      height: 44,
                      borderRadius: 22,
                      backgroundColor: '#25283A',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}>
                      <Ionicons name="person" size={23} color="#FFFFFF" />
                    </View>
                  )}

                  <View style={{ flex: 1, marginLeft: 10 }}>
                    <Text style={{
                      color: '#FFFFFF',
                      fontSize: 13,
                      fontWeight: '800',
                    }} numberOfLines={1}>
                      {host.display_name || 'Live Creator'}
                    </Text>
                    <Text style={{
                      color: '#A6A9BF',
                      fontSize: 11,
                      marginTop: 3,
                    }}>
                      @{host.username || 'host'}
                    </Text>
                  </View>

                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={{
                      color: index < 3 ? medals[index] : '#FFFFFF',
                      fontWeight: '900',
                      fontSize: 13,
                    }}>
                      {Number(host.ranking_points).toLocaleString()}
                    </Text>
                    <Text style={{
                      color: '#999DB2',
                      fontSize: 10,
                    }}>
                      Points
                    </Text>
                  </View>
                </View>
              ))}
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
}