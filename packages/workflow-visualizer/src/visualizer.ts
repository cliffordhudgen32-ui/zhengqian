import { WorkflowGraph, VisualNode, VisualEdge, CanvasConfig, NodeTemplate } from './types';
import { NodeRenderer } from './nodes';
import { EdgeRenderer } from './edges';
import { logger } from '@autocash/core';

export class WorkflowVisualizer {
  private nodeRenderer: NodeRenderer;
  private edgeRenderer: EdgeRenderer;
  private templates: NodeTemplate[] = [];

  constructor() {
    this.nodeRenderer = new NodeRenderer();
    this.edgeRenderer = new EdgeRenderer();
    this.registerDefaultTemplates();
  }

  // ============================================================================
  // Graph Operations
  // ============================================================================

  createGraph(nodes: VisualNode[], edges: VisualEdge[]): WorkflowGraph {
    return {
      nodes,
      edges,
      viewport: { x: 0, y: 0, zoom: 1 },
    };
  }

  validateGraph(graph: WorkflowGraph): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    // Check for triggers
    const triggers = graph.nodes.filter((n) => n.type === 'trigger');
    if (triggers.length === 0) {
      errors.push('Workflow must have at least one trigger');
    }
    if (triggers.length > 1) {
      errors.push('Workflow can only have one trigger');
    }

    // Check for orphan nodes
    const connectedNodes = new Set<string>();
    for (const edge of graph.edges) {
      connectedNodes.add(edge.source);
      connectedNodes.add(edge.target);
    }

    for (const node of graph.nodes) {
      if (node.type !== 'trigger' && !connectedNodes.has(node.id)) {
        errors.push(`Node "${node.data.label}" is not connected`);
      }
    }

    // Check for cycles
    if (this.hasCycle(graph)) {
      errors.push('Workflow contains a cycle');
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }

  private hasCycle(graph: WorkflowGraph): boolean {
    const visited = new Set<string>();
    const recursionStack = new Set<string>();

    const dfs = (nodeId: string): boolean => {
      visited.add(nodeId);
      recursionStack.add(nodeId);

      for (const edge of graph.edges) {
        if (edge.source === nodeId) {
          if (!visited.has(edge.target)) {
            if (dfs(edge.target)) return true;
          } else if (recursionStack.has(edge.target)) {
            return true;
          }
        }
      }

      recursionStack.delete(nodeId);
      return false;
    };

    for (const node of graph.nodes) {
      if (!visited.has(node.id)) {
        if (dfs(node.id)) return true;
      }
    }

    return false;
  }

  // ============================================================================
  // Node Operations
  // ============================================================================

  addNode(graph: WorkflowGraph, node: VisualNode): WorkflowGraph {
    return {
      ...graph,
      nodes: [...graph.nodes, node],
    };
  }

  removeNode(graph: WorkflowGraph, nodeId: string): WorkflowGraph {
    return {
      ...graph,
      nodes: graph.nodes.filter((n) => n.id !== nodeId),
      edges: graph.edges.filter((e) => e.source !== nodeId && e.target !== nodeId),
    };
  }

  updateNode(graph: WorkflowGraph, nodeId: string, updates: Partial<VisualNode>): WorkflowGraph {
    return {
      ...graph,
      nodes: graph.nodes.map((n) =>
        n.id === nodeId ? { ...n, ...updates } : n
      ),
    };
  }

  // ============================================================================
  // Edge Operations
  // ============================================================================

  addEdge(graph: WorkflowGraph, edge: VisualEdge): WorkflowGraph {
    return {
      ...graph,
      edges: [...graph.edges, edge],
    };
  }

  removeEdge(graph: WorkflowGraph, edgeId: string): WorkflowGraph {
    return {
      ...graph,
      edges: graph.edges.filter((e) => e.id !== edgeId),
    };
  }

  // ============================================================================
  // Templates
  // ============================================================================

  getTemplates(): NodeTemplate[] {
    return this.templates;
  }

