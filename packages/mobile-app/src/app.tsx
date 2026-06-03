import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { MobileConfig } from './types';
import { AuthProvider } from './auth';
import { APIClient } from './api';

export class MobileApp {
  private config: MobileConfig;
  private apiClient: APIClient;
  private screens: Array<{ name: string; component: React.ComponentType }> = [];

  constructor(config: MobileConfig) {
    this.config = config;
    this.apiClient = new APIClient(config.apiUrl);
    this.registerDefaultScreens();
  }

  // ============================================================================
  // Screen Registration
  // ============================================================================

  registerScreen(name: string, component: React.ComponentType): void {
    this.screens.push({ name, component });
  }

  private registerDefaultScreens(): void {
    // Would register actual screen components
    // this.registerScreen('Login', LoginScreen);
    // this.registerScreen('Dashboard', DashboardScreen);
    // this.registerScreen('Demands', DemandsScreen);
    // this.registerScreen('Offers', OffersScreen);
    // this.registerScreen('Projects', ProjectsScreen);
    // this.registerScreen('Clients', ClientsScreen);
  }

  // ============================================================================
  // App Component
  // ============================================================================

  createApp(): React.ComponentType {
    const Stack = createStackNavigator();
    const screens = this.screens;

    return function App() {
      return (
        <AuthProvider apiClient={this.apiClient}>
          <NavigationContainer>
            <Stack.Navigator>
              {screens.map((screen) => (
                <Stack.Screen
                  key={screen.name}
                  name={screen.name}
                  component={screen.component}
                />
              ))}
            </Stack.Navigator>
          </NavigationContainer>
        </AuthProvider>
      );
    };
  }

  // ============================================================================
  // API Client
  // ============================================================================

  getAPIClient(): APIClient {
    return this.apiClient;
  }
}

export const createMobileApp = (config: MobileConfig): MobileApp => {
  return new MobileApp(config);
};
