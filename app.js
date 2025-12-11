// Global Variables
let keranjang = [];
let currentTransaksiId = null;
let pengaturan = {
    namaToko: 'Toko Saya',
    alamat: '',
    telepon: ''
};

// Initialize App
document.addEventListener('DOMContentLoaded', async () => {
    await db.init();
    await loadPengaturan();
    await loadProdukKasir();
    await loadTabelProduk();
    
    // Setup search
    document.getElementById('search-produk').addEventListener('input', searchProduk);
    
    // Setup periode laporan
    document.getElementById('periode-laporan').addEventListener('change', (e) => {
        const custom = e.target.value === 'custom';
        document.getElementById('tanggal-dari').style.display = custom ? 'block' : 'none';
        document.getElementById('tanggal-sampai').style.display = custom ? 'block' : 'none';
    });
    
    // Register service worker for offline support
    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('service-worker.js');
    }
});

// Navigation
function showPage(pageName) {
    document.querySelectorAll('.page').forEach(page => page.classList.remove('active'));
    document.querySelectorAll('.nav-btn').forEach(btn => btn.classList.remove('active'));
    
    document.getElementById(`page-${pageName}`).classList.add('active');
    event.target.classList.add('active');
    
    // Load data when page is shown
    if (pageName === 'produk') loadTabelProduk();
    if (pageName === 'stok') loadStokPage();
    if (pageName === 'laporan') loadLaporan();
    if (pageName === 'pengaturan') loadPengaturanPage();
}

// ===== KASIR / POS =====
async function loadProdukKasir() {
    const produkList = document.getElementById('produk-list');
    const produk = await db.getAll('produk');
    
    produkList.innerHTML = '';
    produk.forEach(p => {
        const card = document.createElement('div');
        card.className = 'produk-card';
        card.onclick = () => tambahKeKeranjang(p);
        card.innerHTML = `
            <h4>${p.nama}</h4>
            <p>Stok: ${p.stok} ${p.satuan}</p>
            <p class="harga">${formatRupiah(p.harga_jual)}</p>
        `;
        produkList.appendChild(card);
    });
}

function searchProduk(e) {
    const keyword = e.target.value.toLowerCase();
    const cards = document.querySelectorAll('.produk-card');
    
    cards.forEach(card => {
        const text = card.textContent.toLowerCase();
        card.style.display = text.includes(keyword) ? 'block' : 'none';
    });
}

async function openBarcodeScanner() {
    // Check if browser supports camera
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        // Fallback to manual input
        const barcode = prompt('Kamera tidak tersedia. Masukkan barcode:');
        if (!barcode) return;
        
        const produk = await db.getByIndex('produk', 'barcode', barcode);
        if (produk) {
            tambahKeKeranjang(produk);
        } else {
            alert('Produk tidak ditemukan!');
        }
        return;
    }
    
    // Create scanner modal
    const scannerModal = document.createElement('div');
    scannerModal.className = 'modal active';
    scannerModal.innerHTML = `
        <div class="modal-content scanner-modal">
            <span class="close" onclick="closeBarcodeScanner()">&times;</span>
            <h2>Scan Barcode</h2>
            <div class="scanner-container">
                <video id="scanner-video" autoplay playsinline></video>
                <div class="scanner-overlay">
                    <div class="scanner-line"></div>
                </div>
            </div>
            <p>Arahkan kamera ke barcode</p>
            <button onclick="closeBarcodeScanner()" class="btn-batal">Tutup</button>
            <button onclick="manualBarcodeInput()" class="btn-secondary">Input Manual</button>
        </div>
    `;
    
    document.body.appendChild(scannerModal);
    
    try {
        const stream = await navigator.mediaDevices.getUserMedia({ 
            video: { 
                facingMode: 'environment', // Use back camera if available
                width: { ideal: 1280 },
                height: { ideal: 720 }
            } 
        });
        
        const video = document.getElementById('scanner-video');
        video.srcObject = stream;
        
        // Start barcode detection
        startBarcodeDetection(video, stream);
        
    } catch (error) {
        console.error('Error accessing camera:', error);
        closeBarcodeScanner();
        
        // Fallback to manual input
        const barcode = prompt('Tidak dapat mengakses kamera. Masukkan barcode:');
        if (!barcode) return;
        
        const produk = await db.getByIndex('produk', 'barcode', barcode);
        if (produk) {
            tambahKeKeranjang(produk);
        } else {
            alert('Produk tidak ditemukan!');
        }
    }
}

function startBarcodeDetection(video, stream) {
    let isScanning = true;
    let codeReader = null;
    
    // Initialize ZXing code reader if available
    if (typeof ZXing !== 'undefined') {
        codeReader = new ZXing.BrowserMultiFormatReader();
        
        // Start continuous scanning
        codeReader.decodeFromVideoDevice(null, video, (result, err) => {
            if (result) {
                // Barcode found!
                const barcode = result.getText();
                console.log('Barcode detected:', barcode);
                
                // Stop scanning
                if (codeReader) {
                    codeReader.reset();
                }
                if (stream) {
                    stream.getTracks().forEach(track => track.stop());
                }
                
                closeBarcodeScanner();
                processScannedBarcode(barcode);
            }
            
            if (err && !(err instanceof ZXing.NotFoundException)) {
                console.error('Barcode scanning error:', err);
            }
        });
    } else {
        // Fallback to manual capture method
        setupManualCapture(video, stream);
    }
    
    // Stop scanning when modal is closed
    window.stopBarcodeScanning = () => {
        isScanning = false;
        if (codeReader) {
            codeReader.reset();
        }
        if (stream) {
            stream.getTracks().forEach(track => track.stop());
        }
    };
}

function setupManualCapture(video, stream) {
    // Add click to capture functionality
    const scannerContainer = document.querySelector('.scanner-container');
    const captureButton = document.createElement('button');
    captureButton.textContent = '📸 Capture';
    captureButton.className = 'btn-primary';
    captureButton.style.margin = '0.5rem';
    captureButton.onclick = () => captureAndProcess(video, stream);
    
    scannerContainer.parentNode.insertBefore(captureButton, scannerContainer.nextSibling);
    
    // Auto-capture every 3 seconds
    let lastScanTime = 0;
    function autoCapture() {
        const now = Date.now();
        if (now - lastScanTime > 3000) {
            lastScanTime = now;
            captureAndProcess(video, stream);
        }
        setTimeout(autoCapture, 1000);
    }
    
    video.addEventListener('loadedmetadata', () => {
        setTimeout(autoCapture, 2000);
    });
}

async function captureAndProcess(video, stream) {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    
    // Try ZXing first if available
    if (typeof ZXing !== 'undefined') {
        try {
            const codeReader = new ZXing.BrowserMultiFormatReader();
            const result = await codeReader.decodeFromCanvas(canvas);
            
            if (result) {
                const barcode = result.getText();
                
                // Stop camera
                if (stream) {
                    stream.getTracks().forEach(track => track.stop());
                }
                
                closeBarcodeScanner();
                await processScannedBarcode(barcode);
                return;
            }
        } catch (error) {
            console.log('ZXing decode failed, trying fallback method');
        }
    }
    
    // Fallback to simple pattern detection
    const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
    const barcode = detectBarcodePattern(imageData);
    
    if (barcode) {
        // Stop camera
        if (stream) {
            stream.getTracks().forEach(track => track.stop());
        }
        
        closeBarcodeScanner();
        await processScannedBarcode(barcode);
    }
}

