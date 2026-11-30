import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Question } from '../models';
import { radius, space, useTheme } from './theme';

export function CheckQuestion({
  question,
  onCorrect,
  onAnswer,
}: {
  question: Question;
  onCorrect: () => void;
  /** Called for every option picked, right or wrong (used to record attempts). */
  onAnswer?: (chosenIndex: number) => void;
}) {
  const t = useTheme();
  const [picked, setPicked] = useState<number | null>(null);
  const answered = picked !== null;
  const correct = picked === question.answerIndex;

  const choose = (i: number) => {
    if (answered && correct) return; // locked in once right
    setPicked(i);
    onAnswer?.(i);
    if (i === question.answerIndex) onCorrect();
  };

  return (
    <View style={[styles.box, { borderColor: t.border, backgroundColor: t.card }]}>
      <Text style={[styles.label, { color: t.muted }]}>Check your understanding</Text>
      <Text style={[styles.prompt, { color: t.text }]}>{question.prompt}</Text>

      {question.options.map((opt, i) => {
        const isPicked = picked === i;
        const isRight = i === question.answerIndex;
        const bg = isPicked ? (isRight ? t.successBg : t.dangerBg) : t.bg;
        const fg = isPicked ? (isRight ? t.success : t.danger) : t.text;
        return (
          <Pressable
            key={i}
            onPress={() => choose(i)}
            accessibilityRole="button"
            accessibilityState={{ selected: isPicked }}
            style={[styles.option, { backgroundColor: bg, borderColor: isPicked ? fg : t.border }]}
          >
            <Text style={[styles.optionText, { color: fg }]}>{opt}</Text>
          </Pressable>
        );
      })}

      {answered && (
        <Text style={[styles.feedback, { color: correct ? t.success : t.danger }]}>
          {correct ? `Correct. ${question.explanation}` : 'Not quite. Try another option.'}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius, padding: space.lg, gap: space.md },
  label: { fontSize: 13, fontWeight: '700' },
  prompt: { fontSize: 17, fontWeight: '600', lineHeight: 24 },
  option: { borderWidth: 1, borderRadius: radius, padding: space.md },
  optionText: { fontSize: 16, lineHeight: 22 },
  feedback: { fontSize: 15, lineHeight: 22 },
});
