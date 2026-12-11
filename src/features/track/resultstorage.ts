import { apiRequest } from "../../services/apiClient";

export type Assessments = "cas" | "symptom";

export interface Answers {
  component: string;
  question: string;
  answer: string;
  points?: number;
}

export interface Result {
  type: Assessments;
  score?: number;
  answers: Answers[];
  date: string;
}

export interface Results {
  cas: Result[];
  symptom: Result[];
}

interface StoredResult extends Result {
  id: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isAnswer(value: unknown): value is Answers {
  return (
    isRecord(value) &&
    typeof value.component === "string" &&
    typeof value.question === "string" &&
    typeof value.answer === "string" &&
    (value.points === undefined ||
      (typeof value.points === "number" && Number.isFinite(value.points)))
  );
}

function isResult(value: unknown, type: Assessments): value is Result {
  return (
    isRecord(value) &&
    value.type === type &&
    typeof value.date === "string" &&
    !Number.isNaN(Date.parse(value.date)) &&
    Array.isArray(value.answers) &&
    value.answers.every(isAnswer) &&
    (value.score === undefined ||
      (typeof value.score === "number" && Number.isFinite(value.score)))
  );
}

function parseStoredResult(value: unknown): Result | null {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    (value.type !== "cas" && value.type !== "symptom")
  ) {
    return null;
  }

  const { id: _id, ...result } = value;
  if (result.score === null) {
    delete result.score;
  }

  return isResult(result, value.type) ? result : null;
}

async function getAll(token: string): Promise<Results> {
  const response = await apiRequest<unknown>("/track/assessments", { token });

  if (!Array.isArray(response)) {
    throw new Error("Assessment results have an invalid format.");
  }

  const results: Results = { cas: [], symptom: [] };
  for (const storedResult of response) {
    const result = parseStoredResult(storedResult);
    if (!result) {
      throw new Error("Assessment results have an invalid format.");
    }
    results[result.type].push(result);
  }

  return results;
}

async function save(token: string, result: Result): Promise<void> {
  if (!isResult(result, result.type)) {
    throw new Error("Assessment result is invalid.");
  }

  await apiRequest<StoredResult>("/track/assessments", {
    method: "POST",
    token,
    body: result,
  });
}

async function clearAll(token: string): Promise<void> {
  await apiRequest<{ deletedCount: number }>("/track/assessments", {
    method: "DELETE",
    token,
  });
}

export const ResultStorage = { getAll, save, clearAll };
