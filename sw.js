// Service Worker para notificaciones push
self.addEventListener('install', (event) => {
    console.log('Service Worker instalado');
    self.skipWaiting();
});

self.addEventListener('activate', (event) => {
    console.log('Service Worker activado');
    event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
    console.log('Push notification recibida:', event);
    
    if (event.data) {
        const data = event.data.json();
        const options = {
            body: data.body || 'Nueva notificación',
            icon: '/img/logo.png',
            badge: '/img/badge.png',
            tag: data.tag || 'default',
            requireInteraction: data.requireInteraction || false,
            actions: data.actions || [],
            data: data.data || {}
        };
        
        event.waitUntil(
            self.registration.showNotification(data.title || 'OnlineTask', options)
        );
    }
});

self.addEventListener('notificationclick', (event) => {
    console.log('Notificación clickeada:', event);
    
    event.notification.close();
    
    event.waitUntil(
        self.clients.matchAll({ type: 'window' }).then((clients) => {
            // Si ya hay una ventana abierta, enfocarla
            for (const client of clients) {
                if (client.url.includes('index.html') && 'focus' in client) {
                    return client.focus();
                }
            }
            
            // Si no hay ventana abierta, abrir una nueva
            if (self.clients.openWindow) {
                return self.clients.openWindow('/index.html');
            }
        })
    );
});

self.addEventListener('notificationclose', (event) => {
    console.log('Notificación cerrada:', event);
}); 