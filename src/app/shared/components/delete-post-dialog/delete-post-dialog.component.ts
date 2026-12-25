import { Component, computed, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { MessageService, SharedModule } from 'primeng/api';
import { DialogModule } from 'primeng/dialog';

import { PostService } from '../../../services/post/post.service';
import { PostInteractionService } from '../../../services/postinteraction/postinteraction.service';
import { DeletePostService } from './delete-post.service';

/** Hộp thoại xác nhận xoá bài viết hoặc bình luận; đặt một lần trong player-layout. */
@Component({
  selector: 'app-delete-post-dialog',
  standalone: true,
  imports: [DialogModule, SharedModule],
  templateUrl: './delete-post-dialog.component.html',
  styleUrls: ['./delete-post-dialog.component.css'],
})
export class DeletePostDialogComponent {
  readonly service = inject(DeletePostService);
  private postService = inject(PostService);
  private commentService = inject(PostInteractionService);
  private messageService = inject(MessageService);

  isDeleting = signal(false);
  noun = computed(() => this.service.target()?.isComment ? 'bình luận' : 'bài viết');
  warning = computed(() => {
    const target = this.service.target();
    if (!target?.isComment) return 'Bài viết cùng các bình luận và lượt đăng lại sẽ bị xóa vĩnh viễn.';
    return 'Bình luận sẽ bị xóa vĩnh viễn.' + (target.hasReplies ? ' Các câu trả lời vẫn được giữ lại.' : '');
  });

  close() {
    this.service.target.set(undefined);
  }

  confirm() {
    const target = this.service.target();
    if (!target || this.isDeleting()) return;
    const { id, isComment } = target;
    this.isDeleting.set(true);

    (isComment ? this.commentService : this.postService).delete(id).subscribe({
      next: () => this.onDeleted(),
      error: (err: HttpErrorResponse) => {
        if (err.status === 404) {
          // Đã bị xoá ở nơi khác: chỉ cần bỏ khỏi màn hình
          if (isComment) this.commentService.changed.next();
          else this.postService.deleted.next(id);
          this.onDeleted();
          return;
        }
        const noun = this.noun();
        this.finish();
        this.messageService.add({
          severity: 'error',
          summary: 'Lỗi',
          detail: err.status === 403 ? `Bạn không có quyền xóa ${noun} này.` : `Không thể xóa ${noun}.`,
          life: 2500,
        });
      },
    });
  }

  private onDeleted() {
    const detail = this.service.target()?.isComment ? 'Bình luận đã được xóa.' : 'Bài viết đã được xóa.';
    this.finish();
    this.messageService.add({ severity: 'success', summary: 'Đã xóa', detail, life: 2500 });
  }

  private finish() {
    this.isDeleting.set(false);
    this.close();
  }
}
