import {GetObjectCommand, PutObjectCommand} from '@aws-sdk/client-s3';
import type {S3Handler} from 'aws-lambda';
import sharp from 'sharp';
import {getS3Client} from './photoMedia.js';

const ORIGINAL_KEY_RE = /^(spaces\/[^/]+\/recipes\/[^/]+\/photos\/[^/]+)\/original\.(jpe?g|png|webp)$/i;

export const handler: S3Handler = async (event) => {
    for (const record of event.Records) {
        const bucket = record.s3.bucket.name;
        const key = decodeURIComponent(record.s3.object.key.replace(/\+/g, ' '));
        const match = key.match(ORIGINAL_KEY_RE);
        if (!match) {
            continue;
        }
        const thumbKey = `${match[1]}/thumb.webp`;
        const object = await getS3Client().send(new GetObjectCommand({Bucket: bucket, Key: key}));
        if (!object.Body) {
            continue;
        }
        const bytes = await object.Body.transformToByteArray();
        const thumb = await sharp(Buffer.from(bytes))
            .rotate()
            .resize(400, 400, {fit: 'inside', withoutEnlargement: true})
            .webp({quality: 80})
            .toBuffer();
        await getS3Client().send(new PutObjectCommand({
            Bucket: bucket,
            Key: thumbKey,
            Body: thumb,
            ContentType: 'image/webp',
            CacheControl: 'max-age=31536000',
            StorageClass: 'STANDARD_IA',
        }));
    }
};