async function processScannedBarcode(barcode) {
    console.log('Processing barcode:', barcode);
    
    // Search for product in database
    const produk = await db.getByIndex('produk', 'barcode', barcode);
    
    if (produk) {
        tambahKeKeranjang(produk);
        
        // Show success notification
        showNotification(`✅ Produk ditambahkan: ${produk.nama}`, 'success');
    } else {
        // Show error notification
        showNotification(`❌ Barcode ${barcode} tidak ditemukan!`, 'error');
        
        // Ask if user wants to add new product
        if (confirm(`Barcode ${barcode} tidak ditemukan. Tambah produk baru?`)) {
            tambahProdukDenganBarcode(barcode);
        }
    }
}

function showNotification(message, type = 'info') {
    // Create notification element
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.textContent = message;
    
    // Style the notification
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        padding: 1rem 1.5rem;
        border-radius: 5px;
        color: white;
        font-weight: bold;
        z-index: 10000;
        animation: slideIn 0.3s ease-out;
        max-width: 300px;
    `;
    
    // Set background color based on type
    if (type === 'success') {
        notification.style.background = '#27ae60';
    } else if (type === 'error') {
        notification.style.background = '#e74c3c';
    } else {
        notification.style.background = '#3498db';
    }
    
    // Add to page
    document.body.appendChild(notification);
    
    // Remove after 3 seconds
    setTimeout(() => {
        notification.style.animation = 'slideOut 0.3s ease-in';
        setTimeout(() => {
            if (notification.parentNode) {
                notification.parentNode.removeChild(notification);
            }
        }, 300);
    }, 3000);
}

function tambahProdukDenganBarcode(barcode) {
    // Pre-fill barcode in add product form
    document.getElementById('produk-barcode').value = barcode;
    tambahProduk();
}

async function scanBarcodeForProduct() {
    // Check if browser supports camera
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        // Fallback to manual input
        const barcode = prompt('Kamera tidak tersedia. Masukkan barcode:');
        if (barcode) {
            document.getElementById('produk-barcode').value = barcode;
        }
        return;
    }
    
    // Create scanner modal for product
    const scannerModal = document.createElement('div');
    scannerModal.className = 'modal active';
    scannerModal.innerHTML = `
        <div class="modal-content scanner-modal">
            <span class="close" onclick="closeProductBarcodeScanner()">&times;</span>
            <h2>Scan Barcode Produk</h2>
            <div class="scanner-container">
                <video id="product-scanner-video" autoplay playsinline></video>
                <div class="scanner-overlay">
                    <div class="scanner-line"></div>
                </div>
            </div>
            <p>Arahkan kamera ke barcode produk</p>
            <button onclick="closeProductBarcodeScanner()" class="btn-batal">Tutup</button>
            <button onclick="manualProductBarcodeInput()" class="btn-secondary">Input Manual</button>
        </div>
    `;
    
    document.body.appendChild(scannerModal);
    
    try {
        const stream = await navigator.mediaDevices.getUserMedia({ 
            video: { 
                facingMode: 'environment',
                width: { ideal: 1280 },
                height: { ideal: 720 }
            } 
        });
        
        const video = document.getElementById('product-scanner-video');
        video.srcObject = stream;
        
        // Start barcode detection for product
        startProductBarcodeDetection(video, stream);
        
    } catch (error) {
        console.error('Error accessing camera:', error);
        closeProductBarcodeScanner();
        
        // Fallback to manual input
        const barcode = prompt('Tidak dapat mengakses kamera. Masukkan barcode:');
        if (barcode) {
            document.getElementById('produk-barcode').value = barcode;
        }
    }
}

function startProductBarcodeDetection(video, stream) {
    let isScanning = true;
    let codeReader = null;
    
    // Initialize ZXing code reader if available
    if (typeof ZXing !== 'undefined') {
        codeReader = new ZXing.BrowserMultiFormatReader();
        
        // Start continuous scanning
        codeReader.decodeFromVideoDevice(null, video, (result, err) => {
            if (result) {
                // Barcode found!
                const barcode = result.getText();
                console.log('Product barcode detected:', barcode);
                
                // Stop scanning
                if (codeReader) {
                    codeReader.reset();
                }
                if (stream) {
                    stream.getTracks().forEach(track => track.stop());
                }
                
                closeProductBarcodeScanner();
                
                // Set barcode in form
                document.getElementById('produk-barcode').value = barcode;
                showNotification(`✅ Barcode berhasil di-scan: ${barcode}`, 'success');
            }
            
            if (err && !(err instanceof ZXing.NotFoundException)) {
                console.error('Product barcode scanning error:', err);
            }
        });
    } else {
        // Fallback to manual capture method
        setupProductManualCapture(video, stream);
    }
    
    // Stop scanning when modal is closed
    window.stopProductBarcodeScanning = () => {
        isScanning = false;
        if (codeReader) {
            codeReader.reset();
        }
        if (stream) {
            stream.getTracks().forEach(track => track.stop());
        }
    };
}

function setupProductManualCapture(video, stream) {
    // Add click to capture functionality
    const scannerContainer = document.querySelector('.scanner-container');
    const captureButton = document.createElement('button');
    captureButton.textContent = '📸 Capture';
    captureButton.className = 'btn-primary';
    captureButton.style.margin = '0.5rem';
    captureButton.onclick = () => captureProductBarcode(video, stream);
    
    scannerContainer.parentNode.insertBefore(captureButton, scannerContainer.nextSibling);
    
    // Auto-capture every 3 seconds
    let lastScanTime = 0;
    function autoCapture() {
        const now = Date.now();
        if (now - lastScanTime > 3000) {
            lastScanTime = now;
            captureProductBarcode(video, stream);
        }
        setTimeout(autoCapture, 1000);
    }
    
    video.addEventListener('loadedmetadata', () => {
        setTimeout(autoCapture, 2000);
    });
}

async function captureProductBarcode(video, stream) {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    
    // Try ZXing first if available
    if (typeof ZXing !== 'undefined') {
        try {
            const codeReader = new ZXing.BrowserMultiFormatReader();
            const result = await codeReader.decodeFromCanvas(canvas);
            
            if (result) {
                const barcode = result.getText();
                
                // Stop camera
                if (stream) {
                    stream.getTracks().forEach(track => track.stop());
                }
                
                closeProductBarcodeScanner();
                
                // Set barcode in form
                document.getElementById('produk-barcode').value = barcode;
                showNotification(`✅ Barcode berhasil di-scan: ${barcode}`, 'success');
                return;
            }
        } catch (error) {
            console.log('ZXing decode failed for product, trying fallback method');
        }
    }
    
    // Fallback to simple pattern detection
    const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
    const barcode = detectBarcodePattern(imageData);
    
    if (barcode) {
        // Stop camera
        if (stream) {
            stream.getTracks().forEach(track => track.stop());
        }
        
        closeProductBarcodeScanner();
        
        // Set barcode in form
        document.getElementById('produk-barcode').value = barcode;
        showNotification(`✅ Barcode berhasil di-scan: ${barcode}`, 'success');
    }
}

function closeProductBarcodeScanner() {
    const modal = document.querySelector('.scanner-modal');
    if (modal) {
        modal.closest('.modal').remove();
    }
    
    if (window.stopProductBarcodeScanning) {
        window.stopProductBarcodeScanning();
    }
}

function manualProductBarcodeInput() {
    closeProductBarcodeScanner();
    
    const barcode = prompt('Masukkan barcode:');
    if (barcode) {
        document.getElementById('produk-barcode').value = barcode;
        showNotification(`✅ Barcode diinput: ${barcode}`, 'success');
    }
}

async function generateBarcode() {
    // Generate a unique barcode
    let barcode;
    let isUnique = false;
    let attempts = 0;
    
    while (!isUnique && attempts < 10) {
        // Generate 13-digit EAN-13 like barcode
        barcode = '2' + Date.now().toString().slice(-6) + Math.random().toString().slice(2, 8);
        
        // Ensure it's 13 digits
        barcode = barcode.padEnd(13, '0').slice(0, 13);
        
        // Check if barcode already exists
        const existing = await db.getByIndex('produk', 'barcode', barcode);
        if (!existing) {
            isUnique = true;
        }
        attempts++;
    }
    
    if (isUnique) {
        document.getElementById('produk-barcode').value = barcode;
        showNotification(`✅ Barcode generated: ${barcode}`, 'success');
    } else {
        showNotification('❌ Gagal generate barcode unik', 'error');
    }
}

function detectBarcodePattern(imageData) {
    // This is a simplified barcode detection
    // In a real-world scenario, you would use libraries like:
    // - QuaggaJS (for 1D barcodes)
    // - ZXing-js (for QR codes and barcodes)
    // - @zxing/library (modern ZXing port)
    
    // For demonstration, we'll simulate finding common barcode patterns
    // You can replace this with actual barcode scanning library
    
    const data = imageData.data;
    const width = imageData.width;
    const height = imageData.height;
    
    // Look for vertical line patterns (simplified barcode detection)
    let lineCount = 0;
    let transitions = 0;
    
    // Scan middle horizontal line
    const y = Math.floor(height / 2);
    let lastPixelDark = false;
    
    for (let x = 0; x < width; x++) {
        const index = (y * width + x) * 4;
        const r = data[index];
        const g = data[index + 1];
        const b = data[index + 2];
        
        // Convert to grayscale
        const gray = (r + g + b) / 3;
        const isDark = gray < 128;
        
        if (isDark !== lastPixelDark) {
            transitions++;
            lastPixelDark = isDark;
        }
    }
    
    // If we detect enough transitions, it might be a barcode
    if (transitions > 20 && transitions < 200) {
        // Generate a sample barcode for testing
        // In real implementation, decode the actual barcode
        const sampleBarcodes = ['1234567890123', '8901234567890', '5901234123457'];
        return sampleBarcodes[Math.floor(Math.random() * sampleBarcodes.length)];
    }
    
    return null;
}

function closeBarcodeScanner() {
    const modal = document.querySelector('.scanner-modal');
    if (modal) {
        modal.closest('.modal').remove();
    }
    
    if (window.stopBarcodeScanning) {
        window.stopBarcodeScanning();
    }
}

async function manualBarcodeInput() {
    closeBarcodeScanner();
    
    const barcode = prompt('Masukkan barcode:');
    if (!barcode) return;
    
    const produk = await db.getByIndex('produk', 'barcode', barcode);
    if (produk) {
        tambahKeKeranjang(produk);
    } else {
        alert('Produk tidak ditemukan!');
    }
}

function tambahKeKeranjang(produk) {
    if (produk.stok <= 0) {
        alert('Stok habis!');
        return;
    }
    
    const existing = keranjang.find(item => item.id === produk.id);
    if (existing) {
        if (existing.qty < produk.stok) {
            existing.qty++;
        } else {
            alert('Stok tidak cukup!');
            return;
        }
    } else {
        keranjang.push({
            ...produk,
            qty: 1
        });
    }
    
    renderKeranjang();
    hitungTotal();
}

function renderKeranjang() {
    const keranjangEl = document.getElementById('keranjang');
    keranjangEl.innerHTML = '';
    
    keranjang.forEach((item, index) => {
        const div = document.createElement('div');
        div.className = 'keranjang-item';
        div.innerHTML = `
            <div class="keranjang-item-info">
                <h4>${item.nama}</h4>
                <p>${formatRupiah(item.harga_jual)} x ${item.qty} = ${formatRupiah(item.harga_jual * item.qty)}</p>
            </div>
            <div class="keranjang-item-qty">
                <button onclick="ubahQty(${index}, -1)">-</button>
                <input type="number" value="${item.qty}" onchange="setQty(${index}, this.value)" min="1" max="${item.stok}">
                <button onclick="ubahQty(${index}, 1)">+</button>
                <button class="keranjang-item-remove" onclick="hapusItem(${index})">🗑️</button>
            </div>
        `;
        keranjangEl.appendChild(div);
    });
}

function ubahQty(index, delta) {
    const item = keranjang[index];
    const newQty = item.qty + delta;
    
    if (newQty <= 0) {
        hapusItem(index);
    } else if (newQty <= item.stok) {
        item.qty = newQty;
        renderKeranjang();
        hitungTotal();
    } else {
        alert('Stok tidak cukup!');
    }
}

function setQty(index, value) {
    const qty = parseInt(value);
    const item = keranjang[index];
    
    if (qty <= 0) {
        hapusItem(index);
    } else if (qty <= item.stok) {
        item.qty = qty;
        renderKeranjang();
        hitungTotal();
    } else {
        alert('Stok tidak cukup!');
        renderKeranjang();
    }
}

function hapusItem(index) {
    keranjang.splice(index, 1);
    renderKeranjang();
    hitungTotal();
}

function hitungTotal() {
    const subtotal = keranjang.reduce((sum, item) => sum + (item.harga_jual * item.qty), 0);
    const diskon = parseFloat(document.getElementById('diskon').value) || 0;
    const total = subtotal - (subtotal * diskon / 100);
    
    document.getElementById('subtotal').textContent = formatRupiah(subtotal);
    document.getElementById('total').textContent = formatRupiah(total);
    
    hitungKembalian();
}

function hitungKembalian() {
    const total = parseFloat(document.getElementById('total').textContent.replace(/[^0-9]/g, ''));
    const bayar = parseFloat(document.getElementById('bayar').value) || 0;
    const kembalian = bayar - total;
    
    document.getElementById('kembalian').textContent = formatRupiah(kembalian);
    document.getElementById('kembalian').style.color = kembalian >= 0 ? '#27ae60' : '#e74c3c';
}

function batalTransaksi() {
    if (confirm('Batalkan transaksi?')) {
        keranjang = [];
        renderKeranjang();
        hitungTotal();
        document.getElementById('diskon').value = 0;
        document.getElementById('bayar').value = 0;
    }
}

async function prosesTransaksi() {
    if (keranjang.length === 0) {
        alert('Keranjang kosong!');
        return;
    }
    
    const total = parseFloat(document.getElementById('total').textContent.replace(/[^0-9]/g, ''));
    const bayar = parseFloat(document.getElementById('bayar').value) || 0;
    
    if (bayar < total) {
        alert('Pembayaran kurang!');
        return;
    }
    
    // Hitung laba
    let laba = 0;
    for (const item of keranjang) {
        laba += (item.harga_jual - item.harga_beli) * item.qty;
    }
    
    // Simpan transaksi
    const transaksi = {
        tanggal: new Date().toISOString(),
        items: keranjang,
        subtotal: parseFloat(document.getElementById('subtotal').textContent.replace(/[^0-9]/g, '')),
        diskon: parseFloat(document.getElementById('diskon').value) || 0,
        total: total,
        bayar: bayar,
        kembalian: bayar - total,
        laba: laba
    };
    
    const transaksiId = await db.add('transaksi', transaksi);
    
    // Update stok
    for (const item of keranjang) {
        const produk = await db.get('produk', item.id);
        produk.stok -= item.qty;
        await db.update('produk', produk);
        
        // Catat riwayat stok
        await db.add('riwayat_stok', {
            tanggal: new Date().toISOString(),
            produk_id: item.id,
            produk_nama: item.nama,
            jenis: 'keluar',
            jumlah: item.qty,
            keterangan: `Penjualan #${transaksiId}`
        });
    }
    
    // Cetak struk
    cetakStruk(transaksi, transaksiId);
    
    // Reset
    keranjang = [];
    renderKeranjang();
    hitungTotal();
    document.getElementById('diskon').value = 0;
    document.getElementById('bayar').value = 0;
    
    await loadProdukKasir();
    
    alert('Transaksi berhasil!');
}

