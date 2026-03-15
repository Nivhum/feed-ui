'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery, useMutation } from '@tanstack/react-query';
import api from '@/lib/api';
import { useAuth } from '@/lib/auth';
import Link from 'next/link';
import { loadStripe } from '@stripe/stripe-js';
import { Elements, PaymentElement, useStripe, useElements } from '@stripe/react-stripe-js';

const stripePromise = loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || '');

type Step = 'basics' | 'creative' | 'placements' | 'budget' | 'review';

export default function NewCampaignPage() {
  const [step, setStep] = useState<Step>('basics');
  const [campaignId, setCampaignId] = useState<string | null>(null);
  const [formData, setFormData] = useState<any>({});
  const router = useRouter();
  const { user } = useAuth();

  const createCampaignMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await api.post('/campaigns', data);
      return res.data.data;
    },
    onSuccess: (data) => {
      setCampaignId(data.id);
      setFormData((prev: any) => ({ ...prev, campaignId: data.id }));
    },
  });

  const updateCampaignMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: any }) => {
      const res = await api.patch(`/campaigns/${id}`, data);
      return res.data.data;
    },
  });

  const handleStepSubmit = async (stepData: any) => {
    const newFormData = { ...formData, ...stepData };
    setFormData(newFormData);

    if (step === 'basics') {
      await createCampaignMutation.mutateAsync(stepData);
      setStep('creative');
    } else if (campaignId) {
      await updateCampaignMutation.mutateAsync({ id: campaignId, data: stepData });
      if (step === 'creative') setStep('placements');
      else if (step === 'placements') setStep('budget');
      else if (step === 'budget') setStep('review');
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white shadow">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16 items-center">
            <Link href="/dashboard" className="text-primary-600 hover:text-primary-700">
              ← Cancel
            </Link>
            <h1 className="text-xl font-bold text-gray-900">Create Campaign</h1>
            <div></div>
          </div>
        </div>
      </nav>

      <main className="max-w-4xl mx-auto py-6 sm:px-6 lg:px-8">
        <div className="px-4 py-6 sm:px-0">
          {/* Progress Steps */}
          <div className="mb-8">
            <div className="flex items-center justify-between">
              {(['basics', 'creative', 'placements', 'budget', 'review'] as Step[]).map((s, idx) => (
                <div key={s} className="flex items-center flex-1">
                  <div className={`flex items-center justify-center w-10 h-10 rounded-full ${
                    step === s ? 'bg-primary-600 text-white' :
                    ['basics', 'creative', 'placements', 'budget', 'review'].indexOf(step) > idx
                      ? 'bg-green-500 text-white' : 'bg-gray-200 text-gray-600'
                  }`}>
                    {idx + 1}
                  </div>
                  {idx < 4 && <div className={`flex-1 h-1 mx-2 ${
                    ['basics', 'creative', 'placements', 'budget', 'review'].indexOf(step) > idx
                      ? 'bg-green-500' : 'bg-gray-200'
                  }`} />}
                </div>
              ))}
            </div>
          </div>

          {/* Step Content */}
          <div className="bg-white rounded-lg shadow p-6">
            {step === 'basics' && (
              <BasicsStep onSubmit={handleStepSubmit} />
            )}
            {step === 'creative' && campaignId && (
              <CreativeStep campaignId={campaignId} onSubmit={handleStepSubmit} />
            )}
            {step === 'placements' && campaignId && (
              <PlacementsStep campaignId={campaignId} onSubmit={handleStepSubmit} />
            )}
            {step === 'budget' && campaignId && (
              <BudgetStep campaignId={campaignId} onSubmit={handleStepSubmit} />
            )}
            {step === 'review' && campaignId && (
              <ReviewStep campaignId={campaignId} formData={formData} />
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

function BasicsStep({ onSubmit }: { onSubmit: (data: any) => void }) {
  const [name, setName] = useState('');
  const [objective, setObjective] = useState('AWARENESS');
  const [mediaTypes, setMediaTypes] = useState<string[]>([]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit({ name, objective, mediaTypes });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <h2 className="text-xl font-semibold">Campaign Basics</h2>
      <div>
        <label className="block text-sm font-medium text-gray-700">Campaign Name</label>
        <input
          type="text"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md"
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-700">Objective</label>
        <select
          value={objective}
          onChange={(e) => setObjective(e.target.value)}
          className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md"
        >
          <option value="AWARENESS">Awareness</option>
          <option value="ENGAGEMENT">Engagement</option>
          <option value="CONVERSION">Conversion</option>
        </select>
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">Media Types</label>
        {['WEB', 'DOOH', 'IN_VENUE'].map((type) => (
          <label key={type} className="flex items-center space-x-2">
            <input
              type="checkbox"
              checked={mediaTypes.includes(type)}
              onChange={(e) => {
                if (e.target.checked) {
                  setMediaTypes([...mediaTypes, type]);
                } else {
                  setMediaTypes(mediaTypes.filter(t => t !== type));
                }
              }}
            />
            <span>{type}</span>
          </label>
        ))}
      </div>
      <button type="submit" className="w-full px-4 py-2 bg-primary-600 text-white rounded-md">
        Continue
      </button>
    </form>
  );
}

function CreativeStep({ campaignId, onSubmit }: { campaignId: string; onSubmit: (data: any) => void }) {
  const [assetId, setAssetId] = useState('');
  const [destinationUrl, setDestinationUrl] = useState('');
  const [qrCodeEnabled, setQrCodeEnabled] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit({ assetId, destinationUrl, qrCodeEnabled });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <h2 className="text-xl font-semibold">Creative</h2>
      <div>
        <label className="block text-sm font-medium text-gray-700">Asset ID (upload via API first)</label>
        <input
          type="text"
          value={assetId}
          onChange={(e) => setAssetId(e.target.value)}
          className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md"
          placeholder="Enter asset ID after uploading"
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-700">Destination URL (for WEB)</label>
        <input
          type="url"
          value={destinationUrl}
          onChange={(e) => setDestinationUrl(e.target.value)}
          className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md"
        />
      </div>
      <div>
        <label className="flex items-center space-x-2">
          <input
            type="checkbox"
            checked={qrCodeEnabled}
            onChange={(e) => setQrCodeEnabled(e.target.checked)}
          />
          <span>Enable QR Code</span>
        </label>
      </div>
      <div className="flex space-x-4">
        <button
          type="button"
          onClick={() => window.history.back()}
          className="flex-1 px-4 py-2 border border-gray-300 rounded-md"
        >
          Back
        </button>
        <button type="submit" className="flex-1 px-4 py-2 bg-primary-600 text-white rounded-md">
          Continue
        </button>
      </div>
    </form>
  );
}

function PlacementsStep({ campaignId, onSubmit }: { campaignId: string; onSubmit: (data: any) => void }) {
  const { data: inventory } = useQuery({
    queryKey: ['inventory'],
    queryFn: async () => {
      const res = await api.get('/inventory/search');
      return res.data.data.items;
    },
  });

  const [selectedUnits, setSelectedUnits] = useState<string[]>([]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit({ inventoryUnitIds: selectedUnits });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <h2 className="text-xl font-semibold">Select Placements</h2>
      <div className="max-h-96 overflow-y-auto space-y-2">
        {inventory?.map((unit: any) => (
          <label key={unit.id} className="flex items-center space-x-2 p-2 border rounded">
            <input
              type="checkbox"
              checked={selectedUnits.includes(unit.id)}
              onChange={(e) => {
                if (e.target.checked) {
                  setSelectedUnits([...selectedUnits, unit.id]);
                } else {
                  setSelectedUnits(selectedUnits.filter(id => id !== unit.id));
                }
              }}
            />
            <div>
              <div className="font-medium">{unit.name}</div>
              <div className="text-sm text-gray-500">{unit.mediaType}</div>
            </div>
          </label>
        ))}
      </div>
      <div className="flex space-x-4">
        <button
          type="button"
          onClick={() => window.history.back()}
          className="flex-1 px-4 py-2 border border-gray-300 rounded-md"
        >
          Back
        </button>
        <button
          type="submit"
          disabled={selectedUnits.length === 0}
          className="flex-1 px-4 py-2 bg-primary-600 text-white rounded-md disabled:opacity-50"
        >
          Continue
        </button>
      </div>
    </form>
  );
}

function BudgetStep({ campaignId, onSubmit }: { campaignId: string; onSubmit: (data: any) => void }) {
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [totalBudget, setTotalBudget] = useState('');

  const { data: estimate } = useQuery({
    queryKey: ['estimate', campaignId, totalBudget],
    queryFn: async () => {
      if (!totalBudget || parseFloat(totalBudget) < 50) return null;
      const res = await api.post('/estimate', {
        campaignId,
        inventoryUnitIds: [], // Should come from previous step
        totalBudget: parseFloat(totalBudget),
        startDate: new Date(startDate).toISOString(),
        endDate: new Date(endDate).toISOString(),
      });
      return res.data.data;
    },
    enabled: !!startDate && !!endDate && !!totalBudget && parseFloat(totalBudget) >= 50,
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit({ startDate, endDate, totalBudget: parseFloat(totalBudget) });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <h2 className="text-xl font-semibold">Budget & Schedule</h2>
      <div>
        <label className="block text-sm font-medium text-gray-700">Start Date</label>
        <input
          type="date"
          required
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
          className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md"
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-700">End Date</label>
        <input
          type="date"
          required
          value={endDate}
          onChange={(e) => setEndDate(e.target.value)}
          className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md"
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-700">Total Budget (min $50)</label>
        <input
          type="number"
          required
          min={50}
          step="0.01"
          value={totalBudget}
          onChange={(e) => setTotalBudget(e.target.value)}
          className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md"
        />
      </div>
      {estimate && (
        <div className="bg-blue-50 p-4 rounded">
          <p className="text-sm">
            Estimated: {estimate.estimatedPlays.min}-{estimate.estimatedPlays.max} plays,{' '}
            {estimate.estimatedImpressions.min}-{estimate.estimatedImpressions.max} impressions
          </p>
        </div>
      )}
      <div className="flex space-x-4">
        <button
          type="button"
          onClick={() => window.history.back()}
          className="flex-1 px-4 py-2 border border-gray-300 rounded-md"
        >
          Back
        </button>
        <button type="submit" className="flex-1 px-4 py-2 bg-primary-600 text-white rounded-md">
          Continue
        </button>
      </div>
    </form>
  );
}

function ReviewStep({ campaignId, formData }: { campaignId: string; formData: any }) {
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const router = useRouter();

  const createPaymentIntent = useMutation({
    mutationFn: async () => {
      const res = await api.post('/checkout/create-payment-intent', {
        campaignId,
        ...formData,
      });
      return res.data.data;
    },
    onSuccess: (data) => {
      setClientSecret(data.clientSecret);
    },
  });

  const handleCheckout = () => {
    createPaymentIntent.mutate();
  };

  if (clientSecret) {
    return (
      <Elements stripe={stripePromise} options={{ clientSecret }}>
        <CheckoutForm onSuccess={() => router.push('/dashboard')} />
      </Elements>
    );
  }

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-semibold">Review & Pay</h2>
      <div className="space-y-4">
        <div>
          <p className="font-medium">Campaign Name:</p>
          <p>{formData.name}</p>
        </div>
        <div>
          <p className="font-medium">Budget:</p>
          <p>${formData.totalBudget}</p>
        </div>
      </div>
      <button
        onClick={handleCheckout}
        className="w-full px-4 py-2 bg-primary-600 text-white rounded-md"
      >
        Proceed to Payment
      </button>
    </div>
  );
}

function CheckoutForm({ onSuccess }: { onSuccess: () => void }) {
  const stripe = useStripe();
  const elements = useElements();
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stripe || !elements) return;

    setLoading(true);
    const { error } = await stripe.confirmPayment({
      elements,
      confirmParams: {
        return_url: `${window.location.origin}/dashboard`,
      },
    });

    if (error) {
      console.error(error);
    } else {
      onSuccess();
    }
    setLoading(false);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <PaymentElement />
      <button
        type="submit"
        disabled={!stripe || loading}
        className="w-full px-4 py-2 bg-primary-600 text-white rounded-md disabled:opacity-50"
      >
        {loading ? 'Processing...' : 'Pay Now'}
      </button>
    </form>
  );
}

