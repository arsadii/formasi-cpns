import { useEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import type { Route } from "./+types/home";

type Requirement = { nama?: string };

type FormasiItem = {
  id: string;
  instansi?: string;
  jenis_pengadaan?: string;
  jenis_formasi?: string;
  nama_jabatan?: string;
  group_pendidikan?: string;
  nama_pendidikan?: string;
  lokasi_formasi?: string;
  jumlah?: number | string | null;
  usia_min?: number | string | null;
  usia_max?: number | string | null;
  jobdesc?: string | null;
  penghasilan_min?: number | string | null;
  penghasilan_max?: number | string | null;
  persyaratan?: Requirement[] | null;
};

type ApiPayload = {
  ok?: boolean;
  updatedAt?: string;
  message?: string;
  data?: FormasiItem[];
};

type SortOrder = "salary-desc" | "salary-asc" | "count-desc" | "agency";

const API_PATH = "/api/formasi";
const API_SOURCE = "https://sscasn.bkn.go.id/daftar-formasi/";
const numberFormatter = new Intl.NumberFormat("id-ID");
const currencyFormatter = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

function normalize(value: unknown) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function rupiah(value: unknown) {
  if (value == null || value === "") return "Tidak dicantumkan";
  return currencyFormatter.format(Number(value));
}

function number(value: unknown) {
  return numberFormatter.format(Number(value) || 0);
}

function salaryMax(item: FormasiItem) {
  return Number(item.penghasilan_max ?? item.penghasilan_min ?? 0);
}

function salaryText(item: FormasiItem) {
  const min = item.penghasilan_min;
  const max = item.penghasilan_max;
  if (min == null && max == null) return "Gaji belum dicantumkan";
  if (min != null && max != null) return `${rupiah(min)} – ${rupiah(max)}`;
  return rupiah(max ?? min);
}

function ageText(item: FormasiItem) {
  if (item.usia_min == null && item.usia_max == null) return "Tidak dicantumkan";
  if (item.usia_min != null && item.usia_max != null) return `${item.usia_min}–${item.usia_max} tahun`;
  return `${item.usia_max ?? item.usia_min} tahun`;
}

function educationList(item: FormasiItem) {
  return String(item.nama_pendidikan || "")
    .split(/\s*\|\s*/)
    .map((value) => value.trim())
    .filter(Boolean);
}

function locationShort(value: unknown) {
  const text = String(value || "Lokasi tidak dicantumkan");
  return text.length > 120 ? `${text.slice(0, 117)}…` : text;
}

function uniqueSorted(values: Array<string | undefined>) {
  return [...new Set(values.filter(Boolean) as string[])].sort((a, b) => a.localeCompare(b, "id"));
}

function isApiPayload(value: unknown): value is ApiPayload {
  return Boolean(value && typeof value === "object");
}

async function readApiPayload(response: Response): Promise<unknown> {
  const body = await response.text();
  const contentType = response.headers.get("content-type") || "";
  if (!contentType.toLowerCase().includes("application/json")) {
    throw new Error(`Server API mengembalikan ${response.status} ${response.statusText || "tanpa status"}, bukan JSON.`);
  }
  try {
    return JSON.parse(body) as unknown;
  } catch {
    throw new Error("Server API mengembalikan JSON yang tidak valid.");
  }
}

function formatUpdatedAt(value: string | undefined) {
  if (!value) return "Data resmi SSCASN tersedia";
  return `Terakhir diperbarui ${new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value))} · sinkronisasi tiap 6 jam`;
}

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Formasi CPNS 2026 — Cari berdasarkan lulusan" },
    {
      name: "description",
      content: "Cari formasi CPNS 2026 berdasarkan lulusan, jurusan, instansi, lokasi, dan estimasi gaji.",
    },
  ];
}

