// Assembles database rows into the object graph the screens render:
// Catalog → Concept → Lesson → Question, plus each concept's practice problems.

import type { Concept } from './concept';
import { lessonFromRow } from './lesson';
import { practiceProblemFromRow } from './practiceProblem';
import { questionFromRow, type Question } from './question';
import type { ContentRows } from './rows';

export interface Catalog {
  concepts: Concept[];
}

const byPosition = <T extends { position: number }>(a: T, b: T) => a.position - b.position;

export function buildCatalog(rows: ContentRows): Catalog {
  const questionsByLesson = new Map<string, Question[]>();
  for (const q of [...rows.questions].sort(byPosition)) {
    const list = questionsByLesson.get(q.lesson_id) ?? [];
    list.push(questionFromRow(q));
    questionsByLesson.set(q.lesson_id, list);
  }

  const concepts: Concept[] = [...rows.concepts].sort(byPosition).map((c) => {
    // A concept currently shows one lesson: its first by position.
    const lessonRow = rows.lessons.filter((l) => l.concept_id === c.id).sort(byPosition)[0];
    return {
      id: c.id,
      title: c.title,
      summary: c.summary,
      position: c.position,
      status: c.status === 'published' ? 'published' : 'draft',
      prerequisites: rows.prerequisites.filter((p) => p.concept_id === c.id).map((p) => p.prerequisite_id),
      lesson: lessonRow ? lessonFromRow(lessonRow, questionsByLesson.get(lessonRow.id) ?? []) : null,
      problems: rows.problems.filter((p) => p.concept_id === c.id).sort(byPosition).map(practiceProblemFromRow),
    };
  });

  return { concepts };
}

export const emptyCatalog = (): Catalog => ({ concepts: [] });
