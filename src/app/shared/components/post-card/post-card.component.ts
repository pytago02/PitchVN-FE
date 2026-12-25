import { ChangeDetectorRef, Component, DestroyRef, EventEmitter, Input, OnInit, OnChanges, Output, SimpleChanges, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize, forkJoin, take } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { SkeletonModule } from 'primeng/skeleton';

// PrimeNG
import { DialogModule } from 'primeng/dialog';
import { Popover, PopoverModule } from 'primeng/popover';
import { Menu, MenuModule } from 'primeng/menu';
import { MessageService, SharedModule } from 'primeng/api';

import { Post } from '../../../features/feed/mock-feed-data';
import { RepostTag } from '../../utils/feed-entries';
import { avatarFor, userLink } from '../../utils/post-display';
import { PostVisibility, visibilityLabel } from '../../utils/post-visibility';
import { VisibilityIconComponent } from '../visibility-icon/visibility-icon.component';
import { VisibilityOptionsComponent } from '../visibility-options/visibility-options.component';
import { ComposeService } from '../compose-dialog/compose.service';
import { DeletePostService } from '../delete-post-dialog/delete-post.service';
import { QuotedPostComponent } from '../quoted-post/quoted-post.component';
import { MediaViewerService } from '../media-viewer/media-viewer.service';
import { PostService } from '../../../services/post/post.service';
import { AuthService } from '../../../services/auth/auth.service';
import { RepostService } from '../../../services/repost/repost.service';

@Component({
  selector: 'app-post-card',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    DialogModule,
    PopoverModule,
    MenuModule,
    SharedModule,
    SkeletonModule,
    QuotedPostComponent,
    VisibilityIconComponent,
    VisibilityOptionsComponent,
  ],
  templateUrl: './post-card.component.html',
  styleUrls: ['./post-card.component.css'],
})
export class PostCardComponent implements OnInit, OnChanges {
  readonly userLink = userLink;
  readonly visibilityLabel = visibilityLabel;
  readonly guestAvatar = avatarFor();

  @Input() post: any;
  @Input() isDetail: boolean = false;
  @Input() isLoading: boolean = false;
  /** Trong trình xem ảnh: ảnh đã hiện bên cạnh nên không lặp lại trong bài. */
  @Input() hideMedia = false;
  /** Đặt khi thẻ này là một bình luận: id bài viết gốc và id bình luận được trả lời. */
  @Input() parentPostId?: string;
  @Input() replyToId?: string;
  /** Bình luận: chủ bài viết gốc, người được xoá mọi bình luận trong bài. */
  @Input() postAuthorId?: string;
  /** Bình luận: kẻ đường nối xuống câu trả lời ngay bên dưới. */
  @Input() connectNext = false;
  /** Đặt khi thẻ này là bài đăng lại: ai đã đăng lại và lúc nào. */
  @Input() repost?: RepostTag;
  /** Phát phần dữ liệu vừa đổi, vì một bài có thể hiện ở nhiều thẻ (bài gốc và bài đăng lại). */
  @Output() postChange = new EventEmitter<Partial<Post>>();
  /** Phát ra sau khi bình luận đã được lưu. */
  @Output() commented = new EventEmitter<void>();

  // ViewChild for overlay panels
  @ViewChild('repostPanel') repostPanel!: Popover;
  @ViewChild('sharePanel') sharePanel!: Popover;
  @ViewChild('visibilityPanel') visibilityPanel!: Popover;
  @ViewChild('menu') menu!: Menu;

  // Current user
  get currentUserAvatar(): string {
    return avatarFor(this.authService.currentUserValue?.name);
  }

  // Local reactive state (copy of post data)
  isLiked = false;
  likeCount = 0;
  commentCount = 0;
  shareCount = 0;

  get isReposted(): boolean {
    return !!this.post?.id && this.repostService.isReposted(this.post.id.toString());
  }

  get repostCount(): number {
    return (this.post?.id && this.repostService.count(this.post.id.toString())) ?? this.post?.reposts ?? 0;
  }

  get isOwnRepost(): boolean {
    return !!this.repost && this.repost.userId === this.authService.currentUserValue?.id;
  }

  // Like animation state
  likeAnimating = false;

  // Reply Dialog
  showReplyDialog = false;
  replyText = '';
  isSubmittingReply = false;

  // More Menu items (PrimeNG)
  moreMenuItems: any[] = [];

