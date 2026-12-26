import { validateAssetForm, type AssetFormValues } from '../src/validation/assetValidation';

const valid: AssetFormValues = {
  project_id: 1,
  building_name: 'Tower A',
  building_code: 'TA-01',
  floor_number: '3',
  zone: 'North',
  gps_latitude: '22.7196',
  gps_longitude: '75.8577',
  construction_stage: 'Structure',
  notes: '',
};

describe('validateAssetForm', () => {
  it('accepts a complete form and an optional blank floor', () => {
    expect(validateAssetForm(valid)).toEqual({});
    expect(validateAssetForm({ ...valid, floor_number: '' })).toEqual({});
  });

  it('requires a project, a name and a code', () => {
    const errors = validateAssetForm({ ...valid, project_id: 0, building_name: '  ', building_code: '' });
    expect(Object.keys(errors).sort()).toEqual(['building_code', 'building_name', 'project_id']);
  });

  it('rejects coordinates outside the valid range', () => {
    const errors = validateAssetForm({ ...valid, gps_latitude: '95', gps_longitude: '-181' });
    expect(errors.gps_latitude).toBeDefined();
    expect(errors.gps_longitude).toBeDefined();
  });

  it('rejects a blank latitude, even though Number("") is 0', () => {
    const errors = validateAssetForm({ ...valid, gps_latitude: '' });
    expect(errors.gps_latitude).toBeDefined();
  });

  it('rejects a fractional floor number', () => {
    const errors = validateAssetForm({ ...valid, floor_number: '2.5' });
    expect(errors.floor_number).toBeDefined();
  });
});