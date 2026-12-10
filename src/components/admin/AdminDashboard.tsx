'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Archive,
  Calendar,
  ExternalLink,
  FlaskConical,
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

type AdminTab = 'overview' | 'participants' | 'event' | 'audit';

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
        setLoginError(json.error ?? 'Đăng nhập thất bại.');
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
      showToast('err', json.error ?? 'Không thể cập nhật trạng thái sự kiện.');
      return;
    }
    setShowResetModal(false);
    setResetConfirmText('');
    showToast('ok', 'Đã cập nhật trạng thái sự kiện thành công.');
    await loadOverview();
  };

  const handleResetSandbox = async () => {
    const res = await fetch('/api/admin/sandbox/reset', { method: 'POST' });
    if (res.ok) {
      showToast('ok', 'Đã đồng bộ và tạo mới vòng bốc thăm thử nghiệm (Sandbox).');
      await loadOverview();
    } else {
      showToast('err', 'Không thể đặt lại dữ liệu thử nghiệm.');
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
        showToast('err', json.error ?? 'Không thể thêm thành viên.');
        return;
      }
      setNewName('');
      showToast('ok', 'Đã thêm thành viên mới vào danh sách.');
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
      showToast('err', json.error ?? 'Không thể cập nhật thành viên.');
      return;
    }
    setEditingParticipant(null);
    showToast('ok', 'Đã cập nhật thông tin & nhân vật.');
    await loadOverview();
  };

  const handleDeleteParticipant = async (p: PublicParticipantDto) => {
    const res = await fetch(`/api/admin/participants/${p.id}`, {
      method: 'DELETE',
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      showToast('err', json.error ?? 'Không thể xóa thành viên này.');
      return;
    }
    showToast('ok', `Đã xóa “${p.fullName}” khỏi danh sách.`);
    await loadOverview();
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
        showToast('err', json.error ?? 'Không thể lưu cấu hình sự kiện.');
        return;
      }
      showToast('ok', 'Đã lưu cấu hình sự kiện! Màn hình người tham gia sẽ cập nhật ngay.');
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

  if (!authenticated) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-[#FAF6EF] p-4 paper-grain-overlay">
        <section className="card-paper w-full max-w-md rounded-[2rem] p-8">
          <div className="mb-6 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#234D3C]/10 text-[#234D3C]">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <h1 className="font-editorial text-2xl font-semibold text-[#234D3C]">
              Khu vực Ban tổ chức
            </h1>
            <p className="mt-1 text-xs text-[#6B5144]">
              Merry Little Secrets · Đăng nhập để quản lý sự kiện (bảo mật mù tuyệt đối với kết quả ghép cặp)
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label htmlFor="admin-username" className="block text-xs font-semibold text-[#2B2420]">
                Tên đăng nhập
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
                Mật khẩu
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
              {loginLoading ? 'Đang đăng nhập…' : 'Đăng nhập Quản trị'}
            </button>
          </form>

          <div className="mt-6 text-center">
            <Link href="/" className="text-xs font-medium text-[#6B5144] underline underline-offset-4">
              ← Quay về trang người tham gia
            </Link>
          </div>
        </section>
      </main>
    );
  }

  if (!overview || !eventForm) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-[#FAF6EF] text-sm text-[#6B5144]">
        Đang tải bảng điều khiển…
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
              <span>Mở Sandbox thử nghiệm</span>
            </Link>

            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#6B5144]/30 bg-white px-4 py-2 text-xs font-semibold text-[#6B5144] hover:text-[#234D3C]"
            >
              <span>Trang chính</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1 rounded-full border border-[#9E3545]/30 bg-white px-3.5 py-2 text-xs font-semibold text-[#9E3545] hover:bg-[#9E3545]/10"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Đăng xuất</span>
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 sm:px-6">
          {[
            { id: 'overview', label: 'Tổng quan & Trạng thái', icon: ShieldCheck },
            { id: 'participants', label: `Thành viên (${stats.total})`, icon: Users },
            { id: 'event', label: 'Thông tin sự kiện', icon: Calendar },
            { id: 'audit', label: 'Nhật ký hoạt động', icon: History },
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
            {/* Blindness guarantee banner */}
            <div className="flex items-start gap-3 rounded-2xl border border-[#234D3C]/20 bg-[#234D3C]/5 p-4 text-xs leading-relaxed text-[#234D3C] sm:text-sm">
              <Lock className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <strong>Chế độ Quản trị Mù (Admin Blindness):</strong> Bảng điều khiển chỉ hiển thị sĩ số và trạng thái đã bốc thăm hay chưa. Hệ thống tuyệt đối không cung cấp hay ghi nhận người nhận quà hoặc mã bí mật của bất kỳ ai.
              </div>
            </div>

            {/* KPI cards */}
            <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
              <KpiCard label="Tổng thành viên" value={String(stats.total)} accent="text-[#234D3C]" />
              <KpiCard label="Đã bốc thăm" value={String(stats.drawn)} accent="text-[#9E3545]" />
              <KpiCard label="Chưa bốc thăm" value={String(stats.remaining)} accent="text-[#6B5144]" />
              <KpiCard
                label="Tỷ lệ hoàn thành"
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
                    Trạng thái sự kiện thực tế
                  </h2>
                  <StatusPill status={event.status} />
                </div>

                <div className="mt-4 space-y-1.5 rounded-2xl bg-[#FAF6EF] p-4 text-xs text-[#6B5144]">
                  <p>
                    <strong className="text-[#2B2420]">{event.eventName}</strong> ·{' '}
                    {event.startTime}–{event.endTime}, {formatVietnameseDate(event.eventDate)}
                  </p>
                  <p>{event.venueName}</p>
                  <p>Ngân sách: {formatVnd(event.giftBudgetVnd)}</p>
                </div>

                <div className="mt-5 flex flex-wrap gap-2.5">
                  {event.status === 'draft' && (
                    <button
                      type="button"
                      onClick={() => handleLifecycleAction('open')}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#234D3C] px-5 py-2.5 text-xs font-semibold text-[#FAF6EF] hover:bg-[#31644F]"
                    >
                      <Play className="h-3.5 w-3.5" />
                      <span>Mở sự kiện & Tạo ghép cặp bí mật</span>
                    </button>
                  )}

                  {event.status === 'open' && stats.drawn === 0 && (
                    <button
                      type="button"
                      onClick={() => handleLifecycleAction('revert_to_draft')}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#6B5144]/35 bg-white px-4 py-2.5 text-xs font-semibold text-[#6B5144] hover:text-[#234D3C]"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Quay về Nháp (chưa ai bốc)</span>
                    </button>
                  )}

                  {event.status === 'open' && (
                    <button
                      type="button"
                      onClick={() => handleLifecycleAction('close')}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#9E3545]/40 bg-white px-4 py-2.5 text-xs font-semibold text-[#9E3545] hover:bg-[#9E3545]/10"
                    >
                      <Square className="h-3.5 w-3.5" />
                      <span>Đóng lượt bốc thăm</span>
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
                        <span>Mở lại bốc thăm</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleLifecycleAction('archive')}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#6B5144]/35 bg-white px-4 py-2.5 text-xs font-semibold text-[#6B5144]"
                      >
                        <Archive className="h-3.5 w-3.5" />
                        <span>Lưu trữ sự kiện</span>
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
                      <span>Đặt lại / Bốc thăm lại từ đầu</span>
                    </button>
                  )}
                </div>
              </section>

              {/* Isolated Sandbox Card */}
              <section className="card-paper rounded-3xl p-6">
                <div className="flex items-center justify-between">
                  <h2 className="font-editorial text-xl font-semibold text-[#234D3C]">
                    Chế độ thử nghiệm (Isolated Sandbox)
                  </h2>
                  <span className="rounded-full bg-[#C7A66B]/25 px-3 py-1 text-xs font-semibold text-[#6B5144]">
                    Tách biệt hoàn toàn
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-[#6B5144] sm:text-sm">
                  Dùng Sandbox để chạy thử toàn bộ 8 màn hình (bốc thăm, mở quà, vé bí mật, khôi phục mã) trước khi mở sự kiện thật cho mọi người. Mọi thao tác trong Sandbox không ảnh hưởng đến sự kiện chính.
                </p>

                <div className="mt-4 rounded-2xl bg-[#FAF6EF] p-4 text-xs text-[#6B5144]">
                  Sandbox hiện có <strong>{sandbox.stats.drawn}/{sandbox.stats.total}</strong> lượt bốc thử (Vòng #{sandbox.event.eventRound}).
                </div>

                <div className="mt-5 flex flex-wrap gap-2.5">
                  <Link
                    href="/preview"
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#234D3C] px-5 py-2.5 text-xs font-semibold text-[#FAF6EF] hover:bg-[#31644F]"
                  >
                    <FlaskConical className="h-3.5 w-3.5 text-[#E2C78E]" />
                    <span>Vào trang thử nghiệm (/preview)</span>
                  </Link>

                  <button
                    type="button"
                    onClick={handleResetSandbox}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#6B5144]/35 bg-white px-4 py-2.5 text-xs font-semibold text-[#6B5144] hover:text-[#234D3C]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Đồng bộ & Đặt lại Sandbox</span>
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
                    placeholder="Thêm tên thành viên mới (tiếng Việt)…"
                    className="flex-1 rounded-xl border border-[#C7A66B]/60 bg-white px-4 py-2.5 text-sm focus:border-[#234D3C] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={addingParticipant || !newName.trim()}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#234D3C] px-4 py-2.5 text-xs font-semibold text-[#FAF6EF] hover:bg-[#31644F] disabled:opacity-50"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Thêm thành viên</span>
                  </button>
                </form>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#6B5144]" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Tìm tên…"
                      className="rounded-xl border border-[#C7A66B]/55 bg-white py-2 pl-9 pr-3 text-xs focus:border-[#234D3C] focus:outline-none"
                    />
                  </div>
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value as 'all' | 'drawn' | 'pending')}
                    className="rounded-xl border border-[#C7A66B]/55 bg-white px-3 py-2 text-xs"
                  >
                    <option value="all">Tất cả ({stats.total})</option>
                    <option value="drawn">Đã bốc thăm ({stats.drawn})</option>
                    <option value="pending">Chưa bốc ({stats.remaining})</option>
                  </select>
                </div>
              </div>

              {event.status === 'open' && stats.drawn > 0 && (
                <p className="mt-3 text-xs text-[#6B5144]">
                  Lưu ý: Sự kiện đã có người bốc thăm. Bạn vẫn có thể <strong>thêm người mới</strong> (nếu còn người chưa bốc) và sửa tên/nhân vật, nhưng <strong>không thể xóa</strong> thành viên để bảo vệ lượt quà đã mở.
                </p>
              )}
            </div>

            <div className="mls-animate grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
              {filteredParticipants.map((p) => {
                const origIdx = overview.participants.findIndex((x) => x.id === p.id);
                const canDelete =
                  event.status === 'draft' || (event.status === 'open' && stats.drawn === 0);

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
                        {p.hasDrawn ? 'Đã bốc thăm' : 'Chưa bốc thăm'}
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
                          <span>Sửa / Nhân vật</span>
                        </button>

                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => handleDeleteParticipant(p)}
                            className="inline-flex items-center gap-1 rounded-full border border-[#9E3545]/30 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#9E3545] hover:bg-[#9E3545]/10"
                          >
                            <Trash2 className="h-3 w-3" />
                            <span>Xóa</span>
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

        {/* EVENT CONFIG TAB */}
        {activeTab === 'event' && (
          <form onSubmit={handleSaveEvent} className="card-paper space-y-5 rounded-3xl p-6">
            <h2 className="font-editorial text-2xl font-semibold text-[#234D3C]">
              Cấu hình sự kiện & Lời chào
            </h2>

            <div className="grid gap-4 sm:grid-cols-2">
              <TextInput
                label="Tên website"
                value={eventForm.siteTitle}
                onChange={(v) => setEventForm({ ...eventForm, siteTitle: v })}
              />
              <TextInput
                label="Lời chúc mở đầu (English)"
                value={eventForm.welcomeHeadline}
                onChange={(v) => setEventForm({ ...eventForm, welcomeHeadline: v })}
              />
              <div className="sm:col-span-2">
                <TextInput
                  label="Câu dẫn trang chủ"
                  value={eventForm.welcomeSubtext}
                  onChange={(v) => setEventForm({ ...eventForm, welcomeSubtext: v })}
                />
              </div>

              <TextInput
                label="Tên sự kiện (Christmas Gathering)"
                value={eventForm.eventName}
                onChange={(v) => setEventForm({ ...eventForm, eventName: v })}
              />
              <TextInput
                label="Ngân sách quà (VNĐ)"
                type="number"
                value={String(eventForm.giftBudgetVnd)}
                onChange={(v) =>
                  setEventForm({ ...eventForm, giftBudgetVnd: Number(v) || 0 })
                }
              />

              <TextInput
                label="Ngày tổ chức (YYYY-MM-DD)"
                type="date"
                value={eventForm.eventDate}
                onChange={(v) => setEventForm({ ...eventForm, eventDate: v })}
              />
              <div className="grid grid-cols-2 gap-3">
                <TextInput
                  label="Giờ bắt đầu"
                  type="time"
                  value={eventForm.startTime}
                  onChange={(v) => setEventForm({ ...eventForm, startTime: v })}
                />
                <TextInput
                  label="Giờ kết thúc"
                  type="time"
                  value={eventForm.endTime}
                  onChange={(v) => setEventForm({ ...eventForm, endTime: v })}
                />
              </div>

              <TextInput
                label="Tên địa điểm"
                value={eventForm.venueName}
                onChange={(v) => setEventForm({ ...eventForm, venueName: v })}
              />
              <TextInput
                label="Địa chỉ chi tiết (tùy chọn)"
                value={eventForm.venueAddress}
                onChange={(v) => setEventForm({ ...eventForm, venueAddress: v })}
              />

              <TextInput
                label="Link Google Maps"
                value={eventForm.mapsUrl}
                onChange={(v) => setEventForm({ ...eventForm, mapsUrl: v })}
              />
              <TextInput
                label="Từ khóa nhúng bản đồ Google Maps"
                value={eventForm.mapsEmbedQuery}
                onChange={(v) => setEventForm({ ...eventForm, mapsEmbedQuery: v })}
              />

              <TextInput
                label="Dress code (tùy chọn)"
                value={eventForm.dressCode}
                onChange={(v) => setEventForm({ ...eventForm, dressCode: v })}
              />
              <TextInput
                label="URL nhạc nền tùy chỉnh (tùy chọn, để trống để dùng nhạc có sẵn)"
                value={eventForm.customAudioUrl ?? ''}
                onChange={(v) => setEventForm({ ...eventForm, customAudioUrl: v })}
              />

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#6B5144]">
                  Mô tả / Ghi chú thêm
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
                <span>Bật nhạc Giáng sinh mặc định sau chạm đầu tiên</span>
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
                <span>Bật hiệu ứng tuyết rơi & hoạt ảnh mặc định</span>
              </label>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={savingEvent}
                className="inline-flex items-center gap-2 rounded-full bg-[#234D3C] px-7 py-3 text-sm font-semibold text-[#FAF6EF] hover:bg-[#31644F] disabled:opacity-60"
              >
                <Save className="h-4 w-4" />
                <span>{savingEvent ? 'Đang lưu…' : 'Lưu cấu hình sự kiện'}</span>
              </button>
            </div>
          </form>
        )}

        {/* AUDIT LOG TAB */}
        {activeTab === 'audit' && (
          <section className="card-paper rounded-3xl p-6">
            <h2 className="font-editorial text-xl font-semibold text-[#234D3C]">
              Nhật ký hoạt động (Không chứa thông tin bí mật)
            </h2>
            <div className="mt-4 divide-y divide-[#C7A66B]/20">
              {auditLogs.length === 0 ? (
                <p className="py-6 text-center text-sm text-[#6B5144]">Chưa có nhật ký nào.</p>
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
                Xác nhận đặt lại toàn bộ sự kiện
              </h3>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-[#6B5144]">
              Hành động này sẽ <strong>xóa toàn bộ kết quả ghép cặp hiện tại</strong>, hủy hiệu lực mọi mã bí mật đã phát, và đưa sự kiện về trạng thái <strong>Nháp (Draft)</strong>. Những người đã bốc trước đó sẽ phải bốc lại từ đầu.
            </p>
            <div className="mt-4">
              <label className="block text-xs font-semibold text-[#2B2420]">
                Nhập chữ <code className="font-mono text-[#9E3545]">RESET</code> để xác nhận:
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
                Hủy
              </button>
              <button
                type="button"
                disabled={resetConfirmText.trim().toUpperCase() !== 'RESET'}
                onClick={() => handleLifecycleAction('reset', resetConfirmText)}
                className="rounded-full bg-[#9E3545] px-5 py-2 text-xs font-semibold text-white disabled:opacity-40"
              >
                Xác nhận đặt lại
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
    draft: { text: 'Nháp (Chưa mở)', cls: 'bg-[#6B5144]/15 text-[#6B5144]' },
    open: { text: 'Đang mở bốc thăm', cls: 'bg-[#234D3C]/15 text-[#234D3C]' },
    closed: { text: 'Đã đóng bốc thăm', cls: 'bg-[#9E3545]/15 text-[#9E3545]' },
    archived: { text: 'Đã lưu trữ', cls: 'bg-[#2B2420]/15 text-[#2B2420]' },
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
