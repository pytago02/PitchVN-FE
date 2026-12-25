import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, Subject, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { PostInteraction } from '../../models/postinteraction.model';

@Injectable({
  providedIn: 'root'
})
export class PostInteractionService {
  private baseUrl = `${environment.apiUrl}/PostInteractions`;

  /** Phát sau khi sửa, xoá bình luận thành công để trang chi tiết đang mở tải lại. */
  readonly changed = new Subject<void>();

  constructor(private http: HttpClient) {}

  getAll(): Observable<PostInteraction[]> {
    return this.http.get<PostInteraction[]>(this.baseUrl);
  }

  getById(id: string): Observable<PostInteraction> {
    return this.http.get<PostInteraction>(`${this.baseUrl}/${id}`);
  }

  create(data: Partial<PostInteraction>): Observable<PostInteraction> {
    return this.http.post<PostInteraction>(this.baseUrl, data);
  }

  updateContent(id: string, content: string): Observable<PostInteraction> {
    return this.http.put<PostInteraction>(`${this.baseUrl}/${id}`, { content }).pipe(tap(() => this.changed.next()));
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}`).pipe(tap(() => this.changed.next()));
  }
}