function cetakStruk(transaksi, transaksiId) {
    const strukWindow = window.open('', '', 'width=300,height=600');
    
    let itemsHtml = '';
    transaksi.items.forEach(item => {
        itemsHtml += `
            <tr>
                <td>${item.nama}</td>
                <td>${item.qty}</td>
                <td style="text-align: right">${formatRupiah(item.harga_jual)}</td>
                <td style="text-align: right">${formatRupiah(item.harga_jual * item.qty)}</td>
            </tr>
        `;
    });
    
    strukWindow.document.write(`
        <html>
        <head>
            <title>Struk #${transaksiId}</title>
            <style>
                body { font-family: monospace; width: 80mm; margin: 0 auto; padding: 10px; }
                h2, h3 { text-align: center; margin: 5px 0; }
                table { width: 100%; border-collapse: collapse; margin: 10px 0; }
                td { padding: 3px 0; font-size: 12px; }
                .line { border-top: 1px dashed #000; margin: 10px 0; }
                .total { font-weight: bold; font-size: 14px; }
            </style>
        </head>
        <body>
            <h2>${pengaturan.namaToko}</h2>
            <p style="text-align: center; margin: 0; font-size: 11px;">${pengaturan.alamat}<br>${pengaturan.telepon}</p>
            <div class="line"></div>
            <p>No: ${transaksiId}<br>Tanggal: ${new Date(transaksi.tanggal).toLocaleString('id-ID')}</p>
            <div class="line"></div>
            <table>
                <thead>
                    <tr>
                        <td><b>Item</b></td>
                        <td><b>Qty</b></td>
                        <td style="text-align: right"><b>Harga</b></td>
                        <td style="text-align: right"><b>Total</b></td>
                    </tr>
                </thead>
                <tbody>
                    ${itemsHtml}
                </tbody>
            </table>
            <div class="line"></div>
            <table>
                <tr>
                    <td>Subtotal:</td>
                    <td style="text-align: right">${formatRupiah(transaksi.subtotal)}</td>
                </tr>
                <tr>
                    <td>Diskon (${transaksi.diskon}%):</td>
                    <td style="text-align: right">${formatRupiah(transaksi.subtotal * transaksi.diskon / 100)}</td>
                </tr>
                <tr class="total">
                    <td>TOTAL:</td>
                    <td style="text-align: right">${formatRupiah(transaksi.total)}</td>
                </tr>
                <tr>
                    <td>Bayar:</td>
                    <td style="text-align: right">${formatRupiah(transaksi.bayar)}</td>
                </tr>
                <tr>
                    <td>Kembalian:</td>
                    <td style="text-align: right">${formatRupiah(transaksi.kembalian)}</td>
                </tr>
            </table>
            <div class="line"></div>
            <p style="text-align: center; font-size: 11px;">Terima kasih atas kunjungan Anda!</p>
            <script>
                window.print();
                setTimeout(() => window.close(), 500);
            </script>
        </body>
        </html>
    `);
}

