// pages/api/auto-generate.js
import fs from 'fs';
import path from 'path';

const API_URL = 'https://ios.prod.ftl.netflix.com/iosui/user/15.48';

const QUERY_PARAMS = {
  appVersion: '15.48.1',
  device_type: 'NFAPPL-02-',
  esn: 'NFAPPL-02-IPHONE8%3D1-PXA-02026U9VV5O8AUKEAEO8PUJETCGDD4PQRI9DEB3MDLEMD0EACM4CS78LMD334MN3MQ3NMJ8SU9O9MVGS6BJCURM1PH1MUTGDPF4S4200',
  idiom: 'phone',
  iosVersion: '15.8.5',
  isTablet: 'false',
  languages: 'en-US',
  locale: 'en-US',
  model: 'saget',
  modelType: 'IPHONE8-1',
  odpAware: 'true',
  path: '["account","token","default"]',
  pathFormat: 'graph',
  pixelDensity: '2.0',
  progressive: 'false',
  responseFormat: 'json',
};

const BASE_HEADERS = {
  'User-Agent': 'Argo/15.48.1 (iPhone; iOS 15.8.5; Scale/2.00)',
  'x-netflix.request.attempt': '1',
  'x-netflix.request.client.user.guid': 'A4CS633D7VCBPE2GPK2HL4EKOE',
  'x-netflix.context.profile-guid': 'A4CS633D7VCBPE2GPK2HL4EKOE',
  'x-netflix.request.routing': '{"path":"/nq/mobile/nqios/~15.48.0/user","control_tag":"iosui_argo"}',
  'x-netflix.context.app-version': '15.48.1',
  'x-netflix.argo.translated': 'true',
  'x-netflix.context.form-factor': 'phone',
  'x-netflix.context.sdk-version': '2012.4',
  'x-netflix.client.appversion': '15.48.1',
  'x-netflix.context.max-device-width': '375',
  'x-netflix.context.ab-tests': '',
  'x-netflix.context.locales': 'en-US',
  'x-netflix.context.top-level-uuid': '90AFE39F-ADF1-4D8A-B33E-528730990FE3',
  'x-netflix.client.iosversion': '15.8.5',
  'accept-language': 'en-US;q=1',
  'x-netflix.argo.abtests': '',
  'x-netflix.context.os-version': '15.8.5',
  'x-netflix.request.client.context': '{"appState":"foreground"}',
  'x-netflix.context.ui-flavor': 'argo',
  'x-netflix.argo.nfnsm': '9',
  'x-netflix.context.pixel-density': '2.0',
  'x-netflix.request.toplevel.uuid': '90AFE39F-ADF1-4D8A-B33E-528730990FE3',
  'x-netflix.request.client.timezoneid': 'Asia/Jakarta',
};

