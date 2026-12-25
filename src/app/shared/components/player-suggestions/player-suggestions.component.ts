import { Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';

import { AuthService } from '../../../services/auth/auth.service';
import { FollowService } from '../../../services/follow/follow.service';
import { PlayerProfileService } from '../../../services/playerprofile/playerprofile.service';
import { UserService } from '../../../services/user/user.service';
import { avatarFor, userLink } from '../../utils/post-display';
import { FollowButtonComponent } from '../follow-button/follow-button.component';

interface SuggestedPlayer {
  userId: string;
  name: string;
  username: string;
  avatar: string;
  bio: string;
  followers: number;
}

/** Danh sách cầu thủ nhiều người theo dõi nhất, kèm nút Theo dõi. */
@Component({
  selector: 'app-player-suggestions',
  standalone: true,
  imports: [RouterLink, FollowButtonComponent],
  templateUrl: './player-suggestions.component.html',
  styleUrls: ['./player-suggestions.component.css'],
})
export class PlayerSuggestionsComponent {
  readonly userLink = userLink;
  private currentUserId = inject(AuthService).currentUserValue?.id;
  private followService = inject(FollowService);

  heading = input.required<string>();
  limit = input(3);
  /** Không gợi ý người này, ví dụ tác giả đang hiện ngay phía trên. */
  excludeId = input<string>();
  /** Bỏ những người đã theo dõi. */
  onlyNew = input(false);

  private players = signal<SuggestedPlayer[]>([]);

  shown = computed(() =>
    this.players()
      .filter(p => p.userId !== this.currentUserId && p.userId !== this.excludeId()
        && !(this.onlyNew() && this.followService.followingIds().has(p.userId)))
      .slice(0, this.limit()),
  );

  constructor() {
    // Lỗi tải thì chỉ ẩn mục này
    forkJoin([inject(UserService).getAll(), inject(PlayerProfileService).getAll()]).pipe(
      catchError(() => of([[], []])),
    ).subscribe(([users, profiles]) => {
      const usernames = new Map(users.map((u: any) => [u.id, u.username as string]));
      this.players.set(
        profiles
          .filter((p: any) => p.userId && !p.isPrivate)
          .map((p: any) => {
            const username = usernames.get(p.userId) || '';
            return {
              userId: p.userId,
              name: p.name || username,
              username,
              avatar: avatarFor(username),
              bio: p.bio || '',
              followers: p.followersCount || 0,
            };
          })
          .sort((a, b) => b.followers - a.followers),
      );
    });
  }

  setFollowers(userId: string, followers: number) {
    this.players.update(players => players.map(p => (p.userId === userId ? { ...p, followers } : p)));
  }
}
