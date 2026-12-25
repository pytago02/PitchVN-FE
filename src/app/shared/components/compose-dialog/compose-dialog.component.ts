import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Observable } from 'rxjs';
import { MessageService, SharedModule } from 'primeng/api';
import { DialogModule } from 'primeng/dialog';

import { AuthService } from '../../../services/auth/auth.service';
import { PostService } from '../../../services/post/post.service';
import { PostInteractionService } from '../../../services/postinteraction/postinteraction.service';
import { avatarFor } from '../../utils/post-display';
import { toFeedPost } from '../../utils/post-mapper';
import { PostVisibility, visibilityLabel } from '../../utils/post-visibility';
import { QuotedPostComponent } from '../quoted-post/quoted-post.component';
import { VisibilityIconComponent } from '../visibility-icon/visibility-icon.component';
import { VisibilityOptionsComponent } from '../visibility-options/visibility-options.component';
import { ComposeService } from './compose.service';

/** Hộp thoại viết bài mới, trích dẫn bài khác, sửa bài hoặc sửa bình luận; đặt một lần trong player-layout. */
@Component({
  selector: 'app-compose-dialog',
  standalone: true,
  imports: [FormsModule, DialogModule, SharedModule, QuotedPostComponent, VisibilityIconComponent, VisibilityOptionsComponent],
  templateUrl: './compose-dialog.component.html',
  styleUrls: ['./compose-dialog.component.css'],
})
export class ComposeDialogComponent {
  readonly compose = inject(ComposeService);
  private postService = inject(PostService);
  private commentService = inject(PostInteractionService);
  private messageService = inject(MessageService);
  private user = toSignal(inject(AuthService).currentUser$);

  readonly charLimit = 500;
  readonly visibilityLabel = visibilityLabel;

  text = this.compose.text;
  visibility = this.compose.visibility;
  showVisibilityMenu = signal(false);
  isPosting = signal(false);

  private noun = computed(() => this.compose.isComment() ? 'bình luận' : 'bài viết');
  title = computed(() => {
    if (this.compose.editing()) return `Chỉnh sửa ${this.noun()}`;
    return this.compose.quoted() ? 'Trích dẫn bài viết' : 'Bài viết mới';
  });
  /** Tác giả hiện trong hộp thoại; khi admin sửa bài của người khác thì vẫn là chủ bài. */
  author = computed(() => {
    const author = this.compose.editing()?.author;
    if (author) return { name: author.name, avatar: author.avatar };
    const name = this.user()?.name;
    return { name: name ?? 'Khách', avatar: avatarFor(name) };
  });
  /** Bình luận không giới hạn độ dài. */
  isOverLimit = computed(() => !this.compose.isComment() && this.text().length > this.charLimit);
  canPost = computed(() => {
    const editing = this.compose.editing();
    const text = this.text().trim();
    // Bài trích dẫn (kể cả khi bài gốc đã bị xoá) và bài có ảnh được để trống nội dung
    const mayBeEmpty = !!this.compose.quoted() || editing?.quotedPost === null || !!editing?.images?.length;
    const changed = !editing || text !== editing.content.trim() || this.visibility() !== (editing.visibility ?? 'public');
    return (!!text || mayBeEmpty) && changed && !this.isOverLimit() && !this.isPosting();
  });

  selectVisibility(value: PostVisibility) {
    this.visibility.set(value);
    this.showVisibilityMenu.set(false);
  }

  close() {
    this.compose.close();
    this.text.set('');
    this.showVisibilityMenu.set(false);
  }

  submit() {
    if (!this.canPost()) return;
    this.isPosting.set(true);
    const editing = this.compose.editing();
    if (editing) this.saveEdit(editing.id.toString());
    else this.create();
  }

  private saveEdit(id: string) {
    const noun = this.noun();
    const Noun = noun[0].toUpperCase() + noun.slice(1);
    const text = this.text().trim();
    const request: Observable<unknown> = this.compose.isComment()
      ? this.commentService.updateContent(id, text)
      : this.postService.update(id, { content: text, visibility: this.visibility() });

    request.subscribe({
      next: () => {
        this.isPosting.set(false);
        this.close();
        this.messageService.add({ severity: 'success', summary: 'Đã lưu', detail: `${Noun} đã được cập nhật.`, life: 2500 });
      },
      error: err => {
        this.isPosting.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'Lỗi',
          detail: err.status === 404 ? `${Noun} không còn tồn tại.`
            : err.status === 403 ? `Bạn không có quyền sửa ${noun} này.` : `Không thể lưu ${noun}.`,
          life: 2500,
        });
      },
    });
  }

  private create() {
    const quotedPost = this.compose.quoted();

    // Backend tự lấy tác giả từ token đăng nhập
    this.postService.create({
      authorType: 'player',
      content: this.text().trim(),
      quotedPostId: quotedPost?.id,
      visibility: this.visibility(),
    }).subscribe({
      next: created => {
        const { id, name, role } = this.user()!;
        this.isPosting.set(false);
        this.close();
        this.compose.posted.next({ ...toFeedPost(created, { id, username: name, role }), quotedPost });
        this.messageService.add({ severity: 'success', summary: 'Đã đăng!', detail: 'Bài viết của bạn đã được đăng.', life: 2500 });
      },
      error: err => {
        this.isPosting.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'Lỗi',
          detail: err.status === 404 ? 'Bài viết được trích dẫn không còn tồn tại.' : 'Không thể đăng bài viết.',
          life: 2500,
        });
      },
    });
  }
}