  constructor(
    private router: Router,
    private messageService: MessageService,
    private postService: PostService,
    private authService: AuthService,
    private repostService: RepostService,
    private compose: ComposeService,
    private deletePost: DeletePostService,
    private mediaViewer: MediaViewerService,
    private cdr: ChangeDetectorRef,
    private destroyRef: DestroyRef
  ) { }

  ngOnInit() {
    this.syncPostState();
    this.buildMoreMenu();
  }

  ngOnChanges(changes: SimpleChanges) {
    if (changes['post'] && !changes['post'].firstChange) {
      this.syncPostState();
      this.buildMoreMenu();
    }
  }

  private syncPostState() {
    this.isLiked = this.post?.isLiked ?? false;
    this.likeCount = this.post?.likes ?? 0;
    this.commentCount = this.post?.comments ?? 0;
    this.shareCount = this.post?.shares ?? 0;
  }

  private updatePost(patch: Partial<Post>) {
    Object.assign(this.post, patch);
    this.postChange.emit(patch);
  }

  goToDetail() {
    if (!this.isDetail && !this.parentPostId && this.post?.id) {
      this.router.navigate(['/post', this.post.id], { state: { openedInApp: true } }).then(() => {
        window.scrollTo(0, 0);
      });
    }
  }

  // ── Like ──────────────────────────────────────────────────
  toggleLike(event: Event) {
    event.stopPropagation();
    if (!this.post?.id || !this.authService.requireLogin()) return;

    this.likeAnimating = true;
    setTimeout(() => (this.likeAnimating = false), 400);

    const originalLiked = this.isLiked;
    const originalCount = this.likeCount;

    if (this.isLiked) {
      this.isLiked = false;
      this.likeCount = Math.max(0, this.likeCount - 1);
      this.postService.unlikePost(this.post.id.toString()).subscribe({
        next: () => this.updatePost({ isLiked: this.isLiked, likes: this.likeCount }),
        error: () => {
          this.isLiked = originalLiked;
          this.likeCount = originalCount;
          this.messageService.add({ severity: 'error', summary: 'Lỗi', detail: 'Không thể bỏ thích. Vui lòng thử lại.', life: 2000 });
        }
      });
    } else {
      this.isLiked = true;
      this.likeCount++;
      this.postService.likePost(this.post.id.toString()).subscribe({
        next: () => this.updatePost({ isLiked: this.isLiked, likes: this.likeCount }),
        error: () => {
          this.isLiked = originalLiked;
          this.likeCount = originalCount;
          this.messageService.add({ severity: 'error', summary: 'Lỗi', detail: 'Không thể thích. Vui lòng thử lại.', life: 2000 });
        }
      });
    }
  }

  // ── Ảnh ───────────────────────────────────────────────────
  openMedia(event: Event, index: number) {
    event.stopPropagation();
    this.mediaViewer.open(this.post, index);
    this.mediaViewer.closed.pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe(() => this.refreshAfterViewer());
  }

