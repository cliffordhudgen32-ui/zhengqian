'use client';

import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Activity,
  DollarSign,
  Users,
  TrendingUp,
  Target,
  Zap,
  BarChart3,
  ArrowUpRight,
} from 'lucide-react';

// Mock API call - replace with real API
const fetchDashboardData = async () => {
  return {
    stats: {
      totalRevenue: 45231.89,
      revenueGrowth: 20.1,
      activeClients: 23,
      clientsGrowth: 18.2,
      openDeals: 12,
      dealsGrowth: 25.0,
      completedProjects: 48,
      projectsGrowth: 12.5,
    },
    recentDemands: [
      { id: '1', title: 'SaaS Landing Page', source: 'Reddit', valueScore: 85, status: 'QUALIFIED' },
      { id: '2', title: 'AI Chatbot Development', source: 'Upwork', valueScore: 92, status: 'CONTACTED' },
      { id: '3', title: 'E-commerce Website', source: 'Twitter', valueScore: 78, status: 'ANALYZING' },
    ],
    activeProjects: [
      { id: '1', name: 'Client Portal Redesign', progress: 75, status: 'IN_PROGRESS' },
      { id: '2', name: 'AI Agent Integration', progress: 45, status: 'IN_PROGRESS' },
      { id: '3', name: 'Marketing Automation', progress: 90, status: 'REVIEW' },
    ],
    pipeline: {
      leads: 45,
      prospects: 23,
      proposals: 12,
      negotiations: 8,
      closed: 15,
    },
  };
};

function StatCard({ title, value, change, icon: Icon, trend }: any) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        <Icon className="h-4 w-4 text-muted-foreground" />
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{value}</div>
        <p className="text-xs text-muted-foreground">
          <span className={trend === 'up' ? 'text-emerald-500' : 'text-red-500'}>
            {change}
          </span>{' '}
          from last month
        </p>
      </CardContent>
    </Card>
  );
}

function DemandCard({ demand }: { demand: any }) {
  const statusColors: Record<string, string> = {
    QUALIFIED: 'bg-emerald-500',
    CONTACTED: 'bg-blue-500',
    ANALYZING: 'bg-yellow-500',
    CONVERTED: 'bg-purple-500',
  };

  return (
    <div className="flex items-center justify-between p-4 border rounded-lg">
      <div className="flex items-center gap-4">
        <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
          <Target className="h-5 w-5 text-primary" />
        </div>
        <div>
          <p className="font-medium">{demand.title}</p>
          <p className="text-sm text-muted-foreground">{demand.source}</p>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <Badge variant="secondary">Score: {demand.valueScore}</Badge>
        <Badge className={statusColors[demand.status]}>{demand.status}</Badge>
      </div>
    </div>
  );
}

function ProjectCard({ project }: { project: any }) {
  return (
    <div className="p-4 border rounded-lg">
      <div className="flex items-center justify-between mb-2">
        <p className="font-medium">{project.name}</p>
        <Badge variant="outline">{project.status}</Badge>
      </div>
      <div className="w-full bg-secondary rounded-full h-2">
        <div
          className="bg-primary h-2 rounded-full transition-all"
          style={{ width: `${project.progress}%` }}
        />
      </div>
      <p className="text-sm text-muted-foreground mt-2">{project.progress}% complete</p>
    </div>
  );
}

export function Dashboard() {
  const { data, isLoading } = useQuery({
    queryKey: ['dashboard'],
    queryFn: fetchDashboardData,
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Dashboard</h1>
          <p className="text-muted-foreground">
            Welcome back! Here&apos;s what&apos;s happening with your business.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="bg-emerald-500/10 text-emerald-500">
            <Zap className="h-3 w-3 mr-1" />
            AI Active
          </Badge>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total Revenue"
          value={`$${data?.stats.totalRevenue.toLocaleString()}`}
          change={`+${data?.stats.revenueGrowth}%`}
          icon={DollarSign}
          trend="up"
        />
        <StatCard
          title="Active Clients"
          value={data?.stats.activeClients}
          change={`+${data?.stats.clientsGrowth}%`}
          icon={Users}
          trend="up"
        />
        <StatCard
          title="Open Deals"
          value={data?.stats.openDeals}
          change={`+${data?.stats.dealsGrowth}%`}
          icon={Target}
          trend="up"
        />
        <StatCard
          title="Completed Projects"
          value={data?.stats.completedProjects}
          change={`+${data?.stats.projectsGrowth}%`}
          icon={TrendingUp}
          trend="up"
        />
      </div>

      {/* Main Content */}
      <Tabs defaultValue="demands" className="space-y-4">
        <TabsList>
          <TabsTrigger value="demands">AI Demand Hunter</TabsTrigger>
          <TabsTrigger value="projects">Active Projects</TabsTrigger>
          <TabsTrigger value="pipeline">Sales Pipeline</TabsTrigger>
        </TabsList>

        <TabsContent value="demands" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Recent Demands</CardTitle>
              <CardDescription>AI-discovered opportunities from across the web</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {data?.recentDemands.map((demand) => (
                <DemandCard key={demand.id} demand={demand} />
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="projects" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Active Projects</CardTitle>
              <CardDescription>Currently in production</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {data?.activeProjects.map((project) => (
                <ProjectCard key={project.id} project={project} />
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="pipeline" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Sales Pipeline</CardTitle>
              <CardDescription>Your conversion funnel</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-5 gap-2 text-center">
                {Object.entries(data?.pipeline || {}).map(([stage, count]) => (
                  <div key={stage} className="p-4 border rounded-lg">
                    <p className="text-2xl font-bold">{count as number}</p>
                    <p className="text-sm text-muted-foreground capitalize">{stage}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
