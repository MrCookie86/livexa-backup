import React, { useEffect, useRef, useState } from 'react';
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
  Alert,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  LIVEXA_LANGUAGES,
  saveLivexaLanguage,
  useLivexaLanguage,
} from './LivexaLanguageEngine';

type Props = {
  visible: boolean;
  onClose: () => void;
};

export default function LivexaLanguageScreen({
  visible,
  onClose,
}: Props) {
  const { language, ready, rtl, t } = useLivexaLanguage();

  const [selected, setSelected] = useState(language.code);
  const [query, setQuery] = useState('');
  const [saving, setSaving] = useState(false);
  const lock = useRef(false);

  useEffect(() => {
    if (visible) {
      setSelected(language.code);
      setQuery('');
    }
  }, [visible, language.code]);

  const close = () => {
    if (!lock.current) onClose();
  };

  const save = async () => {
    if (lock.current || !ready) return;

    lock.current = true;
    setSaving(true);

    try {
      await saveLivexaLanguage(selected);
      onClose();
    } catch {
      Alert.alert(
        'Unable to save language',
        'Please try again.'
      );
    } finally {
      lock.current = false;
      setSaving(false);
    }
  };

  const search = query.trim().toLowerCase();

  const filtered = LIVEXA_LANGUAGES.filter(lang =>
    (lang.name + ' ' + lang.nativeName + ' ' + lang.code)
      .toLowerCase()
      .includes(search)
  );

  return (
    <Modal
      visible={visible}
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
            disabled={saving}
            onPress={close}
            style={s.back}
          >
            <Ionicons
              name="arrow-back"
              size={24}
              color="#F5F7FA"
            />
          </Pressable>

          <Text style={s.title}>
            {t('Language')}
          </Text>

          <Pressable
            accessibilityRole="button"
            disabled={saving || !ready}
            onPress={() => void save()}
            style={s.done}
          >
            {saving ? (
              <ActivityIndicator color="#19F45B" />
            ) : (
              <Text style={s.doneText}>{t('Done')}</Text>
            )}
          </Pressable>
        </View>

        <View style={s.search}>
          <Ionicons
            name="search-outline"
            size={21}
            color="#929BA9"
          />

          <TextInput
            style={[
              s.input,
              rtl && { textAlign: 'right' },
            ]}
            value={query}
            onChangeText={setQuery}
            placeholder={t('Search languages')}
            placeholderTextColor="#929BA9"
            autoCorrect={false}
          />
        </View>

        <Text style={[
          s.note,
          rtl && { textAlign: 'right' },
        ]}>
          {t('Some screens may still appear in English.')}
        </Text>

        {!ready ? (
          <ActivityIndicator
            color="#19F45B"
            style={{ marginTop: 40 }}
          />
        ) : (
          <ScrollView
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={s.content}
          >
            <View style={s.card}>
              {filtered.map((lang, index) => (
                <Pressable
                  key={lang.code}
                  accessibilityRole="radio"
                  accessibilityState={{
                    checked: selected === lang.code,
                  }}
                  disabled={saving}
                  onPress={() => setSelected(lang.code)}
                  style={[
                    s.item,
                    rtl && { flexDirection: 'row-reverse' },
                    index < filtered.length - 1 && s.divider,
                  ]}
                >
                  <View style={s.itemContent}>
                    <Text style={[
                      s.nativeName,
                      (rtl || lang.rtl) && {
                        textAlign: 'right',
                      },
                    ]}>
                      {lang.nativeName}
                    </Text>

                    {lang.nativeName !== lang.name && (
                      <Text style={[
                        s.englishName,
                        rtl && { textAlign: 'right' },
                      ]}>
                        {lang.name}
                      </Text>
                    )}
                  </View>

                  <Ionicons
                    name={
                      selected === lang.code
                        ? 'checkmark-circle'
                        : 'ellipse-outline'
                    }
                    size={24}
                    color={
                      selected === lang.code
                        ? '#19F45B'
                        : '#637080'
                    }
                  />
                </Pressable>
              ))}
            </View>
          </ScrollView>
        )}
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
    minHeight: 64,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#252C38',
  },
  back: {
    width: 44,
    height: 44,
    justifyContent: 'center',
  },
  title: {
    flex: 1,
    color: '#F5F7FA',
    textAlign: 'center',
    fontSize: 18,
    fontWeight: '800',
  },
  done: {
    minWidth: 44,
    paddingLeft: 8,
    paddingVertical: 12,
    alignItems: 'center',
  },
  doneText: {
    color: '#19F45B',
    fontSize: 15,
    fontWeight: '700',
  },
  search: {
    margin: 16,
    minHeight: 48,
    borderRadius: 14,
    backgroundColor: '#141923',
    borderColor: '#252C38',
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    flexDirection: 'row',
    paddingHorizontal: 14,
    gap: 10,
  },
  input: {
    flex: 1,
    color: '#F5F7FA',
    fontSize: 15,
  },
  note: {
    color: '#929BA9',
    fontSize: 12,
    lineHeight: 18,
    marginHorizontal: 20,
    marginBottom: 16,
  },
  content: {
    paddingHorizontal: 16,
    paddingBottom: 40,
  },
  card: {
    borderRadius: 18,
    backgroundColor: '#141923',
    overflow: 'hidden',
    borderColor: '#252C38',
    borderWidth: StyleSheet.hairlineWidth,
  },
  item: {
    minHeight: 64,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  divider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#252C38',
  },
  itemContent: {
    flex: 1,
  },
  nativeName: {
    color: '#F5F7FA',
    fontSize: 16,
    fontWeight: '600',
  },
  englishName: {
    color: '#929BA9',
    marginTop: 4,
    fontSize: 12,
  },
});