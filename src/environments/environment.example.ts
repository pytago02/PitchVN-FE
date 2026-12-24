// File mẫu: copy thành environment.ts rồi sửa giá trị cho phù hợp.
//   cp src/environments/environment.example.ts src/environments/environment.ts
// Không đặt secret ở đây: mọi giá trị đều nằm trong bundle gửi tới trình duyệt.
export const environment = {
  // true khi build cho production
  production: false,
  // URL gốc của API backend, không có dấu / ở cuối
  apiUrl: 'http://localhost:5219/api/v1'
};
