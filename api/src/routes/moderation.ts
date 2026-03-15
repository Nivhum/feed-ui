import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { authenticate, AuthRequest, requireAdmin } from '../middleware/auth';
import { ModerationStatus, CampaignStatus } from '@prisma/client';

export const moderationRouter = Router();

// Get moderation queue (admin only)
moderationRouter.get('/queue', authenticate, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const schema = z.object({
      status: z.nativeEnum(ModerationStatus).optional(),
      page: z.string().optional().default('1'),
      pageSize: z.string().optional().default('20'),
    });

    const query = schema.parse(req.query);
    const page = parseInt(query.page);
    const pageSize = parseInt(query.pageSize);
    const skip = (page - 1) * pageSize;

    const where: any = {};
    if (query.status) {
      where.status = query.status;
    }

    const [reviews, total] = await Promise.all([
      prisma.moderationReview.findMany({
        where,
        include: {
          campaign: {
            include: {
              advertiser: {
                include: {
                  user: true,
                },
              },
              creatives: {
                include: {
                  asset: true,
                },
              },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: pageSize,
      }),
      prisma.moderationReview.count({ where }),
    ]);

    res.json({
      success: true,
      data: {
        items: reviews,
        total,
        page,
        pageSize,
        totalPages: Math.ceil(total / pageSize),
      },
    });
  } catch (error) {
    console.error('Get moderation queue error:', error);
    res.status(500).json({ success: false, error: 'Failed to get moderation queue' });
  }
});

// Approve campaign
moderationRouter.post('/approve/:campaignId', authenticate, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const schema = z.object({
      reviewNotes: z.string().optional(),
    });

    const { reviewNotes } = schema.parse(req.body);
    const campaignId = req.params.campaignId;

    const campaign = await prisma.campaign.findUnique({
      where: { id: campaignId },
    });

    if (!campaign) {
      return res.status(404).json({ success: false, error: 'Campaign not found' });
    }

    if (campaign.status !== CampaignStatus.PENDING_REVIEW) {
      return res.status(400).json({ success: false, error: 'Campaign is not pending review' });
    }

    // Update or create moderation review
    const review = await prisma.moderationReview.upsert({
      where: { campaignId },
      update: {
        status: ModerationStatus.APPROVED,
        reviewedBy: req.userId!,
        reviewNotes,
        reviewedAt: new Date(),
      },
      create: {
        campaignId,
        status: ModerationStatus.APPROVED,
        reviewedBy: req.userId!,
        reviewNotes,
        reviewedAt: new Date(),
      },
    });

    // Determine campaign status based on start date
    const now = new Date();
    const startDate = campaign.startDate ? new Date(campaign.startDate) : null;
    const newStatus = startDate && startDate > now ? CampaignStatus.SCHEDULED : CampaignStatus.RUNNING;

    await prisma.campaign.update({
      where: { id: campaignId },
      data: { status: newStatus },
    });

    // Create notification
    const advertiser = await prisma.advertiserProfile.findUnique({
      where: { id: campaign.advertiserId },
      include: { user: true },
    });

    if (advertiser) {
      await prisma.notification.create({
        data: {
          userId: advertiser.userId,
          campaignId,
          type: 'campaign_approved',
          title: 'Campaign Approved',
          message: `Your campaign "${campaign.name}" has been approved and is now ${newStatus.toLowerCase()}.`,
        },
      });
    }

    res.json({ success: true, data: review });
  } catch (error) {
    console.error('Approve campaign error:', error);
    res.status(500).json({ success: false, error: 'Failed to approve campaign' });
  }
});

// Reject campaign
moderationRouter.post('/reject/:campaignId', authenticate, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const schema = z.object({
      rejectionReasons: z.array(z.string()),
      reviewNotes: z.string().optional(),
    });

    const { rejectionReasons, reviewNotes } = schema.parse(req.body);
    const campaignId = req.params.campaignId;

    const campaign = await prisma.campaign.findUnique({
      where: { id: campaignId },
    });

    if (!campaign) {
      return res.status(404).json({ success: false, error: 'Campaign not found' });
    }

    if (campaign.status !== CampaignStatus.PENDING_REVIEW) {
      return res.status(400).json({ success: false, error: 'Campaign is not pending review' });
    }

    // Create or update moderation review
    const existing = await prisma.moderationReview.findUnique({
      where: { campaignId },
    });

    const review = existing
      ? await prisma.moderationReview.update({
          where: { campaignId },
          data: {
            status: ModerationStatus.REJECTED,
            reviewedBy: req.userId!,
            reviewNotes,
            rejectionReasons,
            reviewedAt: new Date(),
          },
        })
      : await prisma.moderationReview.create({
          data: {
            campaignId,
            status: ModerationStatus.REJECTED,
            reviewedBy: req.userId!,
            reviewNotes,
            rejectionReasons,
            reviewedAt: new Date(),
          },
        });

    await prisma.campaign.update({
      where: { id: campaignId },
      data: { status: CampaignStatus.REJECTED },
    });

    // Create notification
    const advertiser = await prisma.advertiserProfile.findUnique({
      where: { id: campaign.advertiserId },
      include: { user: true },
    });

    if (advertiser) {
      await prisma.notification.create({
        data: {
          userId: advertiser.userId,
          campaignId,
          type: 'campaign_rejected',
          title: 'Campaign Rejected',
          message: `Your campaign "${campaign.name}" has been rejected. Please review the feedback and resubmit.`,
          metadata: { rejectionReasons },
        },
      });
    }

    res.json({ success: true, data: review });
  } catch (error) {
    console.error('Reject campaign error:', error);
    res.status(500).json({ success: false, error: 'Failed to reject campaign' });
  }
});

// Get moderation review for campaign (advertiser can view)
moderationRouter.get('/campaign/:campaignId', authenticate, async (req: AuthRequest, res) => {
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
        id: req.params.campaignId,
        advertiserId: user.advertiserProfile.id,
      },
    });

    if (!campaign) {
      return res.status(404).json({ success: false, error: 'Campaign not found' });
    }

    const review = await prisma.moderationReview.findFirst({
      where: { campaignId: req.params.campaignId },
      orderBy: { createdAt: 'desc' },
    });

    res.json({ success: true, data: review });
  } catch (error) {
    console.error('Get moderation review error:', error);
    res.status(500).json({ success: false, error: 'Failed to get moderation review' });
  }
});

