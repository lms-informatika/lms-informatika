// =======================================================
// KONFIGURASI BACKEND GOOGLE SHEETS & GOOGLE DRIVE
// LMS Informatika - SMP Negeri 1 Sukaresmi
// =======================================================
const GAS_WEBAPP_URL = 'https://script.google.com/macros/s/AKfycbxQhFkBFk0L7jrwoJ8c9FbcCKaBVoxWncVYVVe6TvHE02GYC6zNLmBCk-L37XCbA1YNlg/exec';

// Pemanggil JSONP internal dengan fallback bila action khusus belum terdaftar di Code.gs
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
    }, 20000);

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
    const res = await fetch(GAS_WEBAPP_URL, {
      method: 'POST',
      redirect: 'follow',
      body: JSON.stringify({ action, payload })
    });
    const result = await res.json();
    if (result.error) throw new Error(result.error);
    return result.data;
  }

  // 2. Kompatibilitas upsert_nilai_pc ke sheet 'nilai_pc' (bila Code.gs belum punya handler khusus)
  if (action === 'upsert_nilai_pc') {
    try {
      return await callGASRaw('upsert_nilai_pc', payload);
    } catch (err) {
      const msg = String(err.message || '').toLowerCase();
      if (!msg.includes('unknown') && !msg.includes('action') && !msg.includes('tidak dikenal')) {
        throw err;
      }
      const existingAll = await callGASRaw('get_all');
      const listPC = Array.isArray(existingAll.nilai_pc) ? existingAll.nilai_pc : [];
      const found = listPC.find(item => String(item.user_id) === String(payload.user_id));

      const recordData = {
        user_id: payload.user_id,
        kelas: payload.kelas,
        p1: payload.p1 === '' ? '' : Number(payload.p1),
        p2: payload.p2 === '' ? '' : Number(payload.p2),
        c: payload.c === '' ? '' : Number(payload.c)
      };

      if (found && found.id) {
        return await callGASRaw('update', {
          table: 'nilai_pc',
          id: found.id,
          updates: recordData
        });
      }
      return await callGASRaw('insert', {
        table: 'nilai_pc',
        record: recordData
      });
    }
  }

  // 3. Semua aksi standar (login, get_all, insert, update, delete, upsert_absensi, dll.)
  return await callGASRaw(action, payload);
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
