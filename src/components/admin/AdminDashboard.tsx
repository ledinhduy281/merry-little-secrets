'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Archive,
  ArrowRight,
  Calendar,
  ExternalLink,
  Eye,
  EyeOff,
  FlaskConical,
  Gift,
  History,
  Lock,
  LogOut,
  Palette,
  Play,
  Plus,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  Square,
  Trash2,
  UserMinus,
  Users,
} from 'lucide-react';
import { CharacterSvg } from '@/components/characters/CharacterSvg';
import { parseCharacterConfig } from '@/components/characters/presets';
import type { CharacterConfig } from '@/components/characters/types';
import { formatVietnameseDate, formatVnd } from '@/lib/utils';
import { matchesVietnameseSearch } from '@/lib/vietnamese';
import type { PublicEventConfigDto, PublicParticipantDto } from '@/server/queries';
import { CharacterCustomizerModal } from './CharacterCustomizerModal';

interface OverviewPayload {
  admin: { username: string };
  event: PublicEventConfigDto;
  stats: {
    total: number;
    drawn: number;
    remaining: number;
    completionPercent: number;
  };
  participants: PublicParticipantDto[];
  sandbox: {
    event: PublicEventConfigDto;
    participants: PublicParticipantDto[];
    stats: {
      total: number;
      drawn: number;
      remaining: number;
    };
  };
  auditLogs: Array<{
    id: string;
    mode: string;
    actorType: string;
    action: string;
    metadataJson: string;
    createdAt: number;
  }>;
}

type AdminTab = 'overview' | 'participants' | 'results' | 'event' | 'audit';

