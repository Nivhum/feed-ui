import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { authenticate, AuthRequest } from '../middleware/auth';
import { CampaignStatus, MediaType, CampaignObjective } from '@prisma/client';
import { addCampaignAutosaveJob } from '../jobs/campaignAutosave';

export const campaignsRouter = Router();
campaignsRouter.use(authenticate);

const createCampaignSchema = z.object({
  name: z.string().min(1),
  objective: z.nativeEnum(CampaignObjective),
  mediaTypes: z.array(z.nativeEnum(MediaType)).min(1),
});

const updateCampaignSchema = z.object({
  name: z.string().min(1).optional(),
  objective: z.nativeEnum(CampaignObjective).optional(),
  mediaTypes: z.array(z.nativeEnum(MediaType)).optional(),
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional(),
  totalBudget: z.number().min(50).optional(),
  targeting: z.record(z.any()).optional(),
});

// Get all campaigns
campaignsRouter.get('/', async (req: AuthRequest, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.userId! },
      include: { advertiserProfile: true },
    });

    if (!user?.advertiserProfile) {
      return res.status(404).json({ success: false, error: 'Advertiser profile not found' });
    }

    const campaigns = await prisma.campaign.findMany({
      where: { advertiserId: user.advertiserProfile.id },
      include: {
        mediaSelections: true,
        creatives: {
          include: { asset: true },
        },
        _count: {
          select: {
            deliveryEvents: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({ success: true, data: campaigns });
  } catch (error) {
    console.error('Get campaigns error:', error);
    res.status(500).json({ success: false, error: 'Failed to get campaigns' });
  }
});

// Get campaign by ID
campaignsRouter.get('/:id', async (req: AuthRequest, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.userId! },
      include: { advertiserProfile: true },
    });

    if (!user?.advertiserProfile) {
      return res.status(404).json({ success: false, error: 'Advertiser profile not found' });
    }

    const campaign = await prisma.campaign.findFirst({
      where: {
        id: req.params.id,
        advertiserId: user.advertiserProfile.id,
      },
      include: {
        mediaSelections: true,
        creatives: {
          include: { asset: true },
        },
        moderationReviews: {
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
        _count: {
          select: {
            deliveryEvents: true,
          },
        },
      },
    });

    if (!campaign) {
      return res.status(404).json({ success: false, error: 'Campaign not found' });
    }

    res.json({ success: true, data: campaign });
  } catch (error) {
    console.error('Get campaign error:', error);
    res.status(500).json({ success: false, error: 'Failed to get campaign' });
  }
});

// Create campaign
campaignsRouter.post('/', async (req: AuthRequest, res) => {
  try {
    const data = createCampaignSchema.parse(req.body);

    const user = await prisma.user.findUnique({
      where: { id: req.userId! },
      include: { advertiserProfile: true },
    });

    if (!user?.advertiserProfile) {
      return res.status(404).json({ success: false, error: 'Advertiser profile not found' });
    }

    const campaign = await prisma.campaign.create({
      data: {
        name: data.name,
        objective: data.objective,
        advertiserId: user.advertiserProfile.id,
        totalBudget: 0,
        mediaSelections: {
          create: data.mediaTypes.map(mediaType => ({ mediaType })),
        },
      },
      include: {
        mediaSelections: true,
      },
    });

    res.status(201).json({ success: true, data: campaign });
  } catch (error) {
    console.error('Create campaign error:', error);
    res.status(500).json({ success: false, error: 'Failed to create campaign' });
  }
});

// Update campaign (with autosave)
campaignsRouter.patch('/:id', async (req: AuthRequest, res) => {
  try {
    const data = updateCampaignSchema.parse(req.body);

    const user = await prisma.user.findUnique({
      where: { id: req.userId! },
      include: { advertiserProfile: true },
    });

    if (!user?.advertiserProfile) {
      return res.status(404).json({ success: false, error: 'Advertiser profile not found' });
    }

    const campaign = await prisma.campaign.findFirst({
      where: {
        id: req.params.id,
        advertiserId: user.advertiserProfile.id,
        status: CampaignStatus.DRAFT,
      },
    });

    if (!campaign) {
      return res.status(404).json({ success: false, error: 'Campaign not found or not editable' });
    }

    const updateData: any = {};
    if (data.name) updateData.name = data.name;
    if (data.objective) updateData.objective = data.objective;
    if (data.startDate) updateData.startDate = new Date(data.startDate);
    if (data.endDate) updateData.endDate = new Date(data.endDate);
    if (data.totalBudget) updateData.totalBudget = data.totalBudget;
    if (data.targeting) updateData.targeting = data.targeting;

    const updated = await prisma.campaign.update({
      where: { id: req.params.id },
      data: updateData,
      include: {
        mediaSelections: true,
        creatives: {
          include: { asset: true },
        },
      },
    });

    // Update media selections if provided
    if (data.mediaTypes) {
      await prisma.campaignMediaSelection.deleteMany({
        where: { campaignId: req.params.id },
      });
      await prisma.campaignMediaSelection.createMany({
        data: data.mediaTypes.map(mediaType => ({
          campaignId: req.params.id,
          mediaType,
        })),
      });
    }

    // Schedule autosave job
    await addCampaignAutosaveJob(req.params.id, updated);

    res.json({ success: true, data: updated });
  } catch (error) {
    console.error('Update campaign error:', error);
    res.status(500).json({ success: false, error: 'Failed to update campaign' });
  }
});

// Delete campaign (only if DRAFT)
campaignsRouter.delete('/:id', async (req: AuthRequest, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.userId! },
      include: { advertiserProfile: true },
    });

    if (!user?.advertiserProfile) {
      return res.status(404).json({ success: false, error: 'Advertiser profile not found' });
    }

    const campaign = await prisma.campaign.findFirst({
      where: {
        id: req.params.id,
        advertiserId: user.advertiserProfile.id,
        status: CampaignStatus.DRAFT,
      },
    });

    if (!campaign) {
      return res.status(404).json({ success: false, error: 'Campaign not found or not deletable' });
    }

    await prisma.campaign.delete({
      where: { id: req.params.id },
    });

    res.json({ success: true, message: 'Campaign deleted' });
  } catch (error) {
    console.error('Delete campaign error:', error);
    res.status(500).json({ success: false, error: 'Failed to delete campaign' });
  }
});

