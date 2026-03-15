import { Queue } from 'bullmq';
import { autosaveQueue } from './queue';

export async function addCampaignAutosaveJob(campaignId: string, data: any) {
  // Debounce autosave - only save after 2 seconds of inactivity
  await autosaveQueue.add(
    `autosave-${campaignId}`,
    { campaignId, data },
    {
      delay: 2000,
      jobId: `autosave-${campaignId}`, // Use same job ID to replace previous job
      removeOnComplete: true,
      removeOnFail: false,
    }
  );
}

export async function processCampaignAutosave(campaignId: string, data: any) {
  // This is a no-op in the current implementation
  // The actual save happens in the PATCH endpoint
  // This job is mainly for debouncing and could be extended for
  // more complex autosave logic (e.g., saving to a separate draft table)
  console.log(`💾 Autosave processed for campaign ${campaignId}`);
}

