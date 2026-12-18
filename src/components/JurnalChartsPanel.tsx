import React, { useMemo, useState } from 'react';
import { BarChart3, Search } from 'lucide-react';
import type { JurnalEntry, JurusanCode, UserProfile } from '../types/epkl';

interface JurnalChartsPanelProps {
  students: UserProfile[];
  jurnals: JurnalEntry[];
}

type ChartScope = 'jurusan' | 'kelas' | 'siswa';

interface ChartRow {
  key: string;
  label: string;
  sublabel: string;
  hadir: number;
  sakitIzin: number;
  alpa: number;
  total: number;
  compliancePct: number;
}

export function JurnalChartsPanel({ students, jurnals }: JurnalChartsPanelProps) {
  const [scope, setScope] = useState<ChartScope>('jurusan');
  const [filterJur, setFilterJur] = useState<'ALL' | JurusanCode>('ALL');
  const [filterKelas, setFilterKelas] = useState<string>('ALL');
  const [searchName, setSearchName] = useState('');

  const studentByUid = useMemo(() => {
    const map = new Map<string, UserProfile>();
    students.forEach((s) => map.set(s.uid, s));
    return map;
  }, [students]);

  const kelasOptions = useMemo(() => {
    const set = new Set<string>();
    students.forEach((s) => {
      if ((filterJur === 'ALL' || s.jurusan === filterJur) && s.kelas) {
        set.add(s.kelas);
      }
    });
    return Array.from(set).sort();
  }, [students, filterJur]);

  const buildRow = (
    key: string,
    label: string,
    sublabel: string,
    logs: JurnalEntry[]
  ): ChartRow => {
    let hadir = 0;
    let sakitIzin = 0;
    let alpa = 0;
    logs.forEach((j) => {
      if (j.isDraft) return;
      if (j.kategori === 'hadir') hadir += 1;
      else if (j.kategori === 'sakit' || j.kategori === 'izin') sakitIzin += 1;
      else if (j.kategori === 'alpa') alpa += 1;
    });
    const total = hadir + sakitIzin + alpa;
    const compliancePct = total > 0 ? Math.round(((hadir + sakitIzin) / total) * 100) : 0;
    return { key, label, sublabel, hadir, sakitIzin, alpa, total, compliancePct };
  };

  const jurusanRows = useMemo(() => {
    const majors: JurusanCode[] = ['PPLG', 'TKR', 'AKL'];
    return majors.map((jur) => {
      const jurStudents = students.filter((s) => s.jurusan === jur);
      const uids = new Set(jurStudents.map((s) => s.uid));
      const logs = jurnals.filter((j) => uids.has(j.ownerId));
      return buildRow(jur, `Jurusan ${jur}`, `${jurStudents.length} siswa terdaftar`, logs);
    });
  }, [students, jurnals]);

  const kelasRows = useMemo(() => {
    const grouped = new Map<string, { jur: JurusanCode; uids: Set<string> }>();
    students.forEach((s) => {
      if (filterJur !== 'ALL' && s.jurusan !== filterJur) return;
      const k = (s.kelas || `XII ${s.jurusan}`).trim();
      const entry = grouped.get(k) || { jur: s.jurusan, uids: new Set<string>() };
      entry.uids.add(s.uid);
      grouped.set(k, entry);
    });
    return Array.from(grouped.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([kelas, info]) => {
        const logs = jurnals.filter((j) => info.uids.has(j.ownerId));
        return buildRow(
          kelas,
          kelas,
          `${info.jur} · ${info.uids.size} siswa`,
          logs
        );
      });
  }, [students, jurnals, filterJur]);

  const siswaRows = useMemo(() => {
    const q = searchName.trim().toLowerCase();
    return students
      .filter((s) => {
        if (filterJur !== 'ALL' && s.jurusan !== filterJur) return false;
        if (filterKelas !== 'ALL' && (s.kelas || '') !== filterKelas) return false;
        if (q && !s.nama.toLowerCase().includes(q)) return false;
        return true;
      })
      .map((s) => {
        const logs = jurnals.filter((j) => j.ownerId === s.uid);
        return buildRow(
          s.uid,
          s.nama,
          `${s.kelas || s.jurusan} · ${s.idukaNama || 'Belum dipetakan'}`,
          logs
        );
      });
  }, [students, jurnals, filterJur, filterKelas, searchName]);

  const activeRows = scope === 'jurusan' ? jurusanRows : scope === 'kelas' ? kelasRows : siswaRows;
  const maxTotal = useMemo(
    () => Math.max(1, ...activeRows.map((r) => r.total)),
    [activeRows]
  );

  void studentByUid;

  return (
    <section className="epkl-card p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[#1A221A] flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-[#228B22]" />
            <span>Grafik Jurnal PKL (Per Jurusan, Per Kelas &amp; Per Siswa)</span>
          </h2>
          <p className="text-xs text-[#4A554A] mt-0.5">
            Pantau distribusi jurnal Hadir, Sakit/Izin, dan Alpa di seluruh level pengelompokan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#F0F0F0] border border-[#DCE2D8]">
          {(
            [
              ['jurusan', 'Per Jurusan'],
              ['kelas', 'Per Kelas'],
              ['siswa', 'Per Siswa'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setScope(key)}
              className={`min-h-[38px] px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                scope === key
                  ? 'bg-white text-[#1A221A] shadow-xs border border-[#DCE2D8]'
                  : 'text-[#4A554A] hover:text-[#1A221A]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {scope !== 'jurusan' && (
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={filterJur}
            onChange={(e) => {
              setFilterJur(e.target.value as 'ALL' | JurusanCode);
              setFilterKelas('ALL');
            }}
            className="epkl-input h-10 px-3 text-xs font-semibold"
          >
            <option value="ALL">Semua Jurusan</option>
            <option value="PPLG">PPLG</option>
            <option value="TKR">TKR</option>
            <option value="AKL">AKL</option>
          </select>
          {scope === 'siswa' && (
            <>
              <select
                value={filterKelas}
                onChange={(e) => setFilterKelas(e.target.value)}
                className="epkl-input h-10 px-3 text-xs font-semibold"
              >
                <option value="ALL">Semua Kelas</option>
                {kelasOptions.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
              <div className="relative flex-1 min-w-[180px]">
                <Search className="w-3.5 h-3.5 text-[#6B766B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchName}
                  onChange={(e) => setSearchName(e.target.value)}
                  placeholder="Cari nama siswa..."
                  className="epkl-input w-full h-10 pl-8 pr-3 text-xs"
                />
              </div>
            </>
          )}
        </div>
      )}

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-5 text-xs text-[#4A554A]">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-[#228B22]" />
          Hadir
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-[#D97706]" />
          Sakit / Izin
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-[#CC0000]" />
          Alpa
        </span>
      </div>

      {activeRows.length === 0 ? (
        <p className="text-sm text-[#6B766B] py-4 text-center">
          Belum ada data jurnal untuk filter yang dipilih.
        </p>
      ) : (
        <div className="space-y-4">
          {activeRows.map((row) => {
            const barWidthPct = row.total > 0 ? Math.max(8, Math.round((row.total / maxTotal) * 100)) : 0;
            const hadirShare = row.total > 0 ? Math.round((row.hadir / row.total) * 100) : 0;
            const sakitShare = row.total > 0 ? Math.round((row.sakitIzin / row.total) * 100) : 0;
            const alpaShare = row.total > 0 ? Math.max(0, 100 - hadirShare - sakitShare) : 0;
            return (
              <div key={row.key} className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <span className="font-bold text-[#1A221A]">{row.label}</span>
                    <span className="text-[#6B766B] ml-2">{row.sublabel}</span>
                  </div>
                  <div className="text-[#4A554A] font-mono tabular-nums whitespace-nowrap">
                    H: <strong className="text-[#196B19]">{row.hadir}</strong> ·{' '}
                    S/I: <strong className="text-[#8A6500]">{row.sakitIzin}</strong> ·{' '}
                    A: <strong className="text-[#CC0000]">{row.alpa}</strong> ·{' '}
                    Total: <strong className="text-[#1A221A]">{row.total}</strong> ({row.compliancePct}%)
                  </div>
                </div>
                <div className="h-3.5 rounded-full bg-[#F0F0F0] border border-[#DCE2D8] overflow-hidden">
                  {row.total > 0 && (
                    <div
                      className="h-full flex rounded-full overflow-hidden transition-all"
                      style={{ width: `${barWidthPct}%` }}
                    >
                      {hadirShare > 0 && (
                        <div className="h-full bg-[#228B22]" style={{ width: `${hadirShare}%` }} />
                      )}
                      {sakitShare > 0 && (
                        <div className="h-full bg-[#D97706]" style={{ width: `${sakitShare}%` }} />
                      )}
                      {alpaShare > 0 && (
                        <div className="h-full bg-[#CC0000]" style={{ width: `${alpaShare}%` }} />
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
