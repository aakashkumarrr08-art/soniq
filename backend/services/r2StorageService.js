import { PutObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { getR2Client } from '../config/r2.js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const uploadMediaFile = async (file, folder = 'music') => {
  const r2 = getR2Client();
  const bucketName = process.env.R2_BUCKET_NAME;
  const publicDomain = process.env.R2_PUBLIC_DOMAIN;

  // Cloudflare R2 is configured and active
  if (r2 && bucketName && publicDomain) {
    try {
      const fileStream = fs.createReadStream(file.path);
      const key = `${folder}/${Date.now()}-${file.originalname.replace(/[^a-zA-Z0-9.-]/g, '_')}`;

      const command = new PutObjectCommand({
        Bucket: bucketName,
        Key: key,
        Body: fileStream,
        ContentType: file.mimetype,
      });

      await r2.send(command);

      // Clean local temporary file
      try {
        fs.unlinkSync(file.path);
      } catch {}

      const cleanDomain = publicDomain.replace(/\/+$/, '');
      return `${cleanDomain}/${key}`;
    } catch (err) {
      console.warn(`[R2 Storage] Upload failed, falling back to local storage: ${err.message}`);
    }
  }

  // Fallback: Local uploads directory served via Express.
  // In production environments (or when deployed on Render), ensure we never generate
  // unreachable or mixed-content http://localhost URLs.
  const configuredHost = (process.env.SERVER_URL || process.env.RENDER_EXTERNAL_URL || '').trim().replace(/\/+$/, '');
  if (configuredHost) {
    return `${configuredHost}/uploads/${file.filename}`;
  }

  const isProduction = process.env.NODE_ENV === 'production' || process.env.RENDER === 'true';
  if (isProduction) {
    return `/uploads/${file.filename}`;
  }

  const host = `http://localhost:${process.env.PORT || 5001}`;
  return `${host}/uploads/${file.filename}`;
};

export const deleteMediaFile = async (fileUrl) => {
  const r2 = getR2Client();
  const bucketName = process.env.R2_BUCKET_NAME;
  const publicDomain = process.env.R2_PUBLIC_DOMAIN;

  if (r2 && bucketName && publicDomain && fileUrl.startsWith(publicDomain)) {
    try {
      const key = fileUrl.replace(`${publicDomain}/`, '');
      const command = new DeleteObjectCommand({
        Bucket: bucketName,
        Key: key,
      });
      await r2.send(command);
    } catch (err) {
      console.warn(`[R2 Storage] Delete notice: ${err.message}`);
    }
    return;
  }

  // Local storage cleanup
  if (fileUrl && fileUrl.includes('/uploads/')) {
    try {
      const parts = fileUrl.split('/uploads/');
      const filename = parts[1];
      if (filename) {
        const localPath = path.join(__dirname, '../uploads', filename);
        if (fs.existsSync(localPath)) {
          fs.unlinkSync(localPath);
        }
      }
    } catch (err) {
      console.warn(`[Local Storage] Delete notice: ${err.message}`);
    }
  }
};
