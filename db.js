// Database Handler menggunakan IndexedDB untuk offline storage
class Database {
    constructor() {
        this.dbName = 'KasirDB';
        this.version = 1;
        this.db = null;
    }

    async init() {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(this.dbName, this.version);

            request.onerror = () => reject(request.error);
            request.onsuccess = () => {
                this.db = request.result;
                resolve(this.db);
            };

            request.onupgradeneeded = (event) => {
                const db = event.target.result;

                // Store: Produk
                if (!db.objectStoreNames.contains('produk')) {
                    const produkStore = db.createObjectStore('produk', { keyPath: 'id', autoIncrement: true });
                    produkStore.createIndex('barcode', 'barcode', { unique: true });
                    produkStore.createIndex('nama', 'nama', { unique: false });
                }

                // Store: Transaksi
                if (!db.objectStoreNames.contains('transaksi')) {
                    const transaksiStore = db.createObjectStore('transaksi', { keyPath: 'id', autoIncrement: true });
                    transaksiStore.createIndex('tanggal', 'tanggal', { unique: false });
                }

                // Store: Riwayat Stok
                if (!db.objectStoreNames.contains('riwayat_stok')) {
                    const stokStore = db.createObjectStore('riwayat_stok', { keyPath: 'id', autoIncrement: true });
                    stokStore.createIndex('tanggal', 'tanggal', { unique: false });
                    stokStore.createIndex('produk_id', 'produk_id', { unique: false });
                }

                // Store: Pengaturan
                if (!db.objectStoreNames.contains('pengaturan')) {
                    db.createObjectStore('pengaturan', { keyPath: 'key' });
                }
            };
        });
    }

    async add(storeName, data) {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([storeName], 'readwrite');
            const store = transaction.objectStore(storeName);
            const request = store.add(data);

            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    async update(storeName, data) {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([storeName], 'readwrite');
            const store = transaction.objectStore(storeName);
            const request = store.put(data);

            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    async delete(storeName, id) {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([storeName], 'readwrite');
            const store = transaction.objectStore(storeName);
            const request = store.delete(id);

            request.onsuccess = () => resolve();
            request.onerror = () => reject(request.error);
        });
    }

    async get(storeName, id) {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([storeName], 'readonly');
            const store = transaction.objectStore(storeName);
            const request = store.get(id);

            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    async getAll(storeName) {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([storeName], 'readonly');
            const store = transaction.objectStore(storeName);
            const request = store.getAll();

            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    async getByIndex(storeName, indexName, value) {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([storeName], 'readonly');
            const store = transaction.objectStore(storeName);
            const index = store.index(indexName);
            const request = index.get(value);

            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    async getAllByIndex(storeName, indexName, value) {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([storeName], 'readonly');
            const store = transaction.objectStore(storeName);
            const index = store.index(indexName);
            const request = index.getAll(value);

            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    async clear(storeName) {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([storeName], 'readwrite');
            const store = transaction.objectStore(storeName);
            const request = store.clear();

            request.onsuccess = () => resolve();
            request.onerror = () => reject(request.error);
        });
    }

    async exportData() {
        const data = {};
        const stores = ['produk', 'transaksi', 'riwayat_stok', 'pengaturan'];
        
        for (const store of stores) {
            data[store] = await this.getAll(store);
        }
        
        return data;
    }

    async importData(data) {
        for (const [storeName, items] of Object.entries(data)) {
            await this.clear(storeName);
            for (const item of items) {
                await this.add(storeName, item);
            }
        }
    }
}

// Initialize database
const db = new Database();
