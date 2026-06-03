import { prisma, ProjectStatus, ProjectType } from '@autocash/database';
import { logger } from '@autocash/core';
import { ProjectConfig } from './types';

export class ProjectManager {
  private tenantId: string;

  constructor(tenantId: string) {
    this.tenantId = tenantId;
  }

  async createProject(config: ProjectConfig): Promise<string> {
    const project = await prisma.project.create({
      data: {
        tenantId: this.tenantId,
        clientId: config.clientId,
        offerId: config.offerId,
        name: config.name,
        description: config.description,
        type: config.type,
        status: ProjectStatus.PLANNING,
        config: config.settings || {},
      },
    });

    logger.info('Project created', { projectId: project.id, name: config.name });
    return project.id;
  }

  async getProject(projectId: string): Promise<any> {
    return prisma.project.findUnique({
      where: { id: projectId },
      include: {
        tasks: true,
        artifacts: true,
        client: true,
      },
    });
  }

  async updateStatus(projectId: string, status: ProjectStatus): Promise<void> {
    await prisma.project.update({
      where: { id: projectId },
      data: { status },
    });

    logger.info('Project status updated', { projectId, status });
  }

  async updateProgress(projectId: string, progress: number): Promise<void> {
    await prisma.project.update({
      where: { id: projectId },
      data: { progress },
    });
  }

  async getProjects(filters?: {
    status?: ProjectStatus;
    type?: ProjectType;
    limit?: number;
    offset?: number;
  }): Promise<any[]> {
    return prisma.project.findMany({
      where: {
        tenantId: this.tenantId,
        ...(filters?.status && { status: filters.status }),
        ...(filters?.type && { type: filters.type }),
      },
      orderBy: { createdAt: 'desc' },
      take: filters?.limit || 50,
      skip: filters?.offset || 0,
    });
  }

  async deleteProject(projectId: string): Promise<void> {
    await prisma.project.delete({
      where: { id: projectId },
    });

    logger.info('Project deleted', { projectId });
  }
}
