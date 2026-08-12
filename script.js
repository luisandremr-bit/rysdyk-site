const menuButton = document.querySelector('.menu-button');
const nav = document.querySelector('.nav');

menuButton.addEventListener('click', () => {
  const open = nav.classList.toggle('open');
  menuButton.setAttribute('aria-expanded', open);
});

document.querySelectorAll('.nav a').forEach((link) => link.addEventListener('click', () => {
  nav.classList.remove('open');
  menuButton.setAttribute('aria-expanded', 'false');
}));

document.querySelector('#quote-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  const message = `Olá, gostaria de solicitar um orçamento Rysdyk.

Nome: ${form.get('nome')}
CPF/CNPJ: ${form.get('documento')}
Telefone: ${form.get('telefone')}
Responsável: ${form.get('responsavel')}
Endereço: ${form.get('endereco')}

Volume: ${form.get('volume') || 'A definir'}
Configuração: ${form.get('configuracao') || 'A definir'}
Caminhão: ${form.get('caminhao')}
Detalhes: ${form.get('detalhes')}`;
  document.querySelector('.form-feedback').textContent = 'Abrindo WhatsApp para enviar sua solicitação...';
  window.open(`https://wa.me/5551999717110?text=${encodeURIComponent(message)}`, '_blank', 'noopener');
});

// ============ Carrossel de modelos de caçambas (data-driven) ============
function escapeHtml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

const carouselRoot = document.getElementById('carousel');
const models = (window.CAROUSEL_DATA && Array.isArray(window.CAROUSEL_DATA)) ? window.CAROUSEL_DATA : [];

function photoSrc(model, photo) {
  if (/^(data:|https?:|\/|assets\/)/.test(photo)) return photo;
  return 'assets/modelos/' + model.id + '/' + photo;
}

function renderCarousel() {
  if (!carouselRoot || models.length === 0) return;

  carouselRoot.innerHTML = `
    <div class="model-head">
      <span class="model-index" id="modelIndex">01 <small>/ ${String(models.length).padStart(2, '0')}</small></span>
      <div class="model-tabs">
        ${models.map((m, i) => `<button class="model-tab${i === 0 ? ' active' : ''}" data-model="${escapeHtml(m.id)}">${escapeHtml(m.tab)}</button>`).join('')}
      </div>
      <button class="model-nav model-nav-next" data-action="next-model" aria-label="Próximo modelo">→</button>
    </div>
    <div class="model-stage">
      ${models.map((m, i) => {
        const photos = Array.isArray(m.photos) ? m.photos : [];
        const imgs = photos.map((p, j) => `<div class="model-photo${j === 0 ? ' active' : ''}"><img src="${escapeHtml(photoSrc(m, p))}" alt="${escapeHtml(m.title)}" /></div>`).join('');
        return `<div class="model-photos${i === 0 ? ' active' : ''}" id="model-${escapeHtml(m.id)}">${imgs}
          <button class="photo-nav photo-prev" data-action="prev-photo" aria-label="Foto anterior">‹</button>
          <button class="photo-nav photo-next" data-action="next-photo" aria-label="Próxima foto">›</button>
          <span class="photo-counter">FOTO <b>1</b> / ${photos.length}</span>
        </div>`;
      }).join('')}
    </div>
    <div class="model-info">
      ${models.map((m, i) => `<div class="model-description${i === 0 ? ' active' : ''}" data-model="${escapeHtml(m.id)}">
        <h3>${escapeHtml(m.title)}</h3>
        <p>${escapeHtml(m.desc)}</p>
        <a class="text-link" href="#orcamento">QUERO UMA IGUAL <b>→</b></a>
      </div>`).join('')}
    </div>`;
}

renderCarousel();

// Navegação
const modelNames = Array.from(document.querySelectorAll('.model-tab')).map((t) => t.dataset.model);
const stage = document.querySelector('.model-stage');
const indexEl = document.querySelector('#modelIndex');
let currentModel = 0;

function goToModel(i) {
  if (modelNames.length === 0) return;
  currentModel = (i + modelNames.length) % modelNames.length;
  const name = modelNames[currentModel];

  document.querySelectorAll('.model-tab').forEach((tab) => tab.classList.toggle('active', tab.dataset.model === name));
  document.querySelectorAll('.model-photos').forEach((p) => p.classList.toggle('active', p.id === `model-${name}`));
  document.querySelectorAll('.model-description').forEach((d) => d.classList.toggle('active', d.dataset.model === name));

  const idx = String(currentModel + 1).padStart(2, '0');
  const total = String(modelNames.length).padStart(2, '0');
  indexEl.innerHTML = `${idx} <small>/ ${total}</small>`;

  const counter = stage.querySelector(`#model-${name} .photo-counter`);
  const photos = stage.querySelectorAll(`#model-${name} .model-photo`);
  if (counter && photos.length) {
    counter.querySelector('b').textContent = '1';
    photos.forEach((p, j) => p.classList.toggle('active', j === 0));
  }
}

function cyclePhoto(dir) {
  const activePhotos = stage.querySelector('.model-photos.active');
  if (!activePhotos) return;
  const photos = Array.from(activePhotos.querySelectorAll('.model-photo'));
  if (!photos.length) return;
  const counter = activePhotos.querySelector('.photo-counter b');
  const cur = photos.findIndex((p) => p.classList.contains('active'));
  const next = (cur + dir + photos.length) % photos.length;
  photos.forEach((p, j) => p.classList.toggle('active', j === next));
  counter.textContent = next + 1;
}

document.querySelectorAll('.model-tab').forEach((tab) => tab.addEventListener('click', () => goToModel(modelNames.indexOf(tab.dataset.model))));
document.querySelector('.model-nav-next').addEventListener('click', () => goToModel(currentModel + 1));
document.querySelectorAll('.photo-nav').forEach((btn) => btn.addEventListener('click', () => cyclePhoto(btn.dataset.action === 'next-photo' ? 1 : -1)));
document.addEventListener('keydown', (e) => {
  if (!stage) return;
  if (e.key === 'ArrowRight') cyclePhoto(1);
  if (e.key === 'ArrowLeft') cyclePhoto(-1);
});

// ============ Contador de volume (3 a 40 m³) ============
const volumeInput = document.querySelector('input[name="volume"]');
const volumeLabel = document.querySelector('.volume-counter b');
const volumeMin = 3;
const volumeMax = 40;
let currentVolume = 3;

function updateVolume() {
  const label = `${currentVolume} m³`;
  volumeInput.value = label;
  volumeLabel.textContent = label;
}

document.querySelectorAll('.volume-btn').forEach((btn) => btn.addEventListener('click', () => {
  const dir = btn.dataset.volume === 'up' ? 1 : -1;
  currentVolume = Math.min(volumeMax, Math.max(volumeMin, currentVolume + dir));
  updateVolume();
}));
