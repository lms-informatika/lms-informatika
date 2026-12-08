// =======================================================
// KONFIGURASI BACKEND GOOGLE SHEETS & GOOGLE DRIVE
// Portal Informatika
// =======================================================
const GAS_WEBAPP_URL = 'https://script.google.com/macros/s/AKfycbxQhFkBFk0L7jrwoJ8c9FbcCKaBVoxWncVYVVe6TvHE02GYC6zNLmBCk-L37XCbA1YNlg/exec';

// Pemanggil JSONP internal untuk aksi baca/tulis standar
function callGASRaw(action, payload = {}) {
  return new Promise((resolve, reject) => {
    const callbackName = 'gas_cb_' + Date.now() + '_' + Math.floor(Math.random() * 10000);
    const script = document.createElement('script');
    let settled = false;

    const cleanup = () => {
      if (window[callbackName]) delete window[callbackName];
      if (script && script.parentNode) script.parentNode.removeChild(script);
    };

    const timeout = setTimeout(() => {
      if (!settled) {
        settled = true;
        cleanup();
        reject(new Error('Koneksi ke server Google Apps Script melebihi batas waktu.'));
      }
    }, 25000);

    window[callbackName] = function (result) {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      cleanup();
      if (result && result.error) reject(new Error(result.error));
      else resolve(result ? result.data : {});
    };

    script.onerror = function () {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      cleanup();
      reject(new Error('Gagal terhubung ke server Google Apps Script.'));
    };

    script.src = `${GAS_WEBAPP_URL}?action=${encodeURIComponent(action)}&payload=${encodeURIComponent(JSON.stringify(payload))}&callback=${callbackName}`;
    document.body.appendChild(script);
  });
}

// Fungsi utama pemanggil API Google Apps Script
async function callGAS(action, payload = {}) {
  // 1. Upload file ke Google Drive menggunakan POST
  if (action === 'upload_file') {
    const rawBase64 = payload.base64Data || payload.data || '';
    if (!rawBase64) {
      throw new Error('Data file tidak terbaca (kosong). Silakan pilih ulang file.');
    }

    const fileName = payload.fileName || payload.name || 'tugas_siswa';
    const mimeType = payload.mimeType || payload.type || 'application/octet-stream';

    const normalizedPayload = {
      fileName,
      name: fileName,
      mimeType,
      type: mimeType,
      base64Data: rawBase64,
      data: rawBase64
    };

    const res = await fetch(GAS_WEBAPP_URL, {
      method: 'POST',
      redirect: 'follow',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: 'upload_file',
        payload: normalizedPayload,
        data: normalizedPayload,
        fileName,
        mimeType,
        base64Data: rawBase64
      })
    });

    const text = await res.text();
    let result = {};
    try {
      result = JSON.parse(text);
    } catch (_) {
      throw new Error('Respons server tidak valid saat mengunggah file.');
    }
    if (result.error) throw new Error(result.error);
    return result.data;
  }

  // 2. Semua aksi standar (login, get_all, insert, update, delete, upsert_absensi, dll.)
  return await callGASRaw(action, payload);
}

// Helper membaca file lokal menjadi Base64 untuk diunggah ke Google Drive
function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    if (!file) return reject(new Error('File belum dipilih.'));
    const reader = new FileReader();
    reader.onload = () => {
      const resStr = String(reader.result || '');
      const parts = resStr.split(',');
      const b64 = parts.length > 1 ? parts[1] : resStr;
      if (!b64) return reject(new Error('Isi file kosong atau tidak dapat dibaca.'));
      resolve(b64);
    };
    reader.onerror = () => reject(new Error('Gagal membaca file dari perangkat.'));
    reader.readAsDataURL(file);
  });
}
