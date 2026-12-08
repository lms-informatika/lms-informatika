// =======================================================
// KONFIGURASI BACKEND GOOGLE SHEETS & GOOGLE DRIVE
// =======================================================
const GAS_WEBAPP_URL = 'https://script.google.com/macros/s/AKfycbxQhFkBFk0L7jrwoJ8c9FbcCKaBVoxWncVYVVe6TvHE02GYC6zNLmBCk-L37XCbA1YNlg/exec';

// Fungsi utama pemanggil API Google Apps Script
function callGAS(action, payload = {}) {
  // Upload file ke Google Drive menggunakan POST agar menerima link asli Google Drive
  if (action === 'upload_file') {
    return fetch(GAS_WEBAPP_URL, {
      method: 'POST',
      redirect: 'follow',
      body: JSON.stringify({ action, payload })
    })
      .then(res => res.json())
      .then(result => {
        if (result.error) throw new Error(result.error);
        return result.data;
      });
  }

  // Semua aksi lain (login, get_all, insert, update, delete) menggunakan JSONP (bebas blokir CORS)
  return new Promise((resolve, reject) => {
    const callbackName = 'gas_cb_' + Date.now() + '_' + Math.floor(Math.random() * 10000);
    const script = document.createElement('script');

    window[callbackName] = function(result) {
      delete window[callbackName];
      document.body.removeChild(script);
      if (result.error) reject(new Error(result.error));
      else resolve(result.data);
    };

    script.onerror = function() {
      delete window[callbackName];
      document.body.removeChild(script);
      reject(new Error('Gagal terhubung ke server Google Apps Script.'));
    };

    script.src = `${GAS_WEBAPP_URL}?action=${encodeURIComponent(action)}&payload=${encodeURIComponent(JSON.stringify(payload))}&callback=${callbackName}`;
    document.body.appendChild(script);
  });
}

// Helper membaca file lokal menjadi Base64 untuk diunggah ke Google Drive
function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.split(',')[1]);
    reader.onerror = err => reject(err);
    reader.readAsDataURL(file);
  });
}