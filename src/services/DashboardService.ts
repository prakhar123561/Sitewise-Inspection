import { getClient } from '../database/connection';
import { getDashboardMetrics } from '../repositories/DashboardRepository';
import { localDateString } from '../utils/dates';

export function loadDashboard() {
  return getDashboardMetrics(getClient(), localDateString());
}