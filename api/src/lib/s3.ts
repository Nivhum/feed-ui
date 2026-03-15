import AWS from 'aws-sdk';
import { randomUUID } from 'crypto';

const s3 = new AWS.S3({
  endpoint: process.env.S3_ENDPOINT,
  region: process.env.S3_REGION,
  accessKeyId: process.env.S3_ACCESS_KEY_ID,
  secretAccessKey: process.env.S3_SECRET_ACCESS_KEY,
  s3ForcePathStyle: true,
});

const BUCKET = process.env.S3_BUCKET || 'ad-platform-assets';

export async function getSignedUploadUrl(filename: string, contentType: string): Promise<string> {
  const key = `uploads/${randomUUID()}-${filename}`;
  
  const params = {
    Bucket: BUCKET,
    Key: key,
    ContentType: contentType,
    Expires: 3600, // 1 hour
  };

  return s3.getSignedUrlPromise('putObject', params);
}

export async function getSignedDownloadUrl(key: string): Promise<string> {
  const params = {
    Bucket: BUCKET,
    Key: key,
    Expires: 3600, // 1 hour
  };

  return s3.getSignedUrlPromise('getObject', params);
}

export function getS3KeyFromUrl(url: string): string {
  // Extract key from S3 URL
  const match = url.match(/uploads\/[^/]+$/);
  return match ? match[0] : url;
}

export { BUCKET };

