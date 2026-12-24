// Sinh src/environments/environment.ts từ .env (tự chạy trước npm start/build/watch/test).
// Biến môi trường của hệ thống (CI, hosting) được ưu tiên hơn giá trị trong .env.
// Lưu ý: mọi giá trị ở đây đều nằm trong bundle gửi tới trình duyệt, không đặt secret.
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const envFile = path.join(root, '.env');
const outFile = path.join(root, 'src', 'environments', 'environment.ts');

if (fs.existsSync(envFile)) {
  process.loadEnvFile(envFile);
}

const apiUrl = (process.env.API_URL ?? '').trim().replace(/\/+$/, '');
if (!apiUrl) {
  console.error('Thiếu API_URL. Hãy copy .env.example thành .env rồi điền giá trị.');
  process.exit(1);
}

const facebookAppId = (process.env.FACEBOOK_APP_ID ?? '').trim();
if (!facebookAppId) {
  console.warn('Chưa có FACEBOOK_APP_ID: đăng nhập bằng Facebook sẽ không hoạt động.');
}

const content = `// File tự sinh từ .env bởi scripts/generate-env.js, không sửa tay.
export const environment = {
  apiUrl: ${JSON.stringify(apiUrl)},
  facebookAppId: ${JSON.stringify(facebookAppId)},
};
`;

fs.mkdirSync(path.dirname(outFile), { recursive: true });
if (!fs.existsSync(outFile) || fs.readFileSync(outFile, 'utf8') !== content) {
  fs.writeFileSync(outFile, content);
}
