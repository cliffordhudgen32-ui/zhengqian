import { WorkflowDefinition, WorkflowNode, WorkflowEdge } from './types';

export class WorkflowBuilder {
  private definition: WorkflowDefinition;

  constructor(name: string, description: string = '') {
    this.definition = {
      id: `wf-${Date.now()}`,
      name,
      description,
      nodes: [],
      edges: [],
      variables: {},
    };
  }

  // ============================================================================
  // Node Methods
  // ============================================================================

  addTrigger(
    type: string,
    config: Record<string, unknown>,
    position: { x: number; y: number } = { x: 100, y: 100 }
  ): this {
    const node: WorkflowNode = {
      id: `trigger-${Date.now()}`,
      type: 'trigger',
      position,
      data: { triggerType: type, ...config },
    };
    this.definition.nodes.push(node);
    return this;
  }

  addAction(
    type: string,
    config: Record<string, unknown>,
    position: { x: number; y: number }
  ): string {
    const id = `action-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const node: WorkflowNode = {
      id,
      type: 'action',
      position,
      data: { actionType: type, ...config },
    };
    this.definition.nodes.push(node);
    return id;
  }

  addCondition(
    config: Record<string, unknown>,
    position: { x: number; y: number }
  ): string {
    const id = `condition-${Date.now()}`;
    const node: WorkflowNode = {
      id,
      type: 'condition',
      position,
      data: config,
    };
    this.definition.nodes.push(node);
    return id;
  }

  addDelay(
    duration: number,
    position: { x: number; y: number }
  ): string {
    const id = `delay-${Date.now()}`;
    const node: WorkflowNode = {
      id,
      type: 'delay',
      position,
      data: { duration },
    };
    this.definition.nodes.push(node);
    return id;
  }

  // ============================================================================
  // Edge Methods
  // ============================================================================

  connect(
    source: string,
    target: string,
    options?: { sourceHandle?: string; targetHandle?: string; condition?: string }
  ): this {
    const edge: WorkflowEdge = {
      id: `edge-${Date.now()}`,
      source,
      target,
      ...options,
    };
    this.definition.edges.push(edge);
    return this;
  }

  connectToStart(nodeId: string): this {
    const startNode = this.definition.nodes.find((n) => n.type === 'trigger');
    if (startNode) {
      this.connect(startNode.id, nodeId);
    }
    return this;
  }

  // ============================================================================
  // Variable Methods
  // ============================================================================

  setVariable(key: string, value: unknown): this {
    if (!this.definition.variables) {
      this.definition.variables = {};
    }
    this.definition.variables[key] = value;
    return this;
  }

  // ============================================================================
  // Build
  // ============================================================================

  build(): WorkflowDefinition {
    return { ...this.definition };
  }

  // ============================================================================
  // Validation
  // ============================================================================

  validate(): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    // Check for trigger
    const triggers = this.definition.nodes.filter((n) => n.type === 'trigger');
    if (triggers.length === 0) {
      errors.push('Workflow must have at least one trigger');
    }

    // Check for actions
    const actions = this.definition.nodes.filter((n) => n.type === 'action');
    if (actions.length === 0) {
      errors.push('Workflow must have at least one action');
    }

    // Check for orphan nodes
    const connectedNodes = new Set<string>();
    for (const edge of this.definition.edges) {
      connectedNodes.add(edge.source);
      connectedNodes.add(edge.target);
    }

    for (const node of this.definition.nodes) {
      if (node.type !== 'trigger' && !connectedNodes.has(node.id)) {
        errors.push(`Node ${node.id} is not connected`);
      }
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }

  // ============================================================================
  // Export
  // ============================================================================

  toJSON(): string {
    return JSON.stringify(this.definition, null, 2);
  }

  static fromJSON(json: string): WorkflowBuilder {
    const definition = JSON.parse(json) as WorkflowDefinition;
    const builder = new WorkflowBuilder(definition.name, definition.description);
    builder.definition = definition;
    return builder;
  }
}
