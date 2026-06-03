export interface MobileConfig {
  apiUrl: string;
  appName: string;
  version: string;
}

export interface UserSession {
  userId: string;
  tenantId: string;
  token: string;
  refreshToken: string;
  expiresAt: Date;
}

export interface Screen {
  name: string;
  component: React.ComponentType;
  options?: Record<string, unknown>;
}

export interface Tab {
  name: string;
  icon: string;
  screen: string;
}
