import { Component, inject, signal } from '@angular/core';
import { Location } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { distinctUntilChanged, map, switchMap, tap } from 'rxjs';

import { PlayerSummaryService, TeamSummary } from '../../services/player-summary/player-summary.service';
import { RankBadgeComponent } from '../../shared/components/rank-badge/rank-badge.component';
import { userLink } from '../../shared/utils/post-display';
import { FeedAsideComponent } from '../feed/feed-aside/feed-aside.component';

/** Trang của một đội bóng: /doi-bong/:id. */
@Component({
  selector: 'app-team-page',
  standalone: true,
  imports: [RouterLink, FeedAsideComponent, RankBadgeComponent],
  templateUrl: './team-page.component.html',
  styleUrls: ['./team-page.component.css'],
})
export class TeamPageComponent {
  readonly location = inject(Location);
  readonly userLink = userLink;

  /** undefined: đang tải, null: không có đội này. */
  team = signal<TeamSummary | null | undefined>(undefined);

  constructor() {
    const summaryService = inject(PlayerSummaryService);
    inject(ActivatedRoute).paramMap.pipe(
      map(params => params.get('id')!),
      distinctUntilChanged(),
      tap(() => {
        this.team.set(undefined);
        window.scrollTo(0, 0);
      }),
      switchMap(id => summaryService.getTeam(id)),
      takeUntilDestroyed(),
    ).subscribe(team => this.team.set(team));
  }
}
