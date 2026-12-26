export interface BuildingAsset {
  asset_id: number;
  project_id: number;
  project_name?: string;
  building_name: string;
  building_code: string;
  floor_number: number | null;
  zone: string | null;
  gps_latitude: number;
  gps_longitude: number;
  construction_stage: string | null;
  inspection_status: string;
  notes: string | null;
  is_deleted: number;
  created_at: string;
  updated_at: string;
}

export interface NewBuildingAsset {
  project_id: number;
  building_name: string;
  building_code: string;
  floor_number?: number | null;
  zone?: string | null;
  gps_latitude: number;
  gps_longitude: number;
  construction_stage?: string | null;
  inspection_status?: string;
  notes?: string | null;
}

export type BuildingAssetPatch = Partial<NewBuildingAsset>;