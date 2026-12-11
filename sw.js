/* Service worker do Proficiency Study: serve SÓ para mostrar avisos (timer e lembretes de prova).
   Não intercepta páginas nem guarda nada em cache, então o site sempre carrega a versão mais nova. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
/* Tocar no aviso abre (ou traz para a frente) o site. */
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((lista) => {
    const aba = lista.find((c) => 'focus' in c);
    return aba ? aba.focus() : self.clients.openWindow('./');
  }));
});
