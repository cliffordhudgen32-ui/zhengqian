import { prisma, ProjectStatus, TaskStatus } from '@autocash/database';
import { AgentOrchestrator } from '@autocash/ai';
import { queueManager, QUEUE_NAMES } from '@autocash/queue';
import { logger } from '@autocash/core';
import { ProjectManager } from './projects';
import { TaskOrchestrator } from './tasks';
import { ArtifactGenerator } from './artifacts';
import { ProjectConfig, ProductionMetrics } from './types';

export class ProductionEngine {
  private orchestrator: AgentOrchestrator;
  private projectManager: ProjectManager;
  private taskOrchestrator: TaskOrchestrator;
  private artifactGenerator: ArtifactGenerator;
  private tenantId: string;

  constructor(tenantId: string) {
    this.tenantId = tenantId;
    this.orchestrator = new AgentOrchestrator();
    this.projectManager = new ProjectManager(tenantId);
    this.taskOrchestrator = new TaskOrchestrator(tenantId);
    this.artifactGenerator = new ArtifactGenerator(tenantId);
  }

  async initialize(): Promise<void> {
    // Set up queue processors
    queueManager.createQueue({ name: QUEUE_NAMES.DELIVERY, concurrency: 5 });

    queueManager.createWorker(
      { name: QUEUE_NAMES.DELIVERY, concurrency: 5 },
      async (job) => {
        await this.processTask(job.data);
      },
    );

    logger.info('Production engine initialized', { tenantId: this.tenantId });
  }

  async createProject(config: ProjectConfig): Promise<string> {
    const projectId = await this.projectManager.createProject(config);

    // Generate tasks based on project type
    const tasks = await this.generateProjectTasks(projectId, config.type);

    // Create tasks
    for (const task of tasks) {
      await this.taskOrchestrator.createTask({
        projectId,
        title: task.title,
        type: task.type,
        description: task.description,
      });
    }

    logger.info('Project created', { projectId, taskCount: tasks.length });
    return projectId;
  }

  async startProject(projectId: string): Promise<void> {
    await this.projectManager.updateStatus(projectId, ProjectStatus.IN_PROGRESS);

    // Queue first tasks
    const tasks = await this.taskOrchestrator.getProjectTasks(projectId);
    const readyTasks = tasks.filter((t) => t.status === TaskStatus.PENDING && !t.dependencies?.length);

    for (const task of readyTasks) {
      await this.queueTask(task.id);
    }

    logger.info('Project started', { projectId, initialTasks: readyTasks.length });
  }

  async pauseProject(projectId: string): Promise<void> {
    await this.projectManager.updateStatus(projectId, ProjectStatus.ON_HOLD);
    logger.info('Project paused', { projectId });
  }

  async completeProject(projectId: string): Promise<void> {
    await this.projectManager.updateStatus(projectId, ProjectStatus.COMPLETED);

    // Update metrics
    await prisma.project.update({
      where: { id: projectId },
      data: { completedAt: new Date(), progress: 100 },
    });

    logger.info('Project completed', { projectId });
  }

  async getProjectStatus(projectId: string): Promise<{
    project: any;
    tasks: any[];
    progress: number;
    estimatedCompletion: Date;
  }> {
    const project = await this.projectManager.getProject(projectId);
    const tasks = await this.taskOrchestrator.getProjectTasks(projectId);

    const completedTasks = tasks.filter((t) => t.status === TaskStatus.COMPLETED).length;
    const progress = tasks.length > 0 ? (completedTasks / tasks.length) * 100 : 0;

    // Estimate completion based on remaining tasks
    const remainingTasks = tasks.filter((t) => t.status !== TaskStatus.COMPLETED);
    const avgTaskDuration = 2 * 24 * 60 * 60 * 1000; // 2 days average
    const estimatedCompletion = new Date(
      Date.now() + remainingTasks.length * avgTaskDuration,
    );

    return {
      project,
      tasks,
      progress,
      estimatedCompletion,
    };
  }

  async getMetrics(): Promise<ProductionMetrics> {
    const [total, active, completed, avgResult] = await Promise.all([
      prisma.project.count({ where: { tenantId: this.tenantId } }),
      prisma.project.count({
        where: { tenantId: this.tenantId, status: 'IN_PROGRESS' },
      }),
      prisma.project.count({
        where: { tenantId: this.tenantId, status: 'COMPLETED' },
      }),
      prisma.project.aggregate({
        where: { tenantId: this.tenantId, status: 'COMPLETED' },
        _avg: { totalTasks: true },
      }),
    ]);

    // Get task counts by status
    const taskCounts = await prisma.task.groupBy({
      by: ['status'],
      where: {
        project: { tenantId: this.tenantId },
      },
      _count: true,
    });

    const tasksByStatus = {} as Record<TaskStatus, number>;
    for (const count of taskCounts) {
      tasksByStatus[count.status] = count._count;
    }

    // Get revenue from completed projects
    const revenue = await prisma.invoice.aggregate({
      where: {
        tenantId: this.tenantId,
        status: 'PAID',
      },
      _sum: { total: true },
    });

    return {
      totalProjects: total,
      activeProjects: active,
      completedProjects: completed,
      avgCompletionTime: avgResult._avg.totalTasks || 0,
      tasksByStatus,
      revenue: Number(revenue._sum.total) || 0,
    };
  }