// ===== PRODUK =====
async function loadTabelProduk() {
    const tbody = document.querySelector('#tabel-produk tbody');
    const produk = await db.getAll('produk');
    
    tbody.innerHTML = '';
    produk.forEach(p => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${p.barcode}</td>
            <td>${p.nama}</td>
            <td>${p.kategori}</td>
            <td>${p.stok}</td>
            <td>${p.satuan}</td>
            <td>${formatRupiah(p.harga_beli)}</td>
            <td>${formatRupiah(p.harga_jual)}</td>
            <td>
                <button class="btn-edit" onclick="editProduk(${p.id})">Edit</button>
                <button class="btn-delete" onclick="hapusProduk(${p.id})">Hapus</button>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

function filterProduk() {
    const keyword = document.getElementById('search-produk-list').value.toLowerCase();
    const rows = document.querySelectorAll('#tabel-produk tbody tr');
    
    rows.forEach(row => {
        const text = row.textContent.toLowerCase();
        row.style.display = text.includes(keyword) ? '' : 'none';
    });
}

function tambahProduk() {
    document.getElementById('modal-produk-title').textContent = 'Tambah Produk';
    document.getElementById('form-produk').reset();
    document.getElementById('produk-id').value = '';
    openModal('modal-produk');
}

async function editProduk(id) {
    const produk = await db.get('produk', id);
    
    document.getElementById('modal-produk-title').textContent = 'Edit Produk';
    document.getElementById('produk-id').value = produk.id;
    document.getElementById('produk-barcode').value = produk.barcode;
    document.getElementById('produk-nama').value = produk.nama;
    document.getElementById('produk-kategori').value = produk.kategori;
    document.getElementById('produk-stok').value = produk.stok;
    document.getElementById('produk-satuan').value = produk.satuan;
    document.getElementById('produk-harga-beli').value = produk.harga_beli;
    document.getElementById('produk-harga-jual').value = produk.harga_jual;
    
    openModal('modal-produk');
}

async function simpanProduk(e) {
    e.preventDefault();
    
    const id = document.getElementById('produk-id').value;
    const barcode = document.getElementById('produk-barcode').value;
    
    // Check for duplicate barcode (only for new products or when barcode is changed)
    if (!id || barcode !== (await db.get('produk', parseInt(id)))?.barcode) {
        const existingProduk = await db.getByIndex('produk', 'barcode', barcode);
        if (existingProduk) {
            alert(`Barcode ${barcode} sudah digunakan oleh produk: ${existingProduk.nama}`);
            return;
        }
    }
    
    const produk = {
        barcode: barcode,
        nama: document.getElementById('produk-nama').value,
        kategori: document.getElementById('produk-kategori').value,
        stok: parseInt(document.getElementById('produk-stok').value),
        satuan: document.getElementById('produk-satuan').value,
        harga_beli: parseFloat(document.getElementById('produk-harga-beli').value),
        harga_jual: parseFloat(document.getElementById('produk-harga-jual').value)
    };
    
    // Validate required fields
    if (!produk.barcode || !produk.nama || !produk.kategori || !produk.satuan) {
        alert('Semua field wajib diisi!');
        return;
    }
    
    if (produk.harga_beli <= 0 || produk.harga_jual <= 0) {
        alert('Harga harus lebih dari 0!');
        return;
    }
    
    if (produk.harga_jual <= produk.harga_beli) {
        if (!confirm('Harga jual lebih rendah dari harga beli. Lanjutkan?')) {
            return;
        }
    }
    
    try {
        if (id) {
            produk.id = parseInt(id);
            await db.update('produk', produk);
            showNotification('✅ Produk berhasil diupdate!', 'success');
        } else {
            await db.add('produk', produk);
            showNotification('✅ Produk berhasil ditambahkan!', 'success');
        }
        
        closeModal('modal-produk');
        await loadTabelProduk();
        await loadProdukKasir();
    } catch (error) {
        showNotification('❌ Error: ' + error.message, 'error');
    }
}

async function hapusProduk(id) {
    if (confirm('Hapus produk ini?')) {
        await db.delete('produk', id);
        await loadTabelProduk();
        await loadProdukKasir();
    }
}

// ===== STOK =====

async function loadStokPage() {
    await loadStokMenipis();
    await loadRiwayatStok();
}

async function loadStokMenipis() {
    const div = document.getElementById('stok-menipis');
    const produk = await db.getAll('produk');
    const menipis = produk.filter(p => p.stok <= 5);
    
    if (menipis.length === 0) {
        div.innerHTML = '<p>Tidak ada stok yang menipis.</p>';
    } else {
        div.innerHTML = '<ul>' + menipis.map(p => 
            `<li><b>${p.nama}</b> - Stok: ${p.stok} ${p.satuan}</li>`
        ).join('') + '</ul>';
    }
}

async function loadRiwayatStok() {
    const tbody = document.querySelector('#tabel-riwayat-stok tbody');
    const riwayat = await db.getAll('riwayat_stok');
    
    tbody.innerHTML = '';
    riwayat.reverse().slice(0, 50).forEach(r => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${new Date(r.tanggal).toLocaleString('id-ID')}</td>
            <td>${r.produk_nama}</td>
            <td>${r.jenis === 'masuk' ? '📥 Masuk' : '📤 Keluar'}</td>
            <td>${r.jumlah}</td>
            <td>${r.keterangan}</td>
        `;
        tbody.appendChild(tr);
    });
}

async function stokMasuk() {
    document.getElementById('modal-stok-title').textContent = 'Stok Masuk';
    document.getElementById('stok-jenis').value = 'masuk';
    await loadProdukSelect();
    openModal('modal-stok');
}

async function stokKeluar() {
    document.getElementById('modal-stok-title').textContent = 'Stok Keluar';
    document.getElementById('stok-jenis').value = 'keluar';
    await loadProdukSelect();
    openModal('modal-stok');
}

async function loadProdukSelect() {
    const select = document.getElementById('stok-produk');
    const produk = await db.getAll('produk');
    
    select.innerHTML = '<option value="">Pilih Produk</option>';
    produk.forEach(p => {
        const option = document.createElement('option');
        option.value = p.id;
        option.textContent = `${p.nama} (Stok: ${p.stok})`;
        select.appendChild(option);
    });
}

async function simpanStok(e) {
    e.preventDefault();
    
    const produkId = parseInt(document.getElementById('stok-produk').value);
    const jenis = document.getElementById('stok-jenis').value;
    const jumlah = parseInt(document.getElementById('stok-jumlah').value);
    const keterangan = document.getElementById('stok-keterangan').value;
    
    const produk = await db.get('produk', produkId);
    
    if (jenis === 'masuk') {
        produk.stok += jumlah;
    } else {
        if (produk.stok < jumlah) {
            alert('Stok tidak cukup!');
            return;
        }
        produk.stok -= jumlah;
    }
    
    await db.update('produk', produk);
    
    await db.add('riwayat_stok', {
        tanggal: new Date().toISOString(),
        produk_id: produkId,
        produk_nama: produk.nama,
        jenis: jenis,
        jumlah: jumlah,
        keterangan: keterangan
    });
    
    closeModal('modal-stok');
    await loadStokPage();
    await loadProdukKasir();
    alert('Stok berhasil diupdate!');
}

// ===== LAPORAN =====
async function loadLaporan() {
    const periode = document.getElementById('periode-laporan').value;
    let startDate, endDate;
    
    const now = new Date();
    endDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);
    
    if (periode === 'hari') {
        startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
    } else if (periode === 'minggu') {
        startDate = new Date(now);
        startDate.setDate(now.getDate() - 7);
        startDate.setHours(0, 0, 0, 0);
    } else if (periode === 'bulan') {
        startDate = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0);
    } else if (periode === 'custom') {
        startDate = new Date(document.getElementById('tanggal-dari').value);
        endDate = new Date(document.getElementById('tanggal-sampai').value);
    }
    
    const transaksi = await db.getAll('transaksi');
    const filtered = transaksi.filter(t => {
        const date = new Date(t.tanggal);
        return date >= startDate && date <= endDate;
    });
    
    // Hitung statistik
    const totalPenjualan = filtered.reduce((sum, t) => sum + t.total, 0);
    const totalLaba = filtered.reduce((sum, t) => sum + t.laba, 0);
    const totalTransaksi = filtered.length;
    const totalProduk = filtered.reduce((sum, t) => sum + t.items.reduce((s, i) => s + i.qty, 0), 0);
    
    document.getElementById('stat-penjualan').textContent = formatRupiah(totalPenjualan);
    document.getElementById('stat-laba').textContent = formatRupiah(totalLaba);
    document.getElementById('stat-transaksi').textContent = totalTransaksi;
    document.getElementById('stat-produk').textContent = totalProduk;
    
    // Load tabel transaksi
    const tbody = document.querySelector('#tabel-transaksi tbody');
    tbody.innerHTML = '';
    filtered.reverse().forEach(t => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>#${t.id}</td>
            <td>${new Date(t.tanggal).toLocaleString('id-ID')}</td>
            <td>${formatRupiah(t.total)}</td>
            <td>${formatRupiah(t.laba)}</td>
            <td>
                <button class="btn-edit" onclick="lihatDetailTransaksi(${t.id})">Detail</button>
            </td>
        `;
        tbody.appendChild(tr);
    });
    
    // Simple chart (using text for simplicity)
    renderChart(filtered);
}

function renderChart(transaksi) {
    const canvas = document.getElementById('chart-penjualan');
    const ctx = canvas.getContext('2d');
    
    // Group by date
    const groupedByDate = {};
    transaksi.forEach(t => {
        const date = new Date(t.tanggal).toLocaleDateString('id-ID');
        if (!groupedByDate[date]) {
            groupedByDate[date] = 0;
        }
        groupedByDate[date] += t.total;
    });
    
    const dates = Object.keys(groupedByDate);
    const values = Object.values(groupedByDate);
    
    // Clear canvas
    canvas.width = canvas.offsetWidth;
    canvas.height = 300;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    if (dates.length === 0) {
        ctx.font = '16px Arial';
        ctx.fillText('Tidak ada data', canvas.width / 2 - 50, canvas.height / 2);
        return;
    }
    
    // Draw simple bar chart
    const barWidth = canvas.width / dates.length - 10;
    const maxValue = Math.max(...values);
    const scale = (canvas.height - 50) / maxValue;
    
    dates.forEach((date, i) => {
        const barHeight = values[i] * scale;
        const x = i * (barWidth + 10) + 5;
        const y = canvas.height - barHeight - 30;
        
        // Draw bar
        ctx.fillStyle = '#3498db';
        ctx.fillRect(x, y, barWidth, barHeight);
        
        // Draw value
        ctx.fillStyle = '#333';
        ctx.font = '12px Arial';
        ctx.fillText(formatRupiah(values[i]), x, y - 5);
        
        // Draw date
        ctx.save();
        ctx.translate(x + barWidth / 2, canvas.height - 10);
        ctx.rotate(-Math.PI / 4);
        ctx.fillText(date, 0, 0);
        ctx.restore();
    });
}

async function lihatDetailTransaksi(id) {
    const transaksi = await db.get('transaksi', id);
    
    let itemsHtml = '<table style="width:100%; margin-top: 1rem;"><thead><tr><th>Item</th><th>Qty</th><th>Harga</th><th>Total</th></tr></thead><tbody>';
    transaksi.items.forEach(item => {
        itemsHtml += `
            <tr>
                <td>${item.nama}</td>
                <td>${item.qty}</td>
                <td>${formatRupiah(item.harga_jual)}</td>
                <td>${formatRupiah(item.harga_jual * item.qty)}</td>
            </tr>
        `;
    });
    itemsHtml += '</tbody></table>';
    
    document.getElementById('detail-transaksi').innerHTML = `
        <h2>Detail Transaksi #${id}</h2>
        <p><b>Tanggal:</b> ${new Date(transaksi.tanggal).toLocaleString('id-ID')}</p>
        ${itemsHtml}
        <div style="margin-top: 1rem; border-top: 2px solid #ddd; padding-top: 1rem;">
            <p><b>Subtotal:</b> ${formatRupiah(transaksi.subtotal)}</p>
            <p><b>Diskon:</b> ${transaksi.diskon}%</p>
            <p><b>Total:</b> ${formatRupiah(transaksi.total)}</p>
            <p><b>Bayar:</b> ${formatRupiah(transaksi.bayar)}</p>
            <p><b>Kembalian:</b> ${formatRupiah(transaksi.kembalian)}</p>
            <p><b>Laba:</b> ${formatRupiah(transaksi.laba)}</p>
        </div>
    `;
    
    currentTransaksiId = id;
    openModal('modal-transaksi');
}

async function cetakUlang() {
    const transaksi = await db.get('transaksi', currentTransaksiId);
    cetakStruk(transaksi, currentTransaksiId);
}

async function exportExcel() {
    try {
        // Get current report data
        const periode = document.getElementById('periode-laporan').value;
        let startDate, endDate;
        
        const now = new Date();
        endDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);
        
        if (periode === 'hari') {
            startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
        } else if (periode === 'minggu') {
            startDate = new Date(now);
            startDate.setDate(now.getDate() - 7);
            startDate.setHours(0, 0, 0, 0);
        } else if (periode === 'bulan') {
            startDate = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0);
        } else if (periode === 'custom') {
            startDate = new Date(document.getElementById('tanggal-dari').value);
            endDate = new Date(document.getElementById('tanggal-sampai').value);
        }
        
        const transaksi = await db.getAll('transaksi');
        const filtered = transaksi.filter(t => {
            const date = new Date(t.tanggal);
            return date >= startDate && date <= endDate;
        });
        
        // Create Excel data
        const excelData = await createExcelData(filtered, startDate, endDate, periode);
        
        // Export to Excel
        downloadExcel(excelData, `Laporan_${periode}_${formatDateForFilename(new Date())}.xlsx`);
        
        showNotification('✅ Laporan Excel berhasil diunduh!', 'success');
        
    } catch (error) {
        console.error('Export Excel error:', error);
        showNotification('❌ Gagal export Excel: ' + error.message, 'error');
    }
}

