const GUEST_AVATAR =
  'data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36"><rect width="36" height="36" fill="#dbdfe4"/>' +
      '<circle cx="18" cy="14" r="6" fill="#8d949e"/><path d="M6 33a12 10 0 0 1 24 0v3H6z" fill="#8d949e"/></svg>',
  );

/** Avatar theo username; khách chưa đăng nhập dùng hình mặc định. */
export function avatarFor(username?: string | null): string {
  return username
    ? 'https://api.dicebear.com/7.x/avataaars/svg?seed=' + encodeURIComponent(username)
    : GUEST_AVATAR;
}

/** Thời gian ngắn gọn: "Vừa xong", "5 phút", "3 giờ", "2 ngày", sau đó là ngày tháng. */
export function relativeTime(value?: string | null): string {
  if (!value) return '';
  const minutes = Math.floor((Date.now() - new Date(value).getTime()) / 60000);
  if (minutes < 1) return 'Vừa xong';
  if (minutes < 60) return `${minutes} phút`;
  if (minutes < 60 * 24) return `${Math.floor(minutes / 60)} giờ`;
  if (minutes < 60 * 24 * 7) return `${Math.floor(minutes / (60 * 24))} ngày`;
  return new Date(value).toLocaleDateString('vi-VN');
}

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** Đường dẫn trang cá nhân; null (không thành link) với dữ liệu mẫu không có trong hệ thống. */
export function userLink(userId?: string | number | null): string[] | null {
  return UUID.test(String(userId)) ? ['/profile', String(userId)] : null;
}

/** Đường dẫn trang đội bóng; null với đội mẫu. */
export function teamLink(teamId?: string | number | null): string[] | null {
  return UUID.test(String(teamId)) ? ['/doi-bong', String(teamId)] : null;
}
