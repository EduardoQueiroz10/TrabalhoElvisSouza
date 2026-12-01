/**
 * Service worker do TasKids: deixa o site instalável e abrindo rápido.
 * Páginas e imagens: tenta a rede e, sem rede, usa a cópia guardada. A API NUNCA é guardada.
 * Mudou algo do site? Aumente a versão abaixo para limpar as cópias antigas.
 */
const CACHE = 'taskids-v1';

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['assets/estilo.css', 'assets/img/logo.png', 'assets/img/raposa.png'])));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((chaves) => Promise.all(chaves.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const { request } = e;
  const url = new URL(request.url);
  // Só o próprio site, sem a API e sem endereços com parâmetros (o link de acesso leva um token).
  if (request.method !== 'GET' || url.origin !== location.origin || url.pathname.includes('/api/') || url.search) return;
  e.respondWith(
    fetch(request)
      .then((resposta) => {
        if (resposta.ok) { const copia = resposta.clone(); caches.open(CACHE).then((c) => c.put(request, copia)); }
        return resposta;
      })
      .catch(() => caches.match(request)),
  );
});
