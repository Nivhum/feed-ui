import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { authenticate, AuthRequest } from '../middleware/auth';
import { getSignedUploadUrl } from '../lib/s3';
import { validateFileType, validateFileSize, validateUrl, containsProfanity } from '../lib/utils';
import { CampaignStatus } from '@prisma/client';

export const creativesRouter = Router();
creativesRouter.use(authenticate);

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
const ALLOWED_VIDEO_TYPES = ['video/mp4', 'video/webm'];
const MAX_IMAGE_SIZE_MB = 10;
const MAX_VIDEO_SIZE_MB = 100;

// Get upload URL
creativesRouter.post('/upload-url', async (req: AuthRequest, res) => {
  try {
    const schema = z.object({
      filename: z.string(),
      contentType: z.string(),
      size: z.number(),
    });

    const { filename, contentType, size } = schema.parse(req.body);

    // Validate file type
    const allowedTypes = [...ALLOWED_IMAGE_TYPES, ...ALLOWED_VIDEO_TYPES];
    if (!validateFileType(contentType, allowedTypes)) {
      return res.status(400).json({
        success: false,
        error: `Invalid file type. Allowed: ${allowedTypes.join(', ')}`,
      });
    }

    // Validate file size
    const maxSize = contentType.startsWith('video/') ? MAX_VIDEO_SIZE_MB : MAX_IMAGE_SIZE_MB;
    if (!validateFileSize(size, maxSize)) {
      return res.status(400).json({
        success: false,
        error: `File too large. Max size: ${maxSize}MB`,
      });
    }

    const uploadUrl = await getSignedUploadUrl(filename, contentType);

    res.json({
      success: true,
      data: {
        uploadUrl,
        filename,
        contentType,
      },
    });
  } catch (error) {
    console.error('Get upload URL error:', error);
    res.status(500).json({ success: false, error: 'Failed to get upload URL' });
  }
});

// Create asset record after upload
creativesRouter.post('/assets', async (req: AuthRequest, res) => {
  try {
    const schema = z.object({
      filename: z.string(),
      originalName: z.string(),
      mimeType: z.string(),
      size: z.number(),
      url: z.string().url(),
      s3Key: z.string(),
      width: z.number().optional(),
      height: z.number().optional(),
      duration: z.number().optional(),
    });

    const data = schema.parse(req.body);

    // Basic validation
    if (containsProfanity(data.originalName)) {
      return res.status(400).json({ success: false, error: 'Invalid filename' });
    }

    const asset = await prisma.asset.create({
      data,
    });

    res.status(201).json({ success: true, data: asset });
  } catch (error) {
    console.error('Create asset error:', error);
    res.status(500).json({ success: false, error: 'Failed to create asset' });
  }
});

// Create creative
creativesRouter.post('/', async (req: AuthRequest, res) => {
  try {
    const schema = z.object({
      campaignId: z.string(),
      templateId: z.string().optional(),
      assetId: z.string(),
      qrCodeEnabled: z.boolean().optional(),
      destinationUrl: z.string().url().optional(),
    });

    const data = schema.parse(req.body);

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
        status: CampaignStatus.DRAFT,
      },
    });

    if (!campaign) {
      return res.status(404).json({ success: false, error: 'Campaign not found or not editable' });
    }

    // Validate destination URL if provided
    if (data.destinationUrl && !validateUrl(data.destinationUrl)) {
      return res.status(400).json({ success: false, error: 'Invalid destination URL' });
    }

    const creative = await prisma.creative.create({
      data: {
        campaignId: data.campaignId,
        templateId: data.templateId,
        assetId: data.assetId,
        qrCodeEnabled: data.qrCodeEnabled || false,
        destinationUrl: data.destinationUrl,
      },
      include: {
        asset: true,
      },
    });

    res.status(201).json({ success: true, data: creative });
  } catch (error) {
    console.error('Create creative error:', error);
    res.status(500).json({ success: false, error: 'Failed to create creative' });
  }
});

// Get creatives for campaign
creativesRouter.get('/campaign/:campaignId', async (req: AuthRequest, res) => {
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

    const creatives = await prisma.creative.findMany({
      where: { campaignId: req.params.campaignId },
      include: { asset: true },
    });

    res.json({ success: true, data: creatives });
  } catch (error) {
    console.error('Get creatives error:', error);
    res.status(500).json({ success: false, error: 'Failed to get creatives' });
  }
});

