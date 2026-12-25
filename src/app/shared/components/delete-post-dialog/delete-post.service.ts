import { Injectable, signal } from '@angular/core';

export interface DeleteTarget {
  id: string;
  isComment: boolean;
  hasReplies: boolean;
}

/** Mở hộp thoại xác nhận xoá bài viết hoặc bình luận từ bất kỳ trang nào. */
@Injectable({ providedIn: 'root' })
export class DeletePostService {
  /** Mục đang chờ xác nhận xoá. */
  readonly target = signal<DeleteTarget | undefined>(undefined);
}
