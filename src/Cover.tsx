import { SymbolView } from 'expo-symbols';
import { Image, StyleSheet, View } from 'react-native';

type Props = { artwork: string | null; size: number; radius: number };

/** The cover of a song, or a note in its place when it has none. */
export function Cover({ artwork, size, radius }: Props) {
  return (
    <View style={[styles.cover, { width: size, height: size, borderRadius: radius }]}>
      {artwork ? (
        <Image source={{ uri: artwork }} style={StyleSheet.absoluteFill} />
      ) : (
        <SymbolView name="music.note" size={size * 0.4} tintColor="rgba(255, 255, 255, 0.3)" />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  cover: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden', backgroundColor: '#26262c' },
});
