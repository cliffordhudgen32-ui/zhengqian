import { ProjectType, ProjectStatus, TaskType, TaskStatus, ArtifactType } from '@prisma/client';

export interface ProjectConfig {
  tenantId: string;
  name: string;
  description: string;
  type: ProjectType;
  clientId?: string;
  offerId?: string;
  requirements: string[];
  timeline?: string;
  budget?: number;
  settings?: Record<string, unknown>;
}

export interface TaskConfig {
  projectId: string;
  title: string;
  description?: string;
  type: TaskType;
  assignedAgent?: string;
  dependencies?: string[];
  estimatedHours?: number;
  dueDate?: Date;
}

export interface ArtifactConfig {
  projectId: string;
  taskId?: string;
  name: string;
  type: ArtifactType;
  content?: string;
  url?: string;
  metadata?: Record<string, unknown>;
}

export interface ProjectTemplate {
  id: string;
  name: string;
  type: ProjectType;
  tasks: TaskTemplate[];
}

export interface TaskTemplate {
  title: string;
  type: TaskType;
  description: string;
  estimatedHours: number;
  dependencies?: string[];
}

export interface ProductionMetrics {
  totalProjects: number;
  activeProjects: number;
  completedProjects: number;
  avgCompletionTime: number;
  tasksByStatus: Record<TaskStatus, number>;
  revenue: number;
}
