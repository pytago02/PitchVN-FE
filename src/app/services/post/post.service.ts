import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, Subject, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Post } from '../../models/post.model';
import { PostVisibility } from '../../shared/utils/post-visibility';

/** Những phần sửa được của bài viết. */
export interface PostEdit {
  content: string;
  visibility: PostVisibility;
}

@Injectable({
  providedIn: 'root'
})
export class PostService {
  private baseUrl = `${environment.apiUrl}/Posts`;

  /** Phát sau khi sửa, xoá thành công để mọi danh sách đang mở cập nhật theo. */
  readonly updated = new Subject<{ id: string; edit: Partial<PostEdit> }>();
  readonly deleted = new Subject<string>();

  constructor(private http: HttpClient) {}

  getAll(): Observable<Post[]> {
    return this.http.get<Post[]>(this.baseUrl);
  }

  getById(id: string): Observable<Post> {
    return this.http.get<Post>(`${this.baseUrl}/${id}`);
  }

  create(data: Partial<Post>): Observable<Post> {
    return this.http.post<Post>(this.baseUrl, data);
  }

  /** Phần nào không gửi thì giữ nguyên. */
  update(id: string, edit: Partial<PostEdit>): Observable<Post> {
    return this.http.put<Post>(`${this.baseUrl}/${id}`, edit).pipe(
      tap(() => this.updated.next({ id, edit })),
    );
  }

  likePost(id: string): Observable<{message: string, isLiked: boolean}> {
    return this.http.post<{message: string, isLiked: boolean}>(`${this.baseUrl}/${id}/like`, {});
  }

  unlikePost(id: string): Observable<{message: string, isLiked: boolean}> {
    return this.http.post<{message: string, isLiked: boolean}>(`${this.baseUrl}/${id}/unlike`, {});
  }

  isLiked(id: string): Observable<{isLiked: boolean}> {
    return this.http.get<{isLiked: boolean}>(`${this.baseUrl}/${id}/liked`);
  }

  commentPost(id: string, data: { content: string, replyToId?: string }): Observable<{message: string}> {
    return this.http.post<{message: string}>(`${this.baseUrl}/${id}/comment`, data);
  }

  sharePost(id: string): Observable<{message: string}> {
    return this.http.post<{message: string}>(`${this.baseUrl}/${id}/share`, {});
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}`).pipe(tap(() => this.deleted.next(id)));
  }
}
