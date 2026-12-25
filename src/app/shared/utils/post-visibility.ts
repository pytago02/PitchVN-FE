/** Ai được xem bài viết; backend dùng cùng các giá trị này. */
export type PostVisibility = 'public' | 'followers' | 'friends';

export const VISIBILITY_OPTIONS: readonly { value: PostVisibility; label: string; hint: string }[] = [
  { value: 'public', label: 'Tất cả mọi người', hint: 'Kể cả người chưa đăng nhập' },
  { value: 'followers', label: 'Chỉ người theo dõi', hint: 'Những người đang theo dõi bạn' },
  { value: 'friends', label: 'Chỉ bạn bè', hint: 'Những người theo dõi lẫn nhau với bạn' },
];

export function visibilityLabel(value: PostVisibility): string {
  return VISIBILITY_OPTIONS.find(option => option.value === value)!.label;
}
