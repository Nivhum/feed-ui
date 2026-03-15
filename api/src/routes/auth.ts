import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { generateOTP, validateEmail } from '../lib/utils';
import jwt from 'jsonwebtoken';
import { authenticate, AuthRequest } from '../middleware/auth';

export const authRouter = Router();

const sendOTPSchema = z.object({
  email: z.string().email(),
});

const verifyOTPSchema = z.object({
  email: z.string().email(),
  otp: z.string().length(6),
});

// Send OTP
authRouter.post('/send-otp', async (req, res) => {
  try {
    const { email } = sendOTPSchema.parse(req.body);

    if (!validateEmail(email)) {
      return res.status(400).json({ success: false, error: 'Invalid email format' });
    }

    const otp = generateOTP();
    const expiry = new Date();
    expiry.setMinutes(expiry.getMinutes() + parseInt(process.env.OTP_EXPIRY_MINUTES || '10'));

    // Create or update user with OTP
    const user = await prisma.user.upsert({
      where: { email },
      update: {
        otpCode: otp,
        otpExpiry: expiry,
      },
      create: {
        email,
        otpCode: otp,
        otpExpiry: expiry,
      },
    });

    // In production, send email via service like SendGrid, AWS SES, etc.
    console.log(`OTP for ${email}: ${otp}`);

    res.json({ success: true, message: 'OTP sent to email' });
  } catch (error) {
    console.error('Send OTP error:', error);
    res.status(500).json({ success: false, error: 'Failed to send OTP' });
  }
});

// Verify OTP and login
authRouter.post('/verify-otp', async (req, res) => {
  try {
    const { email, otp } = verifyOTPSchema.parse(req.body);

    const user = await prisma.user.findUnique({
      where: { email },
      include: { advertiserProfile: true },
    });

    if (!user || !user.otpCode || !user.otpExpiry) {
      return res.status(400).json({ success: false, error: 'Invalid OTP' });
    }

    if (user.otpCode !== otp) {
      return res.status(400).json({ success: false, error: 'Invalid OTP' });
    }

    if (new Date() > user.otpExpiry) {
      return res.status(400).json({ success: false, error: 'OTP expired' });
    }

    // Clear OTP
    await prisma.user.update({
      where: { id: user.id },
      data: {
        otpCode: null,
        otpExpiry: null,
      },
    });

    // Create advertiser profile if doesn't exist
    if (!user.advertiserProfile) {
      await prisma.advertiserProfile.create({
        data: {
          userId: user.id,
        },
      });
    }

    // Generate JWT
    const token = jwt.sign(
      { userId: user.id },
      process.env.JWT_SECRET!,
      { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    );

    res.json({
      success: true,
      data: {
        token,
        user: {
          id: user.id,
          email: user.email,
        },
      },
    });
  } catch (error) {
    console.error('Verify OTP error:', error);
    res.status(500).json({ success: false, error: 'Failed to verify OTP' });
  }
});

// Get current user
authRouter.get('/me', authenticate, async (req: AuthRequest, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.userId! },
      include: { advertiserProfile: true },
    });

    res.json({
      success: true,
      data: user,
    });
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to get user' });
  }
});

