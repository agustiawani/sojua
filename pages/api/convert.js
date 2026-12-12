// pages/api/convert.js
export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { cookie } = req.body;
  if (!cookie || typeof cookie !== 'string') {
    return res.status(400).json({ error: 'Cookie atau Token string is required' });
  }

  // Deteksi jika user memasukkan Token langsung (bukan cookie)
  const isToken = !cookie.includes('NetflixId=') && !cookie.includes('SecureNetflixId=');
  if (isToken) {
    return res.status(200).json({
      success: true,
      token: cookie.trim(),
      url: `https://netflix.com/?nftoken=${cookie.trim()}`,
      expiryHuman: 'Token Langsung',
      profile: null,
      type: 'token',
    });
  }

  if (!cookie.includes('NetflixId=')) {
    return res.status(400).json({ error: 'Cookie tidak valid: tidak ditemukan NetflixId' });
  }

  // =====================================================
  // FUNGSI CEK HOLD PAY (Menggunakan AbortController)
  // =====================================================
  async function checkHoldPay(cookieStr) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);
    
    try {
      const resp = await fetch('https://www.netflix.com/browse', {
        headers: {
          Cookie: cookieStr.trim(),
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Accept-Language': 'en-US,en;q=0.9',
        },
        redirect: 'follow',
        signal: controller.signal,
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
    } catch (e) {
      return false; // Jika timeout/gagal, anggap bukan hold pay
    } finally {
      clearTimeout(timeoutId);
    }
  }
  // =====================================================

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

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 10000);

  try {
    const url = new URL(API_URL);
    Object.entries(QUERY_PARAMS).forEach(([k, v]) => url.searchParams.append(k, v));
    
    // 1. Tembak API Mobile
    const response = await fetch(url.toString(), {
      method: 'GET',
      headers: { ...BASE_HEADERS, Cookie: cookie.trim() },
      signal: controller.signal,
    });
    
    if (!response.ok) throw new Error(`Gagal terhubung ke Netflix (HTTP ${response.status})`);
    
    const data = await response.json();
    const token = data?.value?.account?.token?.default?.token;
    
    if (!token) throw new Error('Gagal generate token (Cookie mati / tidak valid)');

    // 2. Cek Hold Pay
    const isHold = await checkHoldPay(cookie);
    if (isHold) {
      return res.status(403).json({ 
        success: false, 
        error: 'Akun ini HOLD PAY (Tagihan belum dibayar). Silakan gunakan akun lain.' 
      });
    }

    // 3. Kembalikan hasil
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

    return res.status(200).json({
      success: true,
      token,
      url: `https://netflix.com/?nftoken=${token}`,
      expiryHuman: expiryDate ? expiryDate.toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' }) : 'Tidak diketahui',
      profile: {
        country: data?.value?.account?.country || 'Tidak diketahui',
        plan: data?.value?.account?.plan || 'Tidak diketahui',
      },
      type: 'cookie',
    });
  } catch (error) {
    if (error.name === 'AbortError') {
      return res.status(504).json({ error: 'Koneksi ke Netflix Timeout. Coba lagi.' });
    }
    return res.status(500).json({ error: error.message });
  } finally {
    clearTimeout(timeoutId);
  }
}
