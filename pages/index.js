// pages/index.js
import { useState } from 'react';
import Head from 'next/head';

export default function Home() {
  const [cookieInput, setCookieInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [autoLoading, setAutoLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [toast, setToast] = useState(null);

  const showToast = (msg, type = 'info') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  // Pengaman Fetch: Mencegah crash jika server mengembalikan HTML (bukan JSON)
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

  const handleConvert = async (e) => {
    e.preventDefault();
    if (!cookieInput.trim()) return;

    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const data = await safeFetch('/api/convert', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cookie: cookieInput.trim() }),
      });
      
      setResult(data);
      showToast('Berhasil generate NFToken!', 'success');
    } catch (err) {
      setError(err.message);
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleAutoGenerate = async () => {
    setAutoLoading(true);
    setError(null);
    setResult(null);

    try {
      const data = await safeFetch('/api/auto-generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      
      setResult(data);
      showToast('Berhasil mendapatkan akun!', 'success');
    } catch (err) {
      setError(err.message);
      showToast(err.message, 'error');
    } finally {
      setAutoLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-900 text-white flex flex-col items-center p-4">
      <Head>
        <title>NFToken Generator</title>
      </Head>

      {/* Toast Notification */}
      {toast && (
        <div className={`fixed top-4 px-4 py-2 rounded shadow-lg ${toast.type === 'error' ? 'bg-red-600' : 'bg-green-600'}`}>
          {toast.msg}
        </div>
      )}

      <div className="w-full max-w-2xl mt-10 bg-gray-800 p-6 rounded-lg shadow-xl">
        <h1 className="text-2xl font-bold mb-6 text-center text-red-500">Netflix NFToken Generator</h1>
        
        {/* Form Input Manual */}
        <form onSubmit={handleConvert} className="mb-6">
          <label className="block text-sm font-medium mb-2">Paste Cookie Netflix (.txt)</label>
          <textarea
            className="w-full p-3 bg-gray-700 rounded border border-gray-600 focus:border-red-500 text-sm"
            rows="4"
            placeholder="NetflixId=...; SecureNetflixId=...;"
            value={cookieInput}
            onChange={(e) => setCookieInput(e.target.value)}
          />
          <button
            type="submit"
            disabled={loading || !cookieInput.trim()}
            className="mt-3 w-full bg-red-600 hover:bg-red-700 disabled:bg-gray-600 text-white font-bold py-2 rounded"
          >
            {loading ? 'Memproses...' : 'Convert Manual'}
          </button>
        </form>

        <div className="relative flex py-2 items-center mb-6">
          <div className="flex-grow border-t border-gray-600"></div>
          <span className="flex-shrink-0 mx-4 text-gray-400">ATAU</span>
          <div className="flex-grow border-t border-gray-600"></div>
        </div>

        {/* Auto Generate Button */}
        <button
          onClick={handleAutoGenerate}
          disabled={autoLoading}
          className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 text-white font-bold py-3 rounded mb-6"
        >
          {autoLoading ? 'Mencari Akun Valid...' : '🎲 Auto-Generate dari Database'}
        </button>

        {/* Error Message */}
        {error && (
          <div className="bg-red-900 border border-red-700 p-4 rounded text-sm mb-4">
            <strong>Error:</strong> {error}
          </div>
        )}

        {/* Result Area */}
        {result && (
          <div className="bg-green-900 border border-green-700 p-4 rounded">
            <h2 className="font-bold text-lg mb-2">NFToken Berhasil Dibuat!</h2>
            <div className="bg-gray-900 p-3 rounded break-all text-sm font-mono mb-3">
              {result.url}
            </div>
            
            <div className="grid grid-cols-2 gap-2 text-sm">
              <div>
                <span className="text-gray-400">Negara:</span> {result.profile?.country || '-'}
              </div>
              <div>
                <span className="text-gray-400">Plan:</span> {result.profile?.plan || '-'}
              </div>
              <div className="col-span-2">
                <span className="text-gray-400">Expired:</span> {result.expiryHuman}
              </div>
            </div>

            <a 
              href={result.url} 
              target="_blank" 
              rel="noreferrer"
              className="mt-4 block text-center bg-green-600 hover:bg-green-700 py-2 rounded font-bold"
            >
              Buka Link Netflix
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
