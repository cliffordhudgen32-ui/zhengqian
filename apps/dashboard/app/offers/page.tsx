'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { offersApi } from '@/lib/api';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  FileText,
  Plus,
  Send,
  Eye,
  Check,
  X,
  ExternalLink,
  Copy,
} from 'lucide-react';

const statusColors: Record<string, string> = {
  DRAFT: 'bg-gray-500',
  GENERATED: 'bg-blue-500',
  SENT: 'bg-yellow-500',
  VIEWED: 'bg-purple-500',
  ACCEPTED: 'bg-green-500',
  REJECTED: 'bg-red-500',
  EXPIRED: 'bg-orange-500',
};

export default function OffersPage() {
  const queryClient = useQueryClient();
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedOffer, setSelectedOffer] = useState<any>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['offers'],
    queryFn: () => offersApi.list({ limit: 50 }),
  });

  const generateMutation = useMutation({
    mutationFn: offersApi.generate,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['offers'] });
      setShowCreateModal(false);
    },
  });

  const offers = data?.data?.offers || [];

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">AI Offer Generator</h1>
          <p className="text-muted-foreground">
            Create compelling proposals and offers with AI
          </p>
        </div>
        <Button onClick={() => setShowCreateModal(true)}>
          <Plus className="h-4 w-4 mr-2" />
          Generate Offer
        </Button>
      </div>

      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Offers</CardTitle>
            <FileText className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{offers.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Sent</CardTitle>
            <Send className="h-4 w-4 text-yellow-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-yellow-500">
              {offers.filter((o: any) => o.status === 'SENT').length}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Accepted</CardTitle>
            <Check className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-500">
              {offers.filter((o: any) => o.status === 'ACCEPTED').length}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Conversion Rate</CardTitle>
            <Eye className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-500">
              {offers.length > 0
                ? Math.round(
                    (offers.filter((o: any) => o.status === 'ACCEPTED').length /
                      offers.length) *
                      100
                  )
                : 0}
              %
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Offers List */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {offers.map((offer: any) => (
          <Card key={offer.id} className="hover:shadow-lg transition-shadow">
            <CardHeader>
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2">
                  <FileText className="h-6 w-6 text-primary" />
                  <div>
                    <CardTitle className="text-lg">{offer.title}</CardTitle>
                    <CardDescription>
                      {new Date(offer.createdAt).toLocaleDateString()}
                    </CardDescription>
                  </div>
                </div>
                <Badge className={statusColors[offer.status]}>{offer.status}</Badge>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground mb-4 line-clamp-2">
                {offer.description}
              </p>

              {/* Pricing */}
              <div className="flex items-center justify-between mb-4 p-3 bg-muted rounded-lg">
                <div>
                  <p className="text-xs text-muted-foreground">Price</p>
                  <p className="text-lg font-bold">
                    ${offer.finalPrice || offer.pricing?.final || 0}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-muted-foreground">Timeline</p>
                  <p className="font-medium">{offer.timeline || '2-4 weeks'}</p>
                </div>
              </div>

              {/* Actions */}
              <div className="flex gap-2">
                <Button size="sm" variant="outline" className="flex-1">
                  <Eye className="h-4 w-4 mr-1" />
                  View
                </Button>
                <Button size="sm" className="flex-1">
                  <Send className="h-4 w-4 mr-1" />
                  Send
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Create Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <Card className="w-full max-w-md">
            <CardHeader>
              <CardTitle>Generate AI Offer</CardTitle>
              <CardDescription>
                Let AI create a compelling proposal for you
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const formData = new FormData(e.currentTarget);
                  generateMutation.mutate({
                    title: formData.get('title') as string,
                    description: formData.get('description') as string,
                    budget: {
                      min: Number(formData.get('budgetMin')) || 1000,
                      max: Number(formData.get('budgetMax')) || 5000,
                      currency: 'USD',
                    },
                  });
                }}
                className="space-y-4"
              >
                <div>
                  <label className="text-sm font-medium">Project Title</label>
                  <Input name="title" placeholder="Web Development Project" required />
                </div>
                <div>
                  <label className="text-sm font-medium">Description</label>
                  <textarea
                    name="description"
                    className="w-full p-2 border rounded-md"
                    rows={3}
                    placeholder="Describe the project requirements..."
                    required
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-medium">Min Budget</label>
                    <Input name="budgetMin" type="number" placeholder="1000" />
                  </div>
                  <div>
                    <label className="text-sm font-medium">Max Budget</label>
                    <Input name="budgetMax" type="number" placeholder="5000" />
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setShowCreateModal(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" disabled={generateMutation.isPending}>
                    {generateMutation.isPending ? 'Generating...' : 'Generate'}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
