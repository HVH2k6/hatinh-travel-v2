// Nội dung Điều khoản & Quyền riêng tư. Mô tả đúng cách hệ thống đang xử lý dữ liệu;
// cần chủ dự án rà soát lại trước khi vận hành chính thức.
export interface LegalSection {
  heading: string;
  body: string[];
}

export interface LegalDocument {
  updatedAt: string;
  sections: LegalSection[];
}

const termsVi: LegalDocument = {
  updatedAt: '2026-11-05',
  sections: [
    {
      heading: '1. Giới thiệu',
      body: [
        'Hà Tĩnh Travel là trang thông tin du lịch Hà Tĩnh, gồm cẩm nang điểm đến, đặc sản, văn hoá nghệ thuật và chợ đặc sản nơi các cửa hàng địa phương giới thiệu sản phẩm.',
        'Khi sử dụng trang, bạn đồng ý với các điều khoản dưới đây.',
      ],
    },
    {
      heading: '2. Tài khoản',
      body: [
        'Bạn chịu trách nhiệm bảo mật thông tin đăng nhập và mọi hoạt động diễn ra trên tài khoản của mình.',
        'Chúng tôi có thể tạm khoá tài khoản vi phạm điều khoản, đăng nội dung sai sự thật hoặc gây hại cho người khác.',
      ],
    },
    {
      heading: '3. Nội dung do người dùng đăng',
      body: [
        'Đánh giá, hình ảnh và thông tin cửa hàng do người dùng đăng phải trung thực, không vi phạm pháp luật, không xúc phạm và không vi phạm bản quyền.',
        'Ban quản trị có quyền ẩn hoặc gỡ nội dung vi phạm mà không cần báo trước.',
      ],
    },
    {
      heading: '4. Chợ đặc sản',
      body: [
        'Hà Tĩnh Travel là nơi kết nối người mua với cửa hàng. Giao dịch, giao hàng và đổi trả do người mua và cửa hàng tự thoả thuận.',
        'Cửa hàng chịu trách nhiệm về chất lượng, giá và thông tin sản phẩm mình đăng bán.',
      ],
    },
    {
      heading: '5. Thông tin du lịch và trợ lý AI',
      body: [
        'Giờ mở cửa, giá vé và thông tin địa điểm có thể thay đổi; vui lòng kiểm tra lại trước chuyến đi.',
        'Câu trả lời của trợ lý AI chỉ mang tính tham khảo và có thể chưa chính xác.',
      ],
    },
    {
      heading: '6. Thay đổi điều khoản',
      body: ['Điều khoản có thể được cập nhật; ngày cập nhật gần nhất được ghi ở đầu trang.'],
    },
  ],
};

const termsEn: LegalDocument = {
  updatedAt: '2026-11-05',
  sections: [
    {
      heading: '1. Introduction',
      body: [
        'Ha Tinh Travel is a travel information site about Ha Tinh, Vietnam, covering destinations, local food, culture and arts, and a marketplace where local shops present their products.',
        'By using the site you agree to the terms below.',
      ],
    },
    {
      heading: '2. Accounts',
      body: [
        'You are responsible for keeping your login details safe and for all activity on your account.',
        'We may suspend accounts that break these terms, post false information or harm others.',
      ],
    },
    {
      heading: '3. User content',
      body: [
        'Reviews, photos and shop information you post must be truthful, lawful, respectful and must not infringe copyright.',
        'Administrators may hide or remove content that breaks these rules without prior notice.',
      ],
    },
    {
      heading: '4. Local market',
      body: [
        'Ha Tinh Travel connects buyers with shops. Payment, delivery and returns are agreed directly between the buyer and the shop.',
        'Shops are responsible for the quality, price and information of the products they list.',
      ],
    },
    {
      heading: '5. Travel information and the AI assistant',
      body: [
        'Opening hours, ticket prices and place details may change; please check again before your trip.',
        'Answers from the AI assistant are for reference only and may be inaccurate.',
      ],
    },
    {
      heading: '6. Changes',
      body: ['These terms may be updated; the latest update date is shown at the top of the page.'],
    },
  ],
};

const privacyVi: LegalDocument = {
  updatedAt: '2026-11-05',
  sections: [
    {
      heading: '1. Thông tin chúng tôi thu thập',
      body: [
        'Tài khoản: email, tên hiển thị, ảnh đại diện, số điện thoại (nếu bạn cung cấp).',
        'Đăng ký bán hàng: tên cửa hàng, số điện thoại, mô tả, ảnh giấy tờ tuỳ thân (CCCD) và kênh liên hệ bạn khai báo.',
        'Nội dung bạn đăng: đánh giá, hình ảnh.',
        'Câu hỏi bạn gửi cho trợ lý AI.',
      ],
    },
    {
      heading: '2. Mục đích sử dụng',
      body: [
        'Cung cấp tài khoản và các tính năng của trang; xét duyệt hồ sơ cửa hàng; hiển thị đánh giá; trả lời câu hỏi qua trợ lý AI; bảo vệ hệ thống khỏi lạm dụng.',
      ],
    },
    {
      heading: '3. Bên thứ ba xử lý dữ liệu',
      body: [
        'Supabase: lưu trữ cơ sở dữ liệu và xác thực tài khoản.',
        'OpenAI: xử lý câu hỏi gửi cho trợ lý AI. Không nên nhập thông tin cá nhân nhạy cảm vào khung chat.',
        'Dịch vụ lưu trữ ảnh bên thứ ba: lưu ảnh bạn tải lên.',
        'Open-Meteo: cung cấp dữ liệu thời tiết (không nhận thông tin cá nhân của bạn).',
      ],
    },
    {
      heading: '4. Cookie',
      body: [
        'Trang dùng cookie để giữ phiên đăng nhập và ghi nhớ ngôn ngữ bạn chọn. Trang không dùng cookie quảng cáo.',
      ],
    },
    {
      heading: '5. Quyền của bạn',
      body: [
        'Bạn có thể yêu cầu xem, sửa hoặc xoá thông tin cá nhân và tài khoản của mình qua trang Liên hệ.',
      ],
    },
  ],
};

const privacyEn: LegalDocument = {
  updatedAt: '2026-11-05',
  sections: [
    {
      heading: '1. Information we collect',
      body: [
        'Account: email, display name, avatar and phone number (if provided).',
        'Seller registration: shop name, phone number, description, photos of your ID card and the contact channels you provide.',
        'Content you post: reviews and photos.',
        'Questions you send to the AI assistant.',
      ],
    },
    {
      heading: '2. How we use it',
      body: [
        'To provide your account and site features, review shop applications, display reviews, answer questions through the AI assistant and protect the service from abuse.',
      ],
    },
    {
      heading: '3. Third-party processors',
      body: [
        'Supabase: database hosting and account authentication.',
        'OpenAI: processes questions sent to the AI assistant. Please do not enter sensitive personal information in the chat.',
        'A third-party image hosting service: stores the images you upload.',
        'Open-Meteo: provides weather data (it does not receive your personal information).',
      ],
    },
    {
      heading: '4. Cookies',
      body: ['We use cookies to keep you signed in and to remember your language. We do not use advertising cookies.'],
    },
    {
      heading: '5. Your rights',
      body: ['You can ask to view, correct or delete your personal information and account through the Contact page.'],
    },
  ],
};

export function getLegalDocument(kind: 'terms' | 'privacy', locale: string): LegalDocument {
  const isVi = locale === 'vi';
  if (kind === 'terms') return isVi ? termsVi : termsEn;
  return isVi ? privacyVi : privacyEn;
}
