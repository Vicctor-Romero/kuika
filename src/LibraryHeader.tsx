import { SymbolView, type SFSymbol } from 'expo-symbols';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { colors } from './theme';

type Props = {
  title: string;
  count: string;
  scanning: boolean;
  onChangeFolder: () => void;
  query: string;
  onSearch: (query: string) => void;
  /** There is at least one song to play. */
  playable: boolean;
  onPlayAll: (mixed: boolean) => void;
};

/** Folder name, search field and the buttons that play everything, above the songs. */
export function LibraryHeader(props: Props) {
  const { title, count, scanning, onChangeFolder, query, onSearch, playable, onPlayAll } = props;
  return (
    <View style={styles.header}>
      <View style={styles.top}>
        <View style={styles.titles}>
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
          <Text style={styles.count}>{count}</Text>
        </View>
        {scanning ? <ActivityIndicator color={colors.secondary} /> : null}
        <Pressable onPress={onChangeFolder} hitSlop={12} accessibilityLabel="Change folder">
          <SymbolView name="folder" size={24} tintColor={colors.secondary} />
        </Pressable>
      </View>

      <View style={styles.search}>
        <SymbolView name="magnifyingglass" size={18} tintColor={colors.secondary} />
        <TextInput
          style={styles.input}
          value={query}
          onChangeText={onSearch}
          placeholder="Search songs"
          placeholderTextColor={colors.secondary}
          selectionColor={colors.accent}
          autoCorrect={false}
          autoCapitalize="none"
          returnKeyType="search"
          clearButtonMode="always"
          keyboardAppearance="dark"
        />
      </View>

      {playable && !query.trim() ? (
        <View style={styles.buttons}>
          <PlayButton icon="play.fill" label="Play" onPress={() => onPlayAll(false)} />
          <PlayButton icon="shuffle" label="Shuffle" onPress={() => onPlayAll(true)} />
        </View>
      ) : null}
    </View>
  );
}

function PlayButton({ icon, label, onPress }: { icon: SFSymbol; label: string; onPress: () => void }) {
  return (
    <Pressable
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
      onPress={onPress}
      accessibilityLabel={`${label} all songs`}>
      <SymbolView name={icon} size={18} tintColor={colors.accent} />
      <Text style={styles.buttonText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 4, gap: 14 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  titles: { flex: 1 },
  title: { color: colors.text, fontSize: 30, fontWeight: '800' },
  count: { color: colors.secondary, fontSize: 13, marginTop: 2 },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 44,
    paddingHorizontal: 14,
    borderRadius: 22,
    backgroundColor: colors.field,
  },
  input: { flex: 1, height: 44, color: colors.text, fontSize: 17 },
  buttons: { flexDirection: 'row', gap: 12 },
  button: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.field,
  },
  pressed: { opacity: 0.6 },
  buttonText: { color: colors.accent, fontSize: 17, fontWeight: '600' },
});
