export type AssetsStackParamList = {
  AssetList: undefined;
  AssetDetail: { assetId?: number } | undefined;
  GpsValidation: { assetId: number };
  Inspection: { inspectionId: number };
  DefectLog: { inspectionId: number };
  DefectForm: { inspectionId: number; defectId?: number };
};

export type MainTabsParamList = {
  Dashboard: undefined;
  Assets: undefined;
  Sync: undefined;
  Settings: undefined;
};