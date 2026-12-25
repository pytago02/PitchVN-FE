import { Component, input } from '@angular/core';

/** Ô vuông màu ghi mã hạng (S, A, B, C, D), cùng bảng màu với trang cá nhân. */
@Component({
  selector: 'app-rank-badge',
  standalone: true,
  template: '{{ code() }}',
  host: { '[class]': "'tier-' + code()" },
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      width: 26px;
      height: 26px;
      border-radius: 7px;
      background-color: color-mix(in srgb, var(--tier-color) 15%, transparent);
      color: var(--tier-color);
      font-size: 13px;
      font-weight: 700;
      --tier-color: #888780;
    }

    :host(.tier-S) { --tier-color: #ef9f27; }
    :host(.tier-A) { --tier-color: #1d9e75; }
    :host(.tier-B) { --tier-color: #378add; }
    :host(.tier-C) { --tier-color: #639922; }
    :host(.tier-D) { --tier-color: #d85a30; }
  `,
})
export class RankBadgeComponent {
  code = input.required<string>();
}
