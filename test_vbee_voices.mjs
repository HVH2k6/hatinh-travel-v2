import 'dotenv/config';

const appId = process.env.VBEE_APP_ID;
const token = process.env.VBEE_TOKEN;

async function check() {
  console.log('AppId:', appId ? appId.substring(0, 5) + '...' : 'MISSING');
  console.log('Token:', token ? token.substring(0, 10) + '...' : 'MISSING');

  // Try public voices endpoint
  try {
    const res1 = await fetch('https://vbee.vn/api/public/v1/voices');
    if (res1.ok) {
      const data1 = await res1.json();
      console.log('Voices count (vbee.vn):', data1.length || Object.keys(data1).length);
      console.log('Sample voice:', (data1.voices || data1)[0]);
    } else {
      console.log('vbee.vn voices status:', res1.status);
    }
  } catch (e) {
    console.log('vbee.vn voices error:', e.message);
  }

  // Try api.vbee.vn voices endpoint
  try {
    const res2 = await fetch('https://api.vbee.vn/v1/voices', {
      headers: {
        Authorization: `Bearer ${token}`,
        'app-id': appId,
      },
    });
    if (res2.ok) {
      const data2 = await res2.json();
      console.log('Voices (api.vbee.vn):', data2);
    } else {
      console.log('api.vbee.vn voices status:', res2.status);
    }
  } catch (e) {
    console.log('api.vbee.vn voices error:', e.message);
  }
}

check();
