import { Component, inject, input } from '@angular/core';
import { Router, RouterLink } from '@angular/router';

import { Post } from '../../../features/feed/mock-feed-data';
import { userLink } from '../../utils/post-display';

/** Khung nhỏ hiện bài được trích dẫn, trong bài viết và trong hộp thoại viết bài. */
@Component({
  selector: 'app-quoted-post',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './quoted-post.component.html',
  styleUrls: ['./quoted-post.component.css'],
})
export class QuotedPostComponent {
  private router = inject(Router);
  readonly userLink = userLink;

  /** null: bài đã bị xoá hoặc người xem không có quyền xem. */
  post = input.required<Post | null>();
  /** false: chỉ xem trước, bấm không mở bài. */
  interactive = input(true);

  open(event: Event) {
    if (!this.interactive()) return;
    event.stopPropagation();
    const post = this.post();
    if (post) this.router.navigate(['/post', post.id]).then(() => window.scrollTo(0, 0));
  }
}
