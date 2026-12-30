import {CopyObjectCommand, HeadObjectCommand, PutObjectCommand, PutObjectTaggingCommand, S3Client} from '@aws-sdk/client-s3';
import {getSignedUrl} from '@aws-sdk/s3-request-presigner';

const s3 = new S3Client({});

const ALLOWED_IMAGE_TYPES: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
};

export type MediaUploadConfig = {
    bucket: string;
    publicBaseUrl: string;
};

export function getMediaUploadConfig(): MediaUploadConfig | undefined {
    const bucket = process.env.MEDIA_BUCKET_NAME?.trim();
    const publicBaseUrl = process.env.MEDIA_PUBLIC_BASE_URL?.trim();
    if (!bucket || !publicBaseUrl) {
        return undefined;
    }
    return {bucket, publicBaseUrl};
}

export function requireMediaUploadConfig(): MediaUploadConfig {
    const config = getMediaUploadConfig();
    if (!config) {
        throw new Error('Photo uploads are not configured');
    }
    return config;
}

export function imageExtensionForContentType(contentType: string): string | null {
    return ALLOWED_IMAGE_TYPES[contentType] ?? null;
}

export function recipePhotoOriginalKey(spaceId: string, recipeId: string, photoId: string, ext: string): string {
    return `spaces/${spaceId}/recipes/${recipeId}/photos/${photoId}/original.${ext}`;
}

export function recipePhotoThumbKey(spaceId: string, recipeId: string, photoId: string): string {
    return `spaces/${spaceId}/recipes/${recipeId}/photos/${photoId}/thumb.webp`;
}

export function objectKeyFromPublicUrl(publicBaseUrl: string, url: string): string | null {
    const trimmed = url.split('?')[0]?.trim() ?? '';
    if (!trimmed) {
        return null;
    }
    const base = publicBaseUrl.replace(/\/$/, '');
    if (trimmed.startsWith(`${base}/`)) {
        return decodeURIComponent(trimmed.slice(base.length + 1));
    }
    try {
        const path = new URL(trimmed).pathname.replace(/^\/+/, '');
        return path ? decodeURIComponent(path) : null;
    } catch {
        return null;
    }
}

export function photoExtensionFromKey(objectKey: string): string {
    const match = objectKey.match(/\.([a-z0-9]+)$/i);
    return match?.[1]?.toLowerCase() || 'jpg';
}

export async function copyObject(bucket: string, sourceKey: string, destinationKey: string): Promise<boolean> {
    try {
        await s3.send(new CopyObjectCommand({
            Bucket: bucket,
            CopySource: `${bucket}/${sourceKey.split('/').map(encodeURIComponent).join('/')}`,
            Key: destinationKey,
        }));
        return true;
    } catch {
        return false;
    }
}

export function urlsForPhotoKey(publicBaseUrl: string, objectKey: string): {originalUrl: string; thumbnailUrl: string} {
    const base = publicBaseUrl.replace(/\/$/, '');
    const thumbKey = objectKey.replace(/\/original\.[^/]+$/i, '/thumb.webp');
    return {originalUrl: `${base}/${objectKey}`, thumbnailUrl: `${base}/${thumbKey}`};
}

export async function presignPutOriginal(bucket: string, objectKey: string, contentType: string): Promise<string> {
    const command = new PutObjectCommand({
        Bucket: bucket,
        Key: objectKey,
        ContentType: contentType,
        StorageClass: 'STANDARD_IA',
    });
    return getSignedUrl(s3, command, {expiresIn: 60 * 15});
}

export async function originalExists(bucket: string, objectKey: string): Promise<boolean> {
    try {
        await s3.send(new HeadObjectCommand({Bucket: bucket, Key: objectKey}));
        return true;
    } catch {
        return false;
    }
}

export async function tagPhotoRemoved(bucket: string, spaceId: string, recipeId: string, photoId: string, photoUrl: string): Promise<void> {
    const ext = (photoUrl.split('?')[0]?.split('.').pop() || 'jpg').toLowerCase();
    const keys = [
        recipePhotoOriginalKey(spaceId, recipeId, photoId, ext),
        `spaces/${spaceId}/recipes/${recipeId}/photos/${photoId}/thumb.webp`,
    ];
    const tagSet = [{Key: 'removed', Value: 'true'}];
    for (const Key of keys) {
        try {
            await s3.send(new PutObjectTaggingCommand({
                Bucket: bucket,
                Key,
                Tagging: {TagSet: tagSet},
            }));
        } catch {
            // The object may already be gone, or the thumbnail may still be processing.
        }
    }
}

export function getS3Client(): S3Client {
    return s3;
}
