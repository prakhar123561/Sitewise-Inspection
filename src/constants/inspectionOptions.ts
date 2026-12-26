export const SAFETY_ITEMS = [
  { id: 'guardrails', label: 'Guardrails and edge protection in place' },
  { id: 'ppe', label: 'Crew wearing required PPE on this floor' },
  { id: 'access', label: 'Access routes and stairs are clear' },
  { id: 'fire', label: 'Fire extinguishers are accessible' },
  { id: 'signage', label: 'Hoarding and warning signs are in place' },
] as const;

export const STRUCTURAL_ITEMS = [
  { id: 'formwork', label: 'Formwork and shoring are intact' },
  { id: 'rebar', label: 'Reinforcement matches the drawings' },
  { id: 'cracks', label: 'No visible cracks in the concrete' },
  { id: 'alignment', label: 'Columns and beams are within tolerance' },
  { id: 'anchors', label: 'Connections and anchors are secure' },
] as const;

export const CHECKLIST_ITEMS = { safety: SAFETY_ITEMS, structural: STRUCTURAL_ITEMS } as const;
export type ChecklistKind = keyof typeof CHECKLIST_ITEMS;

export const CHECKLIST_NAMES: Record<ChecklistKind, string> = {
  safety: 'Safety checklist',
  structural: 'Structural checklist',
};

export const WEATHER_OPTIONS = ['Clear', 'Cloudy', 'Rain', 'Dusty', 'Windy'] as const;
export const DEFECT_CATEGORIES = ['Structural', 'Safety', 'Finish', 'Services', 'Other'] as const;
export const SEVERITIES = ['Low', 'Medium', 'High', 'Critical'] as const;
export const DEFECT_STATUSES = ['Open', 'In Progress', 'Closed'] as const;