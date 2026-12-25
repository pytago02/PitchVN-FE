import { Component, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { switchMap } from 'rxjs';

import { AuthService } from '../../../services/auth/auth.service';
import { FollowService } from '../../../services/follow/follow.service';
import { PlayerSummary, PlayerSummaryService } from '../../../services/player-summary/player-summary.service';
import { FollowButtonComponent } from '../../../shared/components/follow-button/follow-button.component';
import { RankBadgeComponent } from '../../../shared/components/rank-badge/rank-badge.component';
import { teamLink, userLink } from '../../../shared/utils/post-display';

/** Thẻ giới thiệu cầu thủ: cột phải của trang chi tiết bài viết và đầu trang cá nhân. */
@Component({
  selector: 'app-author-card',
  standalone: true,
  imports: [RouterLink, FollowButtonComponent, RankBadgeComponent],
  templateUrl: './author-card.component.html',
  styleUrls: ['./author-card.component.css'],
})
export class AuthorCardComponent {
  private summaryService = inject(PlayerSummaryService);
  private followService = inject(FollowService);
  private currentUserId = inject(AuthService).currentUserValue?.id;

  readonly userLink = userLink;
  readonly teamLink = teamLink;

  userId = input.required<string>();
  /** undefined: đang tải, null: không có user này. */
  author = signal<PlayerSummary | null | undefined>(undefined);

  isSelf = computed(() => this.author()?.id === this.currentUserId);
  /** Hồ sơ riêng tư chỉ hiện chi tiết cho chính chủ và người theo dõi. */
  showDetails = computed(() => {
    const author = this.author();
    return !!author && (!author.isPrivate || this.isSelf() || this.followService.followingIds().has(author.id));
  });

  constructor() {
    toObservable(this.userId).pipe(
      switchMap(userId => this.summaryService.getPlayer(userId)),
      takeUntilDestroyed(),
    ).subscribe(author => this.author.set(author));
  }

  setFollowers(followers: number) {
    this.author.update(a => a && { ...a, followers });
  }
}
