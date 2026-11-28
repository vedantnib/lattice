import { StyleSheet, Text, View } from 'react-native';

import type { LessonBlock } from '../core/content/types';
import type { DiagramDoc } from '../core/diagram/types';
import { radius, space, useTheme, type Theme } from './theme';

export function LessonBlocks({ blocks }: { blocks: LessonBlock[] }) {
  const t = useTheme();
  return (
    <View style={{ gap: space.lg }}>
      {blocks.map((b, i) => (
        <Block key={i} block={b} t={t} />
      ))}
    </View>
  );
}

function Block({ block, t }: { block: LessonBlock; t: Theme }) {
  switch (block.type) {
    case 'heading':
      return <Text style={[styles.h, { color: t.text }]}>{block.text}</Text>;
    case 'paragraph':
      return <Text style={[styles.p, { color: t.text }]}>{block.text}</Text>;
    case 'bullets':
      return (
        <View style={{ gap: space.sm }}>
          {block.items.map((item, i) => (
            <View key={i} style={styles.bulletRow}>
              <Text style={[styles.p, { color: t.muted }]}>•</Text>
              <Text style={[styles.p, styles.flex, { color: t.text }]}>{item}</Text>
            </View>
          ))}
        </View>
      );
    case 'callout': {
      const tone = {
        tip: { fg: t.success, bg: t.successBg, label: 'Tip' },
        warning: { fg: t.warning, bg: t.warningBg, label: 'Watch out' },
        interview: { fg: t.accent, bg: t.accentBg, label: 'In the interview' },
      }[block.tone];
      return (
        <View style={[styles.callout, { backgroundColor: tone.bg }]}>
          <Text style={[styles.calloutLabel, { color: tone.fg }]}>{tone.label}</Text>
          <Text style={[styles.p, { color: tone.fg }]}>{block.text}</Text>
        </View>
      );
    }
    case 'tradeoffs':
      return (
        <View style={styles.tradeoffs}>
          <TradeoffColumn title="Pros" items={block.pros} fg={t.success} bg={t.successBg} />
          <TradeoffColumn title="Cons" items={block.cons} fg={t.danger} bg={t.dangerBg} />
        </View>
      );
    case 'diagram':
      return <DiagramPreview diagram={block.diagram} caption={block.caption} t={t} />;
  }
}

function TradeoffColumn({ title, items, fg, bg }: { title: string; items: string[]; fg: string; bg: string }) {
  return (
    <View style={[styles.tradeoffCol, { backgroundColor: bg }]}>
      <Text style={[styles.calloutLabel, { color: fg }]}>{title}</Text>
      {items.map((item, i) => (
        <Text key={i} style={[styles.small, { color: fg }]}>
          {item}
        </Text>
      ))}
    </View>
  );
}

// Read-only text preview until the Skia canvas (card 11) can render diagrams visually.
function DiagramPreview({ diagram, caption, t }: { diagram: DiagramDoc; caption: string; t: Theme }) {
  const label = (id: string) => diagram.nodes.find((n) => n.id === id)?.label ?? id;
  return (
    <View style={[styles.diagram, { borderColor: t.border, backgroundColor: t.card }]}>
      {diagram.edges.map((e) => (
        <Text key={e.id} style={[styles.mono, { color: t.text }]}>
          {label(e.from)} → {label(e.to)}
          {e.label ? `  (${e.label})` : ''}
        </Text>
      ))}
      <Text style={[styles.small, { color: t.muted, marginTop: space.sm }]}>{caption}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  h: { fontSize: 19, fontWeight: '600', marginTop: space.sm },
  p: { fontSize: 16, lineHeight: 24 },
  small: { fontSize: 14, lineHeight: 20 },
  mono: { fontSize: 14, fontFamily: 'monospace' },
  flex: { flex: 1 },
  bulletRow: { flexDirection: 'row', gap: space.sm },
  callout: { borderRadius: radius, padding: space.lg, gap: space.xs },
  calloutLabel: { fontSize: 13, fontWeight: '700' },
  tradeoffs: { flexDirection: 'row', gap: space.md },
  tradeoffCol: { flex: 1, borderRadius: radius, padding: space.md, gap: space.sm },
  diagram: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius, padding: space.lg, gap: space.xs },
});
