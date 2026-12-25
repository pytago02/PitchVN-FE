import { Component, computed, inject, input, output } from '@angular/core';
import { MessageService } from 'primeng/api';
import { AuthService } from '../../../services/auth/auth.service';
import { FollowService } from '../../../services/follow/follow.service';

/** Nút Theo dõi / Đang theo dõi. */
@Component({
  selector: 'app-follow-button',
  standalone: true,
  template: `
    <button type="button" class="follow-btn heading-lg" [class.following]="isFollowing()" [disabled]="isPending()"
      [attr.aria-pressed]="isFollowing()" (click)="toggle()">
      {{ isFollowing() ? 'Đang theo dõi' : 'Theo dõi' }}
    </button>
  `,
  styles: `
    .follow-btn {
      width: 100%;
      padding: 5px 14px;
      border: 1px solid var(--border-color);
      border-radius: 10px;
      background: none;
      color: var(--text-primary);
      font-family: inherit;
      white-space: nowrap;
      cursor: pointer;
    }

    .follow-btn:hover {
      background-color: var(--subtle-bg);
    }

    .follow-btn.following {
      color: var(--text-tertiary);
    }

    .follow-btn:disabled {
      opacity: 0.6;
      cursor: default;
    }

    :host(.primary) .follow-btn:not(.following) {
      border-color: var(--text-primary);
      background-color: var(--text-primary);
      color: var(--surface-bg);
    }
  `,
})
export class FollowButtonComponent {
  private authService = inject(AuthService);
  private followService = inject(FollowService);
  private messageService = inject(MessageService);

  userId = input.required<string>();
  /** Tên hiện trong thông báo. */
  name = input.required<string>();
  followersCountChange = output<number>();

  isFollowing = computed(() => this.followService.followingIds().has(this.userId()));
  isPending = computed(() => this.followService.pendingIds().has(this.userId()));

  toggle() {
    if (!this.authService.requireLogin()) return;
    this.followService.toggle(this.userId()).subscribe({
      next: result => {
        this.followersCountChange.emit(result.followersCount);
        this.messageService.add(result.isFollowing
          ? { severity: 'success', summary: 'Đã theo dõi', detail: `Bạn đang theo dõi ${this.name()}.`, life: 2500 }
          : { severity: 'info', summary: 'Đã bỏ theo dõi', detail: `Bạn không còn theo dõi ${this.name()}.`, life: 2500 });
      },
      error: () => this.messageService.add({
        severity: 'error', summary: 'Lỗi', detail: 'Không thể cập nhật theo dõi. Vui lòng thử lại.', life: 2500,
      }),
    });
  }
}
