import { VisualNode } from './types';
import { logger } from '@autocash/core';

export class NodeRenderer {
  // ============================================================================
  // Node Rendering
  // ============================================================================

  renderNode(node: VisualNode): Record<string, unknown> {
    return {
      id: node.id,
      type: this.getNodeComponent(node.type),
      position: node.position,
      data: {
        label: node.data.label,
        icon: node.data.icon,
        color: node.data.color,
        ...node.data.config,
      },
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

  private getNodeType(type: string): string {
    const typeMap: Record<string, string> = {
      trigger: 'TriggerNode',
      action: 'ActionNode',
      condition: 'ConditionNode',
      delay: 'DelayNode',
      parallel: 'ParallelNode',
    };
    return typeMap[type] || 'DefaultNode';
  }

  // ============================================================================
  // Node Styles
  // ============================================================================

  getNodeStyle(type: string): Record<string, string> {
    const styles: Record<string, Record<string, string>> = {
      trigger: {
        backgroundColor: '#dbeafe',
        borderColor: '#3b82f6',
        color: '#1e40af',
      },
      action: {
        backgroundColor: '#d1fae5',
        borderColor: '#10b981',
        color: '#065f46',
      },
      condition: {
        backgroundColor: '#fef3c7',
        borderColor: '#f59e0b',
        color: '#92400e',
      },
      delay: {
        backgroundColor: '#ede9fe',
        borderColor: '#8b5cf6',
        color: '#5b21b6',
      },
      parallel: {
        backgroundColor: '#fef3c7',
        borderColor: '#f59e0b',
        color: '#92400e',
      },
    };

    return styles[type] || styles.action;
  }

  // ============================================================================
  // Handle Positions
  // ============================================================================

  getHandles(type: string): { source: string[]; target: string[] } {
    const handles: Record<string, { source: string[]; target: string[] }> = {
      trigger: { source: ['bottom'], target: [] },
      action: { source: ['bottom'], target: ['top'] },
      condition: {
        source: ['left', 'right', 'bottom'],
        target: ['top'],
      },
      delay: { source: ['bottom'], target: ['top'] },
      parallel: {
        source: ['bottom'],
        target: ['top'],
      },
    };

    return handles[type] || handles.action;
  }

  // ============================================================================
  // Validation
  // ============================================================================

  validateNode(node: VisualNode): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (!node.id) {
      errors.push('Node must have an ID');
    }

    if (!node.data.label) {
      errors.push('Node must have a label');
    }

    // Validate based on type
    switch (node.type) {
      case 'trigger':
        if (!node.data.config.path && !node.data.config.cron && !node.data.config.eventType) {
          errors.push('Trigger must have a configuration');
        }
        break;
      case 'action':
        if (!node.data.config.agentRole && !node.data.config.url && !node.data.config.model) {
          errors.push('Action must have a configuration');
        }
        break;
      case 'condition':
        if (!node.data.config.field || !node.data.config.operator) {
          errors.push('Condition must have a field and operator');
        }
        break;
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }
}

export const nodeRenderer = new NodeRenderer();
export default nodeRenderer;
