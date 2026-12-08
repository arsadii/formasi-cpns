const API_PATH = '/api/formasi';
const state = { all: [], filtered: [], selected: null, visible: 20, updatedAt: null };
const $ = (id) => document.getElementById(id);
const els = {
  query: $('education-search'), clear: $('clear-search'), agency: $('agency-filter'), type: $('type-filter'), keyword: $('keyword-filter'), sort: $('sort-order'),
  reset: $('reset-filters'), emptyReset: $('empty-reset'), retry: $('retry-button'), status: $('data-status'), summary: $('result-summary'),
  loading: $('loading-state'), error: $('error-state'), errorMessage: $('error-message'), empty: $('empty-state'), layout: $('results-layout'), list: $('cards-list'), detail: $('detail-panel'),
  visibleCount: $('visible-count'), loadMore: $('load-more'), educationOptions: $('education-options'), educationToggle: $('education-toggle'), educationCombobox: $('education-combobox')
};
const apiSource = 'https://sscasn.bkn.go.id/daftar-formasi/';
let educationValues = [];

function normalize(value) { return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); }
function escapeHtml(value) { return String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[char])); }
function rupiah(value) { if (value == null || value === '') return 'Tidak dicantumkan'; return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(Number(value)); }
function number(value) { return new Intl.NumberFormat('id-ID').format(Number(value) || 0); }
function salaryMax(item) { return Number(item.penghasilan_max ?? item.penghasilan_min ?? 0); }
function salaryText(item) { const min = item.penghasilan_min, max = item.penghasilan_max; if (min == null && max == null) return 'Gaji belum dicantumkan'; if (min != null && max != null) return `${rupiah(min)} – ${rupiah(max)}`; return rupiah(max ?? min); }
function ageText(item) { if (item.usia_min == null && item.usia_max == null) return 'Tidak dicantumkan'; if (item.usia_min != null && item.usia_max != null) return `${item.usia_min}–${item.usia_max} tahun`; return `${item.usia_max ?? item.usia_min} tahun`; }
function educationList(item) { return String(item.nama_pendidikan || '').split(/\s*\|\s*/).map((x) => x.trim()).filter(Boolean); }
function locationShort(value) { const text = String(value || 'Lokasi tidak dicantumkan'); return text.length > 120 ? `${text.slice(0, 117)}…` : text; }
function uniqueSorted(values) { return [...new Set(values.filter(Boolean))].sort((a, b) => String(a).localeCompare(String(b), 'id')); }

function renderEducationOptions() {
  const query = normalize(els.query.value);
  const matches = educationValues.filter((value) => !query || normalize(value).includes(query)).slice(0, 80);
  els.educationOptions.innerHTML = matches.length ? matches.map((value) => `<button class="combo-option" type="button" role="option" data-education="${escapeHtml(value)}">${escapeHtml(value)}</button>`).join('') : '<div class="combo-empty">Tidak ada pendidikan yang cocok.</div>';
  els.educationOptions.querySelectorAll('[data-education]').forEach((option) => option.addEventListener('click', () => {
    els.query.value = option.dataset.education;
    els.clear.hidden = false;
    closeEducationOptions();
    filterAndSort();
  }));
}
function openEducationOptions() { renderEducationOptions(); els.educationOptions.hidden = false; els.query.setAttribute('aria-expanded', 'true'); els.educationToggle.setAttribute('aria-expanded', 'true'); }
function closeEducationOptions() { els.educationOptions.hidden = true; els.query.setAttribute('aria-expanded', 'false'); els.educationToggle.setAttribute('aria-expanded', 'false'); }

function populateFilters() {
  const agencies = uniqueSorted(state.all.map((item) => item.instansi));
  const types = uniqueSorted(state.all.map((item) => item.jenis_formasi));
  educationValues = uniqueSorted(state.all.flatMap(educationList));
  els.agency.innerHTML = '<option value="">Semua instansi</option>' + agencies.map((v) => `<option value="${escapeHtml(v)}">${escapeHtml(v)}</option>`).join('');
  els.type.innerHTML = '<option value="">Semua jenis</option>' + types.map((v) => `<option value="${escapeHtml(v)}">${escapeHtml(v)}</option>`).join('');
}

