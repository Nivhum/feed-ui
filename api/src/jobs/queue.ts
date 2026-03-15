import { Queue, Worker } from 'bullmq';
import { redis } from '../lib/redis';
import { processDeliveryEvents } from './delivery';
import { processCampaignAutosave } from './campaignAutosave';

export const deliveryQueue = new Queue('delivery', { connection: redis });
export const autosaveQueue = new Queue('autosave', { connection: redis });

export function setupQueue() {
  // Delivery worker
  const deliveryWorker = new Worker(
    'delivery',
    async (job) => {
      await processDeliveryEvents();
    },
    {
      connection: redis,
      concurrency: 1,
    }
  );

  deliveryWorker.on('completed', (job) => {
    console.log(`✅ Delivery job ${job.id} completed`);
  });

  deliveryWorker.on('failed', (job, err) => {
    console.error(`❌ Delivery job ${job.id} failed:`, err);
  });

  // Autosave worker
  const autosaveWorker = new Worker(
    'autosave',
    async (job) => {
      const { campaignId, data } = job.data;
      await processCampaignAutosave(campaignId, data);
    },
    {
      connection: redis,
      concurrency: 5,
    }
  );

  autosaveWorker.on('completed', (job) => {
    console.log(`✅ Autosave job ${job.id} completed`);
  });

  autosaveWorker.on('failed', (job, err) => {
    console.error(`❌ Autosave job ${job.id} failed:`, err);
  });

  // Schedule delivery job to run every 5 minutes
  setInterval(async () => {
    await deliveryQueue.add('process-delivery', {}, { repeat: { every: 5 * 60 * 1000 } });
  }, 5 * 60 * 1000);

  console.log('✅ Queue workers started');
}

