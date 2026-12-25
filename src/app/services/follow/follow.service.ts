import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, Subject, catchError, distinctUntilChanged, finalize, map, of, switchMap, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from '../auth/auth.service';

interface FollowResult {
  isFollowing: boolean;
  followersCount: number;
}

/** Giữ danh sách user mà người đang đăng nhập theo dõi, dùng chung cho mọi nút "Theo dõi". */
@Injectable({ providedIn: 'root' })
export class FollowService {
  private http = inject(HttpClient);
  private baseUrl = `${environment.apiUrl}/Follows`;

  readonly followingIds = signal<ReadonlySet<string>>(new Set());
  /** Đã tải xong danh sách đang theo dõi. */
  readonly loaded = signal(false);
  /** Phát sau khi theo dõi hoặc bỏ theo dõi, vì các bài được xem có thể đã khác. */
  readonly changed = new Subject<void>();
  readonly pendingIds = signal<ReadonlySet<string>>(new Set());

  constructor() {
    inject(AuthService).currentUser$.pipe(
      map(user => user?.id),
      distinctUntilChanged(),
      tap(() => this.loaded.set(false)),
      switchMap(userId => userId
        ? this.http.get<string[]>(this.baseUrl).pipe(catchError(() => of([])))
        : of([])),
    ).subscribe(ids => {
      this.followingIds.set(new Set(ids));
      this.loaded.set(true);
    });
  }

  toggle(userId: string): Observable<FollowResult> {
    const url = `${this.baseUrl}/${userId}`;
    const request = this.followingIds().has(userId)
      ? this.http.delete<FollowResult>(url)
      : this.http.post<FollowResult>(url, {});

    this.pendingIds.update(ids => withId(ids, userId, true));
    return request.pipe(
      tap(result => {
        this.followingIds.update(ids => withId(ids, userId, result.isFollowing));
        this.changed.next();
      }),
      finalize(() => this.pendingIds.update(ids => withId(ids, userId, false))),
    );
  }
}

function withId(ids: ReadonlySet<string>, id: string, included: boolean): ReadonlySet<string> {
  const next = new Set(ids);
  if (included) next.add(id);
  else next.delete(id);
  return next;
}
