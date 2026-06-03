'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { demandsApi } from '@/lib/api';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import {
  Target,
  Search,
  Filter,
  RefreshCw,
  ExternalLink,
  TrendingUp,
  AlertCircle,
} from 'lucide-react';

const statusColors: Record<string, string> = {
  DISCOVERED: 'bg-gray-500',
  ANALYZING: 'bg-yellow-500',
  QUALIFIED: 'bg-emerald-500',
  CONTACTED: 'bg-blue-500',
  NEGOTIATING: 'bg-purple-500',
  CONVERTED: 'bg-green-500',
  LOST: 'bg-red-500',
};

const urgencyColors: Record<string, string> = {
  LOW: 'bg-gray-400',
  MEDIUM: 'bg-yellow-400',
  HIGH: 'bg-orange-500',
  CRITICAL: 'bg-red-500',
};

export default function DemandsPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sourceFilter, setSourceFilter] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['demands', statusFilter, sourceFilter],
    queryFn: () =>
      demandsApi.list({
        status: statusFilter || undefined,
        source: sourceFilter || undefined,
        limit: 50,
      }),
  });

  const scanMutation = useMutation({
    mutationFn: demandsApi.scan,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['demands'] });
    },
  });

  const demands = data?.data?.demands || [];

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">AI Demand Hunter</h1>
          <p className="text-muted-foreground">
            Discover high-value opportunities across the web
          </p>
        </div>
        <Button
          onClick={() => scanMutation.mutate({ sources: ['REDDIT', 'TWITTER'] })}
          disabled={scanMutation.isPending}
        >
          <RefreshCw className={`h-4 w-4 mr-2 ${scanMutation.isPending ? 'animate-spin' : ''}`} />
          Scan Now
        </Button>
      </div>

      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Demands</CardTitle>
            <Target className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{demands.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Qualified</CardTitle>
            <TrendingUp className="h-4 w-4 text-emerald-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-emerald-500">
              {demands.filter((d: any) => d.status === 'QUALIFIED').length}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">High Value</CardTitle>
            <AlertCircle className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-orange-500">
              {demands.filter((d: any) => d.valueScore >= 80).length}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Converted</CardTitle>
            <Target className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-500">
              {demands.filter((d: any) => d.status === 'CONVERTED').length}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex gap-4">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search demands..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-4 py-2 border rounded-md"
            >
              <option value="">All Status</option>
              <option value="DISCOVERED">Discovered</option>
              <option value="QUALIFIED">Qualified</option>
              <option value="CONTACTED">Contacted</option>
              <option value="CONVERTED">Converted</option>
            </select>
            <select
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
              className="px-4 py-2 border rounded-md"
            >
              <option value="">All Sources</option>
              <option value="REDDIT">Reddit</option>
              <option value="TWITTER">Twitter</option>
              <option value="UPWORK">Upwork</option>
              <option value="GITHUB">GitHub</option>
            </select>
          </div>
        </CardContent>
      </Card>

      {/* Demands List */}
      <Card>
        <CardHeader>
          <CardTitle>Discovered Demands</CardTitle>
          <CardDescription>AI-analyzed opportunities from across the web</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <RefreshCw className="h-6 w-6 animate-spin" />
            </div>
          ) : demands.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No demands found. Click "Scan Now" to discover opportunities.
            </div>
          ) : (
            <div className="space-y-4">
              {demands
                .filter(
                  (d: any) =>
                    !search ||
                    d.title.toLowerCase().includes(search.toLowerCase()) ||
                    d.description?.toLowerCase().includes(search.toLowerCase())
                )
                .map((demand: any) => (
                  <div
                    key={demand.id}
                    className="flex items-center justify-between p-4 border rounded-lg hover:bg-muted/50"
                  >
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center">
                        <Target className="h-6 w-6 text-primary" />
                      </div>
                      <div>
                        <p className="font-medium">{demand.title}</p>
                        <p className="text-sm text-muted-foreground line-clamp-1">
                          {demand.description}
                        </p>
                        <div className="flex items-center gap-2 mt-1">
                          <Badge variant="outline">{demand.source}</Badge>
                          {demand.category && <Badge variant="secondary">{demand.category}</Badge>}
                          {demand.estimatedBudgetMax && (
                            <Badge variant="secondary">
                              ${demand.estimatedBudgetMin || 0} - ${demand.estimatedBudgetMax}
                            </Badge>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <div className="flex items-center gap-1">
                          <span className="text-sm text-muted-foreground">Value Score:</span>
                          <span className="font-bold">{demand.valueScore}</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <span className="text-sm text-muted-foreground">Urgency:</span>
                          <Badge className={urgencyColors[demand.urgency]}>
                            {demand.urgency}
                          </Badge>
                        </div>
                      </div>
                      <Badge className={statusColors[demand.status]}>{demand.status}</Badge>
                      <Button variant="ghost" size="icon" asChild>
                        <a href={demand.sourceUrl} target="_blank" rel="noopener noreferrer">
                          <ExternalLink className="h-4 w-4" />
                        </a>
                      </Button>
                    </div>
                  </div>
                ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
