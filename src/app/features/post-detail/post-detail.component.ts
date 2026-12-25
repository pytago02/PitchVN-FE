import { HttpErrorResponse } from '@angular/common/http';
import { EMPTY, catchError, map, of } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { toFeedPost, withEditedPost } from '../../shared/utils/post-mapper';
import { Component, EventEmitter, Input, OnInit, Output, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Location } from '@angular/common';
import { PostCardComponent } from '../../shared/components/post-card/post-card.component';
import { MOCK_FEED, MOCK_FOLLOWING_FEED, MOCK_REPLIES, Post, Reply } from '../feed/mock-feed-data';

import { FeedAsideComponent } from '../feed/feed-aside/feed-aside.component';
import { avatarFor, relativeTime, userLink } from '../../shared/utils/post-display';
import { DialogModule } from 'primeng/dialog';
import { MessageService, SharedModule } from 'primeng/api';
import { SkeletonModule } from 'primeng/skeleton';

import { PostService } from '../../services/post/post.service';
import { UserService } from '../../services/user/user.service';
import { PostInteractionService } from '../../services/postinteraction/postinteraction.service';
import { buildCommentTree, CommentNode, countComments } from '../../services/postinteraction/comment-tree';
import { AuthService } from '../../services/auth/auth.service';
import { RepostService } from '../../services/repost/repost.service';
import { User } from '../../models/user.model';

@Component({
  selector: 'app-post-detail',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, FeedAsideComponent, PostCardComponent, DialogModule, SharedModule, SkeletonModule],
  templateUrl: './post-detail.component.html',
  styleUrls: ['./post-detail.component.css'],
  host: { '[class.embedded]': '!!embeddedPostId' },
})
export class PostDetailComponent implements OnInit {
  /** Đặt khi nhúng vào trình xem ảnh: tải bài này thay vì bài trên URL, bỏ tiêu đề, ảnh và cột phải. */
  @Input() embeddedPostId?: string;
  /** Phát bài viết sau khi tải xong, null nếu không tải được. */
  @Output() postLoaded = new EventEmitter<Post | null>();

  readonly userLink = userLink;
  post: Post | undefined;
  replies: Reply[] = [];
  parentPostId: string | null = null;

  // ── Filter state ───────────────────────────────────────────
  activeFilter = 'Hàng đầu';
  showFilterDropdown = false;

  // ── Activity Modal ─────────────────────────────────────────
  showActivityModal = false;
  activeModalSort = 'Mặc định';
  showModalSortDropdown = false;

  // ── Reply input ───────────────────────────────────────────
  replyText = '';
  isSubmittingReply = false;

  // ── Expanded nested replies ────────────────────────────────
  expandedReplies: Set<string> = new Set();

  // ── Activity Modal Data ────────────────────────────────────
  activityStats = {
    views: '10.859',
    likes: '256',
    reposts: '11',
  };

