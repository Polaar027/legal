// js/db.js — cache local (IndexedDB) do acervo, pra funcionar offline
const BancoLocal = (() => {
  const NOME_BANCO = 'biblioteca-escolar';
  const VERSAO = 1;
  let promessaBanco = null;

  function abrir() {
    if (promessaBanco) return promessaBanco;
    promessaBanco = new Promise((resolve, reject) => {
      const pedido = indexedDB.open(NOME_BANCO, VERSAO);
      pedido.onupgradeneeded = () => {
        const db = pedido.result;
        if (!db.objectStoreNames.contains('livros')) {
          db.createObjectStore('livros', { keyPath: 'id' });
        }
      };
      pedido.onsuccess = () => resolve(pedido.result);
      pedido.onerror = () => reject(pedido.error);
    });
    return promessaBanco;
  }

  async function salvarLivros(livros) {
    const db = await abrir();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('livros', 'readwrite');
      const loja = tx.objectStore('livros');
      loja.clear();
      livros.forEach((livro) => loja.put(livro));
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async function obterLivros() {
    const db = await abrir();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('livros', 'readonly');
      const pedido = tx.objectStore('livros').getAll();
      pedido.onsuccess = () => resolve(pedido.result || []);
      pedido.onerror = () => reject(pedido.error);
    });
  }

  return { salvarLivros, obterLivros };
})();
