// Lesson screen: explanation blocks, then a check question that completes the concept.
// Practice problems (card 13) will slot in after the check question.

import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { catalog } from '../../content';
import { canOpen, conceptStatuses } from '../../src/core/progress/unlock';
import { useProgress } from '../../src/state/progress';
import { CheckQuestion } from '../../src/ui/CheckQuestion';
import { LessonBlocks } from '../../src/ui/LessonBlocks';
import { radius, space, useTheme } from '../../src/ui/theme';

export default function ConceptScreen() {
  const t = useTheme();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { completed, markComplete } = useProgress();
  const [passed, setPassed] = useState(false);

  const concept = catalog.concepts.find((c) => c.id === id);
  const status = conceptStatuses(catalog, completed).find((s) => s.id === id);

  // Guards deep links to unknown, draft or locked concepts.
  if (!concept || !status || !canOpen(status)) {
    return (
      <View style={styles.center}>
        <Text style={{ color: t.text, fontSize: 16 }}>This concept isn’t available yet.</Text>
      </View>
    );
  }

  const isDone = status.state === 'completed';
  const finish = () => {
    markComplete(concept.id);
    router.back();
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Stack.Screen options={{ title: concept.title }} />
      <Text style={[styles.title, { color: t.text }]}>{concept.lesson.title}</Text>
      <Text style={[styles.meta, { color: t.muted }]}>{concept.lesson.minutes} min read</Text>

      <LessonBlocks blocks={concept.lesson.blocks} />

      <CheckQuestion question={concept.lesson.check} onCorrect={() => setPassed(true)} />

      {(passed || isDone) && (
        <Pressable
          onPress={finish}
          accessibilityRole="button"
          style={({ pressed }) => [styles.button, { backgroundColor: t.accent, opacity: pressed ? 0.8 : 1 }]}
        >
          <Text style={[styles.buttonText, { color: t.card }]}>{isDone ? 'Back to map' : 'Mark complete'}</Text>
        </Pressable>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: space.lg, gap: space.lg, paddingBottom: 48, maxWidth: 720, width: '100%', alignSelf: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xl },
  title: { fontSize: 26, fontWeight: '700', lineHeight: 32 },
  meta: { fontSize: 14, marginTop: -space.sm },
  button: { borderRadius: radius, paddingVertical: space.md, alignItems: 'center' },
  buttonText: { fontSize: 16, fontWeight: '600' },
});
