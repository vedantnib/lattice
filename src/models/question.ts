import type { QuestionRow } from './rows';

/** One multiple-choice question from a lesson's question bank. */
export interface Question {
  id: string;
  lessonId: string;
  prompt: string;
  options: string[];
  answerIndex: number;
  explanation: string;
  difficulty: 1 | 2 | 3;
}

export function questionFromRow(row: QuestionRow): Question {
  return {
    id: row.id,
    lessonId: row.lesson_id,
    prompt: row.prompt,
    options: Array.isArray(row.options) ? row.options.map(String) : [],
    answerIndex: row.answer_index,
    explanation: row.explanation,
    difficulty: row.difficulty === 2 || row.difficulty === 3 ? row.difficulty : 1,
  };
}
