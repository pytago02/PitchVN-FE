import { Component, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { catchError, forkJoin, map, merge, of, switchMap, tap } from 'rxjs';

import { Post } from '../../../features/feed/mock-feed-data';
import { AuthService } from '../../../services/auth/auth.service';
import { FollowService } from '../../../services/follow/follow.service';
import { PostService } from '../../../services/post/post.service';
import { RepostService } from '../../../services/repost/repost.service';
import { UserService } from '../../../services/user/user.service';
import { buildFeedEntries } from '../../utils/feed-entries';
import { toFeedPosts, withEditedPost, withoutPost } from '../../utils/post-mapper';
import { ComposeService } from '../compose-dialog/compose.service';
import { PostCardComponent } from '../post-card/post-card.component';

/** Bài viết và bài đăng lại của một người dùng, trên trang cá nhân. */
@Component({
  selector: 'app-user-posts',
  standalone: true,
  imports: [PostCardComponent],
  template: `
    @for (entry of entries(); track entry.key) {
    <app-post-card [post]="entry.post" [repost]="entry.repost" (postChange)="patchPost(entry.post.id, $event)" />
    } @empty {
    <p class="body-md empty">{{ entries() ? 'Chưa có bài viết nào.' : 'Đang tải...' }}</p>
    }
  `,
  styles: `
    :host { display: block; }
    .empty { padding: 48px 24px; color: var(--text-tertiary); text-align: center; }
  `,
})
export class UserPostsComponent {
  private postService = inject(PostService);
  private userService = inject(UserService);
  private repostService = inject(RepostService);
  private isLoggedIn = !!inject(AuthService).currentUserValue;

  userId = input.required<string>();

  /** Mọi bài viết, vì bài được đăng lại là của người khác. null: đang tải. */
  private posts = signal<Post[] | null>(null);
  private names = signal<ReadonlyMap<string, string>>(new Map());

  entries = computed(() => {
    const posts = this.posts();
    const userId = this.userId();
    return posts && buildFeedEntries(
      posts.filter(p => p.author.id === userId),
      this.repostService.reposts().filter(r => r.userId === userId),
      posts,
      id => this.names().get(id) ?? 'Người dùng',
    );
  });

  constructor() {
    inject(ComposeService).posted.pipe(takeUntilDestroyed())
      .subscribe(post => this.posts.update(posts => posts && [post, ...posts]));
    this.postService.updated.pipe(takeUntilDestroyed())
      .subscribe(({ id, edit }) => this.posts.update(posts => posts && withEditedPost(posts, id, edit)));
    this.postService.deleted.pipe(takeUntilDestroyed())
      .subscribe(id => this.posts.update(posts => posts && withoutPost(posts, id)));

    merge(
      toObservable(this.userId).pipe(tap(() => this.posts.set(null))),
      inject(FollowService).changed, // bài chỉ dành cho người theo dõi có thể vừa hiện ra
    ).pipe(
      switchMap(() => forkJoin([this.userService.getAll(), this.postService.getAll(), this.repostService.load()]).pipe(
        map(([users, posts]) => {
          const userMap = new Map(users.map(u => [u.id!, u]));
          this.names.set(new Map(users.map(u => [u.id!, u['username']])));
          return toFeedPosts(posts, userMap);
        }),
        catchError(() => of([])),
      )),
      tap(posts => this.posts.set(posts)),
      switchMap(() => this.loadLikes()),
      takeUntilDestroyed(),
    ).subscribe(likes => this.posts.update(posts =>
      posts && posts.map(p => likes.has(p.id) ? { ...p, isLiked: likes.get(p.id) } : p)));
  }

  patchPost(id: Post['id'], patch: Partial<Post>) {
    this.posts.update(posts => posts && posts.map(p => p.id === id ? { ...p, ...patch } : p));
  }

  private loadLikes() {
    const ids = [...new Set((this.entries() ?? []).map(e => e.post.id))];
    if (!this.isLoggedIn || !ids.length) return of(new Map<Post['id'], boolean>());
    return forkJoin(ids.map(id => this.postService.isLiked(id.toString()).pipe(
      map(({ isLiked }) => [id, isLiked] as const),
      catchError(() => of([id, false] as const)),
    ))).pipe(map(pairs => new Map<Post['id'], boolean>(pairs)));
  }
}
