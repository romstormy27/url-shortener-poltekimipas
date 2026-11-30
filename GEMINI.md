# Aturan Workspace: url-shortener

- Jika melakukan perubahan kode/UI yang memengaruhi aplikasi web Next.js, periksa apakah server produksi (`next-server` / `npm run start`) sedang berjalan.
- Apabila server produksi sedang berjalan, jangan berhenti hanya pada pengecekan tipe (`tsc --noEmit`): jalankan `npm run build` lalu restart proses `npm run start` agar perubahan langsung terlihat oleh pengguna.