function EducationCombobox({
  query,
  values,
  onChange,
  onSelect,
}: {
  query: string;
  values: string[];
  onChange: (value: string) => void;
  onSelect: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const comboboxRef = useRef<HTMLDivElement>(null);
  const matches = useMemo(() => {
    const normalizedQuery = normalize(query);
    return values.filter((value) => !normalizedQuery || normalize(value).includes(normalizedQuery)).slice(0, 80);
  }, [query, values]);

  useEffect(() => {
    function closeOnOutsideClick(event: MouseEvent) {
      if (comboboxRef.current && !comboboxRef.current.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("click", closeOnOutsideClick);
    return () => document.removeEventListener("click", closeOnOutsideClick);
  }, []);

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") setOpen(false);
    if (event.key === "ArrowDown") setOpen(true);
  }

  return (
    <div className="education-combobox" id="education-combobox" ref={comboboxRef}>
      <div className="search-input-wrap">
        <span className="search-icon" aria-hidden="true">⌕</span>
        <input
          id="education-search"
          type="search"
          autoComplete="off"
          role="combobox"
          aria-controls="education-options"
          aria-expanded={open}
          placeholder="Pilih atau ketik jurusan…"
          value={query}
          onChange={(event) => {
            onChange(event.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={handleKeyDown}
        />
        {query && (
          <button className="icon-button clear-search" type="button" aria-label="Hapus pencarian" onClick={() => onChange("")}>
            ×
          </button>
        )}
        <button
          className="combo-toggle"
          type="button"
          aria-label="Buka daftar pendidikan"
          aria-controls="education-options"
          aria-expanded={open}
          onClick={() => setOpen((current) => !current)}
        >
          ⌄
        </button>
      </div>
      {open && (
        <div id="education-options" className="combo-options" role="listbox">
          {matches.length ? (
            matches.map((value) => (
              <button
                className="combo-option"
                type="button"
                role="option"
                key={value}
                onClick={() => {
                  onSelect(value);
                  setOpen(false);
                }}
              >
                {value}
              </button>
            ))
          ) : (
            <div className="combo-empty">Tidak ada pendidikan yang cocok.</div>
          )}
        </div>
      )}
    </div>
  );
}

function FormasiCard({
  item,
  selected,
  onSelect,
}: {
  item: FormasiItem;
  selected: boolean;
  onSelect: () => void;
}) {
  const education = educationList(item);
  const educationLabel = education.length
    ? education.slice(0, 3).join(" · ") + (education.length > 3 ? ` +${education.length - 3} lainnya` : "")
    : "Kualifikasi pendidikan lihat detail";

  function handleKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onSelect();
    }
  }

  return (
    <article
      className={`form-card${selected ? " selected" : ""}`}
      data-id={item.id}
      tabIndex={0}
      role="button"
      aria-pressed={selected}
      aria-label={`Lihat detail ${item.nama_jabatan || "jabatan"} di ${item.instansi || "instansi"}`}
      onClick={onSelect}
      onKeyDown={handleKeyDown}
    >
      <div className="card-top">
        <div>
          <div className="card-agency">{item.instansi}</div>
          <h3 className="card-title">{item.nama_jabatan}</h3>
        </div>
        <div className="salary">
          <span>estimasi maksimal</span>
          <b>{rupiah(salaryMax(item))}</b>
        </div>
      </div>
      <div className="card-mid">
        <span><i className="mini-icon">⌖</i>{locationShort(item.lokasi_formasi)}</span>
        <span><i className="mini-icon">◷</i>{ageText(item)}</span>
        <span><i className="mini-icon">▣</i>{item.jenis_formasi || "Jenis tidak dicantumkan"}</span>
      </div>
      <div className="card-bottom">
        <div className="education-label">
          <small>Lulusan yang diterima</small>
          {educationLabel}
        </div>
        <span className="count-badge">{number(item.jumlah)} formasi</span>
      </div>
    </article>
  );
}

function DetailPanel({ item }: { item: FormasiItem }) {
  const education = educationList(item);
  const requirements = Array.isArray(item.persyaratan) ? item.persyaratan.map((value) => value.nama).filter(Boolean) : [];

  return (
    <div className="detail-inner">
      <div className="detail-topline">{item.jenis_pengadaan || "CPNS"} · {item.jenis_formasi || "Formasi"}</div>
      <h3 id="detail-modal-title" className="detail-title">{item.nama_jabatan}</h3>
      <div className="detail-agency">{item.instansi}</div>
      <div className="detail-salary"><small>Estimasi penghasilan</small>{salaryText(item)}</div>
      <div className="detail-grid">
        <div><label>Kebutuhan</label><p>{number(item.jumlah)} orang</p></div>
        <div><label>Batas usia</label><p>{ageText(item)}</p></div>
        <div><label>Lokasi</label><p>{locationShort(item.lokasi_formasi)}</p></div>
        <div><label>Jenis</label><p>{item.jenis_formasi || "—"}</p></div>
      </div>
      <div className="detail-section education">
        <label>Kualifikasi pendidikan</label>
        <p>{education.length ? education.join(" · ") : "Tidak dicantumkan di data formasi."}</p>
      </div>
      {item.jobdesc && (
        <div className="detail-section">
          <label>Deskripsi pekerjaan</label>
          <p>{item.jobdesc}</p>
        </div>
      )}
      {requirements.length > 0 && (
        <div className="detail-section">
          <label>Syarat administrasi utama</label>
          <ol className="detail-list">
            {requirements.slice(0, 8).map((requirement, index) => <li key={`${requirement}-${index}`}>{requirement}</li>)}
          </ol>
        </div>
      )}
      <a className="detail-action" href={API_SOURCE} target="_blank" rel="noreferrer">Cek dan daftar di SSCASN ↗</a>
    </div>
  );
}

function LoadingState() {
  return (
    <div id="loading-state" className="results-layout loading-layout" aria-live="polite" aria-label="Memuat data formasi">
      <div className="cards-column"><div className="skeleton-card" /><div className="skeleton-card" /><div className="skeleton-card" /></div>
    </div>
  );
}

export default function Home() {
  const [all, setAll] = useState<FormasiItem[]>([]);
  const [query, setQuery] = useState("");
  const [agency, setAgency] = useState("");
  const [type, setType] = useState("");
  const [keyword, setKeyword] = useState("");
  const [sortOrder, setSortOrder] = useState<SortOrder>("salary-desc");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [visible, setVisible] = useState(20);
  const [updatedAt, setUpdatedAt] = useState<string>();
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [status, setStatus] = useState("Menghubungkan ke sumber resmi…");
  const [retryToken, setRetryToken] = useState(0);
  const modalCloseRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    setIsLoading(true);
    setErrorMessage("");
    setStatus("Menghubungkan ke sumber resmi…");

    async function loadData() {
      try {
        const response = await fetch(API_PATH, {
          headers: { Accept: "application/json" },
          signal: controller.signal,
        });
        const payload = await readApiPayload(response);
        if (!response.ok || !isApiPayload(payload) || payload.ok !== true || !Array.isArray(payload.data)) {
          throw new Error(isApiPayload(payload) && payload.message ? payload.message : "Sumber resmi belum dapat diakses.");
        }
        setAll(payload.data);
        setUpdatedAt(payload.updatedAt);
        setStatus(formatUpdatedAt(payload.updatedAt));
        setIsLoading(false);
      } catch (error) {
        if (controller.signal.aborted) return;
        setIsLoading(false);
        setErrorMessage(`${error instanceof Error ? error.message : "Sumber resmi belum dapat diakses."} Data tidak diganti dengan data contoh.`);
        setStatus("Sumber resmi belum dapat diakses");
      }
    }

    void loadData();
    return () => controller.abort();
  }, [retryToken]);

  const agencies = useMemo(() => uniqueSorted(all.map((item) => item.instansi)), [all]);
  const types = useMemo(() => uniqueSorted(all.map((item) => item.jenis_formasi)), [all]);
  const educationValues = useMemo(() => uniqueSorted(all.flatMap(educationList)), [all]);

  const filtered = useMemo(() => {
    const normalizedQuery = normalize(query);
    const normalizedKeyword = normalize(keyword);
    const filteredRows = all.filter((item) => {
      if (agency && item.instansi !== agency) return false;
      if (type && item.jenis_formasi !== type) return false;
      const educationText = normalize(`${item.group_pendidikan || ""} ${item.nama_pendidikan || ""}`);
      const generalText = normalize(`${item.nama_jabatan || ""} ${item.lokasi_formasi || ""} ${item.instansi || ""}`);
      if (normalizedQuery && !normalizedQuery.split(" ").every((token) => educationText.includes(token) || generalText.includes(token))) return false;
      if (normalizedKeyword && !normalizedKeyword.split(" ").every((token) => generalText.includes(token))) return false;
      return true;
    });

    return filteredRows.sort((a, b) => {
      if (sortOrder === "salary-asc") return salaryMax(a) - salaryMax(b);
      if (sortOrder === "count-desc") return (Number(b.jumlah) || 0) - (Number(a.jumlah) || 0);
      if (sortOrder === "agency") return String(a.instansi).localeCompare(String(b.instansi), "id") || String(a.nama_jabatan).localeCompare(String(b.nama_jabatan), "id");
      return salaryMax(b) - salaryMax(a);
    });
  }, [agency, all, keyword, query, sortOrder, type]);

  const visibleRows = filtered.slice(0, visible);
  const totalNeeds = filtered.reduce((sum, item) => sum + (Number(item.jumlah) || 0), 0);
  const selectedItem = filtered.find((item) => item.id === selectedId) || null;

  useEffect(() => {
    if (!selectedItem) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    modalCloseRef.current?.focus();
    function closeOnEscape(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape") setSelectedId(null);
    }
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [selectedItem]);

  useEffect(() => {
    setVisible(20);
  }, [agency, keyword, query, sortOrder, type]);

  function reset() {
    setQuery("");
    setKeyword("");
    setAgency("");
    setType("");
    setSortOrder("salary-desc");
    setSelectedId(null);
  }

  function chooseSuggestion(value: string) {
    setQuery(value);
    setSelectedId(null);
  }

  const showEmpty = !isLoading && !errorMessage && filtered.length === 0;
  const showResults = !isLoading && !errorMessage && filtered.length > 0;

  return (
    <>
      <a className="skip-link" href="#hasil">Lewati ke hasil</a>
      <header className="site-header">
        <div className="header-inner">
          <a className="brand" href="/" aria-label="Formasi CPNS 2026">
            <span className="brand-mark" aria-hidden="true"><i /><i /><i /></span>
            <span><strong>formasi<span>.26</span></strong><small>CPNS 2026</small></span>
          </a>
          <div className="official-pill"><span className="live-dot" /> Data resmi SSCASN BKN</div>
        </div>
      </header>

      <main>
        <section className="hero" aria-labelledby="page-title">
          <div className="hero-copy">
            <p className="eyebrow"><span className="eyebrow-line" /> Temukan yang cocok untukmu</p>
            <h1 id="page-title">Cari formasi dari <em>ijazahmu.</em></h1>
            <p className="hero-lede">Ketik jurusan atau jenjang pendidikan. Kami bantu menerjemahkan jabatan menjadi pilihan yang bisa dibandingkan — mulai dari gaji tertinggi.</p>
          </div>
          <div className="hero-note"><span className="note-number">01</span><span>Jelajahi kebutuhan CPNS 2026 dari instansi pusat, dengan angka yang mengikuti data terbaru.</span></div>
        </section>

        <section className="search-shell" aria-label="Pencarian formasi">
          <div className="search-main">
            <label htmlFor="education-search">Saya lulusan… <span className="label-source">acuan pendidikan SSCASN BKN</span></label>
            <EducationCombobox query={query} values={educationValues} onChange={setQuery} onSelect={chooseSuggestion} />
            <div className="suggestions" aria-label="Contoh pencarian">
              <button type="button" onClick={() => chooseSuggestion("S-1 Informatika")}>S-1 Informatika</button>
              <button type="button" onClick={() => chooseSuggestion("S-1 Hukum")}>S-1 Hukum</button>
              <button type="button" onClick={() => chooseSuggestion("Keperawatan")}>Keperawatan</button>
              <button type="button" onClick={() => chooseSuggestion("SMA")}>SMA / sederajat</button>
            </div>
          </div>
          <div className="filter-grid">
            <div className="field"><label htmlFor="agency-filter">Instansi</label><select id="agency-filter" value={agency} onChange={(event) => setAgency(event.target.value)}><option value="">Semua instansi</option>{agencies.map((value) => <option value={value} key={value}>{value}</option>)}</select></div>
            <div className="field"><label htmlFor="type-filter">Jenis formasi</label><select id="type-filter" value={type} onChange={(event) => setType(event.target.value)}><option value="">Semua jenis</option>{types.map((value) => <option value={value} key={value}>{value}</option>)}</select></div>
            <div className="field field-wide"><label htmlFor="keyword-filter">Jabatan atau lokasi</label><input id="keyword-filter" type="search" placeholder="Mis. analis, Jakarta, kehutanan…" value={keyword} onChange={(event) => setKeyword(event.target.value)} /></div>
            <div className="field sort-field"><label htmlFor="sort-order">Urutkan</label><select id="sort-order" value={sortOrder} onChange={(event) => setSortOrder(event.target.value as SortOrder)}><option value="salary-desc">Gaji tertinggi</option><option value="count-desc">Formasi terbanyak</option><option value="salary-asc">Gaji terendah</option><option value="agency">Nama instansi A–Z</option></select></div>
          </div>
          <div className="search-footer"><p><span className="status-dot" /> <span id="data-status">{status}</span></p><button id="reset-filters" className="text-button" type="button" onClick={reset}>Reset semua filter <span>↗</span></button></div>
        </section>

        <section id="hasil" className="results-section" aria-labelledby="results-title" aria-busy={isLoading}>
          <div className="results-heading">
            <div><p className="section-kicker">Hasil pencarian</p><h2 id="results-title">Pilih peluangmu.</h2></div>
            <div className="result-summary" id="result-summary" aria-live="polite"><strong>{isLoading || errorMessage ? "—" : number(filtered.length)}</strong><span>{isLoading || errorMessage ? "formasi ditemukan" : `hasil · ${number(totalNeeds)} kebutuhan`}</span></div>
          </div>

          {isLoading && <LoadingState />}
          {!isLoading && errorMessage && (
            <div id="error-state" className="state-card error-state">
              <div className="state-icon">!</div>
              <div><h3>Data resmi belum bisa dimuat</h3><p id="error-message">{errorMessage}</p><button id="retry-button" className="button-primary" type="button" onClick={() => setRetryToken((value) => value + 1)}>Coba lagi</button></div>
            </div>
          )}
          {showEmpty && (
            <div id="empty-state" className="state-card">
              <div className="state-icon">⌕</div>
              <div><h3>Belum ada yang cocok</h3><p>Coba pakai kata yang lebih umum, seperti “informatika”, “hukum”, atau “SMA”.</p><button id="empty-reset" className="button-secondary" type="button" onClick={reset}>Hapus filter</button></div>
            </div>
          )}
          {showResults && (
            <div id="results-layout" className="results-layout">
              <div className="cards-column">
                <div className="results-meta"><span id="visible-count">Menampilkan {number(visibleRows.length)} dari {number(filtered.length)} baris formasi</span><span className="source-lock">● diperbarui dari SSCASN</span></div>
                <div id="cards-list">{visibleRows.map((item) => <FormasiCard key={item.id} item={item} selected={item.id === selectedId} onSelect={() => setSelectedId(item.id)} />)}</div>
                {visibleRows.length < filtered.length && <button id="load-more" className="load-more" type="button" onClick={() => setVisible((value) => value + 20)}>Muat lebih banyak <span>↓</span></button>}
              </div>
            </div>
          )}
          {selectedItem && (
            <div className="detail-modal-backdrop" role="presentation" onMouseDown={() => setSelectedId(null)}>
              <section
                className="detail-panel detail-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="detail-modal-title"
                onMouseDown={(event) => event.stopPropagation()}
              >
                <button ref={modalCloseRef} className="detail-modal-close" type="button" aria-label="Tutup detail formasi" onClick={() => setSelectedId(null)}>×</button>
                <DetailPanel item={selectedItem} />
              </section>
            </div>
          )}
        </section>
      </main>

      <footer className="site-footer"><div><span className="footer-mark">formasi.26</span><span>Alat bantu pencarian, bukan situs resmi pemerintah.</span></div><a href={API_SOURCE} target="_blank" rel="noreferrer">Buka SSCASN resmi ↗</a></footer>
    </>
  );
}
