import { VisualEdge, VisualNode } from './types';
import { logger } from '@autocash/core';

export class EdgeRenderer {
  // ============================================================================
  // Edge Rendering
  // ============================================================================

  renderEdge(edge: VisualEdge, sourceNode: VisualNode, targetNode: VisualNode): Record<string, unknown> {
    return {
      id: edge.id,
      source: edge.source,
      target: edge.target,
      sourceHandle: edge.sourceHandle || this.getSourceHandle(sourceNode),
      targetHandle: edge.targetHandle || this.getTargetHandle(targetNode),
      label: edge.label,
      animated: edge.animated || false,
      type: this.getEdgeType(sourceNode, targetNode),
      style: this.getEdgeStyle(sourceNode, targetNode),
    };
  }

  private getSourceHandle(node: VisualNode): string {
    const handles: Record<string, string> = {
      trigger: 'bottom',
      action: 'bottom',
      condition: 'bottom',
      delay: 'bottom',
      parallel: 'bottom',
    };
    return handles[node.type] || 'bottom';
  }

  private getTargetHandle(node: VisualNode): string {
    const handles: Record<string, string> = {
      trigger: 'top',
      action: 'top',
      condition: 'top',
      delay: 'top',
      parallel: 'top',
    };
    return handles[node.type] || 'top';
  }

  private getEdgeType(source: VisualNode, target: VisualNode): string {
    if (source.type === 'condition') {
      return 'smoothstep';
    }
    return 'default';
  }

  private getEdgeStyle(source: VisualNode, target: VisualNode): Record<string, unknown> {
    if (source.type === 'condition') {
      return {
        stroke: '#f59e0b',
        strokeWidth: 2,
      };
    }
    return {
      stroke: '#64748b',
      strokeWidth: 2,
    };
  }

  // ============================================================================
  // Edge Validation
  // ============================================================================

  validateEdge(
    edge: VisualEdge,
    nodes: VisualNode[]
  ): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    const sourceNode = nodes.find((n) => n.id === edge.source);
    const targetNode = nodes.find((n) => n.id === edge.target);

    if (!sourceNode) {
      errors.push(`Source node ${edge.source} not found`);
    }

    if (!targetNode) {
      errors.push(`Target node ${edge.target} not found`);
    }

    if (sourceNode && targetNode) {
      // Check for invalid connections
      if (sourceNode.type === 'trigger' && targetNode.type === 'trigger') {
        errors.push('Cannot connect trigger to trigger');
      }

      if (sourceNode.type === 'action' && targetNode.type === 'trigger') {
        errors.push('Cannot connect action to trigger');
      }
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }

  // ============================================================================
  // Path Calculation
  // ============================================================================

  calculatePath(
    source: { x: number; y: number },
    target: { x: number; y: number },
    sourceHandle: string,
    targetHandle: string
  ): string {
    const sourcePoint = this.getHandlePoint(source, sourceHandle);
    const targetPoint = this.getHandlePoint(target, targetHandle);

    // Simple bezier curve
    const dx = targetPoint.x - sourcePoint.x;
    const dy = targetPoint.y - sourcePoint.y;
    const cx = Math.abs(dx) / 2;
    const cy = Math.abs(dy) / 2;

    return `M ${sourcePoint.x} ${sourcePoint.y} C ${sourcePoint.x + cx} ${sourcePoint.y}, ${targetPoint.x - cx} ${targetPoint.y}, ${targetPoint.x} ${targetPoint.y}`;
  }

  private getHandlePoint(
    position: { x: number; y: number },
    handle: string
  ): { x: number; y: number } {
    const nodeWidth = 150;
    const nodeHeight = 60;

    switch (handle) {
      case 'top':
        return { x: position.x + nodeWidth / 2, y: position.y };
      case 'bottom':
        return { x: position.x + nodeWidth / 2, y: position.y + nodeHeight };
      case 'left':
        return { x: position.x, y: position.y + nodeHeight / 2 };
      case 'right':
        return { x: position.x + nodeWidth, y: position.y + nodeHeight / 2 };
      default:
        return { x: position.x + nodeWidth / 2, y: position.y + nodeHeight };
    }
  }

  // ============================================================================
  // Edge Label
  // ============================================================================

  getEdgeLabel(edge: VisualEdge, sourceNode: VisualNode): string | undefined {
    if (edge.label) {
      return edge.label;
    }

    if (sourceNode.type === 'condition') {
      return edge.sourceHandle || 'true';
    }

    return undefined;
  }

  // ============================================================================
  // Edge Animation
  // ============================================================================

  shouldAnimate(edge: VisualEdge, sourceNode: VisualNode): boolean {
    if (edge.animated !== undefined) {
      return edge.animated;
    }

    // Animate edges from triggers
    return sourceNode.type === 'trigger';
  }
}

export const edgeRenderer = new EdgeRenderer();
export default edgeRenderer;