  getTemplatesByCategory(category: string): NodeTemplate[] {
    return this.templates.filter((t) => t.category === category);
  }

  createNodeFromTemplate(template: NodeTemplate, position: { x: number; y: number }): VisualNode {
    return {
      id: `node-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      type: template.type as any,
      position,
      data: {
        label: template.label,
        config: { ...template.config },
        icon: template.icon,
        color: template.color,
      },
    };
  }

  // ============================================================================
  // Export
  // ============================================================================

  toReactFlow(graph: WorkflowGraph): Record<string, unknown> {
    return {
      nodes: graph.nodes.map((n) => ({
        id: n.id,
        type: this.getNodeType(n.type),
        position: n.position,
        data: {
          label: n.data.label,
          ...n.data.config,
        },
      })),
      edges: graph.edges.map((e) => ({
        id: e.id,
        source: e.source,
        target: e.target,
        sourceHandle: e.sourceHandle,
        targetHandle: e.targetHandle,
        label: e.label,
        animated: e.animated,
      })),
    };
  }

  private getNodeType(type: string): string {
    const typeMap: Record<string, string> = {
      trigger: 'triggerNode',
      action: 'actionNode',
      condition: 'conditionNode',
      delay: 'delayNode',
      parallel: 'parallelNode',
    };
    return typeMap[type] || 'defaultNode';
  }

  toSVG(graph: WorkflowGraph): string {
    // Would generate SVG representation
    return `<svg>${graph.nodes.map((n) => `<rect x="${n.position.x}" y="${n.position.y}" width="150" height="60"/>`).join('')}</svg>`;
  }

  // ============================================================================
  // Default Templates
  // ============================================================================

  private registerDefaultTemplates(): void {
    this.templates = [
      // Triggers
      {
        type: 'trigger',
        category: 'trigger',
        label: 'Schedule',
        icon: 'clock',
        color: '#3b82f6',
        config: { cron: '0 * * * *' },
      },
      {
        type: 'trigger',
        category: 'trigger',
        label: 'Webhook',
        icon: 'webhook',
        color: '#3b82f6',
        config: { path: '/', method: 'POST' },
      },
      {
        type: 'trigger',
        category: 'trigger',
        label: 'Event',
        icon: 'zap',
        color: '#3b82f6',
        config: { eventType: '' },
      },

      // Actions
      {
        type: 'action',
        category: 'action',
        label: 'Send Email',
        icon: 'mail',
        color: '#10b981',
        config: { to: '', subject: '', body: '' },
      },
      {
        type: 'action',
        category: 'action',
        label: 'Run AI Agent',
        icon: 'bot',
        color: '#10b981',
        config: { agentRole: '', input: {} },
      },
      {
        type: 'action',
        category: 'action',
        label: 'HTTP Request',
        icon: 'globe',
        color: '#10b981',
        config: { url: '', method: 'GET' },
      },
      {
        type: 'action',
        category: 'action',
        label: 'Update Database',
        icon: 'database',
        color: '#10b981',
        config: { model: '', operation: 'update' },
      },
      {
        type: 'action',
        category: 'action',
        label: 'Send Notification',
        icon: 'bell',
        color: '#10b981',
        config: { type: 'info', title: '', message: '' },
      },

      // Logic
      {
        type: 'condition',
        category: 'logic',
        label: 'Condition',
        icon: 'git-branch',
        color: '#f59e0b',
        config: { field: '', operator: 'eq', value: '' },
      },
      {
        type: 'delay',
        category: 'delay',
        label: 'Wait',
        icon: 'clock',
        color: '#8b5cf6',
        config: { duration: 1000 },
      },
      {
        type: 'parallel',
        category: 'logic',
        label: 'Parallel',
        icon: 'layers',
        color: '#f59e0b',
        config: {},
      },
    ];
  }
}

export const workflowVisualizer = new WorkflowVisualizer();
export default workflowVisualizer;
