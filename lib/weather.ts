// Dự báo 4 ngày từ Open-Meteo (miễn phí, không cần khoá). Mặc định: trung tâm Hà Tĩnh.
export async function getWeatherForecast(lat = 18.3333, lng = 105.9) {
  // Làm tròn để các địa điểm gần nhau dùng chung cache
  const latitude = Math.round(lat * 10) / 10;
  const longitude = Math.round(lng * 10) / 10;
  try {
    const response = await fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&daily=weathercode,temperature_2m_max,temperature_2m_min,precipitation_sum&timezone=Asia/Ho_Chi_Minh&forecast_days=4`,
      { next: { revalidate: 3600 } }, // Cache 1 giờ
    );
    if (!response.ok) throw new Error('Failed to fetch weather');
    return await response.json();
  } catch (error) {
    console.error('Error fetching weather:', error);
    return null;
  }
}
