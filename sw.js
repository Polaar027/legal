// sw.js — cache do "shell" do app pra abrir offline; API sempre tenta rede primeiro
const CACHE = 'biblioteca-escolar-v1';
const ARQUIVOS_SHELL = [
  './',
  'index.html',
  'catalogo.html',
  'admin.html',
  'manifest.json',
  'css/style.css',
  'js/app.js',
  'js/db.js',
  'js/catalogo.js',
  'js/admin.js',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
];

self.addEventListener('install', (evento) => {
  evento.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(ARQUIVOS_SHELL))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches.keys().then((chaves) =>
      Promise.all(chaves.filter((chave) => chave !== CACHE).map((chave) => caches.delete(chave)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (evento) => {
  const url = new URL(evento.request.url);

  // Chamadas à API PHP: tenta a rede primeiro (dados precisam ser atuais);
  // se falhar, quem trata o offline é o próprio catalogo.js via IndexedDB.
  if (url.pathname.includes('/api/')) {
    evento.respondWith(
      fetch(evento.request).catch(() => new Response(
        JSON.stringify({ erro: 'offline' }),
        { headers: { 'Content-Type': 'application/json' }, status: 503 }
      ))
    );
    return;
  }

  // Arquivos do app: cache primeiro, com atualização em segundo plano
  evento.respondWith(
    caches.match(evento.request).then((respostaCache) => {
      const buscaRede = fetch(evento.request)
        .then((respostaRede) => {
          caches.open(CACHE).then((cache) => cache.put(evento.request, respostaRede.clone()));
          return respostaRede;
        })
        .catch(() => respostaCache);
      return respostaCache || buscaRede;
    })
  );
});