function filterAndSort() {
  const query = normalize(els.query.value);
  const keyword = normalize(els.keyword.value);
  const agency = els.agency.value;
  const type = els.type.value;
  state.filtered = state.all.filter((item) => {
    if (agency && item.instansi !== agency) return false;
    if (type && item.jenis_formasi !== type) return false;
    const educationText = normalize(`${item.group_pendidikan || ''} ${item.nama_pendidikan || ''}`);
    const generalText = normalize(`${item.nama_jabatan || ''} ${item.lokasi_formasi || ''} ${item.instansi || ''}`);
    if (query && !query.split(' ').every((token) => educationText.includes(token) || generalText.includes(token))) return false;
    if (keyword && !keyword.split(' ').every((token) => generalText.includes(token))) return false;
    return true;
  });
  const sort = els.sort.value;
  state.filtered.sort((a, b) => {
    if (sort === 'salary-asc') return salaryMax(a) - salaryMax(b);
    if (sort === 'count-desc') return (Number(b.jumlah) || 0) - (Number(a.jumlah) || 0);
    if (sort === 'agency') return String(a.instansi).localeCompare(String(b.instansi), 'id') || String(a.nama_jabatan).localeCompare(String(b.nama_jabatan), 'id');
    return salaryMax(b) - salaryMax(a);
  });
  state.visible = 20;
  renderResults();
}

function card(item, index) {
  const education = educationList(item);
  const educationLabel = education.length ? education.slice(0, 3).join(' · ') + (education.length > 3 ? ` +${education.length - 3} lainnya` : '') : 'Kualifikasi pendidikan lihat detail';
  const selected = state.selected?.id === item.id ? ' selected' : '';
  return `<article class="form-card${selected}" data-id="${escapeHtml(item.id)}" tabindex="0" role="button" aria-label="Lihat detail ${escapeHtml(item.nama_jabatan)} di ${escapeHtml(item.instansi)}">
    <div class="card-top"><div><div class="card-agency">${escapeHtml(item.instansi)}</div><h3 class="card-title">${escapeHtml(item.nama_jabatan)}</h3></div><div class="salary"><span>estimasi maksimal</span><b>${escapeHtml(rupiah(salaryMax(item)))}</b></div></div>
    <div class="card-mid"><span><i class="mini-icon">⌖</i>${escapeHtml(locationShort(item.lokasi_formasi))}</span><span><i class="mini-icon">◷</i>${escapeHtml(ageText(item))}</span><span><i class="mini-icon">▣</i>${escapeHtml(item.jenis_formasi || 'Jenis tidak dicantumkan')}</span></div>
    <div class="card-bottom"><div class="education-label"><small>Lulusan yang diterima</small>${escapeHtml(educationLabel)}</div><span class="count-badge">${number(item.jumlah)} formasi</span></div>
  </article>`;
}

function renderDetail(item) {
  if (!item) { els.detail.innerHTML = '<div class="detail-placeholder"><span class="placeholder-icon">＋</span><h3>Pilih satu formasi</h3><p>Detail pendidikan, tugas, lokasi, gaji, dan syarat akan muncul di sini.</p></div>'; return; }
  const education = educationList(item);
  const requirements = Array.isArray(item.persyaratan) ? item.persyaratan.map((x) => x.nama).filter(Boolean) : [];
  els.detail.innerHTML = `<div class="detail-inner">
    <div class="detail-topline">${escapeHtml(item.jenis_pengadaan || 'CPNS')} · ${escapeHtml(item.jenis_formasi || 'Formasi')}</div>
    <h3 class="detail-title">${escapeHtml(item.nama_jabatan)}</h3><div class="detail-agency">${escapeHtml(item.instansi)}</div>
    <div class="detail-salary"><small>Estimasi penghasilan</small>${escapeHtml(salaryText(item))}</div>
    <div class="detail-grid"><div><label>Kebutuhan</label><p>${number(item.jumlah)} orang</p></div><div><label>Batas usia</label><p>${escapeHtml(ageText(item))}</p></div><div><label>Lokasi</label><p>${escapeHtml(locationShort(item.lokasi_formasi))}</p></div><div><label>Jenis</label><p>${escapeHtml(item.jenis_formasi || '—')}</p></div></div>
    <div class="detail-section education"><label>Kualifikasi pendidikan</label><p>${education.length ? education.map(escapeHtml).join(' · ') : 'Tidak dicantumkan di data formasi.'}</p></div>
    ${item.jobdesc ? `<div class="detail-section"><label>Deskripsi pekerjaan</label><p>${escapeHtml(item.jobdesc)}</p></div>` : ''}
    ${requirements.length ? `<div class="detail-section"><label>Syarat administrasi utama</label><ol class="detail-list">${requirements.slice(0, 8).map((x) => `<li>${escapeHtml(x)}</li>`).join('')}</ol></div>` : ''}
    <a class="detail-action" href="${apiSource}" target="_blank" rel="noreferrer">Cek dan daftar di SSCASN ↗</a>
  </div>`;
}

