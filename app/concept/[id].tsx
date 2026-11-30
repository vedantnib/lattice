// Lesson screen: explanation blocks, then one check question drawn from the lesson's question
// bank. Answering correctly unlocks the practice problem; finishing practice completes the
// concept (see app/practice). Every answer picked is recorded.

import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { canOpen, conceptStatuses } from '../../src/core/progress/unlock';
import { recordAttempt } from '../../src/lib/contentRepo';
import { supabase } from '../../src/lib/supabase';
import type { Question } from '../../src/models';
import { useContent } from '../../src/state/content';
import { useProgress } from '../../src/state/progress';
import { CheckQuestion } from '../../src/ui/CheckQuestion';
import { LessonBlocks } from '../../src/ui/LessonBlocks';
import { radius, space, useTheme } from '../../src/ui/theme';

const pickOne = (questions: Question[]): Question | undefined => questions[Math.floor(Math.random() * questions.length)];

export default function ConceptScreen() {
  const t = useTheme();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { catalog } = useContent();
  const { completed, status: progressStatus } = useProgress();
  const [passed, setPassed] = useState(false);

  const concept = catalog.concepts.find((c) => c.id === id);
  const status = conceptStatuses(catalog, completed).find((s) => s.id === id);
  const lesson = concept?.lesson ?? null;

  // A different question from the bank each time the lesson is opened. Keyed on the lesson id
  // so a background content refresh doesn't swap the question while it's being answered.
  const lessonId = lesson?.id;
  const question = useMemo(() => (lesson ? pickOne(lesson.questions) : undefined), [lessonId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Guards deep links to unknown, draft or locked concepts.
  if (!concept || !lesson || !question || !status || !canOpen(status)) {
    return (
      <View style={styles.center}>
        <Text style={{ color: t.text, fontSize: 16 }}>This concept isn’t available yet.</Text>
      </View>
    );
  }

  const isDone = status.state === 'completed';
  const practice = () => router.push({ pathname: '/practice/[conceptId]', params: { conceptId: concept.id } });
  const record = (chosenIndex: number) => {
    if (supabase && progressStatus === 'ready') {
      recordAttempt(supabase, question.id, chosenIndex).catch((e) => console.warn('Could not record answer', e));
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Stack.Screen options={{ title: concept.title }} />
      <Text style={[styles.title, { color: t.text }]}>{lesson.title}</Text>
      <Text style={[styles.meta, { color: t.muted }]}>{lesson.minutes} min read</Text>

      <LessonBlocks blocks={lesson.blocks} />

      <CheckQuestion key={question.id} question={question} onCorrect={() => setPassed(true)} onAnswer={record} />

      {(passed || isDone) && (
        <>
          <Pressable
            onPress={practice}
            accessibilityRole="button"
            style={({ pressed }) => [styles.button, { backgroundColor: t.accent, opacity: pressed ? 0.8 : 1 }]}
          >
            <Text style={[styles.buttonText, { color: t.card }]}>{isDone ? 'Practice again' : 'Continue to practice →'}</Text>
          </Pressable>
          {!isDone && (
            <Text style={[styles.meta, { color: t.muted, textAlign: 'center', marginTop: 0 }]}>
              Draw a design for a real problem to finish this concept.
            </Text>
          )}
          {isDone && (
            <Pressable onPress={() => router.back()} accessibilityRole="button" style={styles.linkButton}>
              <Text style={[styles.buttonText, { color: t.accent }]}>Back to map</Text>
            </Pressable>
          )}
        </>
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
  linkButton: { alignItems: 'center', padding: space.sm },
});
