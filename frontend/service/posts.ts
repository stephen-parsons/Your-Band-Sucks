import { ApiService, SERVER_URL } from "@/service/ApiService";
import { User } from "@/service/user";

export { SERVER_URL };

export interface PresignedResponse {
  url: string;
  objectKey: string;
}

export interface GetPresignedUrlBody {
  filename: string;
  contentType?: string;
}

export interface UploadToS3Body {
  presignedUrl: string;
  mimeType?: string;
  blob: Blob;
  signal?: AbortSignal;
}

export interface CreateNewPostBody {
  title: string;
  description: string;
  //object key for S3
  key: string;
  tags: string[];
}

export interface Tag {
  id: string;
  description: string;
  count?: number;
}

export interface Post {
  id: number;
  /**
   * Presigned s3 url from the server
   */
  url: string;
  /** ISO timestamp for when `url` expires. Missing on older cached payloads. */
  urlExpiresAt?: string;
  title: string;
  description: string;
  image?: string;
  tags: Tag[];
  user: User;
  /**
   * Whether or not the song has been liked or disliked.
   * `undefined` if song has no like/dislike status.
   */
  like?: Like;
  likeCount: number;
}

interface LikeRequestBody {
  liked: boolean;
  songId: number;
}

export interface Feedback {
  id: number;
  body: string;
  createdAt: string;
  user: Pick<User, "name" | "avatar">;
}

export interface FeedbackPage {
  items: Feedback[];
  nextCursor: number | null;
  /** False when the viewer owns the song. */
  canLeaveFeedback: boolean;
  remaining: number;
  limit: number;
}

export interface CreateFeedbackResponse {
  feedback: Feedback;
  remaining: number;
}

export interface AudioUrlResponse {
  url: string;
  urlExpiresAt: string;
}

const FEEDBACK_TIMEOUT_MS = 15000;

export type Like = "like" | "dislike";

export type Posts = Post[];

export class PostService extends ApiService {
  private updateLikeStatusState?: (id: number, status: Like) => void;
  private pendingLikes = new Set<Promise<unknown>>();

  constructor(
    apiClient: typeof fetch,
    updateLikeStatusState?: (id: number, status: Like) => void,
  ) {
    super(apiClient);
    this.updateLikeStatusState = updateLikeStatusState;
  }

  public async getMostPopularPosts(): Promise<Posts> {
    return this.fetch<Posts>("/posts/most-liked");
  }

  public async getLeastPopularPosts(): Promise<Posts> {
    return this.fetch<Posts>("/posts/least-liked");
  }

  //todo: pagination
  public async getPosts(): Promise<Posts> {
    return this.fetch<Posts>("/posts");
  }

  public async getAudioUrl(songId: number): Promise<AudioUrlResponse> {
    return this.fetch<AudioUrlResponse>(`/posts/${songId}/audio-url`);
  }

  public async getTags(): Promise<Tag[]> {
    return this.fetch<Tag[]>("/tags");
  }

  public async getPresignedUrl(
    { filename, contentType }: GetPresignedUrlBody,
    signal?: AbortSignal,
  ): Promise<PresignedResponse> {
    return this.fetch<PresignedResponse>("/posts/pre-signed-url", {
      method: "POST",
      body: JSON.stringify({
        filename,
        contentType,
      }),
      signal,
    });
  }

  public async createNewPost(
    { title, description, tags, key }: CreateNewPostBody,
    signal?: AbortSignal,
  ): Promise<Post> {
    return this.fetch<Post>("/posts/new", {
      method: "POST",
      body: JSON.stringify({
        title,
        description,
        tags,
        key,
      }),
      signal,
    });
  }

  public async getFeedback(
    songId: number,
    cursor?: number,
  ): Promise<FeedbackPage> {
    const query = cursor ? `?cursor=${cursor}` : "";
    return this.fetchWithTimeout<FeedbackPage>(
      `/posts/${songId}/feedback${query}`,
    );
  }

  public async createFeedback(
    songId: number,
    body: string,
  ): Promise<CreateFeedbackResponse> {
    return this.fetchWithTimeout<CreateFeedbackResponse>(
      `/posts/${songId}/feedback`,
      { method: "POST", body: JSON.stringify({ body }) },
    );
  }

  private async fetchWithTimeout<T>(
    path: string,
    options: RequestInit = {},
  ): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FEEDBACK_TIMEOUT_MS);
    try {
      return await this.fetch<T>(path, {
        ...options,
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }
  }

  /** Resolves once every in-flight vote has settled. */
  public async waitForPendingLikes(): Promise<void> {
    await Promise.allSettled(Array.from(this.pendingLikes));
  }

  public async updateLikeStatus({
    liked,
    songId,
  }: LikeRequestBody): Promise<unknown> {
    const request = this.fetch<unknown>("/posts/like", {
      method: "POST",
      body: JSON.stringify({
        liked,
        songId,
      }),
    });
    this.pendingLikes.add(request);
    try {
      const data = await request;
      this.updateLikeStatusState?.(songId, liked ? "like" : "dislike");
      return data;
    } finally {
      this.pendingLikes.delete(request);
    }
  }
}

export async function uploadToS3({
  presignedUrl,
  mimeType,
  blob,
  signal,
}: UploadToS3Body) {
  return await fetch(presignedUrl, {
    method: "PUT",
    headers: {
      "Content-Type": mimeType || "application/octet-stream",
    },
    body: blob,
    signal,
  });
}
