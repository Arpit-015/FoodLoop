import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { v2 as cloudinary } from 'cloudinary';
import { env } from '../config/env.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const UPLOADS_ROOT = path.resolve(__dirname, '../uploads');

function isCloudinaryReady() {
  return (
    env.uploadProvider === 'cloudinary' &&
    Boolean(env.cloudinary.cloudName && env.cloudinary.apiKey && env.cloudinary.apiSecret)
  );
}

if (isCloudinaryReady()) {
  cloudinary.config({
    cloud_name: env.cloudinary.cloudName,
    api_key: env.cloudinary.apiKey,
    api_secret: env.cloudinary.apiSecret
  });
}

function getSafeExtension(file) {
  const mimeMap = {
    'image/jpeg': '.jpg',
    'image/png': '.png',
    'image/webp': '.webp'
  };
  return mimeMap[file.mimetype] || '.jpg';
}

export async function saveUploadedImage(file, folder = 'donations') {
  if (!file || !file.buffer) {
    return null;
  }

  const safeFolder = folder.replace(/[^a-z0-9_-]/gi, '') || 'misc';

  if (isCloudinaryReady()) {
    const result = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: `foodloop/${safeFolder}`,
          resource_type: 'image'
        },
        (err, uploaded) => {
          if (err) reject(err);
          else resolve(uploaded);
        }
      );
      stream.end(file.buffer);
    });

    return {
      url: result.secure_url,
      publicId: result.public_id,
      storageType: 'cloudinary'
    };
  }

  const targetDir = path.join(UPLOADS_ROOT, safeFolder);
  fs.mkdirSync(targetDir, { recursive: true });

  const filename = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${getSafeExtension(file)}`;
  const fullPath = path.join(targetDir, filename);
  await fs.promises.writeFile(fullPath, file.buffer);

  return {
    url: `/uploads/${safeFolder}/${filename}`,
    publicId: `${safeFolder}/${filename}`,
    storageType: 'local'
  };
}

export async function saveMultipleImages(files = [], folder = 'donations') {
  if (!Array.isArray(files) || files.length === 0) {
    return [];
  }
  const uploaded = await Promise.all(files.map((file) => saveUploadedImage(file, folder)));
  return uploaded.filter(Boolean);
}

export async function deleteUploadedImage(imageRecord) {
  if (!imageRecord || !imageRecord.url) return;

  try {
    if (imageRecord.storageType === 'cloudinary' && imageRecord.publicId && isCloudinaryReady()) {
      await cloudinary.uploader.destroy(imageRecord.publicId);
      return;
    }

    if (imageRecord.storageType === 'local' && imageRecord.publicId) {
      const safeRelative = imageRecord.publicId.replace(/^(\.\.[/\\])+/, '');
      const fullPath = path.resolve(UPLOADS_ROOT, safeRelative);
      if (fullPath.startsWith(UPLOADS_ROOT) && fs.existsSync(fullPath)) {
        await fs.promises.unlink(fullPath);
      }
    }
  } catch {
    // Non-fatal cleanup error
  }
}
