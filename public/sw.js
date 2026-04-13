self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('sync', (event) => {
  if (event.tag === 'sync-images') {
    event.waitUntil(syncImages());
  }
});

async function syncImages() {
  const DB_NAME = 'InspectlyDB';
  const STORE_NAME = 'sync-queue';

  const db = await new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });

  const tx = db.transaction(STORE_NAME, 'readonly');
  const store = tx.objectStore(STORE_NAME);
  const items = await new Promise((resolve, reject) => {
    const request = store.getAll();
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });

  for (const item of items) {
    if (item.status === 'pending' || item.status === 'failed') {
      try {
        if (item.type === 'image') {
          const response = await fetch('/api/analyze-image', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ imageBase64: item.payload })
          });

          if (response.ok) {
            const deleteTx = db.transaction(STORE_NAME, 'readwrite');
            deleteTx.objectStore(STORE_NAME).delete(item.id);
            await new Promise(resolve => deleteTx.oncomplete = resolve);
            
            // Notify clients that sync is complete
            const clients = await self.clients.matchAll();
            clients.forEach(client => {
              client.postMessage({ type: 'SYNC_COMPLETE', id: item.id });
            });
          }
        }
      } catch (err) {
        console.error('Sync failed for item', item.id, err);
      }
    }
  }
}
