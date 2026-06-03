import { prisma, ArtifactType, ArtifactStatus } from '@autocash/database';
import { logger } from '@autocash/core';
import { ArtifactConfig } from './types';

export class ArtifactGenerator {
  private tenantId: string;

  constructor(tenantId: string) {
    this.tenantId = tenantId;
  }

  async createArtifact(config: ArtifactConfig): Promise<string> {
    const artifact = await prisma.artifact.create({
      data: {
        projectId: config.projectId,
        taskId: config.taskId,
        name: config.name,
        type: config.type,
        status: ArtifactStatus.DRAFT,
        url: config.url,
        metadata: config.metadata || {},
      },
    });

    logger.info('Artifact created', { artifactId: artifact.id, name: config.name });
    return artifact.id;
  }

  async getArtifact(artifactId: string): Promise<any> {
    return prisma.artifact.findUnique({
      where: { id: artifactId },
    });
  }

  async getProjectArtifacts(projectId: string): Promise<any[]> {
    return prisma.artifact.findMany({
      where: { projectId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async updateArtifactStatus(
    artifactId: string,
    status: ArtifactStatus,
  ): Promise<void> {
    await prisma.artifact.update({
      where: { id: artifactId },
      data: { status },
    });
  }

  async deleteArtifact(artifactId: string): Promise<void> {
    await prisma.artifact.delete({
      where: { id: artifactId },
    });
  }
}
