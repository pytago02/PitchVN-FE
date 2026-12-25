import { Post as FeedPost } from '../../features/feed/mock-feed-data';
import { Post } from '../../models/post.model';
import { PostEdit } from '../../services/post/post.service';
import { User } from '../../models/user.model';
import { avatarFor, relativeTime } from './post-display';

/** Chuyển bài viết từ API sang dữ liệu cho app-post-card. */
export function toFeedPost(p: Post, author?: User): FeedPost {
  const username = author?.['username'];
  return {
    id: p.id || '',
    author: {
      id: author?.id || p['authorId'],
      name: username || 'Unknown',
      username: username || 'unknown',
      avatar: avatarFor(username || 'unknown'),
      role: author?.['role'] || 'player',
    },
    type: 'general',
    typeLabel: p['postType'] === 'general' ? 'Tin tức' : 'Thông báo',
    time: relativeTime(p['createdAt']),
    createdAt: p['createdAt'],
    content: p['content'] || '',
    images: parseImages(p['images']),
    likes: p['likesCount'] || 0,
    comments: p['commentsCount'] || 0,
    reposts: p['repostsCount'] || 0,
    shares: p['sharesCount'] || 0,
    isLiked: false,
    visibility: p['visibility'],
    location: p['pitchName'] || p['location'] || undefined,
  } as FeedPost;
}

/** Chuyển cả danh sách và gắn bài được trích dẫn; bài trích dẫn đã bị xoá hoặc không được xem thì là null. */
export function toFeedPosts(posts: Post[], users: ReadonlyMap<string, User>): FeedPost[] {
  const byId = new Map(posts.map(p => [p.id!, toFeedPost(p, users.get(p['authorId']))]));
  return posts.map(p => {
    const post = byId.get(p.id!)!;
    const quotedId = p['quotedPostId'];
    return quotedId ? { ...post, quotedPost: byId.get(quotedId) ?? null } : post;
  });
}

/** Cập nhật bài vừa sửa, kể cả ở chỗ nó đang được trích dẫn. */
export function withEditedPost(posts: readonly FeedPost[], id: string, edit: Partial<PostEdit>): FeedPost[] {
  return posts.map(p => {
    if (p.id === id) return { ...p, ...edit };
    return p.quotedPost?.id === id ? { ...p, quotedPost: { ...p.quotedPost, ...edit } } : p;
  });
}

/** Bỏ bài vừa xoá; bài trích dẫn nó sẽ hiện "không còn tồn tại". */
export function withoutPost(posts: readonly FeedPost[], id: string): FeedPost[] {
  return posts.filter(p => p.id !== id).map(p => (p.quotedPost?.id === id ? { ...p, quotedPost: null } : p));
}

function parseImages(images?: string | null): { url: string }[] {
  try {
    return images ? JSON.parse(images).map((url: string) => ({ url })) : [];
  } catch {
    return [];
  }
}
