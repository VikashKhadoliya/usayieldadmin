'use client';

import React, { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Star,
  Pencil,
  Trash2,
  Check,
  X,
  ExternalLink,
  ShieldCheck,
  Sparkles,
  Loader2,
} from 'lucide-react';
import type { AdminBankRate } from '@/lib/cms-types';
import {
  createBankRateAction,
  deleteBankRateAction,
  updateBankRateAction,
} from '@/app/admin/actions';

interface BankRatesModuleProps {
  banks: AdminBankRate[];
  onBanksUpdated: (banks: AdminBankRate[]) => void;
  onToast: (type: 'success' | 'error' | 'info', title: string, detail?: string) => void;
}

const EMPTY_FORM: Partial<AdminBankRate> = {
  bank_name: '',
  slug: '',
  logo_url: '',
  initials: '',
  account_name: '',
  account_type: 'HYSA',
  apy: 4.5,
  min_deposit: 0,
  monthly_fee: 0,
  cd_term_months: 12,
  fdic_cert: '',
  rating: 4.8,
  affiliate_url: 'https://',
  editorial_badge: '',
  is_featured: false,
};

export default function BankRatesModule({
  banks,
  onBanksUpdated,
  onToast,
}: BankRatesModuleProps) {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'HYSA' | 'CD' | 'FEATURED'>('ALL');
  const [quickEditId, setQuickEditId] = useState<string | null>(null);
  const [quickApyValue, setQuickApyValue] = useState<string>('');
  const [savingId, setSavingId] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingBank, setEditingBank] = useState<AdminBankRate | null>(null);
  const [form, setForm] = useState<Partial<AdminBankRate>>(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);

  const filteredBanks = useMemo(() => {
    return banks.filter((b) => {
      const matchesSearch =
        b.bank_name.toLowerCase().includes(search.toLowerCase()) ||
        b.account_name.toLowerCase().includes(search.toLowerCase()) ||
        b.fdic_cert.includes(search);
      if (!matchesSearch) return false;
      if (typeFilter === 'HYSA') return b.account_type === 'HYSA';
      if (typeFilter === 'CD') return b.account_type === 'CD';
      if (typeFilter === 'FEATURED') return b.is_featured;
      return true;
    });
  }, [banks, search, typeFilter]);

  const openAddModal = () => {
    setEditingBank(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEditModal = (bank: AdminBankRate) => {
    setEditingBank(bank);
    setForm({
      ...bank,
      cd_term_months: bank.cd_term_months || 12,
    });
    setModalOpen(true);
  };

  const handleQuickApySave = async (bank: AdminBankRate) => {
    const parsed = parseFloat(quickApyValue);
    if (isNaN(parsed) || parsed < 0 || parsed > 30) {
      onToast('error', 'Invalid APY', 'Enter an APY between 0.00% and 30.00%.');
      return;
    }

    setSavingId(bank.id);
    try {
      const res = await updateBankRateAction(bank.id, { apy: parsed });
      if (res.success && res.banks) {
        onBanksUpdated(res.banks);
        setQuickEditId(null);
        onToast(
          'success',
          `${bank.bank_name} APY Updated`,
          `Live APY set to ${parsed.toFixed(2)}% (${res.source}).`
        );
      } else {
        onToast('error', 'Update Failed', res.error);
      }
    } catch (err: any) {
      onToast('error', 'Update Error', err?.message);
    } finally {
      setSavingId(null);
    }
  };

  const handleToggleFeatured = async (bank: AdminBankRate) => {
    setSavingId(bank.id);
    try {
      const res = await updateBankRateAction(bank.id, { is_featured: !bank.is_featured });
      if (res.success && res.banks) {
        onBanksUpdated(res.banks);
        onToast(
          'success',
          bank.is_featured ? 'Removed from Featured' : 'Marked as Featured',
          `${bank.bank_name} updated on homepage spotlight.`
        );
      }
    } catch (err: any) {
      onToast('error', 'Toggle Failed', err?.message);
    } finally {
      setSavingId(null);
    }
  };

  const handleDelete = async (bank: AdminBankRate) => {
    if (!confirm(`Delete ${bank.bank_name} (${bank.account_name})?`)) return;
    setSavingId(bank.id);
    try {
      const res = await deleteBankRateAction(bank.id);
      if (res.success && res.banks) {
        onBanksUpdated(res.banks);
        onToast('info', 'Bank Offer Deleted', `${bank.bank_name} removed.`);
      }
    } catch (err: any) {
      onToast('error', 'Delete Failed', err?.message);
    } finally {
      setSavingId(null);
    }
  };

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload: Partial<AdminBankRate> = {
        ...form,
        cd_term_months: form.account_type === 'CD' ? Number(form.cd_term_months || 12) : null,
      };
      const res = editingBank
        ? await updateBankRateAction(editingBank.id, payload)
        : await createBankRateAction(payload);

      if (res.success && res.banks) {
        onBanksUpdated(res.banks);
        setModalOpen(false);
        onToast(
          'success',
          editingBank ? 'Bank Updated' : 'Bank Added',
          `${form.bank_name} (${Number(form.apy).toFixed(2)}% APY) is now live.`
        );
      } else {
        onToast('error', 'Save Failed', (res as any).error || 'Unable to save bank rate.');
      }
    } catch (err: any) {
      onToast('error', 'Save Error', err?.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search bank name, account, or FDIC cert..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-xs sm:text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#10B981]"
            />
          </div>

          <div className="inline-flex rounded-lg bg-slate-100 p-1 border border-slate-200 text-xs font-semibold">
            {(['ALL', 'HYSA', 'CD', 'FEATURED'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setTypeFilter(tab)}
                className={`px-3 py-1 rounded-md transition-colors ${
                  typeFilter === tab
                    ? 'bg-[#0F172A] text-white'
                    : 'text-slate-600 hover:text-[#0F172A]'
                }`}
              >
                {tab === 'ALL' ? `All (${banks.length})` : tab}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#10B981] hover:bg-[#059669] text-white text-xs font-semibold shadow-xs transition-colors shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Add New Bank Offer</span>
        </button>
      </div>

      {/* Bank Rates Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase tracking-wider text-[11px]">
              <tr>
                <th className="px-4 py-3">Institution</th>
                <th className="px-4 py-3">Type / Term</th>
                <th className="px-4 py-3">Live APY (Quick Edit)</th>
                <th className="px-4 py-3">Min / Fee</th>
                <th className="px-4 py-3">FDIC Cert</th>
                <th className="px-4 py-3">Rating</th>
                <th className="px-4 py-3">Featured</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredBanks.map((bank) => {
                const isQuickEditing = quickEditId === bank.id;
                const isBusy = savingId === bank.id;
                return (
                  <tr key={bank.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-lg bg-[#0F172A] text-white font-bold text-xs flex items-center justify-center shrink-0 overflow-hidden">
                          {bank.logo_url ? (
                            <img
                              src={bank.logo_url}
                              alt={bank.bank_name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            bank.initials || bank.bank_name.slice(0, 2).toUpperCase()
                          )}
                        </div>
                        <div>
                          <div className="font-bold text-[#0F172A] text-sm flex items-center gap-1.5">
                            <span>{bank.bank_name}</span>
                            {bank.editorial_badge && (
                              <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-semibold">
                                {bank.editorial_badge}
                              </span>
                            )}
                          </div>
                          <div className="text-slate-500 text-xs">{bank.account_name}</div>
                        </div>
                      </div>
                    </td>

                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold ${
                          bank.account_type === 'CD'
                            ? 'bg-amber-50 text-amber-800 border border-amber-200'
                            : 'bg-sky-50 text-sky-800 border border-sky-200'
                        }`}
                      >
                        {bank.account_type === 'CD'
                          ? `CD • ${bank.cd_term_months || 12} Mo`
                          : 'HYSA'}
                      </span>
                    </td>

                    <td className="px-4 py-3">
                      {isQuickEditing ? (
                        <div className="inline-flex items-center gap-1">
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            max="30"
                            value={quickApyValue}
                            onChange={(e) => setQuickApyValue(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleQuickApySave(bank);
                              if (e.key === 'Escape') setQuickEditId(null);
                            }}
                            autoFocus
                            className="w-20 px-2 py-1 rounded border border-[#10B981] font-bold text-[#0F172A] text-sm focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => handleQuickApySave(bank)}
                            disabled={isBusy}
                            className="p-1 rounded bg-[#10B981] text-white hover:bg-[#059669]"
                            title="Save APY"
                          >
                            {isBusy ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Check className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => setQuickEditId(null)}
                            className="p-1 rounded bg-slate-200 text-slate-600 hover:bg-slate-300"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setQuickEditId(bank.id);
                            setQuickApyValue(Number(bank.apy).toFixed(2));
                          }}
                          className="group inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 font-bold text-sm transition-colors"
                          title="Click to quick-edit APY"
                        >
                          <span>{Number(bank.apy).toFixed(2)}%</span>
                          <Pencil className="w-3 h-3 opacity-60 group-hover:opacity-100" />
                        </button>
                      )}
                    </td>

                    <td className="px-4 py-3 text-slate-600">
                      <div>${Number(bank.min_deposit).toLocaleString()} min</div>
                      <div className="text-[11px] text-slate-400">${bank.monthly_fee}/mo fee</div>
                    </td>

                    <td className="px-4 py-3 font-mono text-slate-700">
                      <div className="inline-flex items-center gap-1">
                        <span>#{bank.fdic_cert || '—'}</span>
                        {bank.fdic_verified && (
                          <ShieldCheck className="w-3.5 h-3.5 text-[#10B981]" />
                        )}
                      </div>
                    </td>

                    <td className="px-4 py-3">
                      <div className="inline-flex items-center gap-1 font-semibold text-[#0F172A]">
                        <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                        <span>{Number(bank.rating).toFixed(1)}</span>
                      </div>
                    </td>

                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => handleToggleFeatured(bank)}
                        disabled={isBusy}
                        className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                          bank.is_featured ? 'bg-[#10B981]' : 'bg-slate-300'
                        }`}
                        aria-label="Toggle featured"
                      >
                        <span
                          className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                            bank.is_featured ? 'translate-x-4.5' : 'translate-x-1'
                          }`}
                        />
                      </button>
                    </td>

                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <a
                          href={bank.affiliate_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-[#0F172A] hover:bg-slate-100"
                          title="Open Affiliate URL"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                        <button
                          type="button"
                          onClick={() => openEditModal(bank)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-[#0F172A] hover:bg-slate-100"
                          title="Edit Bank Details"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(bank)}
                          disabled={isBusy}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                          title="Delete Bank"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#0F172A]/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between sticky top-0 bg-white z-10">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#10B981]" />
                <h3 className="text-base font-bold text-[#0F172A]">
                  {editingBank ? `Edit ${editingBank.bank_name}` : 'Add New Bank Rate Offer'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveForm} className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="font-semibold text-slate-700">Bank Name *</label>
                  <input
                    type="text"
                    required
                    value={form.bank_name || ''}
                    onChange={(e) => setForm({ ...form, bank_name: e.target.value })}
                    placeholder="e.g., Ally Bank"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm text-[#0F172A]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-slate-700">Account Name *</label>
                  <input
                    type="text"
                    required
                    value={form.account_name || ''}
                    onChange={(e) => setForm({ ...form, account_name: e.target.value })}
                    placeholder="e.g., Online Savings Account"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm text-[#0F172A]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-slate-700">Logo URL (Optional)</label>
                  <input
                    type="url"
                    value={form.logo_url || ''}
                    onChange={(e) => setForm({ ...form, logo_url: e.target.value })}
                    placeholder="https://..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm text-[#0F172A]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-slate-700">Monogram Initials</label>
                  <input
                    type="text"
                    maxLength={3}
                    value={form.initials || ''}
                    onChange={(e) => setForm({ ...form, initials: e.target.value.toUpperCase() })}
                    placeholder="e.g., AL"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm text-[#0F172A]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-slate-700">Account Type *</label>
                  <select
                    value={form.account_type || 'HYSA'}
                    onChange={(e) =>
                      setForm({ ...form, account_type: e.target.value as 'HYSA' | 'CD' })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm text-[#0F172A] bg-white"
                  >
                    <option value="HYSA">High-Yield Savings (HYSA)</option>
                    <option value="CD">Certificate of Deposit (CD)</option>
                  </select>
                </div>

                {form.account_type === 'CD' && (
                  <div className="space-y-1">
                    <label className="font-semibold text-slate-700">CD Term (Months)</label>
                    <select
                      value={form.cd_term_months || 12}
                      onChange={(e) =>
                        setForm({ ...form, cd_term_months: parseInt(e.target.value, 10) })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm text-[#0F172A] bg-white"
                    >
                      <option value={6}>6 Months</option>
                      <option value={12}>12 Months</option>
                      <option value={18}>18 Months</option>
                      <option value={24}>24 Months</option>
                    </select>
                  </div>
                )}

                <div className="space-y-1">
                  <label className="font-semibold text-slate-700">Live APY (%) *</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max="30"
                    required
                    value={form.apy ?? 4.5}
                    onChange={(e) => setForm({ ...form, apy: parseFloat(e.target.value) })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-bold text-emerald-700"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-slate-700">Minimum Deposit ($)</label>
                  <input
                    type="number"
                    min="0"
                    value={form.min_deposit ?? 0}
                    onChange={(e) => setForm({ ...form, min_deposit: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm text-[#0F172A]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-slate-700">Monthly Fee ($)</label>
                  <input
                    type="number"
                    min="0"
                    value={form.monthly_fee ?? 0}
                    onChange={(e) => setForm({ ...form, monthly_fee: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm text-[#0F172A]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-slate-700">FDIC Certificate Number</label>
                  <input
                    type="text"
                    value={form.fdic_cert || ''}
                    onChange={(e) => setForm({ ...form, fdic_cert: e.target.value })}
                    placeholder="e.g., 57803"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono text-[#0F172A]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-slate-700">Star Rating (1.0–5.0)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="1.0"
                    max="5.0"
                    value={form.rating ?? 4.8}
                    onChange={(e) => setForm({ ...form, rating: parseFloat(e.target.value) || 4.8 })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm text-[#0F172A]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-slate-700">Editorial Badge</label>
                  <input
                    type="text"
                    value={form.editorial_badge || ''}
                    onChange={(e) => setForm({ ...form, editorial_badge: e.target.value })}
                    placeholder="e.g., Top Overall CD"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm text-[#0F172A]"
                  />
                </div>

                <div className="space-y-1 sm:col-span-2">
                  <label className="font-semibold text-slate-700">Affiliate Destination URL *</label>
                  <input
                    type="url"
                    required
                    value={form.affiliate_url || ''}
                    onChange={(e) => setForm({ ...form, affiliate_url: e.target.value })}
                    placeholder="https://www.partnerbank.com/?ref=usayield"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm text-[#0F172A]"
                  />
                </div>

                <div className="sm:col-span-2 flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div>
                    <div className="font-semibold text-[#0F172A]">Featured Spotlight Offer</div>
                    <div className="text-[11px] text-slate-500">
                      Highlights this offer in the top 3 cards on USAYield.com.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={Boolean(form.is_featured)}
                    onChange={(e) => setForm({ ...form, is_featured: e.target.checked })}
                    className="w-4 h-4 accent-[#10B981]"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 font-semibold hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-[#10B981] hover:bg-[#059669] text-white font-semibold shadow-xs"
                >
                  {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{editingBank ? 'Save Changes' : 'Create Bank Offer'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
