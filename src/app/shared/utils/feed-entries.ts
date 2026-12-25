import { Post } from '../../features/feed/mock-feed-data';
import { Repost } from '../../services/repost/repost.service';
import { relativeTime } from './post-display';

/** Người đăng lại, hiện trong nhãn "đã đăng lại" phía trên bài viết. */
export interface RepostTag {
  userId: string;
  name: string;
  time: string;
}

/** Một mục trong danh sách bài viết: bài gốc, hoặc bài gốc kèm nhãn đăng lại. */
export interface FeedEntry {
  key: string;
  post: Post;
  repost?: RepostTag;
}

/** Trộn bài gốc với bài đăng lại, mới nhất trước; bài đăng lại xếp theo lúc được đăng lại. */
export function buildFeedEntries(
  posts: readonly Post[],
  reposts: readonly Repost[],
  allPosts: readonly Post[],
  nameOf: (userId: string) => string,
): FeedEntry[] {
  const postById = new Map(allPosts.map(post => [post.id.toString(), post]));
  const entries: (FeedEntry & { at: number })[] = posts.map(post => ({
    key: post.id.toString(),
    post,
    at: timestamp(post.createdAt),
  }));

  for (const { postId, userId, createdAt } of reposts) {
    const post = postById.get(postId);
    if (!post) continue;
    entries.push({
      key: `${postId}:${userId}`,
      post,
      repost: { userId, name: nameOf(userId), time: relativeTime(createdAt) },
      at: timestamp(createdAt),
    });
  }
  return entries.sort((a, b) => b.at - a.at);
}

/** Mỗi bài chỉ giữ lượt đăng lại mới nhất, để bài được nhiều người đăng lại không lặp khắp bảng tin. */
export function latestRepostPerPost(reposts: readonly Repost[]): Repost[] {
  const seen = new Set<string>();
  return reposts.filter(({ postId }) => !seen.has(postId) && seen.add(postId));
}

function timestamp(date?: string): number {
  return date ? Date.parse(date) : 0;
}
