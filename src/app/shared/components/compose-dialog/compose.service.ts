import { Injectable, inject, signal } from '@angular/core';
import { Subject } from 'rxjs';
import { Post } from '../../../features/feed/mock-feed-data';
import { PostVisibility } from '../../utils/post-visibility';
import { AuthService } from '../../../services/auth/auth.service';

/** Mở hộp thoại viết bài, sửa bài hoặc sửa bình luận từ bất kỳ trang nào. */
@Injectable({ providedIn: 'root' })
export class ComposeService {
  private authService = inject(AuthService);
  private opener: HTMLElement | null = null;

  readonly visible = signal(false);
  /** Bài đang được trích dẫn; undefined khi viết bài thường. */
  readonly quoted = signal<Post | undefined>(undefined);
  /** Bài hoặc bình luận đang được sửa; undefined khi viết bài mới. */
  readonly editing = signal<Post | undefined>(undefined);
  readonly isComment = signal(false);
  readonly text = signal('');
  readonly visibility = signal<PostVisibility>('public');
  /** Phát bài vừa đăng để các danh sách đang mở thêm vào. */
  readonly posted = new Subject<Post>();

  open(quoted?: Post) {
    this.show('', quoted);
  }

  edit(post: Post, isComment = false) {
    this.show(post.content, post.quotedPost ?? undefined, post, isComment);
  }

  private show(text: string, quoted?: Post, editing?: Post, isComment = false) {
    if (!this.authService.requireLogin()) return;
    this.opener = document.activeElement as HTMLElement | null;
    this.text.set(text);
    this.visibility.set(editing?.visibility ?? 'public');
    this.quoted.set(quoted);
    this.editing.set(editing);
    this.isComment.set(isComment);
    this.visible.set(true);
  }

  close() {
    this.visible.set(false);
    // Nếu không trả focus, thông báo hiện ra sau đó sẽ giành focus và làm trang nhảy
    this.opener?.focus({ preventScroll: true });
  }
}
