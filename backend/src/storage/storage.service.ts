import {
  Injectable,
  Logger,
  OnModuleInit,
  BadRequestException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
  GetObjectCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { AppConfig } from '../config/configuration';
import 'multer';

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_FILE_SIZE = 5 * 1024 * 1024; // profile images
const MAX_DOCUMENT_SIZE = 10 * 1024 * 1024;
const STORAGE_FOLDER = 'origin/profiles';

export interface UploadResult {
  url: string;
  publicId: string;
  key: string;
  size: number;
  mimeType: string;
}

export interface StorageConfig {
  enabled: boolean;
  bucket: string;
  publicBaseUrl: string;
  folder: string;
  maxFileSize: number;
  allowedMimeTypes: string[];
}

@Injectable()
export class StorageService implements OnModuleInit {
  private readonly logger = new Logger(StorageService.name);
  private client: S3Client | null = null;
  private readonly config: StorageConfig;

  constructor(private readonly configService: ConfigService<AppConfig>) {
    const s3 = configService.get('s3', { infer: true });
    this.config = {
      enabled: Boolean(
        s3?.bucket && s3?.accessKeyId && s3?.secretAccessKey && s3?.publicBaseUrl,
      ),
      bucket: s3?.bucket ?? '',
      publicBaseUrl: s3?.publicBaseUrl ?? '',
      folder: STORAGE_FOLDER,
      maxFileSize: MAX_FILE_SIZE,
      allowedMimeTypes: Array.from(ALLOWED_MIME_TYPES),
    };
  }

  onModuleInit(): void {
    if (!this.config.enabled) {
      this.logger.warn(
        'Storage service is not configured (missing S3 credentials). Avatar uploads will fail until S3 is set up.',
      );
      return;
    }
    const s3 = this.configService.get('s3', { infer: true });
    if (!s3?.bucket || !s3.accessKeyId || !s3.secretAccessKey) {
      this.logger.warn('Storage credentials are incomplete; uploads are disabled.');
      return;
    }
    this.client = new S3Client({
      endpoint: s3.endpoint,
      region: s3.region,
      credentials: {
        accessKeyId: s3.accessKeyId,
        secretAccessKey: s3.secretAccessKey,
      },
      forcePathStyle: s3.endpoint?.includes('localhost') || s3.endpoint?.includes('minio'),
    });
    this.logger.log(`Storage service initialized (bucket: ${this.config.bucket})`);
  }

  isConfigured(): boolean {
    return this.config.enabled && this.client !== null;
  }

  validateFile(file: Express.Multer.File): void {
    if (!file) {
      throw new BadRequestException('No file provided.');
    }

    const mime = (file.mimetype || '').toLowerCase();
    if (!ALLOWED_MIME_TYPES.has(mime)) {
      throw new BadRequestException(
        `Unsupported file type "${file.mimetype}". Only JPEG, PNG and WebP images are allowed.`,
      );
    }

    if (mime === 'image/svg+xml' || file.originalname.toLowerCase().endsWith('.svg')) {
      throw new BadRequestException('SVG images are not allowed as profile pictures.');
    }

    if (file.size > this.config.maxFileSize) {
      const maxMb = this.config.maxFileSize / (1024 * 1024);
      throw new BadRequestException(
        `File is too large (${(file.size / (1024 * 1024)).toFixed(2)} MB). Maximum allowed size is ${maxMb} MB.`,
      );
    }

    if (file.size === 0) {
      throw new BadRequestException('The uploaded file is empty.');
    }
  }

  buildKey(userId: string, mimeType: string, folder = STORAGE_FOLDER): string {
    const ext = this.extensionFromMime(mimeType);
    const uuid = crypto.randomUUID();
    return `${folder}/${userId}/${uuid}${ext}`;
  }

  private extensionFromMime(mimeType: string): string {
    const map: Record<string, string> = {
      'image/jpeg': '.jpg',
      'image/png': '.png',
      'image/webp': '.webp',
      'application/pdf': '.pdf',
    };
    return map[mimeType.toLowerCase()] ?? '.bin';
  }

  async upload(file: Express.Multer.File, userId: string, folder = STORAGE_FOLDER): Promise<UploadResult> {
    if (!this.isConfigured()) {
      throw new ServiceUnavailableException(
        'Profile image storage is not configured on the server.',
      );
    }

    this.validateFile(file);

    const safeFolder = folder.replace(/[^a-zA-Z0-9/_-]/g, '').replace(/^\/+|\/+$/g, '');
    const key = this.buildKey(userId, file.mimetype, safeFolder || this.config.folder);
    const mime = file.mimetype;

    try {
      await this.client!.send(
        new PutObjectCommand({
          Bucket: this.config.bucket,
          Key: key,
          Body: file.buffer,
          ContentType: mime,
          Metadata: {
            uploadedBy: userId,
            originalName: file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_'),
          },
        }),
      );
    } catch (error) {
      this.logger.error(`S3 upload failed for user ${userId}: ${(error as Error).message}`, (error as Error).stack);
      throw new ServiceUnavailableException('Failed to upload profile image to storage.');
    }

    const url = `${this.config.publicBaseUrl.replace(/\/$/, '')}/${key}`;

    return {
      url,
      publicId: key,
      key,
      size: file.size,
      mimeType: mime,
    };
  }

  async uploadVerificationDocument(file: Express.Multer.File, userId: string): Promise<UploadResult> {
    if (!this.isConfigured()) throw new ServiceUnavailableException('Verification document storage is not configured.');
    const mimeType = (file?.mimetype ?? '').toLowerCase();
    if (!file || !['application/pdf', 'image/jpeg', 'image/png', 'image/webp'].includes(mimeType)) {
      throw new BadRequestException('Verification documents must be PDF, JPEG, PNG, or WebP files.');
    }
    if (!file.size || file.size > MAX_DOCUMENT_SIZE) {
      throw new BadRequestException('Verification documents must be between 1 byte and 10 MB.');
    }
    const key = this.buildKey(userId, mimeType, 'origin/private-verification');
    try {
      await this.client!.send(new PutObjectCommand({
        Bucket: this.config.bucket,
        Key: key,
        Body: file.buffer,
        ContentType: mimeType,
        Metadata: { uploadedBy: userId, originalName: file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_') },
      }));
    } catch (error) {
      this.logger.error(`Verification document upload failed for user ${userId}: ${(error as Error).message}`);
      throw new ServiceUnavailableException('Failed to upload verification document.');
    }
    return { key, publicId: key, url: '', size: file.size, mimeType };
  }

  async createPrivateDownloadUrl(key: string): Promise<string> {
    if (!this.isConfigured()) throw new ServiceUnavailableException('Verification document storage is not configured.');
    return getSignedUrl(this.client!, new GetObjectCommand({ Bucket: this.config.bucket, Key: key }), { expiresIn: 300 });
  }

  async delete(publicId?: string | null): Promise<void> {
    if (!publicId) return;
    if (!this.isConfigured()) {
      this.logger.warn('Cannot delete storage object: storage not configured.');
      return;
    }

    try {
      await this.client!.send(
        new DeleteObjectCommand({
          Bucket: this.config.bucket,
          Key: publicId,
        }),
      );
    } catch (error) {
      this.logger.warn(
        `Storage delete failed for key "${publicId}": ${(error as Error).message}`,
      );
    }
  }

  getPublicBaseUrl(): string {
    return this.config.publicBaseUrl;
  }
}
