import { Component, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable, catchError, forkJoin, of } from 'rxjs';

import { PostService } from '../../../services/post/post.service';
import { UserService } from '../../../services/user/user.service';
import { AuthorCardComponent } from '../author-card/author-card.component';
import { PlayerSuggestionsComponent } from '../../../shared/components/player-suggestions/player-suggestions.component';
import { userLink } from '../../../shared/utils/post-display';

interface TrendingPost {
  id: string;
  content: string;
  author: string;
  authorId: string;
  location: string;
  interactions: number;
}

/** Cột phải của bảng tin và trang chi tiết: tìm kiếm, bài nổi bật, cầu thủ nổi bật. */
@Component({
  selector: 'app-feed-aside',
  standalone: true,
  imports: [FormsModule, RouterLink, AuthorCardComponent, PlayerSuggestionsComponent],
  templateUrl: './feed-aside.component.html',
  styleUrls: ['./feed-aside.component.css'],
})
export class FeedAsideComponent {
  readonly userLink = userLink;
  private router = inject(Router);

  /** Trang chi tiết: hiện thẻ giới thiệu tác giả bài viết. */
  authorId = input<string>();

  keyword = '';
  trending = signal<TrendingPost[]>([]);

  constructor() {
    const postService = inject(PostService);
    postService.updated.pipe(takeUntilDestroyed()).subscribe(({ id, edit }) =>
      this.trending.update(posts => posts.map(p => (p.id === id ? { ...p, content: edit.content ?? p.content } : p)).filter(p => p.content)));
    postService.deleted.pipe(takeUntilDestroyed()).subscribe(id =>
      this.trending.update(posts => posts.filter(p => p.id !== id)));

    // Lỗi tải một nguồn chỉ làm ẩn mục tương ứng
    const orEmpty = (source: Observable<any>): Observable<any[]> => source.pipe(catchError(() => of([])));
    forkJoin([
      orEmpty(postService.getAll()),
      orEmpty(inject(UserService).getAll()),
    ]).subscribe(([posts, users]) => {
      const usernames = new Map(users.map((u: any) => [u.id, u.username as string]));

      this.trending.set(
        posts
          .map((p: any) => ({
            id: p.id,
            content: p.content || '',
            author: usernames.get(p.authorId) || 'Unknown',
            authorId: p.authorId,
            location: p.location || '',
            interactions:
              (p.likesCount || 0) + (p.commentsCount || 0) + (p.repostsCount || 0) + (p.sharesCount || 0),
          }))
          .filter(p => p.content && p.interactions > 0)
          .sort((a, b) => b.interactions - a.interactions)
          .slice(0, 4),
      );
    });
  }

  search() {
    this.router.navigate(['/feed'], { queryParams: { q: this.keyword.trim() || null } });
  }
}
