import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, StyleSheet, Image, type StyleProp, type TextStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../supabaseClient';

type Kind = 'video' | 'comment' | 'photo' | 'story';

type Candidate = {
  target_id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
};

type Link = {
  target_id: string;
  mention_username: string;
};

export function LivexaMentionSuggestions({
  value,
  onChangeText,
  enabled = true,
  maxLength,
}: {
  value: string;
  onChangeText: (value: string) => void;
  enabled?: boolean;
  maxLength?: number;
}) {
  const match = /(^|[^A-Za-z0-9_.@])@([A-Za-z0-9_.]*)$/.exec(value);
  const prefix = match?.[2] ?? null;

  const [result, setResult] = useState<{
    prefix: string;
    rows: Candidate[];
  } | null>(null);

  useEffect(() => {
    setResult(null);

    if (!enabled || prefix === null || prefix.length > 40) return;

    let cancelled = false;

    const timer = setTimeout(() => {
      void (async () => {
        try {
          const { data: auth } = await supabase.auth.getSession();
          const uid = auth.session?.user.id;

          if (!uid || cancelled) return;

          const { data, error } = await supabase.rpc(
            'livexa_search_mention_targets',
            {
              p_expected_user_id: uid,
              p_prefix: prefix,
            }
          );

          const { data: current } = await supabase.auth.getSession();

          if (
            cancelled || error ||
            current.session?.user.id !== uid
          ) return;

          setResult({
            prefix,
            rows: (data ?? []) as Candidate[],
          });
        } catch {
          // A failed suggestion request must not block typing.
        }
      })();
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [prefix, enabled]);

  const rows = enabled && prefix !== null && result?.prefix === prefix
    ? result.rows
    : [];

  if (!rows.length || !match) return null;

  return (
    <View style={s.panel}>
      {rows.map(row => (
        <Pressable
          key={row.target_id}
          style={s.row}
          onPress={() => {
            const start = value.length - (prefix?.length ?? 0) - 1;
            const next = value.slice(0, start) + '@' + row.username + ' ';

            if (maxLength && next.length > maxLength) return;

            onChangeText(next);
            setResult(null);
          }}
        >
          <View style={s.avatar}>
            {row.avatar_url && /^https?:\/\//i.test(row.avatar_url) ? (
              <Image source={{ uri: row.avatar_url }} style={s.image} />
            ) : (
              <Ionicons name="person-outline" size={18} color="#19F45B" />
            )}
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.name} numberOfLines={1}>
              {row.display_name || row.username}
            </Text>
            <Text style={s.handle}>@{row.username}</Text>
          </View>
        </Pressable>
      ))}
    </View>
  );
}

export function LivexaMentionText({
  kind, sourceId, text, style, numberOfLines, onOpenProfile,
}: {
  kind: Kind;
  sourceId: string;
  text: string;
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
  onOpenProfile?: (id: string) => void;
}) {
  const value = text ?? '';
  const key = `${kind}:${sourceId}:${value}`;

  const [result, setResult] = useState<{
    key: string;
    links: Link[];
  } | null>(null);

  useEffect(() => {
    setResult(null);

    if (!value.includes('@') || !sourceId) return;

    let cancelled = false;

    void (async () => {
      try {
        const { data: auth } = await supabase.auth.getSession();
        const uid = auth.session?.user.id;
        if (!uid) return;

        const { data, error } = await supabase.rpc(
          'livexa_get_content_mentions',
          { p_kind: kind, p_source_id: sourceId }
        );

        const { data: current } = await supabase.auth.getSession();

        if (!cancelled && !error && current.session?.user.id === uid) {
          setResult({ key, links: (data ?? []) as Link[] });
        }
      } catch {
        // If verification fails, display plain text.
      }
    })();

    return () => { cancelled = true; };
  }, [key]);

  const links = new Map(
    (result?.key === key ? result.links : []).map(link => [
      link.mention_username.toLowerCase(),
      link.target_id,
    ])
  );

  const parts: { text: string; targetId?: string }[] = [];
  const pattern = /(^|[^A-Za-z0-9_.@])@([A-Za-z0-9_]+(?:\.[A-Za-z0-9_]+)*)/g;

  let match: RegExpExecArray | null;
  let cursor = 0;

  while ((match = pattern.exec(value)) !== null) {
    const start = match.index + match[1].length;
    const end = pattern.lastIndex;

    if (start > cursor) {
      parts.push({ text: value.slice(cursor, start) });
    }

    parts.push({
      text: value.slice(start, end),
      targetId: links.get(match[2].toLowerCase()),
    });

    cursor = end;
  }

  if (cursor < value.length) {
    parts.push({ text: value.slice(cursor) });
  }

  const openVerified = async (id: string) => {
    try {
      const { data, error } = await supabase.rpc(
        'livexa_get_content_mentions',
        { p_kind: kind, p_source_id: sourceId }
      );

      if (!error && ((data ?? []) as Link[]).some(link => link.target_id === id)) {
        onOpenProfile?.(id);
      }
    } catch {
      // Do not navigate when access cannot be verified.
    }
  };

  return (
    <Text style={style} numberOfLines={numberOfLines}>
      {parts.map((part, index) => (
        <Text
          key={index}
          style={part.targetId && onOpenProfile ? s.link : undefined}
          onPress={part.targetId && onOpenProfile
            ? () => void openVerified(part.targetId!)
            : undefined}
        >
          {part.text}
        </Text>
      ))}
    </Text>
  );
}

const s = StyleSheet.create({
  panel: {
    backgroundColor: '#141923',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#252C38',
    padding: 5,
    marginVertical: 5,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 9,
  },
  avatar: {
    width: 35,
    height: 35,
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: '#12241C',
    alignItems: 'center',
    justifyContent: 'center',
  },
  image: { width: '100%', height: '100%' },
  name: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  handle: { color: '#929BA9', fontSize: 11, marginTop: 2 },
  link: { color: '#19F45B', fontWeight: '700' },
});