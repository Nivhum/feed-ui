import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { authenticate, AuthRequest } from '../middleware/auth';
import { Decimal } from '@prisma/client/runtime/library';

export const estimateRouter = Router();
estimateRouter.use(authenticate);

const estimateSchema = z.object({
  campaignId: z.string(),
  inventoryUnitIds: z.array(z.string()).min(1),
  totalBudget: z.number().min(50),
  startDate: z.string().datetime(),
  endDate: z.string().datetime(),
});

// Get estimate
estimateRouter.post('/', async (req: AuthRequest, res) => {
  try {
    const data = estimateSchema.parse(req.body);

    // Verify campaign ownership
    const user = await prisma.user.findUnique({
      where: { id: req.userId! },
      include: { advertiserProfile: true },
    });

    if (!user?.advertiserProfile) {
      return res.status(404).json({ success: false, error: 'Advertiser profile not found' });
    }

    const campaign = await prisma.campaign.findFirst({
      where: {
        id: data.campaignId,
        advertiserId: user.advertiserProfile.id,
      },
      include: {
        mediaSelections: true,
      },
    });

    if (!campaign) {
      return res.status(404).json({ success: false, error: 'Campaign not found' });
    }

    // Get inventory units
    const units = await prisma.inventoryUnit.findMany({
      where: {
        id: { in: data.inventoryUnitIds },
        isActive: true,
      },
    });

    if (units.length === 0) {
      return res.status(400).json({ success: false, error: 'No valid inventory units' });
    }

    // Calculate estimate based on pricing
    let totalPlays = 0;
    let totalImpressions = 0;
    let totalClicks = 0;
    let estimatedCost = 0;

    const startDate = new Date(data.startDate);
    const endDate = new Date(data.endDate);
    const days = Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));

    for (const unit of units) {
      const pricing = unit.pricing as any;
      const capacity = unit.capacity as any;

      const maxPlaysPerDay = capacity?.maxPlaysPerDay || 100;
      const maxImpressionsPerDay = capacity?.maxImpressionsPerDay || 1000;
      const maxClicksPerDay = capacity?.maxClicksPerDay || 50;

      const pricePerPlay = pricing?.pricePerPlay || 0.1;
      const pricePerImpression = pricing?.pricePerImpression || 0.01;
      const pricePerClick = pricing?.pricePerClick || 0.5;

      // Estimate based on budget allocation
      const unitBudget = data.totalBudget / units.length;
      const playsForBudget = Math.floor(unitBudget / pricePerPlay);
      const impressionsForBudget = Math.floor(unitBudget / pricePerImpression);
      const clicksForBudget = Math.floor(unitBudget / pricePerClick);

      const estimatedPlays = Math.min(playsForBudget, maxPlaysPerDay * days);
      const estimatedImpressions = Math.min(impressionsForBudget, maxImpressionsPerDay * days);
      const estimatedClicks = Math.min(clicksForBudget, maxClicksPerDay * days);

      totalPlays += estimatedPlays;
      totalImpressions += estimatedImpressions;
      totalClicks += estimatedClicks;
      estimatedCost += estimatedPlays * pricePerPlay + estimatedImpressions * pricePerImpression + estimatedClicks * pricePerClick;
    }

    // Add variance (20% min/max)
    const variance = 0.2;

    res.json({
      success: true,
      data: {
        estimatedPlays: {
          min: Math.floor(totalPlays * (1 - variance)),
          max: Math.ceil(totalPlays * (1 + variance)),
        },
        estimatedImpressions: {
          min: Math.floor(totalImpressions * (1 - variance)),
          max: Math.ceil(totalImpressions * (1 + variance)),
        },
        estimatedClicks: {
          min: Math.floor(totalClicks * (1 - variance)),
          max: Math.ceil(totalClicks * (1 + variance)),
        },
        estimatedCost: Math.round(estimatedCost * 100) / 100,
      },
    });
  } catch (error) {
    console.error('Estimate error:', error);
    res.status(500).json({ success: false, error: 'Failed to generate estimate' });
  }
});

