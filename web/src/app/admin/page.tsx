'use client';

import { useQuery, useMutation } from '@tanstack/react-query';
import api from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useState } from 'react';

export default function AdminPage() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<'moderation' | 'inventory'>('moderation');

  const { data: moderationQueue } = useQuery({
    queryKey: ['moderation-queue'],
    queryFn: async () => {
      const res = await api.get('/moderation/queue');
      return res.data.data.items;
    },
    enabled: activeTab === 'moderation',
  });

  const approveMutation = useMutation({
    mutationFn: async (campaignId: string) => {
      await api.post(`/moderation/approve/${campaignId}`);
    },
    onSuccess: () => {
      window.location.reload();
    },
  });

  const rejectMutation = useMutation({
    mutationFn: async ({ campaignId, reasons }: { campaignId: string; reasons: string[] }) => {
      await api.post(`/moderation/reject/${campaignId}`, { rejectionReasons: reasons });
    },
    onSuccess: () => {
      window.location.reload();
    },
  });

  // Check if user is admin (simple check - email ends with @admin.adplatform.com)
  const isAdmin = user?.email?.endsWith('@admin.adplatform.com');

  if (!isAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-lg text-red-600">Access Denied</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white shadow">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16 items-center">
            <h1 className="text-xl font-bold text-gray-900">Admin Panel</h1>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto py-6 sm:px-6 lg:px-8">
        <div className="px-4 py-6 sm:px-0">
          <div className="flex space-x-4 mb-6">
            <button
              onClick={() => setActiveTab('moderation')}
              className={`px-4 py-2 rounded ${activeTab === 'moderation' ? 'bg-primary-600 text-white' : 'bg-gray-200'}`}
            >
              Moderation Queue
            </button>
            <button
              onClick={() => setActiveTab('inventory')}
              className={`px-4 py-2 rounded ${activeTab === 'inventory' ? 'bg-primary-600 text-white' : 'bg-gray-200'}`}
            >
              Inventory
            </button>
          </div>

          {activeTab === 'moderation' && (
            <div className="bg-white rounded-lg shadow p-6">
              <h2 className="text-xl font-semibold mb-4">Moderation Queue</h2>
              {moderationQueue && moderationQueue.length > 0 ? (
                <div className="space-y-4">
                  {moderationQueue.map((review: any) => (
                    <div key={review.id} className="border rounded p-4">
                      <div className="flex justify-between items-start">
                        <div>
                          <h3 className="font-semibold">{review.campaign.name}</h3>
                          <p className="text-sm text-gray-500">{review.campaign.objective}</p>
                        </div>
                        <div className="flex space-x-2">
                          <button
                            onClick={() => approveMutation.mutate(review.campaignId)}
                            className="px-4 py-2 bg-green-600 text-white rounded"
                          >
                            Approve
                          </button>
                          <button
                            onClick={() => {
                              const reasons = prompt('Enter rejection reasons (comma-separated):');
                              if (reasons) {
                                rejectMutation.mutate({
                                  campaignId: review.campaignId,
                                  reasons: reasons.split(',').map(r => r.trim()),
                                });
                              }
                            }}
                            className="px-4 py-2 bg-red-600 text-white rounded"
                          >
                            Reject
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-gray-500">No items in moderation queue</p>
              )}
            </div>
          )}

          {activeTab === 'inventory' && (
            <div className="bg-white rounded-lg shadow p-6">
              <h2 className="text-xl font-semibold mb-4">Inventory Management</h2>
              <p className="text-gray-500">Inventory management UI - use API endpoints to manage</p>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