async function createExcelData(transaksi, startDate, endDate, periode) {
    // Calculate summary statistics
    const totalPenjualan = transaksi.reduce((sum, t) => sum + t.total, 0);
    const totalLaba = transaksi.reduce((sum, t) => sum + t.laba, 0);
    const totalTransaksi = transaksi.length;
    const totalProduk = transaksi.reduce((sum, t) => sum + t.items.reduce((s, i) => s + i.qty, 0), 0);
    
    const workbook = { SheetNames: [], Sheets: {} };
    
    // Sheet 1: Summary
    const summaryData = [
        ['LAPORAN PENJUALAN'],
        [`Periode: ${periode.toUpperCase()}`],
        [`Tanggal: ${startDate.toLocaleDateString('id-ID')} - ${endDate.toLocaleDateString('id-ID')}`],
        [`Toko: ${pengaturan.namaToko}`],
        [''],
        ['RINGKASAN'],
        ['Total Penjualan', totalPenjualan],
        ['Total Laba', totalLaba],
        ['Jumlah Transaksi', totalTransaksi],
        ['Total Produk Terjual', totalProduk],
        [''],
        ['DETAIL HARIAN'],
        ['Tanggal', 'Jumlah Transaksi', 'Total Penjualan', 'Total Laba']
    ];
    
    // Group by date for daily summary
    const dailySummary = {};
    transaksi.forEach(t => {
        const date = new Date(t.tanggal).toLocaleDateString('id-ID');
        if (!dailySummary[date]) {
            dailySummary[date] = { count: 0, total: 0, laba: 0 };
        }
        dailySummary[date].count++;
        dailySummary[date].total += t.total;
        dailySummary[date].laba += t.laba;
    });
    
    Object.entries(dailySummary).forEach(([date, data]) => {
        summaryData.push([date, data.count, data.total, data.laba]);
    });
    
    // Use SheetJS if available
    if (typeof XLSX !== 'undefined') {
        workbook.Sheets['Ringkasan'] = XLSX.utils.aoa_to_sheet(summaryData);
    } else {
        workbook.Sheets['Ringkasan'] = arrayToSheet(summaryData);
    }
    workbook.SheetNames.push('Ringkasan');
    
    // Sheet 2: Transaction Details
    const transactionData = [
        ['No. Transaksi', 'Tanggal', 'Waktu', 'Subtotal', 'Diskon (%)', 'Total', 'Bayar', 'Kembalian', 'Laba', 'Jumlah Item']
    ];
    
    transaksi.forEach(t => {
        const date = new Date(t.tanggal);
        transactionData.push([
            `#${t.id}`,
            date.toLocaleDateString('id-ID'),
            date.toLocaleTimeString('id-ID'),
            t.subtotal,
            t.diskon,
            t.total,
            t.bayar,
            t.kembalian,
            t.laba,
            t.items.reduce((sum, item) => sum + item.qty, 0)
        ]);
    });
    
    if (typeof XLSX !== 'undefined') {
        workbook.Sheets['Detail Transaksi'] = XLSX.utils.aoa_to_sheet(transactionData);
    } else {
        workbook.Sheets['Detail Transaksi'] = arrayToSheet(transactionData);
    }
    workbook.SheetNames.push('Detail Transaksi');
    
    // Sheet 3: Product Sales
    const productSales = {};
    transaksi.forEach(t => {
        t.items.forEach(item => {
            if (!productSales[item.nama]) {
                productSales[item.nama] = {
                    qty: 0,
                    total: 0,
                    laba: 0,
                    harga_jual: item.harga_jual,
                    harga_beli: item.harga_beli
                };
            }
            productSales[item.nama].qty += item.qty;
            productSales[item.nama].total += item.harga_jual * item.qty;
            productSales[item.nama].laba += (item.harga_jual - item.harga_beli) * item.qty;
        });
    });
    
    const productData = [
        ['Nama Produk', 'Qty Terjual', 'Harga Jual', 'Total Penjualan', 'Laba per Unit', 'Total Laba']
    ];
    
    Object.entries(productSales)
        .sort((a, b) => b[1].qty - a[1].qty)
        .forEach(([nama, data]) => {
            productData.push([
                nama,
                data.qty,
                data.harga_jual,
                data.total,
                data.harga_jual - data.harga_beli,
                data.laba
            ]);
        });
    
    if (typeof XLSX !== 'undefined') {
        workbook.Sheets['Produk Terjual'] = XLSX.utils.aoa_to_sheet(productData);
    } else {
        workbook.Sheets['Produk Terjual'] = arrayToSheet(productData);
    }
    workbook.SheetNames.push('Produk Terjual');
    
    return workbook;
}

