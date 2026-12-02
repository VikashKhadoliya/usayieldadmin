'use client';

import React, { useMemo, useState } from 'react';
import { Search, Save, Loader2, ExternalLink } from 'lucide-react';
import type { AdminStateRate } from '@/lib/cms-types';
import { updateStateRateAction } from '@/app/admin/actions';

interface StateRatesModuleProps {
  states: AdminStateRate[];
  onStatesUpdated: (states: AdminStateRate[]) => void;
  onToast: (type: 'success' | 'error' | 'info', title: string, detail?: string) => void;
}

const REGIONS = ['All', 'Northeast', 'Midwest', 'South', 'West'] as const;

export default function StateRatesModule({
  states,
  onStatesUpdated,
  onToast,
}: StateRatesModuleProps) {
  const [search, setSearch] = useState('');
  const [region, setRegion] = useState<(typeof REGIONS)[number]>('All');
  const [drafts, setDrafts] = useState<Record<string, Partial<AdminStateRate>>>({});
  const [savingCode, setSavingCode] = useState<string | null>(null);

  const filteredStates = useMemo(() => {
    return states.filter((st) => {
      const matchesRegion = region === 'All' || st.region === region;
      const q = search.trim().toLowerCase();
      const matchesSearch =
        !q ||
        st.state_name.toLowerCase().includes(q) ||
        st.state_code.toLowerCase().includes(q) ||
        (st.custom_badge || '').toLowerCase().includes(q);
      return matchesRegion && matchesSearch;
    });
  }, [states, search, region]);

  const getValue = <K extends keyof AdminStateRate>(st: AdminStateRate, key: K) => {
    const draft = drafts[st.state_code];
    if (draft && draft[key] !== undefined) return draft[key] as AdminStateRate[K];
    return st[key];
  };

  const setField = (code: string, field: keyof AdminStateRate, value: any) => {
    setDrafts((prev) => ({
      ...prev,
      [code]: {
        ...(prev[code] || {}),
        [field]: value,
      },
    }));
  };

  const handleSaveRow = async (st: AdminStateRate) => {
    const draft = drafts[st.state_code];
    if (!draft) return;

    setSavingCode(st.state_code);
    try {
      const res = await updateStateRateAction(st.state_code, draft);
      if (res.success && res.state) {
        onStatesUpdated(
          states.map((item) => (item.state_code === st.state_code ? res.state! : item))
        );
        setDrafts((prev) => {
          const next = { ...prev };
          delete next[st.state_code];
          return next;
        });
        onToast(
          'success',
          `${st.state_name} (${st.state_code}) Saved`,
          `Updated state tax/APY metrics (${res.source}).`
        );
      } else {
        onToast('error', 'State Update Failed');
      }
    } catch (err: any) {
      onToast('error', 'Save Error', err?.message);
    } finally {
      setSavingCode(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Filter Toolbar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search state name, code (TX, CA), or badge..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-xs sm:text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#10B981]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg bg-slate-100 p-1 border border-slate-200 text-xs font-semibold">
            {REGIONS.map((reg) => (
              <button
                key={reg}
                type="button"
                onClick={() => setRegion(reg)}
                className={`px-3 py-1 rounded-md transition-colors ${
                  region === reg
                    ? 'bg-[#0F172A] text-white'
                    : 'text-slate-600 hover:text-[#0F172A]'
                }`}
              >
                {reg}
              </button>
            ))}
          </div>
          <span className="text-xs text-slate-500 font-medium px-2">
            Showing {filteredStates.length} of {states.length} states
          </span>
        </div>
      </div>

      {/* 50-State Inline Editor Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase tracking-wider text-[11px]">
              <tr>
                <th className="px-4 py-3">State</th>
                <th className="px-4 py-3">Region</th>
                <th className="px-4 py-3">State Tax (%)</th>
                <th className="px-4 py-3">Local Avg APY (%)</th>
                <th className="px-4 py-3">Top Available APY (%)</th>
                <th className="px-4 py-3">Badge / Notes</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredStates.map((st) => {
                const isDirty = Boolean(drafts[st.state_code]);
                const isSaving = savingCode === st.state_code;

                return (
                  <tr
                    key={st.state_code}
                    className={isDirty ? 'bg-emerald-50/40' : 'hover:bg-slate-50/70'}
                  >
                    <td className="px-4 py-2.5 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span className="w-7 h-7 rounded-md bg-[#0F172A] text-white font-mono font-bold text-[11px] flex items-center justify-center">
                          {st.state_code}
                        </span>
                        <div>
                          <div className="font-bold text-[#0F172A]">{st.state_name}</div>
                          <a
                            href={`/rates/${st.slug}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[10px] text-emerald-700 hover:underline inline-flex items-center gap-0.5"
                          >
                            <span>/rates/{st.slug}</span>
                            <ExternalLink className="w-2.5 h-2.5" />
                          </a>
                        </div>
                      </div>
                    </td>

                    <td className="px-4 py-2.5 text-slate-600 font-medium">{st.region}</td>

                    <td className="px-4 py-2.5">
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        max="20"
                        value={getValue(st, 'state_tax_rate')}
                        onChange={(e) =>
                          setField(st.state_code, 'state_tax_rate', parseFloat(e.target.value) || 0)
                        }
                        className="w-20 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                      />
                    </td>

                    <td className="px-4 py-2.5">
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        max="15"
                        value={getValue(st, 'local_avg_apy')}
                        onChange={(e) =>
                          setField(st.state_code, 'local_avg_apy', parseFloat(e.target.value) || 0)
                        }
                        className="w-20 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                      />
                    </td>

                    <td className="px-4 py-2.5">
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        max="20"
                        value={getValue(st, 'top_available_apy')}
                        onChange={(e) =>
                          setField(
                            st.state_code,
                            'top_available_apy',
                            parseFloat(e.target.value) || 0
                          )
                        }
                        className="w-20 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-emerald-700 focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                      />
                    </td>

                    <td className="px-4 py-2.5 min-w-[230px]">
                      <div className="space-y-1">
                        <input
                          type="text"
                          value={getValue(st, 'custom_badge') || ''}
                          onChange={(e) => setField(st.state_code, 'custom_badge', e.target.value)}
                          placeholder='Badge e.g. "0% State Tax"'
                          className="w-full px-2.5 py-1 rounded-md border border-slate-300 bg-white text-xs text-[#0F172A] focus:outline-none focus:ring-1 focus:ring-[#10B981]"
                        />
                        <input
                          type="text"
                          value={getValue(st, 'custom_notes') || ''}
                          onChange={(e) => setField(st.state_code, 'custom_notes', e.target.value)}
                          placeholder="Custom state tax / yield note..."
                          className="w-full px-2.5 py-1 rounded-md border border-slate-200 bg-slate-50 text-[11px] text-slate-600 focus:outline-none focus:ring-1 focus:ring-[#10B981]"
                        />
                      </div>
                    </td>

                    <td className="px-4 py-2.5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleSaveRow(st)}
                        disabled={!isDirty || isSaving}
                        className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                          isDirty
                            ? 'bg-[#10B981] hover:bg-[#059669] text-white shadow-xs'
                            : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                        }`}
                      >
                        {isSaving ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Save className="w-3.5 h-3.5" />
                        )}
                        <span>Save</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
