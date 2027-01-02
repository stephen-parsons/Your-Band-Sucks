import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import config from "../config";
import { credentials } from "./IdentityService";

export const REGION = config.aws.region;
export const BUCKETS = config.aws.bucket;
//in seconds
export const PRESIGNED_URL_EXPIRATION_SECONDS = 3600;

export interface PresignedGetUrl {
  url: string;
  expiresAt: string;
}

interface PreSignedUrlRequestParams extends S3RequestParams {
  contentType?: string;
}

interface S3RequestParams {
  key: string;
  contentType?: string;
  bucket: (typeof BUCKETS)[keyof typeof BUCKETS];
}

//singleton
const client = new S3Client({ region: REGION, credentials });

export async function createPresignedUrlWithClientPUT({
  bucket,
  key,
  contentType,
}: PreSignedUrlRequestParams): Promise<string> {
  try {
    const command = new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      ContentType: contentType,
    });
    return await getSignedUrl(client, command, {
      expiresIn: PRESIGNED_URL_EXPIRATION_SECONDS,
    });
  } catch (e: any) {
    console.error(e);
    throw new Error(e);
  }
}

export async function createPresignedGetUrl({
  bucket,
  key,
}: PreSignedUrlRequestParams): Promise<PresignedGetUrl> {
  const expiresAt = new Date(
    Date.now() + PRESIGNED_URL_EXPIRATION_SECONDS * 1000,
  ).toISOString();
  const url = await createPresignedUrlWithClientGET({ bucket, key });
  return { url, expiresAt };
}

//todo: deprecate in favor of cloudfront urls
export async function createPresignedUrlWithClientGET({
  bucket,
  key,
}: PreSignedUrlRequestParams): Promise<string> {
  try {
    const command = new GetObjectCommand({
      Bucket: bucket,
      Key: key,
    });
    return await getSignedUrl(client, command, {
      expiresIn: PRESIGNED_URL_EXPIRATION_SECONDS,
    });
  } catch (e: any) {
    console.error(e);
    throw new Error(e);
  }
}

export async function deleteS3Object({
  bucket,
  key,
}: S3RequestParams): Promise<void> {
  try {
    const command = new DeleteObjectCommand({
      Bucket: bucket,
      Key: key,
    });
    await client.send(command);
  } catch (e: any) {
    console.error(e);
    throw new Error(e);
  }
}
