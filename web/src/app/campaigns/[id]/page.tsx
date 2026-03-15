'use client';

import { useParams, useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import api from '@/lib/api';
import { useAuth } from '@/lib/auth';
import Link from 'next/link';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';

export default function CampaignDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { user } = useAuth();
  const campaignId = params.id as string;

  const { data: campaign, isLoading: campaignLoading } = useQuery({
    queryKey: ['campaign', campaignId],
    queryFn: async () => {
      const res = await api.get(`/campaigns/${campaignId}`);
      return res.data.data;
    },
    enabled: !!user && !!campaignId,
  });

  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ['stats', campaignId],
    queryFn: async () => {
      const res = await api.get(`/stats/campaign/${campaignId}`);
      return res.data.data;
    },
    enabled: !!user && !!campaignId,
  });

  if (campaignLoading || statsLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-lg">Loading...</div>
      </div>
    );
  }

  if (!campaign) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-lg text-red-600">Campaign not found</div>
      </div>
    );
  }

  const getStatusColor = (status: string) => {
    const colors: Record<string, string> = {
      DRAFT: 'bg-gray-100 text-gray-800',
      PENDING_REVIEW: 'bg-yellow-100 text-yellow-800',
      RUNNING: 'bg-green-100 text-green-800',
      SCHEDULED: 'bg-blue-100 text-blue-800',
      REJECTED: 'bg-red-100 text-red-800',
      COMPLETED: 'bg-gray-100 text-gray-800',
    };
    return colors[status] || 'bg-gray-100 text-gray-800';
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white shadow">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16 items-center">
            <Link href="/dashboard" className="text-primary-600 hover:text-primary-700">
              ← Back to Dashboard
            </Link>
            <h1 className="text-xl font-bold text-gray-900">Campaign Details</h1>
            <div></div>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto py-6 sm:px-6 lg:px-8">
        <div className="px-4 py-6 sm:px-0 space-y-6">
          {/* Campaign Info */}
          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex justify-between items-start mb-4">
              <div>
                <h2 className="text-2xl font-bold text-gray-900">{campaign.name}</h2>
                <p className="text-sm text-gray-500 mt-1">{campaign.objective}</p>
              </div>
              <span className={`px-3 py-1 rounded-full text-xs font-medium ${getStatusColor(campaign.status)}`}>
                {campaign.status}
              </span>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-6">
              <div>
                <p className="text-sm text-gray-500">Total Budget</p>
                <p className="text-lg font-semibold">${Number(campaign.totalBudget).toFixed(2)}</p>
              </div>
              <div>
                <p className="text-sm text-gray-500">Spent</p>
                <p className="text-lg font-semibold">${Number(campaign.spentBudget).toFixed(2)}</p>
              </div>
              <div>
                <p className="text-sm text-gray-500">Remaining</p>
                <p className="text-lg font-semibold">
                  ${(Number(campaign.totalBudget) - Number(campaign.spentBudget)).toFixed(2)}
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-500">Media Types</p>
                <p className="text-lg font-semibold">{campaign.mediaSelections?.length || 0}</p>
              </div>
            </div>
          </div>

          {/* Stats */}
          {stats && (
            <div className="bg-white rounded-lg shadow p-6">
              <h3 className="text-lg font-semibold mb-4">Performance</h3>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                <div>
                  <p className="text-sm text-gray-500">Plays</p>
                  <p className="text-2xl font-bold">{stats.totals?.plays || 0}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500">Impressions</p>
                  <p className="text-2xl font-bold">{stats.totals?.impressions || 0}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500">Clicks</p>
                  <p className="text-2xl font-bold">{stats.totals?.clicks || 0}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500">Spend</p>
                  <p className="text-2xl font-bold">${(stats.totals?.spend || 0).toFixed(2)}</p>
                </div>
              </div>

              {stats.breakdown && stats.breakdown.length > 0 && (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={stats.breakdown}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="date" />
                      <YAxis />
                      <Tooltip />
                      <Legend />
                      <Line type="monotone" dataKey="plays" stroke="#3b82f6" name="Plays" />
                      <Line type="monotone" dataKey="impressions" stroke="#10b981" name="Impressions" />
                      <Line type="monotone" dataKey="clicks" stroke="#f59e0b" name="Clicks" />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

