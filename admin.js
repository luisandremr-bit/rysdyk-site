var API = {
  login: '/api/login',
  models: '/api/models',
  upload: '/api/upload'
};

var models = [];
var token = sessionStorage.getItem('rysdyk_admin_token') || '';
var pendingUploads = {};

var loginScreen = document.getElementById('loginScreen');
var adminPanel = document.getElementById('adminPanel');
var modelsList = document.getElementById('modelsList');
var loginForm = document.getElementById('loginForm');
var loginMsg = loginForm ? loginForm.querySelector('.form-msg') : null;
var addModelBtn = document.getElementById('addModelBtn');
var logoutBtn = document.getElementById('logoutBtn');
var saveBtn = document.getElementById('saveBtn');
var saveBtnBottom = document.getElementById('saveBtnBottom');
var saveMsg = document.getElementById('saveMsg');

function esc(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function escSel(id) {
  return (window.CSS && typeof CSS.escape === 'function') ? CSS.escape(id) : String(id);
}

function slugify(text) {
  return String(text).normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'modelo';
}

function setMsg(el, text, type) {
  if (!el) return;
  el.textContent = text;
  el.className = 'form-msg ' + (type || '');
}

function api(path, method, body, auth) {
  return fetch(path, {
    method: method,
    headers: {
      'Content-Type': 'application/json',
      ...(auth && token ? { 'Authorization': 'Bearer ' + token } : {})
    },
    body: body ? JSON.stringify(body) : undefined
  }).then(function (res) {
    return res.json().then(function (data) {
      if (!res.ok) throw new Error(data.error || 'Erro na requisição');
      return data;
    });
  });
}

function fileToBase64(file) {
  return new Promise(function (resolve, reject) {
    var r = new FileReader();
    r.onload = function () { resolve(String(r.result).split(',')[1] || ''); };
    r.onerror = reject;
    r.readAsDataURL(file);
  });
}

function photoSrc(m, p) {
  if (/^(data:|https?:|\/|assets\/)/.test(p)) return p;
  return 'assets/modelos/' + m.id + '/' + p;
}

function previewData(p) {
  if (p && p.data && p.preview) return p.preview;
  return null;
}

function cardHtml(m, index) {
  var savedPhotos = Array.isArray(m.photos) ? m.photos : [];
  var pending = (pendingUploads[m.id] || []).map(function (p, j) {
    return '<div class="photo-thumb"><img src="' + esc(p.preview) + '" alt="Nova foto ' + (j + 1) + '" /><button type="button" data-action="del-pending" data-pending="' + j + '" title="Remover">✕</button></div>';
  }).join('');
  var thumbs = savedPhotos.map(function (p, j) {
    return '<div class="photo-thumb"><img src="' + esc(photoSrc(m, p)) + '" alt="Foto ' + (j + 1) + '" /><button type="button" data-action="del-photo" data-photo="' + j + '" title="Remover">✕</button></div>';
  }).join('');
  var total = savedPhotos.length + (pendingUploads[m.id] || []).length;
  var grid = (thumbs + pending) || '<p class="upload-hint">Nenhuma foto. Adicione abaixo.</p>';

  return '<article class="model-card" data-id="' + esc(m.id) + '">' +
    '<div class="model-card-head">' +
      '<b>' + esc(m.tab || 'Novo modelo') + '</b>' +
      '<span class="model-count">' + total + ' foto' + (total === 1 ? '' : 's') + '</span>' +
      '<button class="btn btn-danger" type="button" data-action="del-model">Excluir</button>' +
    '</div>' +
    '<div class="model-card-body">' +
      '<div class="model-fields">' +
        '<label>Nome da aba<input data-field="tab" value="' + esc(m.tab) + '" placeholder="Ex.: Mineração" /></label>' +
        '<label>Título<input data-field="title" value="' + esc(m.title) + '" placeholder="Ex.: CAÇAMBA PARA MINERAÇÃO" /></label>' +
        '<label>Descrição<textarea data-field="desc" rows="4" placeholder="Descreva capacidade, chapa e configuração do modelo.">' + esc(m.desc) + '</textarea></label>' +
      '</div>' +
      '<div class="model-photos">' +
        '<h4>Fotos</h4>' +
        '<div class="photo-grid">' + grid + '</div>' +
        '<label class="file-input">Adicionar fotos<input type="file" accept="image/*" multiple data-upload style="display:none" /></label>' +
      '</div>' +
    '</div>' +
  '</article>';
}

function render() {
  modelsList.innerHTML = models.map(cardHtml).join('');
}

function showPanel() {
  loginScreen.hidden = true;
  adminPanel.hidden = false;
}

function hidePanel() {
  loginScreen.hidden = false;
  adminPanel.hidden = true;
}

function doLogin() {
  setMsg(loginMsg, 'Entrando...');
  var fd = new FormData(loginForm);
  api(API.login, 'POST', { user: fd.get('user'), pass: fd.get('pass') }).then(function (data) {
    token = data.token;
    sessionStorage.setItem('rysdyk_admin_token', token);
    showPanel();
    loadModels();
  }).catch(function (e) {
    setMsg(loginMsg, e.message, 'error');
  });
}

function loadModels() {
  api(API.models, 'GET').then(function (data) {
    models = Array.isArray(data.models) ? data.models : [];
    render();
  }).catch(function (e) {
    setMsg(saveMsg, 'Erro ao carregar modelos: ' + e.message, 'error');
  });
}

function doSave() {
  setMsg(saveMsg, 'Enviando fotos e salvando...');

  var uploadChains = models.map(function (m) {
    var files = pendingUploads[m.id] || [];
    delete pendingUploads[m.id];
    if (!files.length) return Promise.resolve([]);
    return api(API.upload, 'POST', { modelId: m.id, files: files.map(function (f) { return { name: f.name, data: f.data }; }) }, true)
      .then(function (res) { return res.saved || []; });
  });

  Promise.all(uploadChains).then(function (results) {
    models.forEach(function (m, i) {
      (results[i] || []).forEach(function (name) {
        if (m.photos.indexOf(name) === -1) m.photos.push(name);
      });
    });
    var clean = models.map(function (m) {
      return {
        id: m.id,
        tab: String(m.tab || '').trim(),
        title: String(m.title || '').trim(),
        desc: String(m.desc || '').trim(),
        photos: Array.isArray(m.photos) ? m.photos : []
      };
    }).filter(function (m) { return m.tab || m.title; });
    return api(API.models, 'POST', { models: clean }, true).then(function (data) {
      models = Array.isArray(data.models) ? data.models : clean;
    });
  }).then(function () {
    render();
    setMsg(saveMsg, 'Alterações salvas com sucesso.', 'ok');
  }).catch(function (e) {
    setMsg(saveMsg, 'Erro ao salvar: ' + e.message, 'error');
  });
}

if (loginForm) loginForm.addEventListener('submit', function (e) { e.preventDefault(); doLogin(); });
if (logoutBtn) logoutBtn.addEventListener('click', function () {
  token = '';
  sessionStorage.removeItem('rysdyk_admin_token');
  hidePanel();
  loginForm.reset();
});
if (saveBtn) saveBtn.addEventListener('click', doSave);
if (saveBtnBottom) saveBtnBottom.addEventListener('click', doSave);

if (addModelBtn) addModelBtn.addEventListener('click', function () {
  var tab = prompt('Nome do novo modelo (ex.: Basculante agrícola):');
  if (!tab) return;
  var id = slugify(tab) + '-' + Date.now().toString(36);
  models.push({ id: id, tab: tab, title: tab.toUpperCase(), desc: '', photos: [] });
  render();
  var card = modelsList.querySelector('.model-card[data-id="' + escSel(id) + '"]');
  if (card) {
    card.scrollIntoView({ behavior: 'smooth', block: 'center' });
    var inp = card.querySelector('[data-field="tab"]');
    if (inp) inp.focus();
  }
});

modelsList.addEventListener('input', function (e) {
  var field = e.target.dataset.field;
  if (!field) return;
  var card = e.target.closest('.model-card');
  var m = models.find(function (x) { return x.id === card.dataset.id; });
  if (m) m[field] = e.target.value;
});

modelsList.addEventListener('click', function (e) {
  var card = e.target.closest('.model-card');
  if (!card) return;
  var m = models.find(function (x) { return x.id === card.dataset.id; });
  if (!m) return;

  var delPending = e.target.closest('[data-action="del-pending"]');
  if (delPending) {
    (pendingUploads[m.id] || []).splice(+delPending.dataset.pending, 1);
    render();
    return;
  }

  var delPhoto = e.target.closest('[data-action="del-photo"]');
  if (delPhoto) {
    m.photos.splice(+delPhoto.dataset.photo, 1);
    render();
    return;
  }

  var delModel = e.target.closest('[data-action="del-model"]');
  if (delModel) {
    if (confirm('Excluir o modelo "' + (m.tab || m.id) + '" do carrossel?')) {
      models = models.filter(function (x) { return x.id !== m.id; });
      delete pendingUploads[m.id];
      render();
    }
  }
});

modelsList.addEventListener('change', function (e) {
  var input = e.target.closest('[data-upload]');
  if (!input) return;
  var card = e.target.closest('.model-card');
  var m = models.find(function (x) { return x.id === card.dataset.id; });
  var files = Array.prototype.filter.call(input.files || [], function (f) { return f.type.indexOf('image/') === 0; });
  input.value = '';
  if (!m || !files.length) return;

  setMsg(saveMsg, 'Processando fotos...');
  var items = [];
  var chain = Promise.resolve();
  files.forEach(function (file) {
    chain = chain.then(function () { return fileToBase64(file); }).then(function (data) {
      items.push({ name: file.name, data: data, preview: 'data:' + file.type + ';base64,' + data });
    });
  });
  chain.then(function () {
    pendingUploads[m.id] = (pendingUploads[m.id] || []).concat(items);
    render();
    setMsg(saveMsg, items.length + ' foto(s) adicionada(s). Clique em "Salvar alterações".', 'ok');
  }).catch(function () {
    setMsg(saveMsg, 'Erro ao processar uma foto.', 'error');
  });
});

if (token) {
  showPanel();
  loadModels();
} else {
  hidePanel();
}
