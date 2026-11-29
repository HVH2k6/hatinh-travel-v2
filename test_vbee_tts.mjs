import 'dotenv/config';

const appId = process.env.VBEE_APP_ID;
const token = process.env.VBEE_TOKEN;

async function testTTS() {
  const payload = {
    text: 'Xin chào, đây là bài thuyết minh thử nghiệm.',
    voiceCode: 'hue_male_duyphuong_news_48k-fhg',
    speed: 1.0,
    mode: 'async',
    audioType: 'mp3',
  };

  console.log('Sending payload to https://api.vbee.vn/v1/tts...');
  const res = await fetch('https://api.vbee.vn/v1/tts', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      'app-id': appId,
    },
    body: JSON.stringify(payload),
  });

  console.log('Status:', res.status);
  const text = await res.text();
  console.log('Response:', text);
}

testTTS();
