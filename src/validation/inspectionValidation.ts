import { DEFECT_CATEGORIES, DEFECT_STATUSES, SEVERITIES } from '../constants/inspectionOptions';
import type { ChecklistState } from '../models/Inspection';

export interface DefectValues {
  category: string;
  severity: string;
  description: string;
  suggested_action: string;
  status: string;
}

export type DefectFieldErrors = Partial<Record<keyof DefectValues, string>>;

// Stored checklist answers come back as JSON text. A missing or broken value counts as empty.
export function parseChecklist(json: string | null): ChecklistState {
  if (!json) return {};
  try {
    const parsed: unknown = JSON.parse(json);
    return parsed && typeof parsed === 'object' ? (parsed as ChecklistState) : {};
  } catch {
    return {};
  }
}

// Returns one message if any item has no pass or fail answer.
export function checklistProblems(
  name: string,
  items: readonly { readonly id: string }[],
  state: ChecklistState,
): string[] {
  const unanswered = items.filter((item) => !state[item.id]).length;
  return unanswered === 0 ? [] : [`${name}: ${unanswered} item(s) still need an answer.`];
}

export function validateDefect(v: DefectValues): DefectFieldErrors {
  const errors: DefectFieldErrors = {};
  if (!(DEFECT_CATEGORIES as readonly string[]).includes(v.category)) {
    errors.category = 'Choose a category.';
  }
  if (!(SEVERITIES as readonly string[]).includes(v.severity)) {
    errors.severity = 'Choose a severity.';
  }
  if (!v.description.trim()) {
    errors.description = 'Describe the defect.';
  }
  if (!(DEFECT_STATUSES as readonly string[]).includes(v.status)) {
    errors.status = 'Choose a status.';
  }
  return errors;
}

export function defectProblems(v: DefectValues): string[] {
  return Object.values(validateDefect(v)).filter((m): m is string => typeof m === 'string');
}