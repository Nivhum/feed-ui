import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { authenticate, AuthRequest } from '../middleware/auth';
import { DeliveryEventType } from '@prisma/client';

export const statsRouter = Router();
statsRouter.use(authenticate);

// Get campaign stats
statsRouter.get('/campaign/:campaignId', async (req: AuthRequest, res) => {
  try {
    const schema = z.object({
      startDate: z.string().datetime().optional(),
      endDate: z.string().datetime().optional(),
      groupBy: z.enum(['day', 'unit']).optional().default('day'),
    });

    const query = schema.parse(req.query);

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
        id: req.params.campaignId,
        advertiserId: user.advertiserProfile.id,
      },
    });

    if (!campaign) {
      return res.status(404).json({ success: false, error: 'Campaign not found' });
    }

    // Build date filter
    const dateFilter: any = {};
    if (query.startDate) {
      dateFilter.gte = new Date(query.startDate);
    }
    if (query.endDate) {
      dateFilter.lte = new Date(query.endDate);
    }

    // Get all delivery events
    const events = await prisma.deliveryEvent.findMany({
      where: {
        campaignId: req.params.campaignId,
        ...(Object.keys(dateFilter).length > 0 && { createdAt: dateFilter }),
      },
      include: {
        inventoryUnit: true,
      },
    });

    // Calculate totals
    const totals = {
      plays: events.filter(e => e.eventType === DeliveryEventType.PLAY).length,
      impressions: events.filter(e => e.eventType === DeliveryEventType.IMPRESSION).length,
      clicks: events.filter(e => e.eventType === DeliveryEventType.CLICK).length,
      spend: events.reduce((sum, e) => sum + Number(e.amount), 0),
    };

    // Group by day or unit
    let breakdown: any = {};

    if (query.groupBy === 'day') {
      const grouped = events.reduce((acc, event) => {
        const date = event.createdAt.toISOString().split('T')[0];
        if (!acc[date]) {
          acc[date] = {
            date,
            plays: 0,
            impressions: 0,
            clicks: 0,
            spend: 0,
          };
        }
        if (event.eventType === DeliveryEventType.PLAY) acc[date].plays++;
        if (event.eventType === DeliveryEventType.IMPRESSION) acc[date].impressions++;
        if (event.eventType === DeliveryEventType.CLICK) acc[date].clicks++;
        acc[date].spend += Number(event.amount);
        return acc;
      }, {} as Record<string, any>);

      breakdown = Object.values(grouped).sort((a: any, b: any) => 
        new Date(a.date).getTime() - new Date(b.date).getTime()
      );
    } else {
      const grouped = events.reduce((acc, event) => {
        const unitId = event.inventoryUnitId;
        if (!acc[unitId]) {
          acc[unitId] = {
            unitId,
            unitName: event.inventoryUnit.name,
            plays: 0,
            impressions: 0,
            clicks: 0,
            spend: 0,
          };
        }
        if (event.eventType === DeliveryEventType.PLAY) acc[unitId].plays++;
        if (event.eventType === DeliveryEventType.IMPRESSION) acc[unitId].impressions++;
        if (event.eventType === DeliveryEventType.CLICK) acc[unitId].clicks++;
        acc[unitId].spend += Number(event.amount);
        return acc;
      }, {} as Record<string, any>);

      breakdown = Object.values(grouped);
    }

    res.json({
      success: true,
      data: {
        campaignId: req.params.campaignId,
        totals,
        remaining: Number(campaign.totalBudget) - Number(campaign.spentBudget),
        breakdown,
      },
    });
  } catch (error) {
    console.error('Get stats error:', error);
    res.status(500).json({ success: false, error: 'Failed to get stats' });
  }
});

