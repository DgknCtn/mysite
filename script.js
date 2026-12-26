document.querySelector('[data-year]').textContent = new Date().getFullYear();

const copy = document.querySelector('[data-copy]');
const status = document.querySelector('.status');
copy.hidden = false;
copy.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(copy.dataset.copy);
    status.textContent = 'Adres kopyalandı.';
  } catch {
    status.textContent = 'Kopyalanamadı. Adresi seçip elle kopyalayabilirsiniz.';
  }
});
