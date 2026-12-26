export type InspectionStatus = 'Pending' | 'In Progress' | 'Completed';
export type ChecklistAnswer = 'pass' | 'fail';
export type ChecklistState = Record<string, ChecklistAnswer>;

export interface GpsFix {
  latitude: number;
  longitude: number;
}

export interface Inspection {
  inspection_id: number;
  asset_id: number;
  inspector_id: number;
  inspection_date: string;
  weather_condition: string | null;
  construction_stage: string | null;
  safety_checklist: string | null;
  structural_checklist: string | null;
  overall_status: InspectionStatus;
  comments: string | null;
  gps_latitude: number | null;
  gps_longitude: number | null;
  is_locked: number;
  created_at: string;
  updated_at: string;
  building_name?: string;
  building_code?: string;
}

export interface Defect {
  defect_id: number;
  inspection_id: number;
  asset_id: number;
  category: string;
  severity: string;
  description: string;
  suggested_action: string | null;
  status: string;
  date_reported: string;
}