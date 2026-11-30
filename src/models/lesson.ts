import { parseDiagram, type DiagramDoc } from './diagram';
import type { Question } from './question';
import type { LessonRow } from './rows';

export type LessonBlock =
  | { type: 'heading'; text: string }
  | { type: 'paragraph'; text: string }
  | { type: 'bullets'; items: string[] }
  | { type: 'callout'; tone: 'tip' | 'warning' | 'interview'; text: string }
  | { type: 'tradeoffs'; pros: string[]; cons: string[] }
  | { type: 'diagram'; caption: string; diagram: DiagramDoc };

/** A bite-sized lesson: typed blocks to render, plus its bank of check questions. */
export interface Lesson {
  id: string;
  conceptId: string;
  title: string;
  minutes: number;
  blocks: LessonBlock[];
  questions: Question[];
}

export function lessonFromRow(row: LessonRow, questions: Question[]): Lesson {
  return {
    id: row.id,
    conceptId: row.concept_id,
    title: row.title,
    minutes: row.minutes,
    blocks: parseLessonBlocks(row.blocks),
    questions,
  };
}

const isString = (v: unknown): v is string => typeof v === 'string';
const isStringArray = (v: unknown): v is string[] => Array.isArray(v) && v.every(isString);

/**
 * Turns the `blocks` JSON column into typed blocks. Blocks with an unknown type or missing
 * fields are skipped instead of crashing, so content written for a newer app version
 * doesn't break an older one.
 */
export function parseLessonBlocks(json: unknown): LessonBlock[] {
  if (!Array.isArray(json)) return [];
  const blocks: LessonBlock[] = [];
  for (const raw of json) {
    const b = raw as Record<string, unknown>;
    switch (b?.type) {
      case 'heading':
      case 'paragraph':
        if (isString(b.text)) blocks.push({ type: b.type, text: b.text });
        break;
      case 'bullets':
        if (isStringArray(b.items)) blocks.push({ type: 'bullets', items: b.items });
        break;
      case 'callout':
        if (isString(b.text) && (b.tone === 'tip' || b.tone === 'warning' || b.tone === 'interview')) {
          blocks.push({ type: 'callout', tone: b.tone, text: b.text });
        }
        break;
      case 'tradeoffs':
        if (isStringArray(b.pros) && isStringArray(b.cons)) blocks.push({ type: 'tradeoffs', pros: b.pros, cons: b.cons });
        break;
      case 'diagram': {
        const diagram = parseDiagram(b.diagram);
        if (diagram && isString(b.caption)) blocks.push({ type: 'diagram', caption: b.caption, diagram });
        break;
      }
    }
  }
  return blocks;
}
