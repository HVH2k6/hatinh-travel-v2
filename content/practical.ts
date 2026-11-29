// Nội dung trang "Thông tin thực tế". Thông tin tham khảo — cần người phụ trách nội dung kiểm tra lại trước khi chạy thật.
// Ngôn ngữ chưa có bản dịch sẽ dùng tiếng Anh.

export interface PracticalItem {
  title: string;
  body: string;
}

export interface PracticalContent {
  intro: string;
  updated: string;
  disclaimer: string;
  transport: { title: string; items: PracticalItem[] };
  seasons: { title: string; items: (PracticalItem & { months: string; tone: 'good' | 'mixed' | 'caution' })[] };
  emergency: { title: string; note: string; numbers: { number: string; label: string }[] };
  tips: { title: string; items: string[] };
}

const vi: PracticalContent = {
  intro: 'Những điều nên biết trước chuyến đi: cách tới Hà Tĩnh, thời điểm đẹp trong năm và số điện thoại cần lưu.',
  updated: 'Cập nhật 11/2026',
  disclaimer: 'Thông tin mang tính tham khảo. Giờ tàu, xe và giá vé có thể thay đổi — vui lòng kiểm tra lại với nhà xe, nhà ga hoặc hãng bay trước khi đi.',
  transport: {
    title: 'Đi lại',
    items: [
      { title: 'Máy bay', body: 'Sân bay gần nhất là Cảng hàng không quốc tế Vinh (Nghệ An), cách TP. Hà Tĩnh khoảng 50 km. Từ sân bay có taxi, xe công nghệ và xe khách về Hà Tĩnh, mất khoảng 1 giờ.' },
      { title: 'Tàu hoả', body: 'Tuyến đường sắt Bắc – Nam đi qua Hà Tĩnh, tàu dừng ở ga Yên Trung (Đức Thọ) và ga Hương Phố (Hương Khê). Từ ga nên đặt taxi trước để về trung tâm.' },
      { title: 'Xe khách', body: 'Quốc lộ 1 chạy dọc tỉnh; Hà Nội cách Hà Tĩnh khoảng 340 km (6–7 giờ xe khách). Có nhiều chuyến giường nằm từ Hà Nội, Vinh, Huế, Đà Nẵng.' },
      { title: 'Đi lại trong tỉnh', body: 'Thuê xe máy hoặc ô tô tự lái là cách tiện nhất để đi biển Thiên Cầm, Xuân Thành, Chùa Hương Tích hay Ngã ba Đồng Lộc. Taxi và xe công nghệ hoạt động chủ yếu ở TP. Hà Tĩnh và thị xã.' },
      { title: 'Cửa khẩu sang Lào', body: 'Cửa khẩu quốc tế Cầu Treo (Hương Sơn) nằm trên Quốc lộ 8, nối Hà Tĩnh với tỉnh Bolikhamxay của Lào. Mang theo hộ chiếu còn hạn và kiểm tra quy định thị thực trước.' },
    ],
  },
  seasons: {
    title: 'Thời điểm đẹp',
    items: [
      { months: 'Tháng 2 – 4', tone: 'good', title: 'Mùa xuân, lễ hội', body: 'Trời mát, ít mưa lớn. Mùa lễ hội đầu năm, thích hợp đi chùa, di tích và các làng nghề.' },
      { months: 'Tháng 5 – 8', tone: 'mixed', title: 'Mùa biển', body: 'Nắng đẹp, biển êm — mùa đẹp nhất để tắm biển. Có những đợt gió Lào khô nóng, nên tránh ra ngoài buổi trưa.' },
      { months: 'Tháng 9 – 11', tone: 'caution', title: 'Mùa mưa bão', body: 'Thường có bão và lũ. Theo dõi tin thời tiết, tránh đi đường đèo, ven sông khi có cảnh báo.' },
      { months: 'Tháng 12 – 1', tone: 'mixed', title: 'Mùa đông', body: 'Lạnh, mưa phùn, biển động. Phù hợp với du lịch văn hoá, ẩm thực hơn là đi biển.' },
    ],
  },
  emergency: {
    title: 'Số khẩn cấp',
    note: 'Gọi miễn phí từ mọi điện thoại.',
    numbers: [
      { number: '113', label: 'Công an' },
      { number: '114', label: 'Cứu hoả, cứu nạn' },
      { number: '115', label: 'Cấp cứu y tế' },
      { number: '112', label: 'Tìm kiếm cứu nạn' },
    ],
  },
  tips: {
    title: 'Mẹo nhỏ',
    items: [
      'Nhiều quán ở vùng nông thôn chỉ nhận tiền mặt — mang theo một ít tiền lẻ.',
      'Hỏi giá trước khi gọi món hải sản tươi sống.',
      'Mặc trang phục kín đáo khi vào chùa, đền và các khu di tích.',
      'Lưu bản đồ ngoại tuyến cho các vùng núi phía tây, sóng điện thoại có thể yếu.',
    ],
  },
};

