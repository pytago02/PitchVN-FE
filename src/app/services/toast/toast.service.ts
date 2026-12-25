import { Injectable } from '@angular/core';
import { MessageService, ToastMessageOptions } from 'primeng/api';

/**
 * MessageService dùng chung cho cả ứng dụng; khung hiển thị đặt một lần trong player-layout.
 * Không có nút đóng, vì nút đó của PrimeNG tự giành focus và làm trang nhảy đi chỗ khác.
 */
@Injectable()
export class ToastService extends MessageService {
  override add(message: ToastMessageOptions) {
    super.add({ closable: false, ...message });
  }
}