  activityUsers = [
    { name: 'akasor_04', fullname: 'Trần Trịnh Kim Anh', time: '4 giờ', avatar: 'https://i.pravatar.cc/150?u=a1' },
    { name: 'meiji_1708', fullname: 'người buồn', time: '3 giờ', avatar: 'https://i.pravatar.cc/150?u=a2' },
    { name: 'ntt.nov29', fullname: 'Nguyễn Thu Trang', time: '10 giờ', avatar: 'https://i.pravatar.cc/150?u=a3' },
    { name: 'mrdracule', fullname: 'Nguyễn Bình Khiêm', time: '3 giờ', avatar: 'https://i.pravatar.cc/150?u=a4' },
    { name: 'huynguyen_1302', fullname: 'Văn Huy Nguyễn', time: '3 giờ', avatar: 'https://i.pravatar.cc/150?u=a5' },
  ];

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private location: Location,
    private messageService: MessageService,
    private postService: PostService,
    private userService: UserService,
    private postInteractionService: PostInteractionService,
    private authService: AuthService,
    private repostService: RepostService,
    private cdr: ChangeDetectorRef
  ) {
    this.postService.updated.pipe(takeUntilDestroyed()).subscribe(({ id, edit }) => {
      if (this.post) [this.post] = withEditedPost([this.post], id, edit);
      this.cdr.markForCheck();
    });
    this.postInteractionService.changed.pipe(takeUntilDestroyed()).subscribe(() => {
      if (this.post) this.loadReplies(this.post.id.toString());
    });
    this.postService.deleted.pipe(takeUntilDestroyed()).subscribe(id => this.onPostDeleted(id));
  }

  isLoading = true;
  private userMap = new Map<string, User>();
  private repliesLoadedFor?: string;
  readonly maxAutoExpanded = 3;

  ngOnInit() {
    if (this.embeddedPostId) {
      this.loadPost(this.embeddedPostId);
      return;
    }
    this.route.paramMap.subscribe((params) => {
      const id = params.get('id');
      if (id) this.loadPost(id);
    });
  }

  private loadPost(id: string) {
    this.isLoading = true;
    this.repostService.load().subscribe();

    this.userService.getAll().subscribe({
      next: (users) => {
        const userMap = new Map<string, User>();
        users.forEach(u => userMap.set(u.id!, u));
        this.userMap = userMap;

        this.postService.getById(id).subscribe({
          next: (p) => {
            const u = userMap.get(p['authorId']) || {} as User;
            let images = [];
            try { if (p['images']) images = JSON.parse(p['images']).map((img: string) => ({ url: img })); } catch (e) {}
            
            this.post = {
              id: p.id || '',
              author: {
                id: u.id || '',
                name: u['fullName'] || u['username'] || 'Unknown',
                username: u['username'] || 'unknown',
                avatar: u['avatar'] || 'https://api.dicebear.com/7.x/avataaars/svg?seed=' + u['username'],
                verified: false
              },
              type: 'general',
              typeLabel: p['postType'] === 'general' ? 'Tin tức' : 'Thông báo',
              time: relativeTime(p['createdAt']),
              content: p['content'] || '',
              images: images,
              likes: p['likesCount'] || 0,
              comments: p['commentsCount'] || 0,
              reposts: p['repostsCount'] || 0,
              shares: p['sharesCount'] || 0,
              isLiked: false,
              visibility: p['visibility'],
              location: p['pitchName'] || p['location'] || undefined
            };

            // Fetch isLiked status from database
            this.postService.isLiked(id).subscribe({
              next: (res) => {
                if (this.post) {
                  // Spread to new reference so PostCard's ngOnChanges triggers
                  this.post = { ...this.post, isLiked: res.isLiked };
                  this.cdr.detectChanges();
                }
              },
              error: () => { /* ignore */ }
            });

            if (p['quotedPostId']) this.loadQuotedPost(id, p['quotedPostId']);
            this.loadReplies(id);

            this.postLoaded.emit(this.post);
            if (!this.embeddedPostId) window.scrollTo({ top: 0, behavior: 'smooth' });
          },
          error: () => {
            this.isLoading = false;
            this.postLoaded.emit(null);
            this.cdr.detectChanges();
          }
        });
      },
      error: () => {
        this.isLoading = false;
        this.postLoaded.emit(null);
        this.cdr.detectChanges();
      }
    });
  }

  private onPostDeleted(id: string) {
    if (this.post?.id === id) {
      // Khi nhúng trong trình xem ảnh thì trình xem tự đóng
      if (!this.embeddedPostId) this.router.navigate(['/feed'], { replaceUrl: true });
    } else if (this.post?.quotedPost?.id === id) {
      this.post = { ...this.post, quotedPost: null };
      this.cdr.markForCheck();
    }
  }

  private loadQuotedPost(postId: string, quotedId: string) {
    this.postService.getById(quotedId).pipe(
      map(q => toFeedPost(q, this.userMap.get(q['authorId']))),
      catchError((err: HttpErrorResponse) => err.status === 404 ? of(null) : EMPTY),
    ).subscribe(quotedPost => {
      if (this.post?.id !== postId) return; // đã chuyển sang bài khác
      this.post = { ...this.post, quotedPost };
      this.cdr.detectChanges();
    });
  }

  // ── Load replies ───────────────────────────────────────────
  loadReplies(postId: string) {
    this.postInteractionService.getAll().subscribe({
      next: (interactions) => {
        if (this.post?.id?.toString() !== postId) return; // đã chuyển sang bài khác

        const tree = buildCommentTree(interactions, postId);
        this.replies = tree.map(node => this.toReply(node, postId));
        if (this.repliesLoadedFor !== postId) {
          // Lần đầu mở bài: mở sẵn mọi nhánh, trừ nhánh có nhiều câu trả lời
          this.repliesLoadedFor = postId;
          this.expandedReplies = new Set();
          this.expandSmallBranches(this.replies);
        }
        const total = tree.reduce((sum, node) => sum + countComments(node), 0);
        this.post = { ...this.post, comments: total } as Post;
        this.isLoading = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.isLoading = false;
        this.cdr.detectChanges();
      }
    });
  }

  onReplyCommented(replyId: string) {
    this.expandedReplies.add(replyId);
    this.loadReplies(this.post!.id.toString());
  }

  private expandSmallBranches(replies: Reply[]) {
    for (const reply of replies) {
      const children = reply.replies ?? [];
      if (children.length > 0 && children.length <= this.maxAutoExpanded) {
        this.expandedReplies.add(reply.id.toString());
      }
      this.expandSmallBranches(children);
    }
  }

  private toReply(node: CommentNode, replyTo: string): Reply & { replyingTo?: string; replyingToId?: string; isPostAuthor: boolean } {
    const r = node.comment;
    const u = this.userMap.get(r['userId']) || {} as User;
    return {
      id: r.id || '',
      author: {
        id: u.id || '',
        name: u['fullName'] || u['username'] || 'Unknown',
        username: u['username'] || 'unknown',
        avatar: u['avatar'] || 'https://api.dicebear.com/7.x/avataaars/svg?seed=' + u['username'],
        verified: false
      },
      type: 'general',
      typeLabel: 'Bình luận',
      time: relativeTime(r['createdAt']),
      isPostAuthor: !!u.id && u.id === this.post?.author.id,
      content: r['content'] || '',
      likes: 0,
      comments: node.replyCount,
      reposts: 0,
      shares: 0,
      replyTo,
      replyingToId: node.replyingTo?.['userId'],
      isDeleted: !!r['isDeleted'],
      replyingTo: node.replyingTo && (node.replyingTo['isDeleted'] ? 'bình luận đã xóa' : this.userMap.get(node.replyingTo['userId'])?.['username'] || 'Unknown'),
      replies: node.children.map(child => this.toReply(child, r.id!))
    };
  }

  // ── Navigation ─────────────────────────────────────────────
  goBack() {
    if (this.parentPostId) {
      this.router.navigate(['/post', this.parentPostId]);
    } else if (history.state?.openedInApp) {
      this.location.back(); // về đúng trang, đúng tab vừa mở bài
    } else {
      this.router.navigate(['/feed']);
    }
  }

  // ── Filter ─────────────────────────────────────────────────
  toggleFilterDropdown() {
    this.showFilterDropdown = !this.showFilterDropdown;
  }

  selectFilter(filter: string) {
    this.activeFilter = filter;
    this.showFilterDropdown = false;
  }

  // ── Activity Modal ─────────────────────────────────────────
  openActivityModal() {
    this.showActivityModal = true;
  }

  toggleModalSortDropdown() {
    this.showModalSortDropdown = !this.showModalSortDropdown;
  }

  selectModalSort(sort: string) {
    this.activeModalSort = sort;
    this.showModalSortDropdown = false;
  }

  // ── Submit Reply ───────────────────────────────────────────
  submitReply() {
    if (!this.replyText.trim() || this.isSubmittingReply || !this.post?.id) return;
    if (!this.authService.requireLogin()) return;

    this.isSubmittingReply = true;

    this.postService.commentPost(this.post.id.toString(), {
      content: this.replyText.trim()
    }).subscribe({
      next: () => {
        this.replyText = '';
        this.isSubmittingReply = false;
        this.loadReplies(this.post!.id.toString());

        this.messageService.add({
          severity: 'success',
          summary: 'Đã đăng!',
          detail: 'Bình luận của bạn đã được đăng.',
          life: 2500,
        });
        this.cdr.detectChanges();
      },
      error: () => {
        this.isSubmittingReply = false;
        this.messageService.add({
          severity: 'error',
          summary: 'Lỗi',
          detail: 'Không thể đăng bình luận.',
          life: 2000,
        });
        this.cdr.detectChanges();
      }
    });
  }

  // ── Nested Replies ─────────────────────────────────────────
  toggleNestedReplies(replyId: string) {
    if (this.expandedReplies.has(replyId)) {
      this.expandedReplies.delete(replyId);
    } else {
      this.expandedReplies.add(replyId);
    }
  }

  isReplyExpanded(replyId: string): boolean {
    return this.expandedReplies.has(replyId);
  }

  get currentUserAvatar(): string {
    return avatarFor(this.authService.currentUserValue?.name);
  }

  get canSubmitReply(): boolean {
    return this.replyText.trim().length > 0 && !this.isSubmittingReply;
  }
}