function renderResults() {
  const totalRows = state.filtered.length;
  const totalNeeds = state.filtered.reduce((sum, item) => sum + (Number(item.jumlah) || 0), 0);
  els.summary.innerHTML = `<strong>${number(totalRows)}</strong><span>hasil · ${number(totalNeeds)} kebutuhan</span>`;
  els.loading.hidden = true;
  els.error.hidden = true;
  if (!totalRows) { els.layout.hidden = true; els.empty.hidden = false; return; }
  els.empty.hidden = true; els.layout.hidden = false;
  const visible = state.filtered.slice(0, state.visible);
  els.list.innerHTML = visible.map(card).join('');
  els.visibleCount.textContent = `Menampilkan ${number(visible.length)} dari ${number(totalRows)} baris formasi`;
  els.loadMore.hidden = visible.length >= totalRows;
  if (state.selected && !state.filtered.some((item) => item.id === state.selected.id)) { state.selected = null; renderDetail(null); }
  if (state.selected) renderDetail(state.selected);
  document.querySelectorAll('.form-card').forEach((node) => {
    node.addEventListener('click', () => selectItem(node.dataset.id));
    node.addEventListener('keydown', (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); selectItem(node.dataset.id); } });
  });
}
function selectItem(id) { state.selected = state.all.find((item) => item.id === id) || null; renderResults(); if (window.innerWidth < 851) window.scrollTo({ top: Math.max(0, els.detail.getBoundingClientRect().top + window.scrollY - 18), behavior: 'smooth' }); }
function setLoading(isLoading) { els.loading.hidden = !isLoading; if (isLoading) { els.layout.hidden = true; els.empty.hidden = true; els.error.hidden = true; } }
function reset() { els.query.value = ''; els.keyword.value = ''; els.agency.value = ''; els.type.value = ''; els.sort.value = 'salary-desc'; els.clear.hidden = true; state.selected = null; filterAndSort(); renderDetail(null); }

async function loadData() {
  setLoading(true); els.status.textContent = 'Menghubungkan ke sumber resmi…';
  try {
    const response = await fetch(API_PATH, { headers: { Accept: 'application/json' } });
    const payload = await response.json();
    if (!response.ok || !payload.ok || !Array.isArray(payload.data)) throw new Error(payload.message || 'Sumber resmi belum dapat diakses.');
    state.all = payload.data; state.updatedAt = payload.updatedAt; populateFilters(); setLoading(false); els.status.textContent = `Terakhir diperbarui ${new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(payload.updatedAt))} · sinkronisasi tiap 6 jam`; filterAndSort();
  } catch (error) {
    setLoading(false); els.layout.hidden = true; els.empty.hidden = true; els.error.hidden = false; els.errorMessage.textContent = `${error.message} Data tidak diganti dengan data contoh.`; els.status.textContent = 'Sumber resmi belum dapat diakses';
  }
}

[els.query, els.keyword, els.agency, els.type, els.sort].forEach((element) => element.addEventListener(element.tagName === 'INPUT' ? 'input' : 'change', () => { els.clear.hidden = !els.query.value; if (element === els.query) openEducationOptions(); filterAndSort(); }));
document.querySelectorAll('[data-query]').forEach((button) => button.addEventListener('click', () => { els.query.value = button.dataset.query; els.clear.hidden = false; filterAndSort(); els.query.focus(); }));
els.query.addEventListener('focus', openEducationOptions);
els.query.addEventListener('keydown', (event) => { if (event.key === 'Escape') closeEducationOptions(); if (event.key === 'ArrowDown') { openEducationOptions(); els.educationOptions.querySelector('[data-education]')?.focus(); } });
els.educationToggle.addEventListener('click', () => els.educationOptions.hidden ? openEducationOptions() : closeEducationOptions());
document.addEventListener('click', (event) => { if (!els.educationCombobox.contains(event.target)) closeEducationOptions(); });
els.clear.addEventListener('click', () => { els.query.value = ''; els.clear.hidden = true; filterAndSort(); renderEducationOptions(); els.query.focus(); });
els.reset.addEventListener('click', reset); els.emptyReset.addEventListener('click', reset); els.retry.addEventListener('click', loadData); els.loadMore.addEventListener('click', () => { state.visible += 20; renderResults(); });
loadData();