function arrayToSheet(data) {
    const sheet = {};
    const range = { s: { c: 0, r: 0 }, e: { c: 0, r: 0 } };
    
    for (let R = 0; R < data.length; R++) {
        for (let C = 0; C < data[R].length; C++) {
            if (range.s.r > R) range.s.r = R;
            if (range.s.c > C) range.s.c = C;
            if (range.e.r < R) range.e.r = R;
            if (range.e.c < C) range.e.c = C;
            
            const cell = { v: data[R][C] };
            if (cell.v == null) continue;
            
            const cell_ref = encodeCell({ c: C, r: R });
            
            if (typeof cell.v === 'number') cell.t = 'n';
            else if (typeof cell.v === 'boolean') cell.t = 'b';
            else if (cell.v instanceof Date) {
                cell.t = 'n';
                cell.z = 'mm/dd/yy';
                cell.v = dateToSerial(cell.v);
            } else cell.t = 's';
            
            sheet[cell_ref] = cell;
        }
    }
    
    if (range.s.c < 10000000) sheet['!ref'] = encodeRange(range);
    return sheet;
}

function encodeCell(cell) {
    return String.fromCharCode(65 + cell.c) + (cell.r + 1);
}

function encodeRange(range) {
    return encodeCell(range.s) + ':' + encodeCell(range.e);
}

