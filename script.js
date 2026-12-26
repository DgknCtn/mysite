const $ = (selector) => document.querySelector(selector);
const root = document.documentElement;
const now = new Date();

$('[data-year]').textContent = now.getFullYear();

// Yıl planındaki "Bugün" çizgisi. Her ay grafikte eşit genişliktedir.
const today = $('.today');
const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
const progress = (now.getMonth() + (now.getDate() - 0.5) / daysInMonth) / 12;
today.style.setProperty('--at', progress.toFixed(4));
today.hidden = false;

// Tema: seçim yapılmadıysa sistem ayarı izlenir.
const toggle = $('[data-theme-toggle]');
const systemDark = matchMedia('(prefers-color-scheme: dark)');
const isDark = () => (root.dataset.theme ? root.dataset.theme === 'dark' : systemDark.matches);
const syncTheme = () => {
  toggle.setAttribute('aria-pressed', isDark());
  if (root.dataset.theme) {
    document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => {
      meta.content = isDark() ? '#0d1a17' : '#f3f6f3';
    });
  }
};
toggle.addEventListener('click', () => {
  root.dataset.theme = isDark() ? 'light' : 'dark';
  try { localStorage.setItem('theme', root.dataset.theme); } catch {}
  syncTheme();
});
systemDark.addEventListener('change', syncTheme);
syncTheme();

// E-posta adresini kopyalama
$('[data-copy]').addEventListener('click', async ({ currentTarget }) => {
  const status = $('[data-copy-status]');
  try {
    await navigator.clipboard.writeText(currentTarget.dataset.copy);
    status.textContent = 'Adres kopyalandı.';
  } catch {
    status.textContent = 'Kopyalanamadı. Adresi seçip elle kopyalayabilirsiniz.';
  }
});

// İletişim formu
const form = $('form[data-endpoint]');
const endpoint = form.dataset.endpoint;
const submit = form.querySelector('[type="submit"]');
const formStatus = $('[data-form-status]');

if (!endpoint) {
  form.querySelector('[data-direct-only]').remove();
  submit.textContent = 'E-posta taslağı oluştur';
}

const fields = [...form.querySelectorAll('.field input, .field textarea')];
const messageFor = (field) => {
  if (!field.value.trim()) return 'Bu alanı doldurun.';
  if (field.validity.typeMismatch) return 'Adresi ad@ornek.com biçiminde yazın.';
  return '';
};
const validate = (field) => {
  const message = messageFor(field);
  document.getElementById(field.getAttribute('aria-describedby')).textContent = message;
  field.setAttribute('aria-invalid', Boolean(message));
  return !message;
};
fields.forEach((field) => field.addEventListener('input', () => {
  if (field.getAttribute('aria-invalid') === 'true') validate(field);
}));

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  formStatus.textContent = '';
  const invalid = fields.filter((field) => !validate(field));
  if (invalid.length) return invalid[0].focus();

  const data = new FormData(form);
  if (!endpoint) {
    const subject = encodeURIComponent(`Web sitesi: ${data.get('name').trim()}`);
    const body = encodeURIComponent(`${data.get('message').trim()}\n\n${data.get('name').trim()}`);
    location.href = `${$('.email a').href}?subject=${subject}&body=${body}`;
    formStatus.textContent = 'E-posta uygulamanızda bir taslak açılıyor. Açılmazsa adresi kopyalayıp yazabilirsiniz.';
    return;
  }

  submit.disabled = true;
  formStatus.textContent = 'Gönderiliyor…';
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      body: data,
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw new Error(response.status);
    form.reset();
    formStatus.textContent = 'Mesajınız gönderildi.';
  } catch {
    formStatus.textContent = 'Mesaj gönderilemedi. Tekrar deneyin ya da e-posta adresine yazın.';
  } finally {
    submit.disabled = false;
  }
});
