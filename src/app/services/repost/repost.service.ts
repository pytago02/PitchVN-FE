import { Injectable, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { HttpClient } from '@angular/common/http';
import { Observable, catchError, finalize, of, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from '../auth/auth.service';

export interface Repost {
  postId: string;
  userId: string;
  createdAt: string;
}

/** Giữ danh sách lượt đăng lại, dùng chung cho nút "Đăng lại", bảng tin và trang cá nhân. */
@Injectable({ providedIn: 'root' })
export class RepostService {
  private http = inject(HttpClient);
  private baseUrl = `${environment.apiUrl}/Posts`;
  private currentUser = toSignal(inject(AuthService).currentUser$);

  /** Mới nhất trước. undefined: chưa tải được. */
  private list = signal<readonly Repost[] | undefined>(undefined);
  private pendingIds = new Set<string>();

  readonly reposts = computed(() => this.list() ?? []);

  private usersByPost = computed(() => {
    const map = new Map<string, Set<string>>();
    for (const { postId, userId } of this.reposts()) {
      if (!map.has(postId)) map.set(postId, new Set());
      map.get(postId)!.add(userId);
    }
    return map;
  });

  load(): Observable<readonly Repost[]> {
    return this.http.get<Repost[]>(`${this.baseUrl}/reposts`).pipe(
      tap(reposts => this.list.set(reposts)),
      catchError(() => of(this.reposts())),
    );
  }

  isReposted(postId: string): boolean {
    const userId = this.currentUser()?.id;
    return !!userId && !!this.usersByPost().get(postId)?.has(userId);
  }

  /** undefined khi chưa tải được danh sách. */
  count(postId: string): number | undefined {
    return this.list() && (this.usersByPost().get(postId)?.size ?? 0);
  }

  isPending(postId: string): boolean {
    return this.pendingIds.has(postId);
  }

  setReposted(postId: string, reposted: boolean): Observable<unknown> {
    const userId = this.currentUser()!.id;
    const url = `${this.baseUrl}/${postId}/repost`;

    this.pendingIds.add(postId);
    return (reposted ? this.http.post(url, {}) : this.http.delete(url)).pipe(
      tap(() => this.list.update((list = []) => {
        const others = list.filter(r => r.postId !== postId || r.userId !== userId);
        return reposted ? [{ postId, userId, createdAt: new Date().toISOString() }, ...others] : others;
      })),
      finalize(() => this.pendingIds.delete(postId)),
    );
  }
}