const en: PracticalContent = {
  intro: 'What to know before you go: getting to Ha Tinh, the best time of year and numbers to keep handy.',
  updated: 'Updated Nov 2026',
  disclaimer: 'For reference only. Schedules and fares change — please check with the bus operator, station or airline before travelling.',
  transport: {
    title: 'Getting around',
    items: [
      { title: 'By air', body: 'The nearest airport is Vinh International Airport (Nghe An), about 50 km from Ha Tinh city. Taxis, ride-hailing cars and buses run from the airport; the trip takes about an hour.' },
      { title: 'By train', body: 'The North–South railway crosses Ha Tinh, stopping at Yen Trung (Duc Tho) and Huong Pho (Huong Khe) stations. Book a taxi in advance to reach the city centre.' },
      { title: 'By bus', body: 'Highway 1 runs through the province; Hanoi is about 340 km away (6–7 hours by coach). Sleeper buses run from Hanoi, Vinh, Hue and Da Nang.' },
      { title: 'Within the province', body: 'Renting a motorbike or self-drive car is the easiest way to reach Thien Cam and Xuan Thanh beaches, Huong Tich Pagoda or Dong Loc Junction. Taxis and ride-hailing mainly operate in Ha Tinh city and towns.' },
      { title: 'Border to Laos', body: 'Cau Treo international border gate (Huong Son) on Highway 8 connects Ha Tinh with Bolikhamxay province in Laos. Bring a valid passport and check visa rules beforehand.' },
    ],
  },
  seasons: {
    title: 'Best time to visit',
    items: [
      { months: 'Feb – Apr', tone: 'good', title: 'Spring & festivals', body: 'Mild weather with little heavy rain. Festival season — ideal for pagodas, heritage sites and craft villages.' },
      { months: 'May – Aug', tone: 'mixed', title: 'Beach season', body: 'Sunny with calm seas — the best time for the beach. Expect spells of hot, dry "Lao wind"; avoid being out at midday.' },
      { months: 'Sep – Nov', tone: 'caution', title: 'Storm season', body: 'Typhoons and floods are common. Follow the forecast and avoid mountain passes and riverside roads during warnings.' },
      { months: 'Dec – Jan', tone: 'mixed', title: 'Winter', body: 'Cool, drizzly and rough seas. Better for culture and food trips than the beach.' },
    ],
  },
  emergency: {
    title: 'Emergency numbers',
    note: 'Free to call from any phone.',
    numbers: [
      { number: '113', label: 'Police' },
      { number: '114', label: 'Fire & rescue' },
      { number: '115', label: 'Ambulance' },
      { number: '112', label: 'Search & rescue' },
    ],
  },
  tips: {
    title: 'Good to know',
    items: [
      'Many rural eateries only take cash — carry some small notes.',
      'Ask for the price before ordering live seafood.',
      'Dress modestly when visiting pagodas, temples and heritage sites.',
      'Download offline maps for the western mountains, where signal can be weak.',
    ],
  },
};

export function getPracticalContent(locale: string): PracticalContent {
  return locale === 'vi' ? vi : en;
}
