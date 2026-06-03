export interface VisualNode {
  id: string;
  type: 'trigger' | 'action' | 'condition' | 'delay' | 'parallel';
  position: { x: number; y: number };
  data: {
    label: string;
    config: Record<string, unknown>;
    icon?: string;
    color?: string;
  };
}

export interface VisualEdge {
  id: string;
  source: string;
  target: string;
  sourceHandle?: string;
  targetHandle?: string;
  label?: string;
  animated?: boolean;
}

export interface CanvasConfig {
  width: number;
  height: number;
  gridSize: number;
  snapToGrid: boolean;
  minimap: boolean;
  controls: boolean;
}

export interface NodeTemplate {
  type: string;
  category: 'trigger' | 'action' | 'logic' | 'delay';
  label: string;
  icon: string;
  color: string;
  config: Record<string, unknown>;
}

export interface WorkflowGraph {
  nodes: VisualNode[];
  edges: VisualEdge[];
  viewport?: { x: number; y: number; zoom: number };
}
