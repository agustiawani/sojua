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

function sanitizeCookie(cookieStr) {
  return String(cookieStr || '').replace(/[\r\n]+/g, '; ').trim();
}

function buildLinks(token) {
  return {
    pc: `https://netflix.com/?nftoken=${token}`,
    android: `https://netflix.com/unsupported?nftoken=${token}`,
    tv: `https://netflix.com/tv2?nftoken=${token}`,
  };
}

// === FUNGSI BARU: Parser Plan yang Robust ===
function extractPlanFromHtml(html) {
  if (!html) return 'Tidak diketahui';

  const reactContextMatch = html.match(/reactContext\s*[:=]\s*(\{[\s\S]*?\})\s*[,;]/);
  if (reactContextMatch) {
    try {
      let jsonStr = reactContextMatch[1].replace(/\\x([0-9a-fA-F]{2})/g, '\\u00$1');
      jsonStr = jsonStr.replace(/\\"/g, '"');

      const data = JSON.parse(jsonStr);

      const findPlan = (obj) => {
        if (!obj || typeof obj !== 'object') return null;
        for (const key of ['localizedPlanName', 'planName', 'memberPlan', 'currentPlan', 'subscriptionPlan']) {
          if (obj[key] && typeof obj[key] === 'string') return obj[key];
        }
        for (const value of Object.values(obj)) {
          if (typeof value === 'object') {
            const found = findPlan(value);
            if (found) return found;
          }
        }
        return null;
      };

      const plan = findPlan(data);
      if (plan) return plan.trim();
    } catch (e) {
      // lanjut ke fallback
    }
  }

  const normalized = html.replace(/\\"/g, '"').replace(/\\x([0-9a-fA-F]{2})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
  const patterns = [
    /"localizedPlanName"\s*:\s*"([^"]+)"/,
    /"planName"\s*:\s*"([^"]+)"/,
    /"memberPlan"\s*:\s*"([^"]+)"/,
    /"currentPlan"\s*:\s*"([^"]+)"/,
    /"plan"\s*:\s*\{[^}]*?"name"\s*:\s*"([^"]+)"/,
    /"subscriptionPlan"\s*:\s*"([^"]+)"/,
    /"planCode"\s*:\s*"([^"]+)"/,
  ];

  for (const pat of patterns) {
    const m = normalized.match(pat);
    if (m && m[1]) return m[1].trim();
  }

  const upper = normalized.toUpperCase();
  if (upper.includes('ULTRA HD') || upper.includes('4K')) return 'Premium (4K)';
  if (upper.includes('HD') && !upper.includes('SD')) return 'Standard (HD)';
  if (upper.includes('SD')) return 'Basic (SD)';
  if (upper.includes('WITH ADS')) return 'Standard with Ads';

  return 'Tidak diketahui';
}
// ==========================================

async function fetchWebInfo(cookieStr) {
  const cleanCookie = sanitizeCookie(cookieStr);
  const result = {
    isHold: false,
    profile: {
      country: 'Tidak diketahui',
      plan: 'Tidak diketahui',
      email: 'Tidak diketahui',
      currency: 'Tidak diketahui',
    },
  };

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 8000);

  try {
    const resp = await fetch('https://www.netflix.com/browse', {
      headers: {
        Cookie: cleanCookie,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      redirect: 'follow',
      signal: controller.signal,
    });

    const html = await resp.text();
    const htmlLower = html.toLowerCase();

    const holdKeywords = [
      'update your payment information',
      'unable to process your last payment',
      'perbarui informasi pembayaran',
      'add a payment method',
      'your account is on hold',
      'akun anda ditangguhkan',
    ];
    result.isHold = holdKeywords.some((kw) => htmlLower.includes(kw));

    const normalizedHtml = html.replace(/\\"/g, '"');

    const countryMatch = normalizedHtml.match(/"countryOfSignup"\s*:\s*"([^"]+)"/);
    const emailMatch = normalizedHtml.match(/"emailAddress"\s*:\s*"([^"]+)"/);
    const currencyMatch = normalizedHtml.match(/"localizedCurrency"\s*:\s*"([^"]+)"/);

    if (countryMatch && countryMatch[1]) result.profile.country = countryMatch[1];
    if (emailMatch && emailMatch[1]) result.profile.email = emailMatch[1];
    if (currencyMatch && currencyMatch[1]) result.profile.currency = currencyMatch[1];

    result.profile.plan = extractPlanFromHtml(html);
  } catch (e) {
    // Biarkan default
  } finally {
    clearTimeout(timeoutId);
  }

  return result;
}

async function generateTokenFromCookie(cookieStr) {
  const cleanCookie = sanitizeCookie(cookieStr);
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 10000);

  try {
    const url = new URL(API_URL);
    Object.entries(QUERY_PARAMS).forEach(([k, v]) => url.searchParams.append(k, v));

    const response = await fetch(url.toString(), {
      method: 'GET',
      headers: { ...BASE_HEADERS, Cookie: cleanCookie },
      signal: controller.signal,
    });

    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    const token = data?.value?.account?.token?.default?.token;
    if (!token) throw new Error('TOKEN_NOT_FOUND');

    const webInfo = await fetchWebInfo(cookieStr);
    if (webInfo.isHold) throw new Error('COOKIE_HOLD_PAY');

    const links = buildLinks(token);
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
      url: links.pc,
      links,
      expiryHuman: expiryDate ? expiryDate.toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' }) : 'Tidak diketahui',
      expiry: expiryDate ? expiryDate.toISOString() : null,
      profile: webInfo.profile,
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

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

    const shuffled = [...cookies].sort(() => 0.5 - Math.random());
    const maxAttempts = Math.min(10, shuffled.length);
    let lastError = null;

    for (let i = 0; i < maxAttempts; i++) {
      const cookieItem = shuffled[i];
      const cookieStr = typeof cookieItem === 'object' ? JSON.stringify(cookieItem) : String(cookieItem);

      if (!cookieStr.includes('NetflixId=')) {
        const token = cookieStr.trim();
        const links = buildLinks(token);
        return res.status(200).json({
          success: true,
          token,
          url: links.pc,
          links,
          expiryHuman: 'Token Langsung',
          profile: null,
          type: 'token',
        });
      }

      try {
        const result = await generateTokenFromCookie(cookieStr);
        return res.status(200).json(result);
      } catch (error) {
        lastError = error;
      }
    }

    return res.status(503).json({
      error: 'Gagal mendapatkan akun valid setelah beberapa percobaan. Semua akun mati atau Hold Pay.',
      detail: lastError?.message,
    });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}