export function AdminDashboard({ initialAuthenticated }: { initialAuthenticated: boolean }) {
  const [authenticated, setAuthenticated] = useState(initialAuthenticated);
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginLoading, setLoginLoading] = useState(false);

  const [overview, setOverview] = useState<OverviewPayload | null>(null);
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [bannerMessage, setBannerMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  // Participants state
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'drawn' | 'pending'>('all');
  const [newName, setNewName] = useState('');
  const [addingParticipant, setAddingParticipant] = useState(false);
  const [editingParticipant, setEditingParticipant] = useState<{
    p: PublicParticipantDto;
    idx: number;
  } | null>(null);

  // Event form state
  const [eventForm, setEventForm] = useState<PublicEventConfigDto | null>(null);
  const [savingEvent, setSavingEvent] = useState(false);

  // Reset modal
  const [showResetModal, setShowResetModal] = useState(false);
  const [resetConfirmText, setResetConfirmText] = useState('');

  // Withdrawal & auto-splice modal/state (when event is open & >= 1 drawn)
  const [pendingWithdraw, setPendingWithdraw] = useState<PublicParticipantDto | null>(null);
  const [withdrawing, setWithdrawing] = useState(false);
  const [withdrawReport, setWithdrawReport] = useState<{
    withdrawnName: string;
    reopenedParticipants: Array<{ id: string; fullName: string }>;
  } | null>(null);

  // Single-row masked results reveal state
  const [resultsMode, setResultsMode] = useState<'live' | 'sandbox'>('live');
  const [resultsSearch, setResultsSearch] = useState('');
  const [pendingReveal, setPendingReveal] = useState<{
    mode: 'live' | 'sandbox';
    participant: PublicParticipantDto;
  } | null>(null);
  const [revealedRow, setRevealedRow] = useState<{
    mode: 'live' | 'sandbox';
    giverId: string;
    recipient: {
      id: string;
      fullName: string;
      characterConfigJson: string;
      hasDrawn: boolean;
    };
    claimedAt: number | null;
  } | null>(null);
  const [revealing, setRevealing] = useState(false);

  const loadOverview = useCallback(async () => {
    const res = await fetch('/api/admin/overview', { cache: 'no-store' });
    if (res.status === 401) {
      setAuthenticated(false);
      return;
    }
    if (!res.ok) return;
    const json = (await res.json()) as OverviewPayload;
    setOverview(json);
    setEventForm(json.event);
  }, []);

  useEffect(() => {
    if (authenticated) {
      void loadOverview();
    }
  }, [authenticated, loadOverview]);

  useEffect(() => {
    if (activeTab !== 'results') {
      setRevealedRow(null);
      setPendingReveal(null);
    }
  }, [activeTab]);

  useEffect(() => {
    setRevealedRow(null);
    setPendingReveal(null);
  }, [resultsMode]);

  const showToast = (type: 'ok' | 'err', text: string) => {
    setBannerMessage({ type, text });
    setTimeout(() => {
      setBannerMessage((curr) => (curr?.text === text ? null : curr));
    }, 5000);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoginLoading(true);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        setLoginError(json.error ?? 'Sign in failed.');
        return;
      }
      setPassword('');
      setAuthenticated(true);
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogout = async () => {
    await fetch('/api/admin/logout', { method: 'POST' });
    setAuthenticated(false);
    setOverview(null);
  };

  const handleLifecycleAction = async (
    action: 'open' | 'revert_to_draft' | 'close' | 'reopen' | 'archive' | 'reset',
    confirmText?: string
  ) => {
    const res = await fetch('/api/admin/event/lifecycle', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, confirmText }),
    });
    const json = (await res.json()) as { ok?: boolean; error?: string };
    if (!res.ok) {
      showToast('err', json.error ?? 'Unable to update event status.');
      return;
    }
    setShowResetModal(false);
    setResetConfirmText('');
    setRevealedRow(null);
    setPendingReveal(null);
    showToast('ok', 'Event status updated successfully.');
    await loadOverview();
  };

  const handleResetSandbox = async () => {
    const res = await fetch('/api/admin/sandbox/reset', { method: 'POST' });
    if (res.ok) {
      setRevealedRow(null);
      setPendingReveal(null);
      showToast('ok', 'Sandbox synced and new test draw round generated.');
      await loadOverview();
    } else {
      showToast('err', 'Unable to reset sandbox data.');
    }
  };

  const handleConfirmReveal = async () => {
    if (!pendingReveal) return;
    setRevealing(true);
    try {
      const res = await fetch(`/api/admin/participants/${pendingReveal.participant.id}/reveal`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirm: true, mode: pendingReveal.mode }),
      });
      const json = (await res.json()) as {
        mode?: 'live' | 'sandbox';
        giver?: { id: string };
        recipient?: {
          id: string;
          fullName: string;
          characterConfigJson: string;
          hasDrawn: boolean;
        };
        claimedAt?: number | null;
        error?: string;
      };
      if (!res.ok || !json.mode || !json.giver || !json.recipient) {
        showToast('err', json.error ?? 'Unable to reveal pairing.');
        setPendingReveal(null);
        return;
      }
      setRevealedRow({
        mode: json.mode,
        giverId: json.giver.id,
        recipient: json.recipient,
        claimedAt: json.claimedAt ?? null,
      });
      setPendingReveal(null);
      await loadOverview();
    } finally {
      setRevealing(false);
    }
  };

  const handleAddParticipant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setAddingParticipant(true);
    try {
      const res = await fetch('/api/admin/participants', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fullName: newName.trim() }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        showToast('err', json.error ?? 'Unable to add participant.');
        return;
      }
      setNewName('');
      showToast('ok', 'New participant added to the roster.');
      await loadOverview();
    } finally {
      setAddingParticipant(false);
    }
  };

  const handleSaveParticipant = async (
    participantId: string,
    fullName: string,
    config: CharacterConfig
  ) => {
    const res = await fetch(`/api/admin/participants/${participantId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName,
        characterConfigJson: JSON.stringify(config),
      }),
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      showToast('err', json.error ?? 'Unable to update participant.');
      return;
    }
    setEditingParticipant(null);
    showToast('ok', 'Participant details & avatar updated.');
    await loadOverview();
  };

  const handleDeleteParticipant = async (p: PublicParticipantDto) => {
    const res = await fetch(`/api/admin/participants/${p.id}`, {
      method: 'DELETE',
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      showToast('err', json.error ?? 'Unable to delete this participant.');
      return;
    }
    showToast('ok', `Removed "${p.fullName}" from the roster.`);
    await loadOverview();
  };

  const handleConfirmWithdraw = async () => {
    if (!pendingWithdraw || withdrawing) return;
    setWithdrawing(true);
    try {
      const res = await fetch(`/api/admin/participants/${pendingWithdraw.id}/withdraw`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirm: true, mode: 'live' }),
      });
      const json = (await res.json()) as {
        error?: string;
        withdrawnName?: string;
        reopenedParticipants?: Array<{ id: string; fullName: string }>;
      };
      if (!res.ok) {
        showToast('err', json.error ?? 'Unable to withdraw and splice the cycle.');
        return;
      }
      setWithdrawReport({
        withdrawnName: json.withdrawnName ?? pendingWithdraw.fullName,
        reopenedParticipants: json.reopenedParticipants ?? [],
      });
      setPendingWithdraw(null);
      showToast('ok', `Withdrew "${pendingWithdraw.fullName}" and spliced the cycle automatically.`);
      await loadOverview();
    } finally {
      setWithdrawing(false);
    }
  };

  const handleSaveEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!eventForm) return;
    setSavingEvent(true);
    try {
      const res = await fetch('/api/admin/event', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          siteTitle: eventForm.siteTitle,
          welcomeHeadline: eventForm.welcomeHeadline,
          welcomeSubtext: eventForm.welcomeSubtext,
          eventName: eventForm.eventName,
          eventDate: eventForm.eventDate,
          startTime: eventForm.startTime,
          endTime: eventForm.endTime,
          timezone: eventForm.timezone,
          venueName: eventForm.venueName,
          venueAddress: eventForm.venueAddress,
          mapsUrl: eventForm.mapsUrl,
          mapsEmbedQuery: eventForm.mapsEmbedQuery,
          giftBudgetVnd: Number(eventForm.giftBudgetVnd),
          dressCode: eventForm.dressCode,
          description: eventForm.description,
          notes: eventForm.notes,
          musicEnabledDefault: eventForm.musicEnabledDefault,
          customAudioUrl: eventForm.customAudioUrl?.trim() || null,
          animationsEnabledDefault: eventForm.animationsEnabledDefault,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        showToast('err', json.error ?? 'Unable to save event settings.');
        return;
      }
      showToast('ok', 'Event settings saved! Participant screens now reflect the changes.');
      await loadOverview();
    } finally {
      setSavingEvent(false);
    }
  };

  const filteredParticipants = useMemo(() => {
    if (!overview) return [];
    return overview.participants.filter((p) => {
      const matchName = matchesVietnameseSearch(p.fullName, searchQuery);
      const matchStatus =
        statusFilter === 'all' ||
        (statusFilter === 'drawn' && p.hasDrawn) ||
        (statusFilter === 'pending' && !p.hasDrawn);
      return matchName && matchStatus;
    });
  }, [overview, searchQuery, statusFilter]);

  const activeResultsList = useMemo(() => {
    if (!overview) return [];
    const source = resultsMode === 'sandbox' ? overview.sandbox.participants : overview.participants;
    return source.filter((p) => matchesVietnameseSearch(p.fullName, resultsSearch));
  }, [overview, resultsMode, resultsSearch]);

  if (!authenticated) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-[#FAF6EF] p-4 paper-grain-overlay">
        <section className="card-paper w-full max-w-md rounded-[2rem] p-8">
          <div className="mb-6 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#234D3C]/10 text-[#234D3C]">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <h1 className="font-editorial text-2xl font-semibold text-[#234D3C]">
              Admin Dashboard
            </h1>
            <p className="mt-1 text-xs text-[#6B5144]">
              Merry Little Secrets · Sign in to manage the event (encrypted vault, pairings hidden by default)
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label htmlFor="admin-username" className="block text-xs font-semibold text-[#2B2420]">
                Username
              </label>
              <input
                id="admin-username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#C7A66B]/60 bg-white px-4 py-2.5 text-sm text-[#2B2420] focus:border-[#234D3C] focus:outline-none"
                required
              />
            </div>

            <div>
              <label htmlFor="admin-password" className="block text-xs font-semibold text-[#2B2420]">
                Password
              </label>
              <input
                id="admin-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#C7A66B]/60 bg-white px-4 py-2.5 text-sm text-[#2B2420] focus:border-[#234D3C] focus:outline-none"
                required
              />
            </div>

            {loginError && (
              <p role="alert" className="rounded-xl bg-[#9E3545]/10 px-3.5 py-2 text-xs font-medium text-[#9E3545]">
                {loginError}
              </p>
            )}

            <button
              type="submit"
              disabled={loginLoading}
              className="w-full rounded-full bg-[#234D3C] px-6 py-3 text-sm font-semibold text-[#FAF6EF] transition hover:bg-[#31644F] disabled:opacity-60"
            >
              {loginLoading ? 'Signing in…' : 'Sign In'}
            </button>
          </form>

          <div className="mt-6 text-center">
            <Link href="/" className="text-xs font-medium text-[#6B5144] underline underline-offset-4">
              ← Back to participant app
            </Link>
          </div>
        </section>
      </main>
    );
  }

  if (!overview || !eventForm) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-[#FAF6EF] text-sm text-[#6B5144]">
        Loading dashboard…
      </main>
    );
  }

  const { event, stats, sandbox, auditLogs } = overview;

  return (
    <div className="min-h-dvh bg-[#FAF6EF] text-[#2B2420] paper-grain-overlay">
      {/* Top Admin Header */}
      <header className="border-b border-[#C7A66B]/35 bg-[#FFFDF9]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-widest text-[#9E3545]">
              Admin Dashboard · Zero-Knowledge Blind Mode
            </p>
            <h1 className="font-editorial text-2xl font-semibold text-[#234D3C]">
              {event.siteTitle}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/preview"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#C7A66B] px-4 py-2 text-xs font-semibold text-[#234D3C] transition hover:bg-[#E2C78E]"
            >
              <FlaskConical className="h-3.5 w-3.5" />
              <span>Open Sandbox Preview</span>
            </Link>

            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#6B5144]/30 bg-white px-4 py-2 text-xs font-semibold text-[#6B5144] hover:text-[#234D3C]"
            >
              <span>Home</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1 rounded-full border border-[#9E3545]/30 bg-white px-3.5 py-2 text-xs font-semibold text-[#9E3545] hover:bg-[#9E3545]/10"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 sm:px-6">
          {[
            { id: 'overview', label: 'Overview & Status', icon: ShieldCheck },
            { id: 'participants', label: `Participants (${stats.total})`, icon: Users },
            { id: 'results', label: 'Pairings', icon: EyeOff },
            { id: 'event', label: 'Event Settings', icon: Calendar },
            { id: 'audit', label: 'Activity Log', icon: History },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as AdminTab)}
                className={`inline-flex shrink-0 items-center gap-1.5 border-b-2 px-4 py-3 text-xs font-semibold transition sm:text-sm ${
                  active
                    ? 'border-[#234D3C] text-[#234D3C]'
                    : 'border-transparent text-[#6B5144] hover:text-[#234D3C]'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-7 sm:px-6">
        {bannerMessage && (
          <div
            role="status"
            className={`mb-5 rounded-2xl border px-4 py-3 text-sm font-medium ${
              bannerMessage.type === 'ok'
                ? 'border-[#234D3C]/30 bg-[#234D3C]/10 text-[#234D3C]'
                : 'border-[#9E3545]/35 bg-[#9E3545]/10 text-[#9E3545]'
            }`}
          >
            {bannerMessage.text}
          </div>
        )}

        {/* OVERVIEW TAB */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            {/* Masked result security guarantee banner */}
            <div className="flex items-start gap-3 rounded-2xl border border-[#234D3C]/20 bg-[#234D3C]/5 p-4 text-xs leading-relaxed text-[#234D3C] sm:text-sm">
              <Lock className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <strong>Privacy-First Pairing View (Hidden by Default):</strong> All pairings are encrypted in the database and hidden across public pages and the main admin overview. When support is needed, you can reveal a single pairing in the <strong>Pairings</strong> tab after explicit confirmation — only <strong>one row is shown at a time</strong> and every reveal is logged.
              </div>
            </div>

            {/* KPI cards */}
            <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
              <KpiCard label="Total Participants" value={String(stats.total)} accent="text-[#234D3C]" />
              <KpiCard label="Drawn" value={String(stats.drawn)} accent="text-[#9E3545]" />
              <KpiCard label="Remaining" value={String(stats.remaining)} accent="text-[#6B5144]" />
              <KpiCard
                label="Completion"
                value={`${stats.completionPercent}%`}
                accent="text-[#C7A66B]"
              />
            </div>

            {/* Lifecycle + Sandbox Grid */}
            <div className="grid gap-6 lg:grid-cols-2">
              {/* Live Lifecycle */}
              <section className="card-paper rounded-3xl p-6">
                <div className="flex items-center justify-between">
                  <h2 className="font-editorial text-xl font-semibold text-[#234D3C]">
                    Live Event Status
                  </h2>
                  <StatusPill status={event.status} />
                </div>

                <div className="mt-4 space-y-1.5 rounded-2xl bg-[#FAF6EF] p-4 text-xs text-[#6B5144]">
                  <p>
                    <strong className="text-[#2B2420]">{event.eventName}</strong> ·{' '}
                    {event.startTime}–{event.endTime}, {formatVietnameseDate(event.eventDate)}
                  </p>
                  <p>{event.venueName}</p>
                  <p>Budget: {formatVnd(event.giftBudgetVnd)}</p>
                </div>

                <div className="mt-5 flex flex-wrap gap-2.5">
                  {event.status === 'draft' && (
                    <button
                      type="button"
                      onClick={() => handleLifecycleAction('open')}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#234D3C] px-5 py-2.5 text-xs font-semibold text-[#FAF6EF] hover:bg-[#31644F]"
                    >
                      <Play className="h-3.5 w-3.5" />
                      <span>Open Event & Generate Pairings</span>
                    </button>
                  )}

                  {event.status === 'open' && stats.drawn === 0 && (
                    <button
                      type="button"
                      onClick={() => handleLifecycleAction('revert_to_draft')}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#6B5144]/35 bg-white px-4 py-2.5 text-xs font-semibold text-[#6B5144] hover:text-[#234D3C]"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Return to Draft (0 drawn)</span>
                    </button>
                  )}

                  {event.status === 'open' && (
                    <button
                      type="button"
                      onClick={() => handleLifecycleAction('close')}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#9E3545]/40 bg-white px-4 py-2.5 text-xs font-semibold text-[#9E3545] hover:bg-[#9E3545]/10"
                    >
                      <Square className="h-3.5 w-3.5" />
                      <span>Close Draw</span>
                    </button>
                  )}

                  {event.status === 'closed' && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleLifecycleAction('reopen')}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#234D3C] px-4 py-2.5 text-xs font-semibold text-[#FAF6EF]"
                      >
                        <Play className="h-3.5 w-3.5" />
                        <span>Reopen Draw</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleLifecycleAction('archive')}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#6B5144]/35 bg-white px-4 py-2.5 text-xs font-semibold text-[#6B5144]"
                      >
                        <Archive className="h-3.5 w-3.5" />
                        <span>Archive Event</span>
                      </button>
                    </>
                  )}

                  {event.status !== 'draft' && (
                    <button
                      type="button"
                      onClick={() => setShowResetModal(true)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#9E3545] px-4 py-2.5 text-xs font-semibold text-[#9E3545] hover:bg-[#9E3545] hover:text-white"
                    >
                      <AlertTriangle className="h-3.5 w-3.5" />
                      <span>Reset / Start New Round</span>
                    </button>
                  )}
                </div>
              </section>

              {/* Isolated Sandbox Card */}
              <section className="card-paper rounded-3xl p-6">
                <div className="flex items-center justify-between">
                  <h2 className="font-editorial text-xl font-semibold text-[#234D3C]">
                    Isolated Sandbox Preview
                  </h2>
                  <span className="rounded-full bg-[#C7A66B]/25 px-3 py-1 text-xs font-semibold text-[#6B5144]">
                    Fully Isolated
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-[#6B5144] sm:text-sm">
                  Use the Sandbox to test all 8 scenes (draw, gift reveal, recovery ticket, code recovery) before opening the live event. Sandbox actions never affect live data.
                </p>

                <div className="mt-4 rounded-2xl bg-[#FAF6EF] p-4 text-xs text-[#6B5144]">
                  Sandbox currently has <strong>{sandbox.stats.drawn}/{sandbox.stats.total}</strong> test draws (Round #{sandbox.event.eventRound}).
                </div>

                <div className="mt-5 flex flex-wrap gap-2.5">
                  <Link
                    href="/preview"
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#234D3C] px-5 py-2.5 text-xs font-semibold text-[#FAF6EF] hover:bg-[#31644F]"
                  >
                    <FlaskConical className="h-3.5 w-3.5 text-[#E2C78E]" />
                    <span>Open Sandbox (/preview)</span>
                  </Link>

                  <button
                    type="button"
                    onClick={handleResetSandbox}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#6B5144]/35 bg-white px-4 py-2.5 text-xs font-semibold text-[#6B5144] hover:text-[#234D3C]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Sync & Reset Sandbox</span>
                  </button>
                </div>
              </section>
            </div>
          </div>
        )}

        {/* PARTICIPANTS TAB */}
        {activeTab === 'participants' && (
          <div className="space-y-5">
            <div className="card-paper rounded-3xl p-5">
              <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
                <form onSubmit={handleAddParticipant} className="flex flex-1 gap-2">
                  <input
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Add new participant name…"
                    className="flex-1 rounded-xl border border-[#C7A66B]/60 bg-white px-4 py-2.5 text-sm focus:border-[#234D3C] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={addingParticipant || !newName.trim()}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#234D3C] px-4 py-2.5 text-xs font-semibold text-[#FAF6EF] hover:bg-[#31644F] disabled:opacity-50"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Add Participant</span>
                  </button>
                </form>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#6B5144]" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search name…"
                      className="rounded-xl border border-[#C7A66B]/55 bg-white py-2 pl-9 pr-3 text-xs focus:border-[#234D3C] focus:outline-none"
                    />
                  </div>
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value as 'all' | 'drawn' | 'pending')}
                    className="rounded-xl border border-[#C7A66B]/55 bg-white px-3 py-2 text-xs"
                  >
                    <option value="all">All ({stats.total})</option>
                    <option value="drawn">Drawn ({stats.drawn})</option>
                    <option value="pending">Pending ({stats.remaining})</option>
                  </select>
                </div>
              </div>

              {event.status === 'open' && stats.drawn > 0 && (
                <p className="mt-3 text-xs text-[#6B5144]">
                  Note: Some participants have already drawn. You can still <strong>add latecomers</strong> (while undrawn participants remain), edit names/avatars, or use <strong>Withdraw & Splice</strong> to remove a dropout without affecting others.
                </p>
              )}

              {withdrawReport && (
                <div className="mt-3 flex items-start justify-between gap-3 rounded-2xl border border-[#234D3C]/25 bg-[#234D3C]/8 p-3.5 text-xs text-[#234D3C]">
                  <div>
                    <p className="font-semibold">
                      Withdrew "{withdrawReport.withdrawnName}" and spliced the cycle successfully!
                    </p>
                    {withdrawReport.reopenedParticipants.length === 0 ? (
                      <p className="mt-1 text-[#6B5144]">
                        Their assigned giver had <strong>not drawn yet</strong>, so the pairing was redirected silently — no one needs to redraw.
                      </p>
                    ) : (
                      <p className="mt-1 text-[#9E3545]">
                        Please privately ask{' '}
                        <strong>
                          {withdrawReport.reopenedParticipants.map((r) => r.fullName).join(', ')}
                        </strong>{' '}
                        to visit the home page and draw a new gift (they had previously drawn {withdrawReport.withdrawnName}); every other participant remains unchanged.
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setWithdrawReport(null)}
                    className="shrink-0 rounded-full border border-[#6B5144]/25 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#6B5144] hover:text-[#234D3C]"
                  >
                    Close
                  </button>
                </div>
              )}
            </div>

            <div className="mls-animate grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
              {filteredParticipants.map((p) => {
                const origIdx = overview.participants.findIndex((x) => x.id === p.id);
                const canDelete =
                  event.status === 'draft' || (event.status === 'open' && stats.drawn === 0);
                const canWithdraw =
                  event.status === 'open' &&
                  stats.drawn > 0 &&
                  overview.participants.length >= 3;

                return (
                  <div
                    key={p.id}
                    className="card-paper flex items-center gap-3 rounded-2xl p-3.5"
                  >
                    <div className="shrink-0">
                      <CharacterSvg
                        config={parseCharacterConfig(p.characterConfigJson, Math.max(0, origIdx))}
                        size={74}
                        seedOffset={Math.max(0, origIdx)}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-handwritten truncate text-2xl font-bold text-[#234D3C]">
                        {p.fullName}
                      </p>
                      <span
                        className={`mt-0.5 inline-block rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                          p.hasDrawn
                            ? 'bg-[#234D3C]/10 text-[#234D3C]'
                            : 'bg-[#6B5144]/10 text-[#6B5144]'
                        }`}
                      >
                        {p.hasDrawn ? 'Drawn' : 'Pending'}
                      </span>

                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setEditingParticipant({ p, idx: Math.max(0, origIdx) })
                          }
                          className="inline-flex items-center gap-1 rounded-full border border-[#C7A66B]/60 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#6B5144] hover:border-[#234D3C] hover:text-[#234D3C]"
                        >
                          <Palette className="h-3 w-3" />
                          <span>Edit / Avatar</span>
                        </button>

                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => handleDeleteParticipant(p)}
                            className="inline-flex items-center gap-1 rounded-full border border-[#9E3545]/30 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#9E3545] hover:bg-[#9E3545]/10"
                          >
                            <Trash2 className="h-3 w-3" />
                            <span>Delete</span>
                          </button>
                        )}

                        {canWithdraw && (
                          <button
                            type="button"
                            onClick={() => setPendingWithdraw(p)}
                            className="inline-flex items-center gap-1 rounded-full border border-[#9E3545]/35 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#9E3545] hover:bg-[#9E3545]/10"
                          >
                            <UserMinus className="h-3 w-3" />
                            <span>Withdraw & Splice</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* RESULTS TAB (MASKED BY DEFAULT, CONFIRMED SINGLE-ROW REVEAL) */}
        {activeTab === 'results' && (
          <div className="space-y-5">
            <div className="flex items-start gap-3 rounded-2xl border border-[#9E3545]/25 bg-[#9E3545]/5 p-4 text-xs leading-relaxed text-[#6B5144] sm:text-sm">
              <EyeOff className="mt-0.5 h-4 w-4 shrink-0 text-[#9E3545]" />
              <div>
                <strong className="text-[#9E3545]">Pairing Privacy Protection:</strong> All recipients are masked by default to prevent accidental spoilers. Clicking <strong>Reveal</strong> and confirming unlocks <strong>exactly one row at a time</strong> (any previously open row is automatically hidden) and never exposes personal recovery codes.
              </div>
            </div>

            <div className="card-paper rounded-3xl p-5">
              <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
                <div className="inline-flex rounded-full border border-[#C7A66B]/50 bg-[#FAF6EF] p-1">
                  <button
                    type="button"
                    onClick={() => setResultsMode('live')}
                    className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                      resultsMode === 'live'
                        ? 'bg-[#234D3C] text-[#FAF6EF]'
                        : 'text-[#6B5144] hover:text-[#234D3C]'
                    }`}
                  >
                    Live Event ({event.status === 'draft' ? 'Draft' : `${stats.drawn}/${stats.total}`})
                  </button>
                  <button
                    type="button"
                    onClick={() => setResultsMode('sandbox')}
                    className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                      resultsMode === 'sandbox'
                        ? 'bg-[#234D3C] text-[#FAF6EF]'
                        : 'text-[#6B5144] hover:text-[#234D3C]'
                    }`}
                  >
                    Sandbox ({sandbox.stats.drawn}/{sandbox.stats.total})
                  </button>
                </div>

                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#6B5144]" />
                  <input
                    type="text"
                    value={resultsSearch}
                    onChange={(e) => setResultsSearch(e.target.value)}
                    placeholder="Search giver name…"
                    className="w-full rounded-xl border border-[#C7A66B]/55 bg-white py-2 pl-9 pr-3 text-xs focus:border-[#234D3C] focus:outline-none sm:w-64"
                  />
                </div>
              </div>
            </div>

            {resultsMode === 'live' && event.status === 'draft' ? (
              <div className="card-paper rounded-3xl p-8 text-center">
                <Gift className="mx-auto h-8 w-8 text-[#C7A66B]" />
                <h3 className="font-editorial mt-3 text-xl font-semibold text-[#234D3C]">
                  Live event is currently in Draft mode
                </h3>
                <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-[#6B5144] sm:text-sm">
                  Pairings are generated once you click <strong>“Open Event &amp; Generate Pairings”</strong> in the Overview tab. Switch to Sandbox below to test right now.
                </p>
                <button
                  type="button"
                  onClick={() => setResultsMode('sandbox')}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#234D3C] px-5 py-2 text-xs font-semibold text-[#FAF6EF] hover:bg-[#31644F]"
                >
                  <FlaskConical className="h-3.5 w-3.5 text-[#E2C78E]" />
                  <span>Preview Sandbox Data</span>
                </button>
              </div>
            ) : (
              <div className="card-paper overflow-hidden rounded-3xl">
                <div className="divide-y divide-[#C7A66B]/20">
                  {activeResultsList.length === 0 ? (
                    <p className="py-8 text-center text-sm text-[#6B5144]">
                      No participants match your search.
                    </p>
                  ) : (
                    activeResultsList.map((p) => {
                      const sourceList =
                        resultsMode === 'sandbox' ? sandbox.participants : overview.participants;
                      const origIdx = Math.max(
                        0,
                        sourceList.findIndex((x) => x.id === p.id)
                      );
                      const isRowRevealed =
                        revealedRow !== null &&
                        revealedRow.mode === resultsMode &&
                        revealedRow.giverId === p.id;
                      const recipientIdx = isRowRevealed
                        ? Math.max(
                            0,
                            sourceList.findIndex((x) => x.id === revealedRow.recipient.id)
                          )
                        : 0;

                      return (
                        <div
                          key={p.id}
                          data-testid={`result-row-${p.id}`}
                          className={`flex flex-col justify-between gap-3 px-4 py-3.5 transition sm:flex-row sm:items-center sm:px-6 ${
                            isRowRevealed ? 'bg-[#234D3C]/[0.04]' : 'hover:bg-[#FAF6EF]/70'
                          }`}
                        >
                          {/* Giver */}
                          <div className="flex min-w-0 items-center gap-3 sm:w-56">
                            <CharacterSvg
                              config={parseCharacterConfig(p.characterConfigJson, origIdx)}
                              size={44}
                              seedOffset={origIdx}
                            />
                            <div className="min-w-0">
                              <p className="font-handwritten truncate text-xl font-bold text-[#234D3C]">
                                {p.fullName}
                              </p>
                              <span
                                className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-medium ${
                                  p.hasDrawn
                                    ? 'bg-[#234D3C]/10 text-[#234D3C]'
                                    : 'bg-[#6B5144]/10 text-[#6B5144]'
                                }`}
                              >
                                {p.hasDrawn ? 'Drawn' : 'Pending'}
                              </span>
                            </div>
                          </div>

                          {/* Recipient (masked or single-row revealed) */}
                          <div className="flex flex-1 items-center gap-2.5 sm:justify-center">
                            <ArrowRight className="hidden h-4 w-4 shrink-0 text-[#C7A66B] sm:block" />
                            {isRowRevealed ? (
                              <div className="inline-flex items-center gap-2.5 rounded-2xl border border-[#234D3C]/30 bg-white px-3.5 py-1.5 shadow-xs">
                                <CharacterSvg
                                  config={parseCharacterConfig(
                                    revealedRow.recipient.characterConfigJson,
                                    recipientIdx
                                  )}
                                  size={36}
                                  seedOffset={recipientIdx}
                                />
                                <div>
                                  <p className="text-[10px] font-medium uppercase tracking-wider text-[#6B5144]">
                                    Gifting to
                                  </p>
                                  <p className="font-handwritten text-xl font-bold leading-tight text-[#9E3545]">
                                    {revealedRow.recipient.fullName}
                                  </p>
                                </div>
                              </div>
                            ) : (
                              <div className="inline-flex items-center gap-2 rounded-full border border-[#C7A66B]/35 bg-[#FAF6EF] px-4 py-1.5 text-xs font-medium text-[#6B5144]">
                                <EyeOff className="h-3.5 w-3.5 text-[#6B5144]/70" />
                                <span className="font-mono tracking-widest select-none">
                                  ••••••••
                                </span>
                                <span className="text-[11px] text-[#6B5144]/80">(Hidden)</span>
                              </div>
                            )}
                          </div>

                          {/* Action */}
                          <div className="flex shrink-0 justify-end sm:w-36">
                            {isRowRevealed ? (
                              <button
                                type="button"
                                onClick={() => setRevealedRow(null)}
                                className="inline-flex items-center gap-1.5 rounded-full border border-[#6B5144]/35 bg-white px-4 py-2 text-xs font-semibold text-[#6B5144] hover:border-[#234D3C] hover:text-[#234D3C]"
                              >
                                <EyeOff className="h-3.5 w-3.5" />
                                <span>Hide</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  setPendingReveal({ mode: resultsMode, participant: p })
                                }
                                className="inline-flex items-center gap-1.5 rounded-full border border-[#C7A66B]/60 bg-white px-4 py-2 text-xs font-semibold text-[#234D3C] hover:border-[#234D3C] hover:bg-[#234D3C] hover:text-[#FAF6EF]"
                              >
                                <Eye className="h-3.5 w-3.5" />
                                <span>Reveal</span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* EVENT CONFIG TAB */}
        {activeTab === 'event' && (
          <form onSubmit={handleSaveEvent} className="card-paper space-y-5 rounded-3xl p-6">
            <h2 className="font-editorial text-2xl font-semibold text-[#234D3C]">
              Event Settings & Greeting
            </h2>

            <div className="grid gap-4 sm:grid-cols-2">
              <TextInput
                label="Site Title"
                value={eventForm.siteTitle}
                onChange={(v) => setEventForm({ ...eventForm, siteTitle: v })}
              />
              <TextInput
                label="Welcome Headline"
                value={eventForm.welcomeHeadline}
                onChange={(v) => setEventForm({ ...eventForm, welcomeHeadline: v })}
              />
              <div className="sm:col-span-2">
                <TextInput
                  label="Welcome Subtext"
                  value={eventForm.welcomeSubtext}
                  onChange={(v) => setEventForm({ ...eventForm, welcomeSubtext: v })}
                />
              </div>

              <TextInput
                label="Event Name"
                value={eventForm.eventName}
                onChange={(v) => setEventForm({ ...eventForm, eventName: v })}
              />
              <TextInput
                label="Gift Budget (VND)"
                type="number"
                value={String(eventForm.giftBudgetVnd)}
                onChange={(v) =>
                  setEventForm({ ...eventForm, giftBudgetVnd: Number(v) || 0 })
                }
              />

              <TextInput
                label="Event Date (YYYY-MM-DD)"
                type="date"
                value={eventForm.eventDate}
                onChange={(v) => setEventForm({ ...eventForm, eventDate: v })}
              />
              <div className="grid grid-cols-2 gap-3">
                <TextInput
                  label="Start Time"
                  type="time"
                  value={eventForm.startTime}
                  onChange={(v) => setEventForm({ ...eventForm, startTime: v })}
                />
                <TextInput
                  label="End Time"
                  type="time"
                  value={eventForm.endTime}
                  onChange={(v) => setEventForm({ ...eventForm, endTime: v })}
                />
              </div>

              <TextInput
                label="Venue Name"
                value={eventForm.venueName}
                onChange={(v) => setEventForm({ ...eventForm, venueName: v })}
              />
              <TextInput
                label="Street Address (optional)"
                value={eventForm.venueAddress}
                onChange={(v) => setEventForm({ ...eventForm, venueAddress: v })}
              />

              <TextInput
                label="Link Google Maps"
                value={eventForm.mapsUrl}
                onChange={(v) => setEventForm({ ...eventForm, mapsUrl: v })}
              />
              <TextInput
                label="Google Maps Embed Query"
                value={eventForm.mapsEmbedQuery}
                onChange={(v) => setEventForm({ ...eventForm, mapsEmbedQuery: v })}
              />

              <TextInput
                label="Dress Code (optional)"
                value={eventForm.dressCode}
                onChange={(v) => setEventForm({ ...eventForm, dressCode: v })}
              />
              <TextInput
                label="Custom Audio URL (optional, leave blank for default playlist)"
                value={eventForm.customAudioUrl ?? ''}
                onChange={(v) => setEventForm({ ...eventForm, customAudioUrl: v })}
              />

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#6B5144]">
                  Description / Additional Notes
                </label>
                <textarea
                  rows={3}
                  value={eventForm.notes}
                  onChange={(e) => setEventForm({ ...eventForm, notes: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-[#C7A66B]/55 bg-white px-3.5 py-2 text-sm text-[#2B2420] focus:border-[#234D3C] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-6 pt-1">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#2B2420]">
                <input
                  type="checkbox"
                  checked={eventForm.musicEnabledDefault}
                  onChange={(e) =>
                    setEventForm({ ...eventForm, musicEnabledDefault: e.target.checked })
                  }
                  className="h-4 w-4 accent-[#234D3C]"
                />
                <span>Enable background music by default after first gesture</span>
              </label>

              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#2B2420]">
                <input
                  type="checkbox"
                  checked={eventForm.animationsEnabledDefault}
                  onChange={(e) =>
                    setEventForm({ ...eventForm, animationsEnabledDefault: e.target.checked })
                  }
                  className="h-4 w-4 accent-[#234D3C]"
                />
                <span>Enable snow & ambient animations by default</span>
              </label>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={savingEvent}
                className="inline-flex items-center gap-2 rounded-full bg-[#234D3C] px-7 py-3 text-sm font-semibold text-[#FAF6EF] hover:bg-[#31644F] disabled:opacity-60"
              >
                <Save className="h-4 w-4" />
                <span>{savingEvent ? 'Saving…' : 'Save Event Settings'}</span>
              </button>
            </div>
          </form>
        )}

        {/* AUDIT LOG TAB */}
        {activeTab === 'audit' && (
          <section className="card-paper rounded-3xl p-6">
            <h2 className="font-editorial text-xl font-semibold text-[#234D3C]">
              Activity Log (Non-Sensitive)
            </h2>
            <div className="mt-4 divide-y divide-[#C7A66B]/20">
              {auditLogs.length === 0 ? (
                <p className="py-6 text-center text-sm text-[#6B5144]">No activity logs yet.</p>
              ) : (
                auditLogs.map((log) => (
                  <div
                    key={log.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs"
                  >
                    <div>
                      <span className="font-semibold text-[#234D3C]">{log.action}</span>{' '}
                      <span className="rounded bg-[#F3ECE0] px-2 py-0.5 text-[10px] text-[#6B5144]">
                        {log.mode}
                      </span>
                      <p className="mt-0.5 font-mono text-[11px] text-[#6B5144]">
                        {log.metadataJson}
                      </p>
                    </div>
                    <time className="text-[#6B5144]">
                      {new Date(log.createdAt).toLocaleString('vi-VN')}
                    </time>
                  </div>
                ))
              )}
            </div>
          </section>
        )}
      </main>

      {/* Character Customizer Modal */}
      {editingParticipant && (
        <CharacterCustomizerModal
          participant={editingParticipant.p}
          participantIndex={editingParticipant.idx}
          onClose={() => setEditingParticipant(null)}
          onSave={handleSaveParticipant}
        />
      )}

      {/* Single-Row Reveal Confirmation Modal */}
      {pendingReveal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
        >
          <div className="card-paper w-full max-w-md rounded-3xl p-6">
            <div className="flex items-center gap-2 text-[#234D3C]">
              <Eye className="h-5 w-5 text-[#9E3545]" />
              <h3 className="font-editorial text-xl font-semibold">
                Confirm Single-Row Pairing Reveal
              </h3>
            </div>
            <p className="mt-2.5 text-sm leading-relaxed text-[#6B5144]">
              Are you sure you want to reveal who{' '}
              <strong className="text-[#234D3C]">{pendingReveal.participant.fullName}</strong>{' '}
              is gifting to in{' '}
              <strong>
                {pendingReveal.mode === 'sandbox' ? 'Sandbox Mode' : 'Live Event'}
              </strong>
              ?
            </p>
            <p className="mt-2 rounded-2xl bg-[#FAF6EF] p-3 text-xs leading-relaxed text-[#6B5144]">
              Only <strong>this single row</strong> will be visible (any previously revealed
              row will be masked automatically), and this lookup will be recorded in the Activity Log.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={revealing}
                onClick={() => setPendingReveal(null)}
                className="rounded-full border border-[#6B5144]/30 px-4 py-2 text-xs font-semibold text-[#6B5144]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={revealing}
                onClick={handleConfirmReveal}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#234D3C] px-5 py-2 text-xs font-semibold text-[#FAF6EF] hover:bg-[#31644F] disabled:opacity-50"
              >
                <Eye className="h-3.5 w-3.5" />
                <span>{revealing ? 'Revealing…' : 'Confirm Reveal'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal for Withdraw & Auto-Splice */}
      {pendingWithdraw && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
        >
          <div className="card-paper w-full max-w-md rounded-3xl p-6">
            <div className="flex items-center gap-2 text-[#9E3545]">
              <UserMinus className="h-5 w-5" />
              <h3 className="font-editorial text-xl font-semibold">
                Withdraw & Splice Cycle?
              </h3>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-[#6B5144]">
              You are about to remove <strong>{pendingWithdraw.fullName}</strong> from the open event:
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-xs leading-relaxed text-[#6B5144]">
              <li>If {pendingWithdraw.fullName}'s giver has <strong>not drawn yet</strong>, their assignment is silently redirected to the next recipient.</li>
              <li>If that giver has <strong>already drawn {pendingWithdraw.fullName}</strong>, only their draw is reopened (everyone else remains untouched).</li>
            </ul>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingWithdraw(null)}
                className="rounded-full border border-[#6B5144]/30 px-4 py-2 text-xs font-semibold text-[#6B5144]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={withdrawing}
                onClick={handleConfirmWithdraw}
                className="rounded-full bg-[#9E3545] px-5 py-2 text-xs font-semibold text-white hover:bg-[#B5495A] disabled:opacity-50"
              >
                {withdrawing ? 'Splicing…' : 'Confirm Withdraw & Splice'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Danger Confirmation Modal for Reset */}
      {showResetModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
        >
          <div className="card-paper w-full max-w-md rounded-3xl p-6">
            <div className="flex items-center gap-2 text-[#9E3545]">
              <AlertTriangle className="h-5 w-5" />
              <h3 className="font-editorial text-xl font-semibold">
                Confirm Full Event Reset
              </h3>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-[#6B5144]">
              This will <strong>delete all current pairings</strong>, invalidate every issued recovery code, and return the event to <strong>Draft</strong> mode. Everyone will have to draw again.
            </p>
            <div className="mt-4">
              <label className="block text-xs font-semibold text-[#2B2420]">
                Type <code className="font-mono text-[#9E3545]">RESET</code> to confirm:
              </label>
              <input
                type="text"
                value={resetConfirmText}
                onChange={(e) => setResetConfirmText(e.target.value)}
                placeholder="RESET"
                className="mt-1.5 w-full rounded-xl border border-[#9E3545]/50 bg-white px-3.5 py-2 font-mono text-sm"
              />
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowResetModal(false);
                  setResetConfirmText('');
                }}
                className="rounded-full border border-[#6B5144]/30 px-4 py-2 text-xs font-semibold text-[#6B5144]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={resetConfirmText.trim().toUpperCase() !== 'RESET'}
                onClick={() => handleLifecycleAction('reset', resetConfirmText)}
                className="rounded-full bg-[#9E3545] px-5 py-2 text-xs font-semibold text-white disabled:opacity-40"
              >
                Confirm Reset
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function KpiCard({ label, value, accent }: { label: string; value: string; accent: string }) {
  return (
    <div className="card-paper rounded-2xl p-4">
      <p className="text-xs font-medium text-[#6B5144]">{label}</p>
      <p className={`font-editorial mt-1 text-3xl font-semibold ${accent}`}>{value}</p>
    </div>
  );
}

function StatusPill({ status }: { status: string }) {
  const map: Record<string, { text: string; cls: string }> = {
    draft: { text: 'Draft (Inactive)', cls: 'bg-[#6B5144]/15 text-[#6B5144]' },
    open: { text: 'Open', cls: 'bg-[#234D3C]/15 text-[#234D3C]' },
    closed: { text: 'Closed', cls: 'bg-[#9E3545]/15 text-[#9E3545]' },
    archived: { text: 'Archived', cls: 'bg-[#2B2420]/15 text-[#2B2420]' },
  };
  const info = map[status] ?? map.draft;
  return (
    <span className={`rounded-full px-3 py-1 text-xs font-semibold ${info.cls}`}>{info.text}</span>
  );
}

function TextInput({
  label,
  value,
  onChange,
  type = 'text',
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
  type?: string;
}) {
  return (
    <label className="block">
      <span className="block text-xs font-semibold text-[#6B5144]">{label}</span>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 w-full rounded-xl border border-[#C7A66B]/55 bg-white px-3.5 py-2 text-sm text-[#2B2420] focus:border-[#234D3C] focus:outline-none"
      />
    </label>
  );
}
