import sanitizeHtml from 'sanitize-html';

// Chỉ gọi ở server (page.tsx / route handler) để thư viện không bị đóng gói vào bundle client.

// Nội dung bài viết do admin nhập (rich text): giữ định dạng, ảnh, bảng; bỏ script, sự kiện on*, style lạ.
export function sanitizeRichText(html: string | null | undefined): string {
  if (!html) return '';
  return sanitizeHtml(html, {
    allowedTags: sanitizeHtml.defaults.allowedTags.concat(['img', 'figure', 'figcaption', 'h1', 'h2', 'iframe']),
    allowedAttributes: {
      ...sanitizeHtml.defaults.allowedAttributes,
      img: ['src', 'alt', 'title', 'width', 'height', 'loading'],
      iframe: ['src', 'width', 'height', 'allow', 'allowfullscreen', 'frameborder', 'title'],
      '*': ['class'],
    },
    allowedSchemes: ['http', 'https', 'mailto', 'tel'],
    allowedIframeHostnames: ['www.youtube.com', 'www.youtube-nocookie.com', 'player.vimeo.com', 'www.facebook.com', 'www.tiktok.com'],
  });
}

// Trường link_video có thể là URL hoặc nguyên thẻ <iframe> nhúng: chỉ cho phép iframe từ các nguồn video tin cậy.
export function sanitizeEmbed(html: string | null | undefined): string {
  if (!html) return '';
  return sanitizeHtml(html, {
    allowedTags: ['iframe'],
    allowedAttributes: { iframe: ['src', 'width', 'height', 'allow', 'allowfullscreen', 'frameborder', 'title'] },
    allowedSchemes: ['https'],
    allowedIframeHostnames: ['www.youtube.com', 'www.youtube-nocookie.com', 'player.vimeo.com', 'www.facebook.com', 'www.tiktok.com'],
  });
}
