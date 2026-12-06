'use strict';
// Chuyển tên miền cũ về tên miền chính. Bật bằng biến môi trường CANONICAL_HOST (ví dụ tbgvietnam.com).
// Bỏ trống thì tắt hẳn (chạy local, test). Đọc biến ở mỗi request nên đổi trên Hostinger là có hiệu lực sau khi khởi động lại.
// CANONICAL_REDIRECT_HOSTS (tuỳ chọn, phân tách bằng dấu phẩy) ghi đè danh sách host bị chuyển.
const DEFAULT_OLD = ['duhoctbg.com', 'www.duhoctbg.com'];

function canonicalRedirect(req, res, next) {
  const canon = String(process.env.CANONICAL_HOST || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  if (!canon || req.originalUrl.split('?')[0] === '/healthz') return next();
  const host = String(req.hostname || '').toLowerCase();
  if (host === canon) return next();
  const list = process.env.CANONICAL_REDIRECT_HOSTS
    ? process.env.CANONICAL_REDIRECT_HOSTS.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean)
    : [...DEFAULT_OLD, `www.${canon}`];
  if (!list.includes(host)) return next();
  // GET/HEAD: 301; các phương thức khác dùng 308 để giữ nguyên phương thức và nội dung gửi lên
  return res.redirect(req.method === 'GET' || req.method === 'HEAD' ? 301 : 308, `https://${canon}${req.originalUrl}`);
}

module.exports = { canonicalRedirect };