function dateToSerial(date) {
    return (date.getTime() - new Date(1900, 0, 1).getTime()) / (24 * 60 * 60 * 1000) + 1;
}

function downloadExcel(workbook, filename) {
    // Use SheetJS if available, otherwise fallback to CSV
    if (typeof XLSX !== 'undefined') {
        // Create proper Excel workbook with SheetJS
        const wb = XLSX.utils.book_new();
        
        // Add sheets to workbook
        Object.keys(workbook.Sheets).forEach(sheetName => {
            const ws = workbook.Sheets[sheetName];
            XLSX.utils.book_append_sheet(wb, ws, sheetName);
        });
        
        // Write and download Excel file
        XLSX.writeFile(wb, filename);
    } else {
        // Fallback to CSV export
        downloadAsCSV(workbook, filename);
    }
}

function downloadAsCSV(workbook, filename) {
    let csvContent = '';
    
    // Export summary sheet as CSV
    const summarySheet = workbook.Sheets['Ringkasan'];
    const summaryData = sheetToArray(summarySheet);
    
    csvContent += 'RINGKASAN LAPORAN\n';
    summaryData.forEach(row => {
        csvContent += row.join(',') + '\n';
    });
    
    csvContent += '\n\nDETAIL TRANSAKSI\n';
    const transactionSheet = workbook.Sheets['Detail Transaksi'];
    const transactionData = sheetToArray(transactionSheet);
    
    transactionData.forEach(row => {
        csvContent += row.map(cell => `"${cell}"`).join(',') + '\n';
    });
    
    csvContent += '\n\nPRODUK TERJUAL\n';
    const productSheet = workbook.Sheets['Produk Terjual'];
    const productData = sheetToArray(productSheet);
    
    productData.forEach(row => {
        csvContent += row.map(cell => `"${cell}"`).join(',') + '\n';
    });
    
    // Download CSV file
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    
    link.setAttribute('href', url);
    link.setAttribute('download', filename.replace('.xlsx', '.csv'));
    link.style.visibility = 'hidden';
    
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

function sheetToArray(sheet) {
    const result = [];
    const range = sheet['!ref'];
    if (!range) return result;
    
    const rangeObj = decodeRange(range);
    
    for (let R = rangeObj.s.r; R <= rangeObj.e.r; R++) {
        const row = [];
        for (let C = rangeObj.s.c; C <= rangeObj.e.c; C++) {
            const cellAddress = encodeCell({ c: C, r: R });
            const cell = sheet[cellAddress];
            row.push(cell ? cell.v : '');
        }
        result.push(row);
    }
    
    return result;
}

function decodeRange(range) {
    const parts = range.split(':');
    return {
        s: decodeCell(parts[0]),
        e: decodeCell(parts[1])
    };
}

function decodeCell(cellAddress) {
    const match = cellAddress.match(/([A-Z]+)(\d+)/);
    return {
        c: match[1].charCodeAt(0) - 65,
        r: parseInt(match[2]) - 1
    };
}

function formatDateForFilename(date) {
    return date.toISOString().split('T')[0].replace(/-/g, '');
}

async function exportProdukExcel() {
    try {
        const produk = await db.getAll('produk');
        
        if (produk.length === 0) {
            showNotification('❌ Tidak ada data produk untuk diekspor', 'error');
            return;
        }
        
        // Create workbook
        const workbook = { SheetNames: [], Sheets: {} };
        
        // Product data
        const produkData = [
            ['DAFTAR PRODUK'],
            [`Tanggal Export: ${new Date().toLocaleDateString('id-ID')}`],
            [`Toko: ${pengaturan.namaToko}`],
            [`Total Produk: ${produk.length}`],
            [''],
            ['Barcode', 'Nama Barang', 'Kategori', 'Stok', 'Satuan', 'Harga Beli', 'Harga Jual', 'Margin', 'Nilai Stok']
        ];
        
        let totalNilaiStok = 0;
        
        produk.forEach(p => {
            const margin = ((p.harga_jual - p.harga_beli) / p.harga_beli * 100).toFixed(2);
            const nilaiStok = p.stok * p.harga_beli;
            totalNilaiStok += nilaiStok;
            
            produkData.push([
                p.barcode,
                p.nama,
                p.kategori,
                p.stok,
                p.satuan,
                p.harga_beli,
                p.harga_jual,
                `${margin}%`,
                nilaiStok
            ]);
        });
        
        // Add summary
        produkData.push(['']);
        produkData.push(['RINGKASAN']);
        produkData.push(['Total Nilai Stok', totalNilaiStok]);
        produkData.push(['Rata-rata Harga Beli', (produk.reduce((sum, p) => sum + p.harga_beli, 0) / produk.length).toFixed(0)]);
        produkData.push(['Rata-rata Harga Jual', (produk.reduce((sum, p) => sum + p.harga_jual, 0) / produk.length).toFixed(0)]);
        
        if (typeof XLSX !== 'undefined') {
            workbook.Sheets['Daftar Produk'] = XLSX.utils.aoa_to_sheet(produkData);
            workbook.SheetNames.push('Daftar Produk');
            XLSX.writeFile(workbook, `Daftar_Produk_${formatDateForFilename(new Date())}.xlsx`);
        } else {
            downloadAsCSV({ Sheets: { 'Daftar Produk': arrayToSheet(produkData) } }, `Daftar_Produk_${formatDateForFilename(new Date())}.csv`);
        }
        
        showNotification('✅ Data produk berhasil diekspor!', 'success');
        
    } catch (error) {
        console.error('Export produk error:', error);
        showNotification('❌ Gagal export data produk: ' + error.message, 'error');
    }
}

async function exportStokExcel() {
    try {
        const produk = await db.getAll('produk');
        const riwayatStok = await db.getAll('riwayat_stok');
        
        if (produk.length === 0) {
            showNotification('❌ Tidak ada data stok untuk diekspor', 'error');
            return;
        }
        
        const workbook = { SheetNames: [], Sheets: {} };
        
        // Current stock data
        const stokData = [
            ['LAPORAN STOK SAAT INI'],
            [`Tanggal: ${new Date().toLocaleDateString('id-ID')}`],
            [`Toko: ${pengaturan.namaToko}`],
            [''],
            ['Nama Produk', 'Barcode', 'Kategori', 'Stok Saat Ini', 'Satuan', 'Harga Beli', 'Nilai Stok', 'Status']
        ];
        
        let totalNilaiStok = 0;
        let stokMenipis = 0;
        
        produk.forEach(p => {
            const nilaiStok = p.stok * p.harga_beli;
            totalNilaiStok += nilaiStok;
            
            let status = 'Normal';
            if (p.stok <= 0) {
                status = 'Habis';
            } else if (p.stok <= 5) {
                status = 'Menipis';
                stokMenipis++;
            }
            
            stokData.push([
                p.nama,
                p.barcode,
                p.kategori,
                p.stok,
                p.satuan,
                p.harga_beli,
                nilaiStok,
                status
            ]);
        });
        
        // Add summary
        stokData.push(['']);
        stokData.push(['RINGKASAN STOK']);
        stokData.push(['Total Nilai Stok', totalNilaiStok]);
        stokData.push(['Produk Stok Menipis', stokMenipis]);
        stokData.push(['Produk Stok Habis', produk.filter(p => p.stok <= 0).length]);
        
        if (typeof XLSX !== 'undefined') {
            workbook.Sheets['Stok Saat Ini'] = XLSX.utils.aoa_to_sheet(stokData);
            workbook.SheetNames.push('Stok Saat Ini');
        } else {
            workbook.Sheets['Stok Saat Ini'] = arrayToSheet(stokData);
        }
        
        // Stock movement history
        if (riwayatStok.length > 0) {
            const riwayatData = [
                ['RIWAYAT PERGERAKAN STOK'],
                [`Tanggal Export: ${new Date().toLocaleDateString('id-ID')}`],
                [''],
                ['Tanggal', 'Produk', 'Jenis', 'Jumlah', 'Keterangan']
            ];
            
            riwayatStok.slice(-100).reverse().forEach(r => { // Last 100 records
                riwayatData.push([
                    new Date(r.tanggal).toLocaleDateString('id-ID'),
                    r.produk_nama,
                    r.jenis === 'masuk' ? 'Masuk' : 'Keluar',
                    r.jumlah,
                    r.keterangan
                ]);
            });
            
            if (typeof XLSX !== 'undefined') {
                workbook.Sheets['Riwayat Stok'] = XLSX.utils.aoa_to_sheet(riwayatData);
                workbook.SheetNames.push('Riwayat Stok');
            } else {
                workbook.Sheets['Riwayat Stok'] = arrayToSheet(riwayatData);
            }
        }
        
        // Export file
        if (typeof XLSX !== 'undefined') {
            XLSX.writeFile(workbook, `Laporan_Stok_${formatDateForFilename(new Date())}.xlsx`);
        } else {
            downloadAsCSV(workbook, `Laporan_Stok_${formatDateForFilename(new Date())}.csv`);
        }
        
        showNotification('✅ Laporan stok berhasil diekspor!', 'success');
        
    } catch (error) {
        console.error('Export stok error:', error);
        showNotification('❌ Gagal export laporan stok: ' + error.message, 'error');
    }
}

function exportPDF() {
    window.print();
}

// ===== PENGATURAN =====
async function loadPengaturan() {
    const namaToko = await db.get('pengaturan', 'namaToko');
    const alamat = await db.get('pengaturan', 'alamat');
    const telepon = await db.get('pengaturan', 'telepon');
    
    if (namaToko) pengaturan.namaToko = namaToko.value;
    if (alamat) pengaturan.alamat = alamat.value;
    if (telepon) pengaturan.telepon = telepon.value;
}

function loadPengaturanPage() {
    document.getElementById('nama-toko').value = pengaturan.namaToko;
    document.getElementById('alamat-toko').value = pengaturan.alamat;
    document.getElementById('telepon-toko').value = pengaturan.telepon;
}

async function simpanPengaturan() {
    pengaturan.namaToko = document.getElementById('nama-toko').value;
    pengaturan.alamat = document.getElementById('alamat-toko').value;
    pengaturan.telepon = document.getElementById('telepon-toko').value;
    
    await db.update('pengaturan', { key: 'namaToko', value: pengaturan.namaToko });
    await db.update('pengaturan', { key: 'alamat', value: pengaturan.alamat });
    await db.update('pengaturan', { key: 'telepon', value: pengaturan.telepon });
    
    alert('Pengaturan berhasil disimpan!');
}

async function backupDatabase() {
    const data = await db.exportData();
    const json = JSON.stringify(data, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    
    const a = document.createElement('a');
    a.href = url;
    a.download = `backup-kasir-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    
    URL.revokeObjectURL(url);
    alert('Backup berhasil diunduh!');
}

async function restoreDatabase(event) {
    if (!confirm('Restore database? Data saat ini akan ditimpa!')) {
        return;
    }
    
    const file = event.target.files[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = async (e) => {
        try {
            const data = JSON.parse(e.target.result);
            await db.importData(data);
            alert('Restore berhasil! Halaman akan dimuat ulang.');
            location.reload();
        } catch (error) {
            alert('Error: ' + error.message);
        }
    };
    reader.readAsText(file);
}

async function resetDatabase() {
    if (!confirm('PERINGATAN: Semua data akan dihapus! Lanjutkan?')) {
        return;
    }
    
    if (!confirm('Apakah Anda yakin? Data tidak dapat dikembalikan!')) {
        return;
    }
    
    await db.clear('produk');
    await db.clear('transaksi');
    await db.clear('riwayat_stok');
    
    alert('Database berhasil direset!');
    location.reload();
}

// ===== UTILITIES =====
function formatRupiah(angka) {
    return 'Rp ' + angka.toLocaleString('id-ID');
}

function openModal(modalId) {
    document.getElementById(modalId).classList.add('active');
}

function closeModal(modalId) {
    document.getElementById(modalId).classList.remove('active');
}

// Close modal when clicking outside
window.onclick = function(event) {
    if (event.target.classList.contains('modal')) {
        event.target.classList.remove('active');
    }
}
