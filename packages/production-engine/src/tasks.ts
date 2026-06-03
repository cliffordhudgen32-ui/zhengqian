import { prisma, TaskStatus, TaskType } from '@autocash/database';
import { logger } from '@autocash/core';
import { TaskConfig } from './types';

export class TaskOrchestrator {
  private tenantId: string;

  constructor(tenantId: string) {
    this.tenantId = tenantId;
  }

  async createTask(config: TaskConfig): Promise<string> {
    const task = await prisma.task.create({
      data: {
        projectId: config.projectId,
        title: config.title,
        description: config.description,
        type: config.type,
        status: TaskStatus.PENDING,
        assignedAgent: config.assignedAgent,
        dependencies: config.dependencies || [],
        dueDate: config.dueDate,
      },
    });

    // Update project total tasks
    await prisma.project.update({
      where: { id: config.projectId },
      data: {
        totalTasks: { increment: 1 },
      },
    });

    logger.debug('Task created', { taskId: task.id, title: config.title });
    return task.id;
  }

  async getTask(taskId: string): Promise<any> {
    return prisma.task.findUnique({
      where: { id: taskId },
    });
  }

  async getProjectTasks(projectId: string): Promise<any[]> {
    return prisma.task.findMany({
      where: { projectId },
      orderBy: { createdAt: 'asc' },
    });
  }

  async updateStatus(taskId: string, status: TaskStatus): Promise<void> {
    const updateData: any = { status };

    if (status === TaskStatus.IN_PROGRESS) {
      updateData.startDate = new Date();
    } else if (status === TaskStatus.COMPLETED) {
      updateData.completedAt = new Date();
      updateData.progress = 100;
    }

    await prisma.task.update({
      where: { id: taskId },
      data: updateData,
    });

    // Update project progress
    const task = await prisma.task.findUnique({ where: { id: taskId } });
    if (task) {
      await this.updateProjectProgress(task.projectId);
    }

    logger.debug('Task status updated', { taskId, status });
  }

  async completeTask(taskId: string): Promise<void> {
    await this.updateStatus(taskId, TaskStatus.COMPLETED);

    // Update project completed tasks count
    const task = await prisma.task.findUnique({ where: { id: taskId } });
    if (task) {
      await prisma.project.update({
        where: { id: task.projectId },
        data: {
          completedTasks: { increment: 1 },
        },
      });
    }
  }

  async assignTask(taskId: string, agentType: string): Promise<void> {
    await prisma.task.update({
      where: { id: taskId },
      data: { assignedAgent: agentType },
    });

    logger.info('Task assigned', { taskId, agentType });
  }

  async updateTask(taskId: string, data: Partial<TaskConfig>): Promise<void> {
    await prisma.task.update({
      where: { id: taskId },
      data,
    });
  }

  private async updateProjectProgress(projectId: string): Promise<void> {
    const tasks = await prisma.task.findMany({
      where: { projectId },
    });

    const completedTasks = tasks.filter((t) => t.status === TaskStatus.COMPLETED).length;
    const progress = tasks.length > 0 ? (completedTasks / tasks.length) * 100 : 0;

    await prisma.project.update({
      where: { id: projectId },
      data: { progress },
    });
  }
}
