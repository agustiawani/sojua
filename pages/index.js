// pages/index.js
import { useState, useEffect, useRef } from 'react';
import Head from 'next/head';

export default function Home() {
  // ===== STATE UMUM =====
  const [activeTab, setActiveTab] = useState('auto');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  // ===== STATE UNTUK CONVERTER =====
  const [cookieInput, setCookieInput] = useState('');
  const [savedCookies, setSavedCookies] = useState([]);
  const [newCookieName, setNewCookieName] = useState('');

  // ===== STATE UNTUK AUTO GENERATE =====
  const [autoGenLoading, setAutoGenLoading] = useState(false);
  const [autoGenResult, setAutoGenResult] = useState(null);
  const [autoGenError, setAutoGenError] = useState('');
  const [screenshotUrl, setScreenshotUrl] = useState('');
  const [screenshotLoading, setScreenshotLoading] = useState(false);

  // ===== STATE UNTUK NETSCAPE CONVERTER =====
  const [netscapeInput, setNetscapeInput] = useState('');
  const [netscapeLoading, setNetscapeLoading] = useState(false);
  const [netscapeError, setNetscapeError] = useState('');
  const [rawCookieResult, setRawCookieResult] = useState('');
  const [tokenLoading, setTokenLoading] = useState(false);
  const [tokenResult, setTokenResult] = useState(null);

  // ===== TOAST NOTIFICATION =====
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });
  const toastTimeoutRef = useRef(null);

  const showToast = (message, type = 'success') => {
    if (toastTimeoutRef.current) {
      clearTimeout(toastTimeoutRef.current);
    }
    setToast({ show: true, message, type });
    toastTimeoutRef.current = setTimeout(() => {
      setToast({ show: false, message: '', type: 'success' });
    }, 3000);
  };

  // ===== STATE UNTUK POPUP =====
  const [showPopup, setShowPopup] = useState(false);

  // ===== CEK APAKAH POPUP PERNAH DITAMPILKAN =====
  useEffect(() => {
    const hasSeenPopup = localStorage.getItem('nftoken_popup_seen_v2');
    if (!hasSeenPopup) {
      setTimeout(() => {
        setShowPopup(true);
      }, 1000);
    }
  }, []);

  const closePopup = () => {
    setShowPopup(false);
    localStorage.setItem('nftoken_popup_seen_v2', 'true');
  };

  // ===== LOAD DARI LOCALSTORAGE =====
  useEffect(() => {
    const stored = localStorage.getItem('netflix_cookies');
    if (stored) {
      try {
        setSavedCookies(JSON.parse(stored));
      } catch (_) {}
    }
  }, []);

  const updateSavedCookies = (newList) => {
    setSavedCookies(newList);
    localStorage.setItem('netflix_cookies', JSON.stringify(newList));
  };

  // ===== FUNGSI SIMPAN COOKIE =====
  const handleSaveCookie = () => {
    if (!newCookieName.trim()) {
      showToast('Berikan nama untuk akun ini', 'error');
      return;
    }
    if (!cookieInput.trim() || !cookieInput.includes('NetflixId=')) {
      showToast('Cookie tidak valid. Pastikan berisi NetflixId.', 'error');
      return;
    }
    if (savedCookies.some((c) => c.name.toLowerCase() === newCookieName.trim().toLowerCase())) {
      showToast(`Nama "${newCookieName}" sudah digunakan.`, 'error');
      return;
    }
    const newEntry = {
      id: Date.now().toString(),
      name: newCookieName.trim(),
      cookie: cookieInput.trim(),
    };
    updateSavedCookies([...savedCookies, newEntry]);
    setNewCookieName('');
    showToast(`✅ Cookie "${newCookieName}" berhasil disimpan!`, 'success');
  };

  const handleDeleteCookie = (id) => {
    if (confirm('Hapus cookie ini?')) {
      const newList = savedCookies.filter((c) => c.id !== id);
      updateSavedCookies(newList);
      showToast('Cookie berhasil dihapus', 'success');
    }
  };

  // ===== SAFE FETCH WRAPPER =====
  const safeFetch = async (url, options) => {
    const res = await fetch(url, options);
    const contentType = res.headers.get('content-type');
    if (!contentType || !contentType.includes('application/json')) {
      throw new Error(`Server Error (HTTP ${res.status}). Silakan coba lagi.`);
    }
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Terjadi kesalahan pada server');
    }
    return data;
  };

  // ===== FUNGSI PANGGIL API CONVERT =====
  const callConvertApi = async (cookieStr) => {
    try {
      const data = await safeFetch('/api/convert', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cookie: cookieStr.trim() }),
      });
      return { success: true, data };
    } catch (err) {
      return { success: false, data: { error: err.message } };
    }
  };

  // ===== CONVERTER =====
  const handleConverterSubmit = async (e) => {
    e.preventDefault();
    if (!cookieInput.trim() || !cookieInput.includes('NetflixId=')) {
      showToast('Cookie tidak valid. Pastikan berisi NetflixId.', 'error');
      return;
    }
    setActiveTab('converter');
    setResult(null);
    setError('');
    setLoading(true);
    const res = await callConvertApi(cookieInput);
    setLoading(false);
    if (res.success) {
      setResult(res.data);
      showToast('✅ Token berhasil di-generate!', 'success');
    } else {
      const errMsg = res.data?.error || 'Gagal mengonversi cookie';
      setError(errMsg);
      showToast(`❌ ${errMsg}`, 'error');
    }
  };

  // ===== AUTO GENERATE =====
  const handleAutoGenerate = async () => {
    setAutoGenLoading(true);
    setAutoGenError('');
    setAutoGenResult(null);
    setScreenshotUrl('');
    setScreenshotLoading(false);
    try {
      const data = await safeFetch('/api/auto-generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      if (data.success) {
        setAutoGenResult(data);
        showToast('✅ Link berhasil di-generate!', 'success');
        
        const targetUrl = data.links?.pc || data.url;
        if (targetUrl) {
          setScreenshotLoading(true);
          try {
            const encodedUrl = encodeURIComponent(targetUrl);
            const ssUrl = `https://api.siputzx.my.id/api/tools/ssweb?url=${encodedUrl}&device=desktop&theme=dark&fullPage=true`;
            setScreenshotUrl(ssUrl);
          } catch (err) {
            console.error('Gagal generate screenshot:', err);
          } finally {
            setScreenshotLoading(false);
          }
        }
      } else {
        const errMsg = data.error || 'Gagal menghasilkan link.';
        setAutoGenError(errMsg);
        showToast(`❌ ${errMsg}`, 'error');
      }
    } catch (err) {
      const errMsg = err.message || 'Terjadi kesalahan jaringan.';
      setAutoGenError(errMsg);
      showToast(`❌ ${errMsg}`, 'error');
    } finally {
      setAutoGenLoading(false);
    }
  };

  // ===== NETSCAPE CONVERTER =====
  const handleParseNetscape = async () => {
    setNetscapeLoading(true);
    setNetscapeError('');
    setRawCookieResult('');
    setTokenResult(null);
    try {
      const res = await fetch('/api/parse-netscape', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ netscape: netscapeInput.trim() }),
      });
      const data = await res.json();
      if (res.ok) {
        setRawCookieResult(data.rawCookie);
        showToast('✅ Raw Cookie berhasil diparse!', 'success');
      } else {
        const errMsg = data.error || 'Gagal parsing Netscape.';
        setNetscapeError(errMsg);
        showToast(`❌ ${errMsg}`, 'error');
      }
    } catch (_) {
      const errMsg = 'Terjadi kesalahan jaringan.';
      setNetscapeError(errMsg);
      showToast(`❌ ${errMsg}`, 'error');
    } finally {
      setNetscapeLoading(false);
    }
  };

  const handleGenerateFromRaw = async () => {
    if (!rawCookieResult) return;
    setTokenLoading(true);
    setTokenResult(null);
    setNetscapeError('');
    try {
      const res = await callConvertApi(rawCookieResult);
      if (res.success) {
        setTokenResult(res.data);
        showToast('✅ NFToken berhasil di-generate!', 'success');
      } else {
        const errMsg = res.data?.error || 'Gagal generate token.';
        setNetscapeError(errMsg);
        showToast(`❌ ${errMsg}`, 'error');
      }
    } catch (_) {
      const errMsg = 'Gagal generate token.';
      setNetscapeError(errMsg);
      showToast(`❌ ${errMsg}`, 'error');
    } finally {
      setTokenLoading(false);
    }
  };

  // ===== COPY TO CLIPBOARD =====
  const copyToClipboard = (text, label) => {
    navigator.clipboard.writeText(text);
    showToast(`✅ ${label} disalin ke clipboard!`, 'success');
  };

  // ===== RENDER =====
  return (
    <>
      <Head>
        <title>NFTOKEN - Netflix Cookie Converter</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <style>{`
          @keyframes slideUp {
            from { opacity: 0; transform: translateY(30px) scale(0.95); }
            to { opacity: 1; transform: translateY(0) scale(1); }
          }
          @keyframes fadeIn {
            from { opacity: 0; }
            to { opacity: 1; }
          }
          .popup-overlay {
            animation: fadeIn 0.3s ease-out forwards;
          }
          .popup-content {
            animation: slideUp 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards;
          }
        `}</style>
      </Head>

      {/* TOAST */}
      {toast.show && (
        <div style={{
          position: 'fixed', top: 20, left: '50%', transform: 'translateX(-50%)',
          background: toast.type === 'success' ? '#28a745' : '#dc2626',
          color: '#fff', padding: '10px 20px', borderRadius: '8px', zIndex: 1000,
          fontWeight: 'bold', boxShadow: '0 4px 12px rgba(0,0,0,0.3)'
        }}>
          {toast.message}
        </div>
      )}

      {/* POPUP SELAMAT DATANG (DESAIN BARU) */}
      {showPopup && (
        <div 
          className="popup-overlay"
          style={{
            position: 'fixed', inset: 0, 
            background: 'rgba(0, 0, 0, 0.75)', 
            backdropFilter: 'blur(5px)', // Efek blur kaca
            display: 'flex', alignItems: 'center', justifyContent: 'center', 
            zIndex: 2000, padding: '20px'
          }} 
          onClick={closePopup}
        >
          <div 
            className="popup-content"
            style={{
              background: 'linear-gradient(145deg, #222222, #111111)',
              border: '1px solid #333',
              padding: '30px 20px', 
              borderRadius: '20px',
              maxWidth: '420px', 
              width: '100%', 
              textAlign: 'center', 
              color: '#fff',
              boxShadow: '0 20px 40px rgba(0,0,0,0.6)',
              position: 'relative'
            }} 
            onClick={(e) => e.stopPropagation()}
          >
            {/* Tombol Close X */}
            <button 
              onClick={closePopup}
              style={{
                position: 'absolute', top: '15px', right: '15px',
                background: 'transparent', border: 'none', color: '#888',
                fontSize: '20px', cursor: 'pointer', transition: 'color 0.2s'
              }}
            >
              ✕
            </button>

            {/* Ikon Gembok/Security (Opsional) */}
            <div style={{ fontSize: '40px', marginBottom: '10px' }}>🔐</div>

            <h2 style={{ 
              color: '#e50914', 
              marginTop: 0, 
              fontSize: '24px',
              marginBottom: '10px'
            }}>
              Selamat Datang di NFTOKEN!
            </h2>
            
            <p style={{ color: '#aaa', fontSize: '14px', lineHeight: '1.5', marginBottom: '20px' }}>
              Tool gratis untuk generate Netflix NFToken. Dapatkan update akun premium & cookie terbaru setiap hari di channel resmi kami!
            </p>

            <div style={{ 
              background: '#2a2a2a', 
              padding: '15px', 
              borderRadius: '12px', 
              marginBottom: '25px',
              textAlign: 'left'
            }}>
              <ul style={{ margin: 0, paddingLeft: '20px', color: '#ddd', fontSize: '13px', lineHeight: '1.8' }}>
                <li>✅ <strong>Bebas Hold Pay</strong> (Sistem Filter Otomatis)</li>
                <li>✅ <strong>Link Support</strong> PC, Android & TV</li>
                <li>✅ <strong>100% Gratis</strong> Tanpa Batas</li>
              </ul>
            </div>

            {/* Tombol-Tombol Sosial Media */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <a
                href="https://whatsapp.com/channel/0029VbDTbWUD8SE7nkyNsd33"
                target="_blank"
                rel="noreferrer"
                style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px',
                  background: '#25D366', color: '#fff', padding: '14px', 
                  borderRadius: '10px', textDecoration: 'none', fontWeight: 'bold',
                  boxShadow: '0 4px 15px rgba(37, 211, 102, 0.3)'
                }}
              >
                <span style={{ fontSize: '20px' }}>📢</span> Gabung Channel WhatsApp
              </a>
              
              <a
                href="https://youtube.com/@cookiepremium-free?si=3ggAzkLxMfl-YHKf"
                target="_blank"
                rel="noreferrer"
                style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px',
                  background: '#FF0000', color: '#fff', padding: '14px', 
                  borderRadius: '10px', textDecoration: 'none', fontWeight: 'bold',
                  boxShadow: '0 4px 15px rgba(255, 0, 0, 0.3)'
                }}
              >
                <span style={{ fontSize: '20px' }}>▶️</span> Subscribe YouTube
              </a>
            </div>

            <button
              onClick={closePopup}
              style={{
                marginTop: '20px', background: 'transparent', border: 'none',
                color: '#666', fontSize: '13px', cursor: 'pointer',
                textDecoration: 'underline'
              }}
            >
              Nanti Saja
            </button>
          </div>
        </div>
      )}

      {/* MAIN CONTENT */}
      <div style={{ maxWidth: '900px', margin: '0 auto', padding: '20px', fontFamily: 'system-ui, sans-serif' }}>
        {/* HEADER */}
        <header style={{ textAlign: 'center', marginBottom: '30px' }}>
          <h1 style={{ color: '#e50914', fontSize: '28px', margin: '0 0 10px' }}>▶ NFTOKEN</h1>
          <p style={{ color: '#888', margin: 0 }}>AUTO GENERATOR</p>
        </header>

        {/* TABS */}
        <div style={{ display: 'flex', gap: '10px', marginBottom: '20px', flexWrap: 'wrap' }}>
          {['auto', 'converter', 'netscape', 'info'].map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              style={{
                padding: '10px 20px', borderRadius: '8px', border: 'none',
                background: activeTab === tab ? '#e50914' : '#333',
                color: '#fff', fontWeight: 'bold', cursor: 'pointer', flex: 1
              }}
            >
              {tab === 'auto' && '⚡ Generate'}
              {tab === 'converter' && 'Converter'}
              {tab === 'netscape' && 'Netscape'}
              {tab === 'info' && 'Info'}
            </button>
          ))}
        </div>

        {/* TAB: AUTO GENERATE */}
        {activeTab === 'auto' && (
          <div style={{ background: '#1f1f1f', padding: '30px', borderRadius: '12px' }}>
            <h2 style={{ color: '#fff', marginTop: 0 }}>⚡ GENERATE Link NFToken</h2>
            <p style={{ color: '#aaa' }}>Klik tombol di bawah untuk mendapatkan link NFToken otomatis yang bebas Hold Pay.</p>
            <button
              onClick={handleAutoGenerate}
              disabled={autoGenLoading}
              style={{
                width: '100%', padding: '15px', background: '#e50914',
                color: '#fff', border: 'none', borderRadius: '8px',
                fontWeight: 'bold', fontSize: '16px', cursor: 'pointer',
                opacity: autoGenLoading ? 0.6 : 1
              }}
            >
              {autoGenLoading ? 'Mencari Akun Valid...' : '⚡ Generate'}
            </button>

            {autoGenError && (
              <div style={{ background: '#442222', color: '#ffcccc', padding: '15px', borderRadius: '8px', marginTop: '20px' }}>
                ⚠️ {autoGenError}
              </div>
            )}

            {autoGenResult && (
              <div style={{ marginTop: '20px' }}>
                <h3 style={{ color: '#4ade80' }}>✅ SUKSES!</h3>
                <p style={{ color: '#aaa' }}>⏰ KADALUARSA: {autoGenResult.expiryHuman || autoGenResult.expiry || 'Tidak diketahui'}</p>
                {autoGenResult.profile && (
                  <p style={{ color: '#aaa' }}>{autoGenResult.profile?.country || '-'} • {autoGenResult.profile?.plan || '-'}</p>
                )}

                {/* 3 LINK CARD */}
                <div style={{ display: 'grid', gap: '15px', marginTop: '20px' }}>
                  {/* PC */}
                  <div style={{ background: '#2a2a2a', padding: '15px', borderRadius: '8px' }}>
                    <strong style={{ color: '#aaa' }}>🖥️ PC / Browser</strong>
                    <div style={{ wordBreak: 'break-all', fontSize: '12px', marginTop: '8px', color: '#ddd' }}>
                      {autoGenResult.links?.pc || autoGenResult.url || 'Link tidak tersedia'}
                    </div>
                    <div style={{ display: 'flex', gap: '10px', marginTop: '10px' }}>
                      <button
                        onClick={() => copyToClipboard(autoGenResult.links?.pc || autoGenResult.url, 'Link PC')}
                        style={{ flex: 1, background: '#444', color: '#fff', border: 'none', padding: '8px 16px', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold' }}
                      >
                        Salin
                      </button>
                      <a
                        href={autoGenResult.links?.pc || autoGenResult.url}
                        target="_blank"
                        rel="noreferrer"
                        style={{ flex: 1, background: '#e50914', color: '#fff', border: 'none', padding: '8px 16px', borderRadius: '6px', cursor: 'pointer', textAlign: 'center', textDecoration: 'none', fontWeight: 'bold', display: 'inline-block', boxSizing: 'border-box' }}
                      >
                        Buka
                      </a>
                    </div>
                  </div>
                  {/* Android */}
                  <div style={{ background: '#2a2a2a', padding: '15px', borderRadius: '8px' }}>
                    <strong style={{ color: '#aaa' }}>📱 Android</strong>
                    <div style={{ wordBreak: 'break-all', fontSize: '12px', marginTop: '8px', color: '#ddd' }}>
                      {autoGenResult.links?.android || autoGenResult.url || 'Link tidak tersedia'}
                    </div>
                    <div style={{ display: 'flex', gap: '10px', marginTop: '10px' }}>
                      <button
                        onClick={() => copyToClipboard(autoGenResult.links?.android || autoGenResult.url, 'Link Android')}
                        style={{ flex: 1, background: '#444', color: '#fff', border: 'none', padding: '8px 16px', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold' }}
                      >
                        Salin
                      </button>
                      <a
                        href={autoGenResult.links?.android || autoGenResult.url}
                        target="_blank"
                        rel="noreferrer"
                        style={{ flex: 1, background: '#e50914', color: '#fff', border: 'none', padding: '8px 16px', borderRadius: '6px', cursor: 'pointer', textAlign: 'center', textDecoration: 'none', fontWeight: 'bold', display: 'inline-block', boxSizing: 'border-box' }}
                      >
                        Buka
                      </a>
                    </div>
                  </div>
                  {/* TV */}
                  <div style={{ background: '#2a2a2a', padding: '15px', borderRadius: '8px' }}>
                    <strong style={{ color: '#aaa' }}>📺 TV</strong>
                    <div style={{ wordBreak: 'break-all', fontSize: '12px', marginTop: '8px', color: '#ddd' }}>
                      {autoGenResult.links?.tv || autoGenResult.url || 'Link tidak tersedia'}
                    </div>
                    <div style={{ display: 'flex', gap: '10px', marginTop: '10px' }}>
                      <button
                        onClick={() => copyToClipboard(autoGenResult.links?.tv || autoGenResult.url, 'Link TV')}
                        style={{ flex: 1, background: '#444', color: '#fff', border: 'none', padding: '8px 16px', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold' }}
                      >
                        Salin
                      </button>
                      <a
                        href={autoGenResult.links?.tv || autoGenResult.url}
                        target="_blank"
                        rel="noreferrer"
                        style={{ flex: 1, background: '#e50914', color: '#fff', border: 'none', padding: '8px 16px', borderRadius: '6px', cursor: 'pointer', textAlign: 'center', textDecoration: 'none', fontWeight: 'bold', display: 'inline-block', boxSizing: 'border-box' }}
                      >
                        Buka
                      </a>
                    </div>
                  </div>
                </div>

                {/* SCREENSHOT PREVIEW */}
                <div style={{ marginTop: '20px' }}>
                  <h4 style={{ color: '#aaa' }}>Preview Akun</h4>
                  {screenshotLoading ? (
                    <p style={{ color: '#aaa' }}>Memuat screenshot...</p>
                  ) : screenshotUrl ? (
                    <div>
                      <img src={screenshotUrl} alt="Netflix Account Preview" style={{ width: '100%', borderRadius: '8px' }} onError={() => { setScreenshotUrl(''); }} />
                      <a href={screenshotUrl} target="_blank" rel="noreferrer" style={{ color: '#60a5fa', fontSize: '12px' }}>Buka gambar baru</a>
                    </div>
                  ) : (
                    <p style={{ color: '#aaa' }}>Preview tidak tersedia</p>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB: CONVERTER */}
        {activeTab === 'converter' && (
          <div style={{ background: '#1f1f1f', padding: '30px', borderRadius: '12px' }}>
            <h2 style={{ color: '#fff', marginTop: 0 }}>RAW COOKIES</h2>
            <p style={{ color: '#aaa' }}>{cookieInput.length} CHARS</p>

            {savedCookies.length > 0 && (
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '15px' }}>
                {savedCookies.map((item) => (
                  <div key={item.id} style={{ display: 'flex', alignItems: 'center', gap: '5px', background: '#333', padding: '5px 10px', borderRadius: '6px' }}>
                    <button onClick={() => setCookieInput(item.cookie)} style={{ background: 'transparent', border: 'none', color: '#fff', cursor: 'pointer' }}>{item.name}</button>
                    <button onClick={() => handleDeleteCookie(item.id)} style={{ background: 'transparent', border: 'none', color: '#e50914', cursor: 'pointer', fontWeight: 'bold' }}>✕</button>
                  </div>
                ))}
              </div>
            )}

            <form onSubmit={handleConverterSubmit}>
              <textarea
                value={cookieInput}
                onChange={(e) => setCookieInput(e.target.value)}
                disabled={loading}
                style={{
                  width: '100%', minHeight: '120px', padding: '12px',
                  background: '#2a2a2a', border: '1px solid #444', borderRadius: '8px',
                  color: '#fff', fontFamily: 'monospace', fontSize: '13px',
                  whiteSpace: 'pre-wrap', wordBreak: 'break-all'
                }}
                placeholder="Tempelkan cookie Netflix di sini..."
              />
              <div style={{ display: 'flex', gap: '10px', marginTop: '15px', flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', gap: '5px', flex: 1 }}>
                  <input
                    type="text"
                    placeholder="Nama akun (contoh: Akun Pribadi)"
                    value={newCookieName}
                    onChange={(e) => setNewCookieName(e.target.value)}
                    disabled={loading}
                    style={{ flex: 1, padding: '10px', background: '#2a2a2a', border: '1px solid #444', borderRadius: '6px', color: '#fff' }}
                  />
                  <button type="button" onClick={handleSaveCookie} disabled={loading} style={{ padding: '10px 20px', background: '#444', color: '#fff', border: 'none', borderRadius: '6px', cursor: 'pointer' }}>Simpan</button>
                </div>
                <button type="submit" disabled={loading} style={{ padding: '10px 30px', background: '#e50914', color: '#fff', border: 'none', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer', opacity: loading ? 0.6 : 1 }}>
                  {loading ? 'MEMPROSES...' : '⚡ FORGE TOKEN'}
                </button>
              </div>
            </form>

            {error && <div style={{ background: '#442222', color: '#ffcccc', padding: '15px', borderRadius: '8px', marginTop: '20px' }}>⚠️ {error}</div>}

            {result && (
              <div style={{ background: '#1a2f1a', border: '1px solid #28a745', padding: '20px', borderRadius: '8px', marginTop: '20px' }}>
                <h3 style={{ color: '#4ade80', marginTop: 0 }}>✅ SUKSES!</h3>
                <p style={{ color: '#aaa', fontSize: '14px' }}>URL LOGIN</p>
                <div style={{ wordBreak: 'break-all', background: '#000', padding: '10px', borderRadius: '6px', fontSize: '12px', color: '#ddd', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span>{result.url}</span>
                  <button onClick={() => copyToClipboard(result.url, 'Link')} style={{ background: '#444', color: '#fff', border: 'none', padding: '4px 8px', borderRadius: '4px', cursor: 'pointer', marginLeft: '10px' }}>Salin</button>
                </div>
                <p style={{ color: '#aaa', fontSize: '14px', marginTop: '15px' }}>⏰ KADALUARSA: {result.expiryHuman || 'Tidak diketahui'}</p>
                <p style={{ color: '#aaa', fontSize: '14px' }}>TOKEN</p>
                <div style={{ wordBreak: 'break-all', background: '#000', padding: '10px', borderRadius: '6px', fontSize: '12px', color: '#ddd', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <code>{result.token}</code>
                  <button onClick={() => copyToClipboard(result.token, 'Token')} style={{ background: '#444', color: '#fff', border: 'none', padding: '4px 8px', borderRadius: '4px', cursor: 'pointer', marginLeft: '10px' }}>Salin</button>
                </div>
                {result.profile && (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginTop: '15px', fontSize: '14px' }}>
                    <div><span style={{ color: '#888' }}>Negara:</span> {result.profile.country || '-'}</div>
                    <div><span style={{ color: '#888' }}>Mata Uang:</span> {result.profile.currency || '-'}</div>
                    <div><span style={{ color: '#888' }}>Paket:</span> {result.profile.plan || '-'}</div>
                    <div><span style={{ color: '#888' }}>Email:</span> {result.profile.email || '-'}</div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* TAB: NETSCAPE */}
        {activeTab === 'netscape' && (
          <div style={{ background: '#1f1f1f', padding: '30px', borderRadius: '12px' }}>
            <h2 style={{ color: '#fff', marginTop: 0 }}>NETSCAPE TO RAW CONVERTER</h2>
            <p style={{ color: '#aaa' }}>Tempelkan cookie format Netscape (tab-separated) di bawah, lalu klik "Parse ke Raw".</p>
            <textarea
              value={netscapeInput}
              onChange={(e) => setNetscapeInput(e.target.value)}
              style={{ width: '100%', minHeight: '100px', padding: '12px', background: '#2a2a2a', border: '1px solid #444', borderRadius: '8px', color: '#fff', fontFamily: 'monospace', fontSize: '13px' }}
              placeholder="Tempelkan Netscape cookie di sini..."
            />
            <div style={{ display: 'flex', gap: '10px', marginTop: '15px' }}>
              <button onClick={handleParseNetscape} disabled={netscapeLoading} style={{ padding: '10px 20px', background: '#0070f3', color: '#fff', border: 'none', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer' }}>
                {netscapeLoading ? 'Parsing...' : 'Parse ke Raw'}
              </button>
              {rawCookieResult && (
                <button onClick={handleGenerateFromRaw} disabled={tokenLoading} style={{ padding: '10px 20px', background: '#e50914', color: '#fff', border: 'none', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer' }}>
                  {tokenLoading ? 'Generating...' : '⚡ Generate NFToken'}
                </button>
              )}
            </div>

            {rawCookieResult && (
              <div style={{ background: '#2a2a2a', padding: '15px', borderRadius: '8px', marginTop: '20px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
                  <span style={{ color: '#4ade80' }}>✅ Raw Cookie berhasil:</span>
                  <button onClick={() => copyToClipboard(rawCookieResult, 'Raw Cookie')} style={{ background: '#444', color: '#fff', border: 'none', padding: '4px 8px', borderRadius: '4px', cursor: 'pointer' }}>Salin</button>
                </div>
                <code style={{ wordBreak: 'break-all', color: '#ddd', fontSize: '12px' }}>{rawCookieResult}</code>
              </div>
            )}

            {netscapeError && <div style={{ background: '#442222', color: '#ffcccc', padding: '15px', borderRadius: '8px', marginTop: '20px' }}>⚠️ {netscapeError}</div>}

            {tokenResult && (
              <div style={{ background: '#1a2f1a', border: '1px solid #28a745', padding: '20px', borderRadius: '8px', marginTop: '20px' }}>
                <h3 style={{ color: '#4ade80', marginTop: 0 }}>✅ SUKSES!</h3>
                <p style={{ color: '#aaa', fontSize: '14px' }}>URL LOGIN</p>
                <div style={{ wordBreak: 'break-all', background: '#000', padding: '10px', borderRadius: '6px', fontSize: '12px', color: '#ddd', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span>{tokenResult.url}</span>
                  <button onClick={() => copyToClipboard(tokenResult.url, 'Link')} style={{ background: '#444', color: '#fff', border: 'none', padding: '4px 8px', borderRadius: '4px', cursor: 'pointer', marginLeft: '10px' }}>Salin</button>
                </div>
                <p style={{ color: '#aaa', fontSize: '14px', marginTop: '15px' }}>⏰ KADALUARSA: {tokenResult.expiryHuman || 'Tidak diketahui'}</p>
                {tokenResult.profile && (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginTop: '15px', fontSize: '14px' }}>
                    <div><span style={{ color: '#888' }}>Negara:</span> {tokenResult.profile.country || '-'}</div>
                    <div><span style={{ color: '#888' }}>Paket:</span> {tokenResult.profile.plan || '-'}</div>
                    <div><span style={{ color: '#888' }}>Email:</span> {tokenResult.profile.email || '-'}</div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* TAB: INFO */}
        {activeTab === 'info' && (
          <div style={{ background: '#1f1f1f', padding: '30px', borderRadius: '12px', color: '#ddd' }}>
            <h2 style={{ color: '#fff', marginTop: 0 }}>PANDUAN PENGGUNAAN</h2>

            <h3 style={{ color: '#e50914' }}>Apa itu NFToken?</h3>
            <p>NFToken (Netflix Token) adalah tautan khusus yang memungkinkan akses instan ke akun Netflix tanpa perlu memasukkan email dan password. Cukup buka tautan di perangkat yang diinginkan, dan Anda akan langsung masuk ke akun Netflix.</p>

            <h3 style={{ color: '#e50914' }}>⚡ Fitur yang Tersedia</h3>
            <ul>
              <li><strong>Auto Generate</strong> — Generate link dari database yang tersedia (anti Hold Pay).</li>
              <li><strong>Converter</strong> — Konversi cookie manual (JSON, Object, Raw String) menjadi NFToken.</li>
              <li><strong>Netscape Converter</strong> — Konversi cookie format Netscape (.txt) ke Raw Cookie, lalu generate token.</li>
            </ul>

            <h3 style={{ color: '#e50914' }}>Cara Mendapatkan Cookie dengan Cookie-Editor</h3>
            <ol>
              <li>Instal Ekstensi Cookie-Editor (Chrome, Firefox, Edge).</li>
              <li>Login ke Netflix.</li>
              <li>Buka Cookie-Editor, klik "Export" dan pilih format JSON/Netscape/Header String.</li>
              <li>Tempelkan hasil ekspor ke tab yang sesuai di NFTOKEN.</li>
            </ol>
          </div>
        )}

        {/* FOOTER */}
        <footer style={{ textAlign: 'center', marginTop: '40px', color: '#555', fontSize: '12px' }}>
          © 2026 NFTOKEN
        </footer>
      </div>
    </>
  );
}