  private async queueTask(taskId: string): Promise<void> {
    await queueManager.addJob(QUEUE_NAMES.DELIVERY, {
      taskId,
      tenantId: this.tenantId,
    });
  }

  private async processTask(data: { taskId: string; tenantId: string }): Promise<void> {
    const { taskId } = data;

    try {
      const task = await this.taskOrchestrator.getTask(taskId);
      if (!task) {
        logger.error({ taskId }, 'Task not found');
        return;
      }

      // Update task status
      await this.taskOrchestrator.updateStatus(taskId, TaskStatus.IN_PROGRESS);

      // Execute task with AI
      const result = await this.orchestrator.executeTask('delivery-agent', {
        id: taskId,
        type: task.type.toLowerCase(),
        input: {
          title: task.title,
          description: task.description,
          projectId: task.projectId,
        },
      });

      if (result.status === 'success') {
        // Generate artifact if needed
        if (result.output.artifact) {
          await this.artifactGenerator.createArtifact({
            projectId: task.projectId,
            taskId,
            name: `${task.title} - Output`,
            type: 'CODE' as any,
            content: JSON.stringify(result.output.artifact),
          });
        }

        // Mark task as completed
        await this.taskOrchestrator.completeTask(taskId);

        // Check for dependent tasks
        await this.checkDependentTasks(task.projectId, taskId);
      } else {
        await this.taskOrchestrator.updateStatus(taskId, TaskStatus.FAILED);
        logger.error({ taskId, error: result.error }, 'Task execution failed');
      }
    } catch (error) {
      await this.taskOrchestrator.updateStatus(taskId, TaskStatus.FAILED);
      logger.error({ taskId, error }, 'Task processing failed');
    }
  }

  private async checkDependentTasks(projectId: string, completedTaskId: string): Promise<void> {
    const tasks = await this.taskOrchestrator.getProjectTasks(projectId);

    for (const task of tasks) {
      if (
        task.status === TaskStatus.PENDING &&
        task.dependencies?.includes(completedTaskId)
      ) {
        // Check if all dependencies are completed
        const allDependenciesCompleted = await Promise.all(
          (task.dependencies || []).map(async (depId) => {
            const depTask = await this.taskOrchestrator.getTask(depId);
            return depTask?.status === TaskStatus.COMPLETED;
          }),
        );

        if (allDependenciesCompleted.every(Boolean)) {
          await this.queueTask(task.id);
        }
      }
    }
  }

  private async generateProjectTasks(
    projectId: string,
    projectType: any,
  ): Promise<Array<{ title: string; type: any; description: string }>> {
    // Generate tasks based on project type
    const taskTemplates: Record<string, Array<{ title: string; type: any; description: string }>> = {
      WEBSITE: [
        { title: 'Design Mockups', type: 'DESIGN', description: 'Create website design mockups' },
        { title: 'Frontend Development', type: 'DEVELOPMENT', description: 'Implement responsive frontend' },
        { title: 'Content Creation', type: 'CONTENT', description: 'Write website copy' },
        { title: 'SEO Setup', type: 'DEVELOPMENT', description: 'Implement SEO best practices' },
        { title: 'Testing', type: 'TESTING', description: 'Cross-browser and device testing' },
        { title: 'Deployment', type: 'DEPLOYMENT', description: 'Deploy to production' },
      ],
      WEB_APP: [
        { title: 'Architecture Design', type: 'DESIGN', description: 'Design system architecture' },
        { title: 'UI/UX Design', type: 'DESIGN', description: 'Create UI/UX mockups' },
        { title: 'Backend API', type: 'DEVELOPMENT', description: 'Build RESTful API' },
        { title: 'Frontend App', type: 'DEVELOPMENT', description: 'Build frontend application' },
        { title: 'Database Setup', type: 'DEVELOPMENT', description: 'Set up database schema' },
        { title: 'Authentication', type: 'DEVELOPMENT', description: 'Implement auth system' },
        { title: 'Testing', type: 'TESTING', description: 'Write and run tests' },
        { title: 'Deployment', type: 'DEPLOYMENT', description: 'Deploy to cloud' },
      ],
      AI_AGENT: [
        { title: 'Requirements Analysis', type: 'DESIGN', description: 'Define agent capabilities' },
        { title: 'Architecture Design', type: 'DESIGN', description: 'Design agent architecture' },
        { title: 'Core Logic', type: 'DEVELOPMENT', description: 'Implement agent core' },
        { title: 'Tool Integration', type: 'DEVELOPMENT', description: 'Integrate external tools' },
        { title: 'Testing', type: 'TESTING', description: 'Test agent responses' },
        { title: 'Deployment', type: 'DEPLOYMENT', description: 'Deploy agent' },
      ],
    };

    return taskTemplates[projectType] || taskTemplates.WEBSITE;
  }
}
