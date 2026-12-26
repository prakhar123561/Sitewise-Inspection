export interface AssetFormValues {
  project_id: number;
  building_name: string;
  building_code: string;
  floor_number: string;
  zone: string;
  gps_latitude: string;
  gps_longitude: string;
  construction_stage: string;
  notes: string;
}

export type FieldErrors = Partial<Record<keyof AssetFormValues, string>>;

export function validateAssetForm(v: AssetFormValues): FieldErrors {
  const errors: FieldErrors = {};

  if (!v.project_id) errors.project_id = 'Choose a project.';
  if (!v.building_name.trim()) errors.building_name = 'Building name is required.';
  if (!v.building_code.trim()) errors.building_code = 'Building code is required.';

  if (v.floor_number.trim() !== '' && !Number.isInteger(Number(v.floor_number))) {
    errors.floor_number = 'Floor must be a whole number, such as 0 or 12.';
  }

  // Number('') is 0, so blank values are checked separately.
  const lat = Number(v.gps_latitude);
  if (v.gps_latitude.trim() === '' || !Number.isFinite(lat) || lat < -90 || lat > 90) {
    errors.gps_latitude = 'Latitude must be between -90 and 90.';
  }

  const lng = Number(v.gps_longitude);
  if (v.gps_longitude.trim() === '' || !Number.isFinite(lng) || lng < -180 || lng > 180) {
    errors.gps_longitude = 'Longitude must be between -180 and 180.';
  }

  return errors;
}