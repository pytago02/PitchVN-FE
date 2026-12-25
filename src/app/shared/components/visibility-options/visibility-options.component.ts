import { Component, input, output } from '@angular/core';
import { PostVisibility, VISIBILITY_OPTIONS } from '../../utils/post-visibility';
import { VisibilityIconComponent } from '../visibility-icon/visibility-icon.component';

/** Danh sách chọn ai được xem bài viết, dùng trong hộp thoại viết bài và trên bài viết. */
@Component({
  selector: 'app-visibility-options',
  standalone: true,
  imports: [VisibilityIconComponent],
  template: `
    @for (option of options; track option.value) {
    <button type="button" class="visibility-option body-md" [class.active]="value() === option.value"
      [attr.aria-pressed]="value() === option.value" (click)="$event.stopPropagation(); picked.emit(option.value)">
      <app-visibility-icon [value]="option.value" />
      <span>
        {{ option.label }}
        <small class="caption-sm visibility-hint">{{ option.hint }}</small>
      </span>
      @if (value() === option.value) {
      <svg viewBox="0 0 24 24" fill="currentColor" width="16" height="16" class="check" aria-hidden="true">
        <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z" />
      </svg>
      }
    </button>
    }
  `,
  styles: `
    .visibility-option {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 10px 12px;
      width: 100%;
      text-align: left;
      background: none;
      border: none;
      color: var(--text-primary);
      font-family: inherit;
      font-weight: 500;
      border-radius: 10px;
      cursor: pointer;
      transition: background-color 0.15s;
    }

    .visibility-option:hover {
      background-color: rgba(128, 128, 128, 0.1);
    }

    .visibility-option.active {
      font-weight: 700;
    }

    .visibility-hint {
      display: block;
      color: var(--text-tertiary);
      font-weight: 400;
    }

    .check {
      margin-left: auto;
    }
  `,
})
export class VisibilityOptionsComponent {
  readonly options = VISIBILITY_OPTIONS;
  value = input.required<PostVisibility>();
  picked = output<PostVisibility>();
}
