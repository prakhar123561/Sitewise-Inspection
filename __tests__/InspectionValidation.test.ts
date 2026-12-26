import { SAFETY_ITEMS } from '../src/constants/inspectionOptions';
import {
  checklistProblems,
  defectProblems,
  type DefectValues,
} from '../src/validation/inspectionValidation';

describe('checklistProblems', () => {
  it('returns nothing when every item is answered', () => {
    const state = Object.fromEntries(SAFETY_ITEMS.map((i) => [i.id, 'fail'])) as Record<string, 'pass' | 'fail'>;
    expect(checklistProblems('Safety checklist', SAFETY_ITEMS, state)).toEqual([]);
  });

  it('counts the unanswered items', () => {
    expect(checklistProblems('Safety checklist', SAFETY_ITEMS, { guardrails: 'pass' })).toEqual([
      'Safety checklist: 4 item(s) still need an answer.',
    ]);
  });
});

describe('defectProblems', () => {
  it('flags a missing category, severity and description', () => {
    const values: DefectValues = {
      category: '',
      severity: '',
      description: '   ',
      suggested_action: '',
      status: 'Open',
    };
    expect(defectProblems(values)).toHaveLength(3);
  });

  it('accepts a complete defect', () => {
    const values: DefectValues = {
      category: 'Structural',
      severity: 'High',
      description: 'Crack in column C4',
      suggested_action: '',
      status: 'Open',
    };
    expect(defectProblems(values)).toEqual([]);
  });
});