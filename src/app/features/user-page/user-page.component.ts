import { Component, computed, inject, signal, viewChild } from '@angular/core';
import { Location } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { distinctUntilChanged, map } from 'rxjs';

import { UserPostsComponent } from '../../shared/components/user-posts/user-posts.component';
import { AuthorCardComponent } from '../feed/author-card/author-card.component';
import { FeedAsideComponent } from '../feed/feed-aside/feed-aside.component';

/** Trang cá nhân công khai của một người dùng bất kỳ: /profile/:id. */
@Component({
  selector: 'app-user-page',
  standalone: true,
  imports: [AuthorCardComponent, FeedAsideComponent, UserPostsComponent],
  templateUrl: './user-page.component.html',
  styleUrls: ['./user-page.component.css'],
})
export class UserPageComponent {
  readonly location = inject(Location);

  private card = viewChild(AuthorCardComponent);

  userId = signal('');

  notFound = computed(() => this.card()?.author() === null);
  showPosts = computed(() => !!this.card()?.showDetails());

  constructor() {
    inject(ActivatedRoute).paramMap.pipe(
      map(params => params.get('id')!),
      distinctUntilChanged(),
      takeUntilDestroyed(),
    ).subscribe(id => {
      this.userId.set(id);
      window.scrollTo(0, 0);
    });
  }
}
