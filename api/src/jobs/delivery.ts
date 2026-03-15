import { prisma } from '../lib/prisma';
import { CampaignStatus, DeliveryEventType } from '@prisma/client';
import { Decimal } from '@prisma/client/runtime/library';

export async function processDeliveryEvents() {
  console.log('🔄 Processing delivery events...');

  try {
    // Get all running campaigns
    const runningCampaigns = await prisma.campaign.findMany({
      where: {
        status: CampaignStatus.RUNNING,
      },
      include: {
        mediaSelections: true,
        creatives: true,
      },
    });

    // Get scheduled campaigns that should start
    const now = new Date();
    const scheduledCampaigns = await prisma.campaign.findMany({
      where: {
        status: CampaignStatus.SCHEDULED,
        startDate: {
          lte: now,
        },
      },
      include: {
        mediaSelections: true,
        creatives: true,
      },
    });

    // Update scheduled campaigns to running
    if (scheduledCampaigns.length > 0) {
      await prisma.campaign.updateMany({
        where: {
          id: { in: scheduledCampaigns.map(c => c.id) },
        },
        data: {
          status: CampaignStatus.RUNNING,
        },
      });
    }

    const allCampaigns = [...runningCampaigns, ...scheduledCampaigns];

    for (const campaign of allCampaigns) {
      // Check if campaign has ended
      if (campaign.endDate && new Date(campaign.endDate) < now) {
        await prisma.campaign.update({
          where: { id: campaign.id },
          data: { status: CampaignStatus.COMPLETED },
        });
        continue;
      }

      // Check budget
      const remainingBudget = Number(campaign.totalBudget) - Number(campaign.spentBudget);
      if (remainingBudget <= 0) {
        await prisma.campaign.update({
          where: { id: campaign.id },
          data: { status: CampaignStatus.COMPLETED },
        });
        continue;
      }

      // Get inventory units for this campaign's media types
      const mediaTypes = campaign.mediaSelections.map(ms => ms.mediaType);
      const inventoryUnits = await prisma.inventoryUnit.findMany({
        where: {
          mediaType: { in: mediaTypes },
          isActive: true,
        },
      });

      if (inventoryUnits.length === 0) continue;

      // Generate delivery events (simulation)
      // In production, this would integrate with actual ad serving systems
      const eventsToCreate: any[] = [];
      let totalCost = 0;

      for (const unit of inventoryUnits) {
        const pricing = unit.pricing as any;
        const capacity = unit.capacity as any;

        // Simulate some events based on capacity
        const maxPlays = Math.min(
          capacity?.maxPlaysPerDay || 10,
          Math.floor(Math.random() * 5) + 1
        );
        const maxImpressions = Math.min(
          capacity?.maxImpressionsPerDay || 100,
          Math.floor(Math.random() * 20) + 5
        );
        const maxClicks = Math.min(
          capacity?.maxClicksPerDay || 5,
          Math.floor(Math.random() * 2)
        );

        const pricePerPlay = pricing?.pricePerPlay || 0.1;
        const pricePerImpression = pricing?.pricePerImpression || 0.01;
        const pricePerClick = pricing?.pricePerClick || 0.5;

        // Generate plays
        for (let i = 0; i < maxPlays; i++) {
          const cost = pricePerPlay;
          if (totalCost + cost > remainingBudget) break;

          eventsToCreate.push({
            campaignId: campaign.id,
            inventoryUnitId: unit.id,
            eventType: DeliveryEventType.PLAY,
            amount: cost,
            metadata: {
              timestamp: new Date().toISOString(),
              location: unit.location,
            },
          });
          totalCost += cost;
        }

        // Generate impressions
        for (let i = 0; i < maxImpressions; i++) {
          const cost = pricePerImpression;
          if (totalCost + cost > remainingBudget) break;

          eventsToCreate.push({
            campaignId: campaign.id,
            inventoryUnitId: unit.id,
            eventType: DeliveryEventType.IMPRESSION,
            amount: cost,
            metadata: {
              timestamp: new Date().toISOString(),
              location: unit.location,
            },
          });
          totalCost += cost;
        }

        // Generate clicks (only for WEB)
        if (unit.mediaType === 'WEB') {
          for (let i = 0; i < maxClicks; i++) {
            const cost = pricePerClick;
            if (totalCost + cost > remainingBudget) break;

            eventsToCreate.push({
              campaignId: campaign.id,
              inventoryUnitId: unit.id,
              eventType: DeliveryEventType.CLICK,
              amount: cost,
              metadata: {
                timestamp: new Date().toISOString(),
                location: unit.location,
              },
            });
            totalCost += cost;
          }
        }
      }

      if (eventsToCreate.length > 0) {
        // Create events in batch
        await prisma.deliveryEvent.createMany({
          data: eventsToCreate,
        });

        // Update campaign spent budget
        const newSpent = Number(campaign.spentBudget) + totalCost;
        await prisma.campaign.update({
          where: { id: campaign.id },
          data: { spentBudget: newSpent },
        });

        // Create wallet ledger entries
        const ledgerEntries = eventsToCreate.map((event, index) => ({
          campaignId: campaign.id,
          type: 'WITHDRAWAL' as const,
          amount: event.amount,
          balance: Number(campaign.spentBudget) + eventsToCreate.slice(0, index + 1).reduce((sum, e) => sum + Number(e.amount), 0),
          description: `Delivery: ${event.eventType}`,
          metadata: { eventId: event.id },
        }));

        await prisma.walletLedger.createMany({
          data: ledgerEntries,
        });

        console.log(`✅ Created ${eventsToCreate.length} delivery events for campaign ${campaign.id}`);
      }
    }

    console.log('✅ Delivery processing complete');
  } catch (error) {
    console.error('❌ Delivery processing error:', error);
    throw error;
  }
}

