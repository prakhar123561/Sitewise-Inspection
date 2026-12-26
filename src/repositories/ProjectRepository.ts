import type { SqlClient } from '../database/types';
import { rowsOf } from '../database/rows';

export interface Project {
  project_id: number;
  project_name: string;
  project_code: string;
}

export class ProjectRepository {
  constructor(private readonly db: SqlClient) {}

  listActive(): Project[] {
    return rowsOf<Project>(
      this.db.execute(
        `SELECT project_id, project_name, project_code FROM Projects
         WHERE status = 'Active' ORDER BY project_name`,
      ),
    );
  }
}