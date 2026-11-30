// Concept map: every concept in learning order with its state.

import { useRouter } from 'expo-router';
import { ActivityIndicator, Button, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { canOpen, conceptStatuses, type ConceptState } from '../src/core/progress/unlock';
import { useContent } from '../src/state/content';
import { useProgress } from '../src/state/progress';
import { radius, space, useTheme, type Theme } from '../src/ui/theme';

export default function ConceptMap() {
  const t = useTheme();
  const router = useRouter();
  const { catalog, status: contentStatus, error: contentError, stale, reload } = useContent();
  const { completed, status, error, resetProgress } = useProgress();
  const statuses = conceptStatuses(catalog, completed);
  const done = statuses.filter((s) => s.state === 'completed').length;
  const total = statuses.filter((s) => s.state !== 'coming_soon').length;
  const titleOf = (id: string) => catalog.concepts.find((c) => c.id === id)?.title ?? id;

  if (contentStatus === 'error') {
    return (
      <View style={styles.center}>
        <Text style={[styles.sub, { color: t.text, textAlign: 'center' }]}>{contentError}</Text>
        <Button title="Try again" onPress={reload} />
      </View>
    );
  }

  if (contentStatus === 'loading' || status === 'loading') {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={t.accent} />
        <Text style={[styles.sub, { color: t.muted, marginTop: space.md }]}>
          {contentStatus === 'loading' ? 'Loading lessons…' : 'Loading your progress…'}
        </Text>
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={[styles.heading, { color: t.text }]}>Your concept map</Text>
      <Text style={[styles.sub, { color: t.muted }]}>
        {done} of {total} concepts completed
      </Text>

      {stale && (
        <View style={[styles.banner, { backgroundColor: t.warningBg }]} accessibilityRole="alert">
          <Text style={[styles.bannerText, { color: t.warning }]}>Showing saved lessons. {contentError}</Text>
        </View>
      )}
      {error && (
        <View style={[styles.banner, { backgroundColor: t.warningBg }]} accessibilityRole="alert">
          <Text style={[styles.bannerText, { color: t.warning }]}>{error}</Text>
        </View>
      )}

      {statuses.map((s) => {
        const concept = catalog.concepts.find((c) => c.id === s.id)!;
        const open = canOpen(s);
        return (
          <Pressable
            key={s.id}
            disabled={!open}
            onPress={() => router.push({ pathname: '/concept/[id]', params: { id: s.id } })}
            accessibilityRole="button"
            accessibilityState={{ disabled: !open }}
            style={({ pressed }) => [
              styles.card,
              { backgroundColor: t.card, borderColor: t.border, opacity: open ? (pressed ? 0.7 : 1) : 0.55 },
            ]}
          >
            <View style={styles.row}>
              <Text style={[styles.title, { color: t.text }]}>{concept.title}</Text>
              <StateBadge state={s.state} t={t} />
            </View>
            <Text style={[styles.summary, { color: t.muted }]}>{concept.summary}</Text>
            {s.state === 'locked' && (
              <Text style={[styles.meta, { color: t.muted }]}>Finish {s.missing.map(titleOf).join(', ')} first</Text>
            )}
            {open && concept.lesson && <Text style={[styles.meta, { color: t.muted }]}>{concept.lesson.minutes} min</Text>}
          </Pressable>
        );
      })}
      <View style={styles.resetWrap}>
        <Button title='Reset Progress' 
        onPress={() => resetProgress()} 
        disabled={completed.size <= 0}/>
      </View>
      <Pressable onPress={() => router.push('/canvas')} accessibilityRole="link" style={styles.canvasLink}>
        <Text style={[styles.meta, { color: t.accent, textAlign: 'center' }]}>Try the canvas (test)</Text>
      </Pressable>
    </ScrollView>
  );
}

function StateBadge({ state, t }: { state: ConceptState; t: Theme }) {
  const styleFor: Record<ConceptState, { label: string; fg: string; bg: string }> = {
    completed: { label: 'Done', fg: t.success, bg: t.successBg },
    unlocked: { label: 'Start', fg: t.accent, bg: t.accentBg },
    locked: { label: 'Locked', fg: t.muted, bg: t.border },
    coming_soon: { label: 'Coming soon', fg: t.warning, bg: t.warningBg },
  };
  const s = styleFor[state];
  return (
    <View style={[styles.badge, { backgroundColor: s.bg }]}>
      <Text style={[styles.badgeText, { color: s.fg }]}>{s.label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: space.lg, gap: space.md, maxWidth: 720, width: '100%', alignSelf: 'center' },
  heading: { fontSize: 24, fontWeight: '600' },
  sub: { fontSize: 15, marginBottom: space.sm },
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius, padding: space.lg, gap: space.xs },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: space.sm },
  title: { fontSize: 17, fontWeight: '600', flexShrink: 1 },
  summary: { fontSize: 15, lineHeight: 21 },
  meta: { fontSize: 13, marginTop: space.xs },
  badge: { paddingHorizontal: space.sm, paddingVertical: 2, borderRadius: 999 },
  badgeText: { fontSize: 12, fontWeight: '600' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xl },
  canvasLink: { alignSelf: 'center', padding: space.md },
  banner: { borderRadius: radius, padding: space.md },
  bannerText: { fontSize: 14, lineHeight: 20 },
  resetWrap: { width: '75%', alignSelf: 'center', marginTop: space.lg, paddingVertical: space.sm, marginLeft: space.lg, marginRight:space.lg }
});