  /** Lượt thích, bình luận có thể đã đổi trong trình xem ảnh. */
  private refreshAfterViewer() {
    const id = this.post.id.toString();
    forkJoin([this.postService.getById(id), this.postService.isLiked(id)])
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ([p, { isLiked }]) => {
          this.updatePost({
            isLiked,
            likes: p['likesCount'] || 0,
            comments: p['commentsCount'] || 0,
            reposts: p['repostsCount'] || 0,
            shares: p['sharesCount'] || 0,
          });
          this.syncPostState();
          this.cdr.markForCheck();
          this.commented.emit();
        },
        error: () => { /* giữ số liệu đang hiển thị */ }
      });
  }

  // ── Reply ─────────────────────────────────────────────────
  openReplyDialog(event: Event) {
    event.stopPropagation();
    // Ngoài bảng tin: mở chi tiết bài viết để xem và viết bình luận
    if (!this.isDetail && !this.parentPostId) {
      this.goToDetail();
      return;
    }
    if (!this.authService.requireLogin()) return;
    this.replyText = '';
    this.showReplyDialog = true;
  }

  closeReplyDialog() {
    this.showReplyDialog = false;
    this.replyText = '';
  }

  submitReply() {
    if (!this.replyText.trim() || !this.post?.id || this.isSubmittingReply) return;
    this.isSubmittingReply = true;

    this.postService.commentPost(this.parentPostId ?? this.post.id.toString(), {
      content: this.replyText.trim(),
      replyToId: this.replyToId
    }).subscribe({
      next: () => {
        this.isSubmittingReply = false;
        this.commentCount++;
        this.closeReplyDialog();
        this.commented.emit();
        this.messageService.add({
          severity: 'success',
          summary: 'Đã đăng',
          detail: 'Bình luận của bạn đã được đăng!',
          life: 2500,
        });
      },
      error: () => {
        this.isSubmittingReply = false;
        this.messageService.add({ severity: 'error', summary: 'Lỗi', detail: 'Không thể gửi bình luận.', life: 2000 });
      }
    });
  }

  // ── Repost ────────────────────────────────────────────────
  toggleRepostPanel(event: Event) {
    event.stopPropagation();
    this.repostPanel.toggle(event);
  }

  /** Trả focus về nút đã mở menu; nếu không, thông báo hiện ra sẽ giành focus và làm trang nhảy. */
  private closePanel(panel: Popover) {
    panel.target?.focus({ preventScroll: true });
    panel.hide();
  }

  doRepost(event: Event) {
    event.stopPropagation();
    this.closePanel(this.repostPanel);
    if (!this.post?.id || !this.authService.requireLogin()) return;

    const id = this.post.id.toString();
    if (this.repostService.isPending(id)) return;

    const reposted = !this.isReposted;
    this.repostService.setReposted(id, reposted).subscribe({
      next: () => this.messageService.add(reposted
        ? { severity: 'success', summary: 'Đã đăng lại', detail: 'Bài viết đã được đăng lại!', life: 2000 }
        : { severity: 'info', summary: 'Đã bỏ đăng lại', detail: 'Đã xóa bài đăng lại.', life: 2000 }),
      error: () => this.messageService.add({
        severity: 'error',
        summary: 'Lỗi',
        detail: reposted ? 'Không thể đăng lại.' : 'Không thể bỏ đăng lại.',
        life: 2000,
      }),
    });
  }

  doQuotePost(event: Event) {
    event.stopPropagation();
    this.closePanel(this.repostPanel);
    if (this.post?.id) this.compose.open(this.post);
  }

  // ── Chế độ hiển thị ───────────────────────────────────────
  isSavingVisibility = false;

  changeVisibility(visibility: PostVisibility) {
    this.closePanel(this.visibilityPanel);
    if (this.isSavingVisibility || visibility === this.post.visibility) return;

    this.isSavingVisibility = true;
    this.postService.update(this.post.id.toString(), { visibility }).pipe(
      finalize(() => {
        this.isSavingVisibility = false;
        this.cdr.markForCheck();
      }),
    ).subscribe({
      next: () => this.messageService.add({
        severity: 'success',
        summary: 'Đã đổi chế độ hiển thị',
        detail: visibilityLabel(visibility),
        life: 2000,
      }),
      error: () => this.messageService.add({ severity: 'error', summary: 'Lỗi', detail: 'Không thể đổi chế độ hiển thị.', life: 2000 }),
    });
  }

  // ── Share ─────────────────────────────────────────────────
  toggleSharePanel(event: Event) {
    event.stopPropagation();
    this.sharePanel.toggle(event);
  }

  copyLink(event: Event) {
    event.stopPropagation();
    this.closePanel(this.sharePanel);
    const link = `https://pitchvn.com/post/${this.post?.id}`;
    navigator.clipboard
      .writeText(link)
      .then(() => {
        this.trackShare();
        this.messageService.add({
          severity: 'success',
          summary: 'Đã sao chép',
          detail: 'Đường dẫn đã được sao chép!',
          life: 2000,
        });
      })
      .catch(() => {
        this.messageService.add({
          severity: 'info',
          summary: 'Đường dẫn',
          detail: link,
          life: 3000,
        });
      });
  }

  shareToFacebook(event: Event) {
    event.stopPropagation();
    this.closePanel(this.sharePanel);
    this.trackShare();
    this.messageService.add({
      severity: 'info',
      summary: 'Chia sẻ Facebook',
      detail: 'Đang mở Facebook để chia sẻ...',
      life: 2000,
    });
  }

  shareToInstagram(event: Event) {
    event.stopPropagation();
    this.closePanel(this.sharePanel);
    this.trackShare();
    this.messageService.add({
      severity: 'info',
      summary: 'Chia sẻ Instagram',
      detail: 'Tính năng chia sẻ Instagram sẽ sớm ra mắt!',
      life: 2000,
    });
  }
  
  private trackShare() {
    if (this.post?.id) {
      this.shareCount++;
      this.postService.sharePost(this.post.id.toString()).subscribe({
        error: () => this.shareCount = Math.max(0, this.shareCount - 1)
      });
    }
  }

  // ── More Menu ─────────────────────────────────────────────
  /** Người viết và admin được sửa, xoá bài viết hoặc bình luận. Backend cũng kiểm tra lại. */
  get canEdit(): boolean {
    const user = this.authService.currentUserValue;
    return !!user && !!this.post && (user.role === 'admin' || user.id === this.post.author?.id);
  }

  private get canDelete(): boolean {
    const userId = this.authService.currentUserValue?.id;
    return this.canEdit || (!!userId && userId === this.postAuthorId);
  }

  /** Trả focus về nút ⋯ trước khi mở hộp thoại, vì mục vừa bấm trong menu sẽ biến mất. */
  private focusMenuButton() {
    this.menu.target?.focus({ preventScroll: true });
  }

  private buildMoreMenu() {
    this.moreMenuItems = [
      ...(this.canEdit ? [{
        label: 'Chỉnh sửa',
        icon: 'pi pi-pencil',
        command: () => {
          this.focusMenuButton();
          this.compose.edit(this.post, !!this.parentPostId);
        },
      }] : []),
      {
        label: 'Lưu',
        icon: 'pi pi-bookmark',
        command: () => this.savePost(),
      },
      {
        label: 'Không quan tâm',
        icon: 'pi pi-eye-slash',
        command: () => this.notInterested(),
      },
      {
        label: 'Tắt thông báo',
        icon: 'pi pi-bell-slash',
        command: () => this.mutePost(),
      },
      {
        label: 'Sao chép liên kết',
        icon: 'pi pi-link',
        command: () => this.copyPostLink(),
      },
      { separator: true },
      {
        label: 'Báo cáo',
        icon: 'pi pi-flag',
        styleClass: 'menu-item-danger',
        command: () => this.reportPost(),
      },
      ...(this.canDelete ? [{
        label: 'Xóa',
        icon: 'pi pi-trash',
        styleClass: 'menu-item-danger',
        command: () => {
          this.focusMenuButton();
          this.deletePost.target.set({
            id: this.post.id.toString(),
            isComment: !!this.parentPostId,
            hasReplies: this.commentCount > 0,
          });
        },
      }] : []),
    ];
  }

  private mutePost() {
    this.messageService.add({
      severity: 'info',
      summary: 'Đã tắt thông báo',
      detail: 'Bạn sẽ không nhận thông báo về bài viết này nữa.',
      life: 2000,
    });
  }

  private savePost() {
    this.messageService.add({
      severity: 'success',
      summary: 'Đã lưu',
      detail: 'Bài viết đã được lưu vào danh sách của bạn.',
      life: 2000,
    });
  }

  private copyPostLink() {
    const link = `https://pitchvn.com/post/${this.post?.id}`;
    navigator.clipboard.writeText(link).catch(() => { });
    this.messageService.add({
      severity: 'success',
      summary: 'Đã sao chép',
      detail: 'Đường dẫn đã được sao chép!',
      life: 2000,
    });
  }

  private notInterested() {
    this.messageService.add({
      severity: 'info',
      summary: 'Đã ghi nhận',
      detail: 'Bạn sẽ thấy ít bài viết dạng này hơn.',
      life: 2000,
    });
  }

  private reportPost() {
    this.messageService.add({
      severity: 'warn',
      summary: 'Báo cáo',
      detail: 'Cảm ơn bạn! Chúng tôi sẽ xem xét bài viết này.',
      life: 2500,
    });
  }

  // ── Helpers ───────────────────────────────────────────────
  formatCount(count: number): string {
    if (count >= 1000) return (count / 1000).toFixed(1).replace('.0', '') + 'k';
    return count > 0 ? count.toString() : '';
  }

  get hasMultipleImages(): boolean {
    return (this.post?.images?.length ?? 0) > 1;
  }

  get singleImage(): any {
    return this.post?.images?.[0] ?? null;
  }

  get multiImages(): any[] {
    return this.post?.images ?? [];
  }

  stopPropagation(event: Event) {
    event.stopPropagation();
  }
}