// =====================================================
// FUNGSI CEK HOLD PAY
// =====================================================
async function checkHoldPay(cookieStr) {
  try {
    const resp = await fetch('https://www.netflix.com/browse', {
      headers: {
        Cookie: cookieStr.trim(),
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      redirect: 'follow',
      signal: AbortSignal.timeout(5000), // Batas waktu 5 detik
    });
    const html = (await resp.text()).toLowerCase();
    const holdKeywords = [
      'update your payment information',
      'unable to process your last payment',
      'perbarui informasi pembayaran',
      'add a payment method',
      'your account is on hold',
      'akun anda ditangguhkan',
    ];
    return holdKeywords.some((kw) => html.includes(kw));
  } catch {
    return false;
  }
}

// =====================================================
// FUNGSI GENERATE TOKEN DARI COOKIE
// =====================================================
async function generateTokenFromCookie(cookieStr) {
  try {
    const url = new URL(API_URL);
    Object.entries(QUERY_PARAMS).forEach(([k, v]) => url.searchParams.append(k, v));
    
    // 1. Tembak API Netflix
    const response = await fetch(url.toString(), {
      method: 'GET',
      headers: { ...BASE_HEADERS, Cookie: cookieStr.trim() },
      signal: AbortSignal.timeout(8000),
    });
    
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    const token = data?.value?.account?.token?.default?.token;
    
    if (!token) throw new Error('TOKEN_NOT_FOUND');

    // 2. Cek Hold Pay
    const isHold = await checkHoldPay(cookieStr);
    if (isHold) {
      throw new Error('COOKIE_HOLD_PAY'); // Lemparkan error khusus
    }

    // 3. Kembalikan data jika sukses
    const expires = data?.value?.account?.token?.default?.expires;
    let expiryDate = null;
    if (expires) {
      if (typeof expires === 'number' && expires.toString().length === 13) {
        expiryDate = new Date(expires);
      } else if (typeof expires === 'number') {
        expiryDate = new Date(expires * 1000);
      } else {
        expiryDate = new Date(expires);
      }
    }

    return {
      success: true,
      token,
      url: `https://netflix.com/?nftoken=${token}`,
      expiryHuman: expiryDate ? expiryDate.toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' }) : 'Tidak diketahui',
      profile: {
        country: data?.value?.account?.country || 'Tidak diketahui',
        plan: data?.value?.account?.plan || 'Tidak diketahui',
      },
    };
  } catch (error) {
    throw error;
  }
}

// =====================================================
// HANDLER UTAMA API
// =====================================================
export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const filePath = path.join(process.cwd(), 'data', 'cookies.json');
    if (!fs.existsSync(filePath)) {
      return res.status(500).json({ error: 'Database cookies.json tidak ditemukan' });
    }

    const fileContents = fs.readFileSync(filePath, 'utf8');
    const cookies = JSON.parse(fileContents);

    if (!Array.isArray(cookies) || cookies.length === 0) {
      return res.status(404).json({ error: 'Tidak ada cookie di dalam database' });
    }

    // Acak urutan cookie
    const shuffled = [...cookies].sort(() => 0.5 - Math.random());
    
    // Maksimal coba 5 sampai 10 akun per request agar tidak timeout di Vercel
    const maxAttempts = Math.min(10, shuffled.length);
    let lastError = null;

    for (let i = 0; i < maxAttempts; i++) {
      const cookieItem = shuffled[i];
      
      // Pastikan string
      const cookieStr = typeof cookieItem === 'object' ? JSON.stringify(cookieItem) : String(cookieItem);
      
      // Jika isinya token langsung, langsung kembalikan
      if (!cookieStr.includes('NetflixId=')) {
        return res.status(200).json({
          success: true,
          token: cookieStr.trim(),
          url: `https://netflix.com/?nftoken=${cookieStr.trim()}`,
          expiryHuman: 'Token Langsung',
          type: 'token',
        });
      }

      try {
        console.log(`[Auto-Generate] Mencoba akun ke-${i + 1}...`);
        const result = await generateTokenFromCookie(cookieStr);
        
        // Jika berhasil dan tidak error, kembalikan!
        console.log(`[Auto-Generate] ✅ Sukses pada percobaan ke-${i + 1}`);
        return res.status(200).json(result);

      } catch (error) {
        if (error.message === 'COOKIE_HOLD_PAY') {
          console.log(`[Auto-Generate] ⏭️ Akun ke-${i + 1} HOLD PAY, lanjut cari yang lain...`);
        } else {
          console.log(`[Auto-Generate] ❌ Akun ke-${i + 1} mati (${error.message}), lanjut...`);
        }
        lastError = error;
        // Lanjut ke perulangan berikutnya
      }
    }

    // Jika 10 percobaan semuanya gagal / hold pay
    return res.status(503).json({ 
      error: 'Gagal mendapatkan akun valid setelah beberapa percobaan. Semua akun yang dicoba mati atau Hold Pay.',
      detail: lastError?.message 
    });

  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}
