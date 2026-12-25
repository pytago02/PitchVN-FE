import { Injectable, inject } from '@angular/core';
import { Location } from '@angular/common';
import { Router } from '@angular/router';
import { Subject } from 'rxjs';

/**
 * Mở trình xem ảnh của bài viết. Trạng thái nằm trên URL (?media=<id bài>&img=<thứ tự>) nên nút Back
 * đóng trình xem, còn trang bên dưới giữ nguyên vị trí cuộn.
 */
@Injectable({ providedIn: 'root' })
export class MediaViewerService {
  private router = inject(Router);
  private location = inject(Location);
  private openedInApp = false;

  /** Bài vừa bấm mở, để hiện ảnh ngay trong lúc tải chi tiết. */
  post?: { id: string | number; images?: { url: string }[] };
  /** Phát id bài viết sau khi trình xem đóng. */
  readonly closed = new Subject<string>();

  open(post: NonNullable<MediaViewerService['post']>, index: number) {
    this.post = post;
    this.openedInApp = true;
    this.router.navigate([], { queryParams: { media: post.id, img: index + 1 }, queryParamsHandling: 'merge' });
  }

  showImage(index: number) {
    this.router.navigate([], { queryParams: { img: index + 1 }, queryParamsHandling: 'merge', replaceUrl: true });
  }

  close() {
    if (this.openedInApp) {
      this.openedInApp = false;
      this.location.back();
    } else {
      // Mở thẳng từ đường dẫn: không có trang trước để quay lại
      this.router.navigate([], { queryParams: { media: null, img: null }, queryParamsHandling: 'merge', replaceUrl: true });
    }
  }
}
