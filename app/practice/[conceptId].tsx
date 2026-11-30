// Practice screen (card 13). Two phases:
//   1. Draw: the student reads the prompt (hints on request) and draws a design.
//   2. Compare: their drawing next to the reference design and notes; they tick which rubric
//      items they covered, then finish. Finishing records the attempt and completes the concept.
// The drawing is saved to `diagrams` (linked to the problem) when they move to Compare, and
// reloaded next time they open the problem.

import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { checkedIdsToSave, readyToCompare, scoreRubric } from '../../src/core/practice/rubric';
import { canOpen, conceptStatuses } from '../../src/core/progress/unlock';
import { loadLatestDiagram, saveDiagram } from '../../src/lib/diagramRepo';
import { recordPracticeAttempt } from '../../src/lib/practiceRepo';
import { describeProgressError } from '../../src/lib/progressRepo';
import { supabase } from '../../src/lib/supabase';
import { emptyDiagram, type DiagramDoc } from '../../src/models';
import { useContent } from '../../src/state/content';
import { useProgress } from '../../src/state/progress';
import { Chip } from '../../src/ui/Chip';
import { DiagramEditor } from '../../src/ui/canvas/DiagramEditor';
import { DiagramViewer } from '../../src/ui/canvas/DiagramViewer';
import { radius, space, useTheme } from '../../src/ui/theme';

type Phase = 'draw' | 'compare';

