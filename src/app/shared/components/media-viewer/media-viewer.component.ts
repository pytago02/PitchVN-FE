import { Component, DestroyRef, ElementRef, computed, effect, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { PostService } from '../../../services/post/post.service';
import { PostDetailComponent } from '../../../features/post-detail/post-detail.component';
import { MediaViewerService } from './media-viewer.service';

/** Xem ảnh kiểu Threads: ảnh trên nền đen bên trái, bài viết và bình luận bên phải. */
@Component({
  selector: 'app-media-viewer',
  standalone: true,
  imports: [PostDetailComponent],
  templateUrl: './media-viewer.component.html',
  styleUrls: ['./media-viewer.component.css'],
  host: { '(document:keydown)': 'onKeydown($event)' },
})
export class MediaViewerComponent {
  private service = inject(MediaViewerService);
  private closeBtn = viewChild<ElementRef<HTMLButtonElement>>('closeBtn');

  postId = signal<string | null>(null);
  private images = signal<{ url: string }[]>([]);
  private requestedIndex = signal(0);

  index = computed(() => Math.max(0, Math.min(this.requestedIndex(), this.images().length - 1)));
  total = computed(() => this.images().length);
  imageUrl = computed(() => this.images()[this.index()]?.url);

  panelOpen = signal(true);
  /** Bài không tải được (ví dụ bài mẫu ở trang cá nhân): chỉ xem ảnh. */
  panelAvailable = signal(true);

  constructor() {
    inject(ActivatedRoute).queryParamMap.pipe(takeUntilDestroyed()).subscribe(params => {
      this.requestedIndex.set((Number(params.get('img')) || 1) - 1);
      this.setPost(params.get('media'));
    });

    const router = inject(Router);
    inject(PostService).deleted.pipe(takeUntilDestroyed()).subscribe(id => {
      // Trang chi tiết của chính bài này tự chuyển về bảng tin, trình xem đóng theo
      if (id === this.postId() && !router.url.startsWith(`/post/${id}`)) this.close();
    });

    effect(() => this.closeBtn()?.nativeElement.focus({ preventScroll: true }));
    inject(DestroyRef).onDestroy(() => (document.body.style.overflow = ''));
  }

  private setPost(id: string | null) {
    const previous = this.postId();
    if (id === previous) return;

    const known = this.service.post;
    this.images.set(known?.id.toString() === id ? known?.images ?? [] : []);
    this.panelOpen.set(true);
    this.panelAvailable.set(true);
    this.postId.set(id);
    document.body.style.overflow = id ? 'hidden' : '';
    if (previous) this.service.closed.next(previous);
  }

  onPostLoaded(post: { images?: { url: string }[] } | null) {
    if (post) this.images.set(post.images ?? []);
    else this.panelAvailable.set(false);
  }

  step(delta: number) {
    const next = this.index() + delta;
    if (next >= 0 && next < this.total()) this.service.showImage(next);
  }

  close() {
    this.service.close();
  }

  onKeydown(event: KeyboardEvent) {
    // Bỏ qua khi đang gõ hoặc có hộp thoại, menu mở phía trên
    const target = event.target as HTMLElement;
    if (!this.postId() || target.closest?.('input, textarea') || document.querySelector('.p-dialog, .p-popover, .p-menu-overlay')) return;
    if (event.key === 'Escape') this.close();
    else if (event.key === 'ArrowLeft') this.step(-1);
    else if (event.key === 'ArrowRight') this.step(1);
  }
}
