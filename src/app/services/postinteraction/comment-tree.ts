import { PostInteraction } from '../../models/postinteraction.model';

/** Số cấp trả lời được thụt vào. Cấp sâu hơn xếp ngang cấp cuối và ghi rõ đang trả lời ai. */
export const MAX_REPLY_DEPTH = 4;

export interface CommentNode {
  comment: PostInteraction;
  children: CommentNode[];
  /** Tổng số câu trả lời ở mọi cấp bên dưới, không tính bình luận đã xoá. */
  replyCount: number;
  /** Chỉ có khi vượt quá MAX_REPLY_DEPTH: bình luận thực sự được trả lời. */
  replyingTo?: PostInteraction;
}

/** Số bình luận hiển thị được trong một nhánh, tính cả bình luận đầu nhánh. */
export function countComments({ comment, replyCount }: Pick<CommentNode, 'comment' | 'replyCount'>): number {
  return (comment['isDeleted'] ? 0 : 1) + replyCount;
}

/** Dựng cây bình luận của một bài: bình luận gốc mới nhất lên đầu, câu trả lời xếp từ cũ đến mới. */
export function buildCommentTree(interactions: PostInteraction[], postId: string): CommentNode[] {
  const createdAt = (c: PostInteraction): string => c['createdAt'] || '';
  const comments = interactions
    .filter(c => c['postId'] === postId)
    .sort((a, b) => createdAt(a).localeCompare(createdAt(b)));

  const ids = new Set(comments.map(c => c.id));
  const roots: PostInteraction[] = [];
  const repliesOf = new Map<string, PostInteraction[]>();
  for (const comment of comments) {
    const parentId = comment['replyToId'];
    if (parentId && ids.has(parentId)) {
      repliesOf.set(parentId, [...(repliesOf.get(parentId) ?? []), comment]);
    } else {
      roots.push(comment);
    }
  }

  const direct = (c: PostInteraction) => repliesOf.get(c.id!) ?? [];
  const count = (c: PostInteraction): number => direct(c).reduce((sum, r) => sum + countComments({ comment: r, replyCount: count(r) }), 0);

  const childNodes = (parent: PostInteraction, depth: number): CommentNode[] =>
    direct(parent).flatMap(comment => {
      const replyCount = count(comment);
      if (depth < MAX_REPLY_DEPTH) {
        return [{ comment, children: childNodes(comment, depth + 1), replyCount }];
      }
      const deeper = childNodes(comment, depth).map(n => ({ ...n, replyingTo: n.replyingTo ?? comment }));
      return [{ comment, children: [], replyCount }, ...deeper];
    });

  return roots.reverse().map(comment => ({
    comment,
    children: childNodes(comment, 1),
    replyCount: count(comment),
  }));
}
