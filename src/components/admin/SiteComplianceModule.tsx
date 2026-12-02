'use client';

import React, { useState } from 'react';
import { Save, Loader2, ShieldAlert, CalendarClock, Scale, FileCheck2 } from 'lucide-react';
import type { ComplianceSettings } from '@/lib/cms-types';
import { saveComplianceSettingsAction } from '@/app/admin/actions';

interface SiteComplianceModuleProps {
  compliance: ComplianceSettings;
  onComplianceUpdated: (c: ComplianceSettings) => void;
  onToast: (type: 'success' | 'error' | 'info', title: string, detail?: string) => void;
}

export default function SiteComplianceModule({
  compliance,
  onComplianceUpdated,
  onToast,
}: SiteComplianceModuleProps) {
  const [form, setForm] = useState<ComplianceSettings>(compliance);
  const [saving, setSaving] = useState(false);

  const handleSetTodayAudit = () => {
    const today = new Date().toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
    setForm((prev) => ({
      ...prev,
      verificationAuditTimestamp: `Audited Daily • Verified ${today}`,
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await saveComplianceSettingsAction(form);
      if (res.success && res.compliance) {
        onComplianceUpdated(res.compliance);
        onToast(
          'success',
          'Site & Compliance Copy Updated',
          res.savedToSupabase
            ? 'Changes saved to Supabase and live across USAYield.com.'
            : 'Changes saved locally and reflected on live pages.'
        );
      }
    } catch (err: any) {
      onToast('error', 'Failed to save compliance copy', err?.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      {/* FTC Advertiser Disclosure */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center">
            <Scale className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-[#0F172A]">
              FTC Advertiser Disclosure Copy
            </h3>
            <p className="text-xs text-slate-500">
              Displayed below the homepage rate comparison hero, inside the disclosure modal, and on /disclaimer.
            </p>
          </div>
        </div>

        <div className="p-6 space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">
              Inline Banner Disclosure Text
            </label>
            <textarea
              rows={2}
              value={form.ftcDisclosureShort}
              onChange={(e) => setForm({ ...form, ftcDisclosureShort: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#10B981]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">
              Full Advertiser &amp; Affiliate Disclosure Paragraph
            </label>
            <textarea
              rows={4}
              value={form.ftcDisclosureFull}
              onChange={(e) => setForm({ ...form, ftcDisclosureFull: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#10B981]"
            />
          </div>
        </div>
      </div>

      {/* Verification Board Audit Timestamp */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-slate-100 border border-slate-200 text-[#0F172A] flex items-center justify-center">
              <CalendarClock className="w-4 h-4 text-emerald-600" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#0F172A]">
                Verification Board Audit Timestamp
              </h3>
              <p className="text-xs text-slate-500">
                Shown on the Research &amp; Verification Board badges and rate table header.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSetTodayAudit}
            className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0F172A]"
          >
            Stamp Today&apos;s Date
          </button>
        </div>

        <div className="p-6 space-y-3">
          <input
            type="text"
            value={form.verificationAuditTimestamp}
            onChange={(e) => setForm({ ...form, verificationAuditTimestamp: e.target.value })}
            className="w-full max-w-xl px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm font-semibold text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#10B981]"
          />
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800">
            <FileCheck2 className="w-3.5 h-3.5" />
            <span>Preview: {form.verificationAuditTimestamp}</span>
          </div>
        </div>
      </div>

      {/* Global Footer Legal Disclaimer */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center">
            <ShieldAlert className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-[#0F172A]">
              Footer Legal Disclaimer Text
            </h3>
            <p className="text-xs text-slate-500">
              Appears in the global site footer across every public USAYield page.
            </p>
          </div>
        </div>

        <div className="p-6 space-y-4">
          <textarea
            rows={3}
            value={form.footerLegalDisclaimer}
            onChange={(e) => setForm({ ...form, footerLegalDisclaimer: e.target.value })}
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#10B981]"
          />

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#10B981] hover:bg-[#059669] text-white text-xs sm:text-sm font-semibold shadow-xs transition-colors"
            >
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              <span>Publish Site Compliance Settings</span>
            </button>
          </div>
        </div>
      </div>
    </form>
  );
}
