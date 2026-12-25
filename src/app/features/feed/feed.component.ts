import { Component, OnInit, ChangeDetectorRef, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { SkeletonModule } from 'primeng/skeleton';

import { Post as UIPost } from './mock-feed-data';
import { FeedAsideComponent } from './feed-aside/feed-aside.component';
import { avatarFor } from '../../shared/utils/post-display';
import { FeedEntry, buildFeedEntries, latestRepostPerPost } from '../../shared/utils/feed-entries';
import { toFeedPosts, withEditedPost, withoutPost } from '../../shared/utils/post-mapper';
import { ComposeService } from '../../shared/components/compose-dialog/compose.service';
import { PlayerSuggestionsComponent } from '../../shared/components/player-suggestions/player-suggestions.component';
import { PostCardComponent } from '../../shared/components/post-card/post-card.component';
import { PostService } from '../../services/post/post.service';
import { UserService } from '../../services/user/user.service';
import { AuthService } from '../../services/auth/auth.service';
import { FollowService } from '../../services/follow/follow.service';
import { RepostService } from '../../services/repost/repost.service';
import { User } from '../../models/user.model';

@Component({
  selector: 'app-feed',
  standalone: true,
  imports: [CommonModule, RouterLink, FeedAsideComponent, PlayerSuggestionsComponent, PostCardComponent, SkeletonModule],
  templateUrl: 'feed.component.html',
  styleUrls: ['feed.component.css'],
})
export class FeedComponent implements OnInit {
  readonly followService = inject(FollowService);
  private repostService = inject(RepostService);
  readonly compose = inject(ComposeService);

  // ── Tab state ────────────────────────────────────────────
  /** Tab nằm trên URL (?tab=following) để tải lại trang hoặc bấm Back vẫn đúng tab. */
  activeTab = signal<'foryou' | 'following'>('foryou');
  feedList = signal<UIPost[]>([]);
  private userMap = new Map<string, User>();
  private userNames = signal<ReadonlyMap<string, string>>(new Map());
  isTransitioning = false;
  isLoading = true; // Added loading state

  // ── Current user ─────────────────────────────────────────
  get currentUser() {
    const name = this.authService.currentUserValue?.name;
    return { name: name ?? 'Khách', avatar: avatarFor(name) };
  }

  // ── Tìm kiếm (?q=) ────────────────────────────────────────
  searchKeyword = signal('');

  visibleEntries = computed((): FeedEntry[] => {
    const posts = this.feedList();
    const nameOf = (userId: string) => this.userNames().get(userId) ?? 'Người dùng';
    const keyword = this.searchKeyword().toLowerCase();

    if (keyword) {
      const matches = posts.filter(p =>
        [p.content, p.author.name, p.location].some(text => text?.toLowerCase().includes(keyword)));
      return buildFeedEntries(matches, [], posts, nameOf);
    }

    const reposts = this.repostService.reposts();
    if (this.activeTab() !== 'following') {
      return buildFeedEntries(posts, latestRepostPerPost(reposts), posts, nameOf);
    }
    const following = this.followService.followingIds();
    return buildFeedEntries(
      posts.filter(p => following.has(p.author.id)),
      latestRepostPerPost(reposts.filter(r => following.has(r.userId))),
      posts,
      nameOf,
    );
  });

  get emptyMessage(): string {
    if (this.searchKeyword()) return 'Không tìm thấy bài viết phù hợp.';
    if (this.activeTab() === 'following') {
      return this.followService.followingIds().size
        ? 'Những người bạn theo dõi chưa có bài viết nào.'
        : 'Theo dõi mọi người để xem bài viết và bài đăng lại của họ tại đây.';
    }
    return 'Chưa có bài viết nào. Hãy đăng bài đầu tiên!';
  }

  constructor(
    private postService: PostService,
    private userService: UserService,
    private cdr: ChangeDetectorRef,
    public authService: AuthService,
    private router: Router,
    route: ActivatedRoute
  ) {
    route.queryParamMap.pipe(takeUntilDestroyed()).subscribe(params => {
      this.searchKeyword.set(params.get('q')?.trim() ?? '');
      this.activeTab.set(params.get('tab') === 'following' && this.authService.currentUserValue ? 'following' : 'foryou');
      if (params.has('compose')) {
        // Mở từ nút "Bài viết mới" ở thanh bên, rồi bỏ tham số để bấm lại vẫn mở được
        this.router.navigate([], { queryParams: { compose: null }, queryParamsHandling: 'merge', replaceUrl: true });
        this.compose.open();
      }
      this.cdr.markForCheck();
    });
    this.compose.posted.pipe(takeUntilDestroyed()).subscribe(post => this.feedList.update(posts => [post, ...posts]));
    this.followService.changed.pipe(takeUntilDestroyed()).subscribe(() => this.refreshPosts());
    this.postService.updated.pipe(takeUntilDestroyed())
      .subscribe(({ id, edit }) => this.feedList.update(posts => withEditedPost(posts, id, edit)));
    this.postService.deleted.pipe(takeUntilDestroyed())
      .subscribe(id => this.feedList.update(posts => withoutPost(posts, id)));
  }

  ngOnInit() {
    this.loadFeed();
  }

  loadFeed() {
    this.isLoading = true;
    this.feedList.set([]);
    this.repostService.load().subscribe();

    this.userService.getAll().subscribe({
      next: (users) => {
        const userMap = new Map<string, User>();
        if (Array.isArray(users)) {
          users.forEach(u => {
            if (u && u.id) userMap.set(u.id, u);
          });
        }

        this.postService.getAll().subscribe({
          next: (posts) => {
            if (!Array.isArray(posts)) {
              this.feedList.set([]);
              this.isLoading = false;
              this.cdr.detectChanges();
              return;
            }

            this.userMap = userMap;
            this.userNames.set(new Map([...userMap].map(([id, u]) => [id, u['username']])));
            this.feedList.set(toFeedPosts(posts, userMap));
            this.isLoading = false;
            this.cdr.detectChanges();

            this.loadLikes(this.feedList());
          },
          error: () => {
            this.isLoading = false;
            this.cdr.detectChanges();
          }
        });
      },
      error: () => {
        this.isLoading = false;
        this.cdr.detectChanges();
      }
    });
  }

  /** Tải lại bài viết mà không hiện khung chờ: bài chỉ dành cho người theo dõi có thể vừa hiện ra hoặc mất đi. */
  private refreshPosts() {
    this.repostService.load().subscribe();
    this.postService.getAll().subscribe({
      next: posts => {
        const known = new Map(this.feedList().map(p => [p.id, p]));
        const fresh = toFeedPosts(posts, this.userMap).map(p => ({ ...p, isLiked: known.get(p.id)?.isLiked ?? false }));
        this.feedList.set(fresh);
        this.loadLikes(fresh.filter(p => !known.has(p.id)));
      },
      error: () => { /* giữ danh sách đang hiển thị */ }
    });
  }

  private loadLikes(posts: UIPost[]) {
    for (const post of posts) {
      this.postService.isLiked(post.id.toString()).subscribe({
        next: ({ isLiked }) => this.patchPost(post.id, { isLiked }),
        error: () => { /* bỏ qua */ }
      });
    }
  }

  /** Tạo object mới để mọi thẻ đang hiện bài này cùng cập nhật. */
  patchPost(id: UIPost['id'], patch: Partial<UIPost>) {
    this.feedList.update(posts => posts.map(p => p.id === id ? { ...p, ...patch } : p));
  }

  // ── Tab switching ─────────────────────────────────────────
  setTab(tab: 'foryou' | 'following') {
    if (this.activeTab() === tab) return;
    this.router.navigate([], { queryParams: { tab: tab === 'following' ? tab : null }, queryParamsHandling: 'merge' });
    window.scrollTo(0, 0);
    this.isTransitioning = true;
    setTimeout(() => {
      this.isTransitioning = false;
      this.cdr.detectChanges();
    }, 300);
  }
}
