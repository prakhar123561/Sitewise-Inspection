import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import AssetDetailScreen from '../screens/AssetDetailScreen';
import AssetListScreen from '../screens/AssetListScreen';
import DashboardScreen from '../screens/DashboardScreen';
import DefectFormScreen from '../screens/DefectFormScreen';
import DefectLogScreen from '../screens/DefectLogScreen';
import GpsValidationScreen from '../screens/GpsValidationScreen';
import InspectionScreen from '../screens/InspectionScreen';
import SettingsScreen from '../screens/SettingsScreen';
import SyncScreen from '../screens/SyncScreen';
import type { AssetsStackParamList, MainTabsParamList } from './types';

const Tabs = createBottomTabNavigator<MainTabsParamList>();
const AssetsStack = createNativeStackNavigator<AssetsStackParamList>();

// The asset list, the building form and the inspection flow all live in this stack.
function AssetsNavigator() {
  return (
    <AssetsStack.Navigator>
      <AssetsStack.Screen name="AssetList" component={AssetListScreen} options={{ title: 'Buildings' }} />
      <AssetsStack.Screen name="AssetDetail" component={AssetDetailScreen} options={{ title: 'Building' }} />
      <AssetsStack.Screen
        name="GpsValidation"
        component={GpsValidationScreen}
        options={{ title: 'Site check' }}
      />
      <AssetsStack.Screen name="Inspection" component={InspectionScreen} options={{ title: 'Inspection' }} />
      <AssetsStack.Screen name="DefectLog" component={DefectLogScreen} options={{ title: 'Defect log' }} />
      <AssetsStack.Screen name="DefectForm" component={DefectFormScreen} options={{ title: 'Defect' }} />
    </AssetsStack.Navigator>
  );
}

export default function MainTabs() {
  return (
    <Tabs.Navigator>
      <Tabs.Screen name="Dashboard" component={DashboardScreen} />
      <Tabs.Screen name="Assets" component={AssetsNavigator} options={{ headerShown: false }} />
      <Tabs.Screen name="Sync" component={SyncScreen} />
      <Tabs.Screen name="Settings" component={SettingsScreen} />
    </Tabs.Navigator>
  );
}