export default function PracticeScreen() {
  const t = useTheme();
  const router = useRouter();
  const { conceptId } = useLocalSearchParams<{ conceptId: string }>();
  const { catalog } = useContent();
  const { completed, status: progressStatus, markComplete } = useProgress();

  const concept = catalog.concepts.find((c) => c.id === conceptId);
  const status = conceptStatuses(catalog, completed).find((s) => s.id === conceptId);
  const problem = concept?.problems[0];

  const [phase, setPhase] = useState<Phase>('draw');
  const [doc, setDoc] = useState<DiagramDoc>(emptyDiagram());
  const [diagramId, setDiagramId] = useState<string | null>(null);
  const [hintsShown, setHintsShown] = useState(0);
  const [checked, setChecked] = useState<ReadonlySet<string>>(new Set());
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const signedIn = !!supabase && progressStatus === 'ready';

  // Reload the student's last drawing for this problem.
  useEffect(() => {
    if (!supabase || progressStatus !== 'ready' || !problem || !concept) return;
    const client = supabase;
    let cancelled = false;
    loadLatestDiagram(client, concept.id, problem.id)
      .then((saved) => {
        if (cancelled || !saved) return;
        setDoc(saved.doc);
        setDiagramId(saved.id);
        setNotice('Loaded your last drawing.');
      })
      .catch((e) => !cancelled && setNotice(describeProgressError(e)));
    return () => {
      cancelled = true;
    };
  }, [progressStatus, problem?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const score = useMemo(() => (problem ? scoreRubric(problem.rubric, checked) : null), [problem, checked]);

  if (!concept || !problem || !status || !canOpen(status)) {
    return (
      <View style={styles.center}>
        <Text style={{ color: t.text, fontSize: 16 }}>This practice problem isn’t available yet.</Text>
      </View>
    );
  }

  const goCompare = async () => {
    const ready = readyToCompare(doc);
    if (!ready.ok) return setNotice(ready.reason ?? null);
    setBusy(true);
    if (signedIn && supabase) {
      try {
        const id = await saveDiagram(supabase, { id: diagramId, conceptId: concept.id, problemId: problem.id, doc });
        setDiagramId(id);
        setNotice(null);
      } catch (e) {
        setNotice(`Your drawing wasn’t saved: ${describeProgressError(e)}`);
      }
    }
    setBusy(false);
    setPhase('compare');
  };

  const toggle = (id: string) =>
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const finish = async () => {
    setBusy(true);
    if (signedIn && supabase) {
      try {
        await recordPracticeAttempt(supabase, {
          problemId: problem.id,
          diagramId,
          checkedRubric: checkedIdsToSave(problem.rubric, checked),
        });
      } catch (e) {
        console.warn('Could not record practice attempt', e);
      }
    }
    markComplete(concept.id);
    router.dismissAll(); // back to the concept map
  };

  const prompt = (
    <View style={[styles.promptBox, { backgroundColor: t.accentBg }]}>
      <Text style={[styles.label, { color: t.accent }]}>Practice · {concept.title}</Text>
      <Text style={[styles.prompt, { color: t.accent }]}>{problem.prompt}</Text>
    </View>
  );

  if (phase === 'draw') {
    return (
      <View style={[styles.screen, { backgroundColor: t.bg }]}>
        <Stack.Screen options={{ title: 'Practice' }} />
        {prompt}
        {problem.hints.slice(0, hintsShown).map((h, i) => (
          <Text key={i} style={[styles.hint, { color: t.muted }]}>
            Hint {i + 1}: {h}
          </Text>
        ))}
        <DiagramEditor
          doc={doc}
          onChange={(d) => {
            setDoc(d);
            setNotice(null);
          }}
          status={notice}
          fitKey={diagramId}
          actions={() => (
            <>
              {hintsShown < problem.hints.length && (
                <Chip label={`Hint (${hintsShown + 1}/${problem.hints.length})`} onPress={() => setHintsShown(hintsShown + 1)} />
              )}
              <Chip label={busy ? 'Saving…' : 'Compare →'} active onPress={goCompare} disabled={busy} />
            </>
          )}
        />
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.compare}>
      <Stack.Screen options={{ title: 'Compare' }} />
      {prompt}
      {notice && <Text style={[styles.hint, { color: t.warning }]}>{notice}</Text>}

      <Text style={[styles.section, { color: t.text }]}>Your design</Text>
      <DiagramViewer doc={doc} />

      <Text style={[styles.section, { color: t.text }]}>Reference design</Text>
      <DiagramViewer doc={problem.reference} />
      <Text style={[styles.hint, { color: t.muted }]}>Pinch to zoom, two fingers to move around.</Text>
      <Text style={[styles.body, { color: t.text }]}>{problem.referenceNotes}</Text>

      <Text style={[styles.section, { color: t.text }]}>What did your design cover?</Text>
      {problem.rubric.map((r) => {
        const on = checked.has(r.id);
        return (
          <Pressable
            key={r.id}
            onPress={() => toggle(r.id)}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: on }}
            style={[styles.checkRow, { borderColor: on ? t.success : t.border, backgroundColor: on ? t.successBg : t.card }]}
          >
            <Text style={[styles.checkBox, { color: on ? t.success : t.muted }]}>{on ? '☑' : '☐'}</Text>
            <Text style={[styles.body, styles.flex, { color: on ? t.success : t.text }]}>{r.text}</Text>
          </Pressable>
        );
      })}
      {score && <Text style={[styles.body, { color: t.muted }]}>{score.verdict}</Text>}

      <Pressable
        onPress={finish}
        disabled={busy}
        accessibilityRole="button"
        style={({ pressed }) => [styles.button, { backgroundColor: t.accent, opacity: busy ? 0.6 : pressed ? 0.8 : 1 }]}
      >
        <Text style={[styles.buttonText, { color: t.card }]}>
          {busy ? 'Saving…' : status.state === 'completed' ? 'Done' : 'Finish concept'}
        </Text>
      </Pressable>
      <Pressable onPress={() => setPhase('draw')} accessibilityRole="button" style={styles.linkButton}>
        <Text style={[styles.body, { color: t.accent, textAlign: 'center' }]}>← Back to my drawing</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, padding: space.md, gap: space.sm },
  compare: { padding: space.lg, gap: space.md, paddingBottom: 48, maxWidth: 720, width: '100%', alignSelf: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xl },
  promptBox: { borderRadius: radius, padding: space.md, gap: space.xs },
  label: { fontSize: 12, fontWeight: '700' },
  prompt: { fontSize: 15, lineHeight: 21, fontWeight: '500' },
  hint: { fontSize: 13, lineHeight: 18 },
  section: { fontSize: 17, fontWeight: '600', marginTop: space.sm },
  body: { fontSize: 15, lineHeight: 22 },
  flex: { flex: 1 },
  checkRow: { flexDirection: 'row', gap: space.sm, alignItems: 'flex-start', borderWidth: 1, borderRadius: radius, padding: space.md },
  checkBox: { fontSize: 18, lineHeight: 22 },
  button: { borderRadius: radius, paddingVertical: space.md, alignItems: 'center', marginTop: space.sm },
  buttonText: { fontSize: 16, fontWeight: '600' },
  linkButton: { padding: space.md },
});
