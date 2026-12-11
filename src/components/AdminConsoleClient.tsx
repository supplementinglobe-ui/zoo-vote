"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, MotionConfig } from "motion/react";
import { upload as uploadBlob } from "@vercel/blob/client";
import QRCode from "qrcode";
import {
  ArrowCounterClockwise,
  ArrowDown,
  ArrowSquareOut,
  ArrowsClockwise,
  ArrowUp,
  Camera,
  ChatCircleText,
  Check,
  Copy,
  Crown,
  DownloadSimple,
  Eye,
  EyeSlash,
  FilmStrip,
  Images,
  MagnifyingGlass,
  MonitorPlay,
  Plus,
  Printer,
  QrCode,
  Record,
  SignOut,
  SlidersHorizontal,
  Stop,
  Trash,
  Trophy,
  VideoCamera,
  Warning,
  X,
} from "@phosphor-icons/react";
import { compressPhoto } from "@/lib/image-compress";
import {
  displayName,
  formatNumber,
  type Contestant,
  type ResultsSnapshot,
  type StageMode,
  type Voter,
  type VoterRole,
  type VotingStatus,
} from "@/lib/types";
import { InGlobeLogo, RankBadge, rankAnimal, ZooBackdrop } from "@/components/Zoo";

type AdminTab = "booth" | "control" | "voters" | "results";
const EASE_OUT = [0.23, 1, 0.32, 1] as const;

export default function AdminConsoleClient() {
  const router = useRouter();
  const [tab, setTab] = useState<AdminTab>("booth");
  const [snapshot, setSnapshot] = useState<ResultsSnapshot | null>(null);
  const [contestants, setContestants] = useState<Contestant[]>([]);
  const [voters, setVoters] = useState<Voter[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const [titleDraft, setTitleDraft] = useState("");

  const [cFilter, setCFilter] = useState<"missing" | "done" | "all">("all");
  const [cSearch, setCSearch] = useState("");
  const [showAddForm, setShowAddForm] = useState(false);
  const [newNickname, setNewNickname] = useState("");
  const [newFullName, setNewFullName] = useState("");
  const [bulkText, setBulkText] = useState("");
  const [addMode, setAddMode] = useState<"single" | "bulk">("single");

  const [boothTarget, setBoothTarget] = useState<Contestant | null>(null);
  const [costumeInput, setCostumeInput] = useState("");
  const [pendingBlob, setPendingBlob] = useState<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [photoSaving, setPhotoSaving] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [videoBusy, setVideoBusy] = useState(false);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [recOpen, setRecOpen] = useState(false);
  const [recActive, setRecActive] = useState(false);
  const [recSeconds, setRecSeconds] = useState(0);
  const [recFacing, setRecFacing] = useState<"environment" | "user">("environment");
  const [rearCameras, setRearCameras] = useState<MediaDeviceInfo[]>([]);
  const [activeDeviceId, setActiveDeviceId] = useState<string | null>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
  const videoGalleryRef = useRef<HTMLInputElement>(null);
  const liveVideoRef = useRef<HTMLVideoElement>(null);
  const recStreamRef = useRef<MediaStream | null>(null);
  const recRecorderRef = useRef<MediaRecorder | null>(null);
  const recTimerRef = useRef<number | null>(null);
  const recDiscardRef = useRef(false);

  const [voterNames, setVoterNames] = useState("");
  const [voterRole, setVoterRole] = useState<VoterRole>("executive");
  const [voterWeight, setVoterWeight] = useState(3);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [qrTarget, setQrTarget] = useState<Voter | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2800);
  }, []);

  const loadAll = useCallback(async () => {
    try {
      const [resR, conR, votR] = await Promise.all([
        fetch("/api/admin/results", { cache: "no-store" }),
        fetch("/api/admin/contestants", { cache: "no-store" }),
        fetch("/api/admin/voters", { cache: "no-store" }),
      ]);
      if (resR.status === 401) {
        router.replace("/admin/login?next=/admin");
        return;
      }
      if (resR.ok) {
        const snap: ResultsSnapshot = await resR.json();
        setSnapshot(snap);
        setTitleDraft((prev) => prev || snap.settings.event_title);
      }
      if (conR.ok) {
        const d = await conR.json();
        setContestants(d.contestants ?? []);
      }
      if (votR.ok) {
        const d = await votR.json();
        setVoters(d.voters ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    void loadAll();
    const timer = window.setInterval(() => void loadAll(), 5000);
    return () => window.clearInterval(timer);
  }, [loadAll]);

  async function patchSettings(
    patch: Partial<{
      event_title: string;
      voting_status: VotingStatus;
      stage_mode: StageMode;
      stage_revealed_count: number;
    }>
  ) {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (res.ok) {
        const { settings } = await res.json();
        setSnapshot((prev) => (prev ? { ...prev, settings } : prev));
      }
    } finally {
      setBusy(false);
    }
  }

  const stopRecorderCleanup = useCallback(() => {
    recDiscardRef.current = true;
    if (recTimerRef.current) {
      window.clearInterval(recTimerRef.current);
      recTimerRef.current = null;
    }
    if (recRecorderRef.current && recRecorderRef.current.state !== "inactive") {
      try {
        recRecorderRef.current.stop();
      } catch {}
    }
    recRecorderRef.current = null;
    if (recStreamRef.current) {
      recStreamRef.current.getTracks().forEach((t) => t.stop());
      recStreamRef.current = null;
    }
    if (liveVideoRef.current) {
      liveVideoRef.current.srcObject = null;
    }
    setRecActive(false);
    setRecOpen(false);
    setRecSeconds(0);
  }, []);

  useEffect(() => () => stopRecorderCleanup(), [stopRecorderCleanup]);

  useEffect(() => {
    if (recOpen && liveVideoRef.current && recStreamRef.current) {
      liveVideoRef.current.srcObject = recStreamRef.current;
      void liveVideoRef.current.play().catch(() => {});
    }
  }, [recOpen, recFacing, activeDeviceId]);

  function openBooth(c: Contestant) {
    stopRecorderCleanup();
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setBoothTarget(c);
    setCostumeInput(c.costume_name ?? "");
    setPendingBlob(null);
    setPreviewUrl(null);
    setPhotoError(null);
    setVideoError(null);
  }

  function closeBooth() {
    stopRecorderCleanup();
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setBoothTarget(null);
    setPendingBlob(null);
    setPreviewUrl(null);
    setPhotoError(null);
    setVideoError(null);
  }

  async function saveUploadedVideo(file: File, target: Contestant) {
    setVideoBusy(true);
    setVideoError(null);
    try {
      const ext = file.type.includes("quicktime")
        ? "mov"
        : file.type.includes("webm")
          ? "webm"
          : "mp4";
      const pathname = `zoo-videos/c-${target.number}-${Date.now()}.${ext}`;
      const blob = await uploadBlob(pathname, file, {
        access: "public",
        handleUploadUrl: "/api/admin/blob-upload",
      });

      const res = await fetch(`/api/admin/contestants/${target.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ video_url: blob.url, video_path: blob.pathname }),
      });
      const data = await res.json();
      if (!res.ok) {
        setVideoError(data.error || "บันทึกคลิปไม่สำเร็จ");
        return;
      }
      setBoothTarget((cur) => (cur?.id === target.id ? data.contestant : cur));
      setContestants((prev) =>
        prev.map((item) => (item.id === target.id ? data.contestant : item))
      );
      const mb = (file.size / (1024 * 1024)).toFixed(1);
      notify(`อัปโหลดคลิปหมายเลข ${formatNumber(target.number)} (${mb} MB) แล้ว`);
      void loadAll();
    } catch (err) {
      setVideoError(err instanceof Error ? err.message : "อัปโหลดคลิปไม่สำเร็จ");
    } finally {
      setVideoBusy(false);
    }
  }

  function pickRecorderMime(): string {
    if (typeof MediaRecorder === "undefined") return "";
    const candidates = [
      "video/mp4;codecs=avc1.42E01E,mp4a.40.2",
      "video/mp4",
      "video/webm;codecs=vp8,opus",
      "video/webm",
    ];
    return candidates.find((t) => MediaRecorder.isTypeSupported(t)) ?? "";
  }

  function scoreRearCamera(label: string): number {
    const l = label.toLowerCase();
    let score = 0;
    if (/tele|periscope|zoom|macro|depth|tof|\bir\b|monochrome/.test(l)) score -= 100;
    if (/ultra\s*-?\s*wide|0\.[56]x/.test(l)) score -= 60;
    if (/\bcamera2?\s*0\b/.test(l)) score += 80;
    if (/\b(main|primary|wide|triple|dual|back camera)\b/.test(l)) score += 30;
    const idx = l.match(/camera2?\s*(\d+)/);
    if (idx) score -= Number(idx[1]) * 5;
    return score;
  }

  async function resetTrackZoom(stream: MediaStream) {
    const track = stream.getVideoTracks()[0];
    if (!track || typeof track.getCapabilities !== "function") return;
    try {
      const caps = track.getCapabilities() as { zoom?: { min: number; max: number } };
      if (caps.zoom && typeof caps.zoom.min === "number" && typeof caps.zoom.max === "number") {
        const target = Math.max(caps.zoom.min, Math.min(1, caps.zoom.max));
        await track.applyConstraints({
          advanced: [{ zoom: target } as unknown as MediaTrackConstraintSet],
        });
      }
    } catch {
      // Ignore devices that reject zoom constraints
    }
  }

  async function openInAppRecorder(
    facing: "environment" | "user" = recFacing,
    explicitDeviceId?: string
  ) {
    setVideoError(null);
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      setVideoError("เบราว์เซอร์นี้ไม่รองรับการอัดคลิปในเว็บ กรุณาใช้ปุ่มเลือกคลิปจากเครื่อง");
      return;
    }

    if (recStreamRef.current) {
      recStreamRef.current.getTracks().forEach((t) => t.stop());
      recStreamRef.current = null;
    }

    // Request native landscape sensor dimensions so Android Camera2 doesn't crop or pick telephoto
    const baseVideo = {
      width: { ideal: 1280 },
      height: { ideal: 720 },
      frameRate: { ideal: 24, max: 30 },
    };

    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: explicitDeviceId
            ? { ...baseVideo, deviceId: { exact: explicitDeviceId } }
            : { ...baseVideo, facingMode: { ideal: facing } },
          audio: true,
        });
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      }

      if (facing === "environment" && navigator.mediaDevices.enumerateDevices) {
        try {
          const allVideo = (await navigator.mediaDevices.enumerateDevices()).filter(
            (d) => d.kind === "videoinput"
          );
          const labeledRear = allVideo.filter(
            (d) =>
              /back|rear|environment/i.test(d.label) &&
              !/front|user|selfie|facetime/i.test(d.label)
          );
          const rearPool =
            labeledRear.length > 0
              ? labeledRear
              : allVideo.filter((d) => !/front|user|selfie|facetime/i.test(d.label));
          const sortedRear = [...rearPool].sort(
            (a, b) => scoreRearCamera(b.label) - scoreRearCamera(a.label)
          );
          setRearCameras(sortedRear);

          const currentId = stream.getVideoTracks()[0]?.getSettings().deviceId;
          const preferred = sortedRear[0];
          if (!explicitDeviceId && preferred?.deviceId && preferred.deviceId !== currentId) {
            // Stop initial stream first — Android Camera2 locks hardware to one stream at a time
            stream.getTracks().forEach((t) => t.stop());
            try {
              stream = await navigator.mediaDevices.getUserMedia({
                video: { ...baseVideo, deviceId: { exact: preferred.deviceId } },
                audio: true,
              });
            } catch {
              stream = await navigator.mediaDevices.getUserMedia({
                video: { ...baseVideo, facingMode: { ideal: facing } },
                audio: true,
              });
            }
          }
        } catch {
          // Ignore device enumeration errors
        }
      }

      await resetTrackZoom(stream);
      const finalId = stream.getVideoTracks()[0]?.getSettings().deviceId ?? null;
      recStreamRef.current = stream;
      setActiveDeviceId(finalId);
      setRecFacing(facing);
      setRecOpen(true);
      setRecSeconds(0);
      if (liveVideoRef.current) {
        liveVideoRef.current.srcObject = stream;
        void liveVideoRef.current.play().catch(() => {});
      }
    } catch {
      setVideoError("ไม่สามารถเปิดกล้อง/ไมค์ได้ กรุณาอนุญาตสิทธิ์กล้อง หรือใช้ปุ่มเลือกคลิปจากเครื่อง");
    }
  }

  function startInAppRecording() {
    const stream = recStreamRef.current;
    const target = boothTarget;
    if (!stream || !target) return;

    setVideoError(null);
    recDiscardRef.current = false;
    const mimeType = pickRecorderMime();
    const chunks: Blob[] = [];
    const options: MediaRecorderOptions = {
      videoBitsPerSecond: 900_000,
      audioBitsPerSecond: 64_000,
      ...(mimeType ? { mimeType } : {}),
    };

    let recorder: MediaRecorder;
    try {
      recorder = new MediaRecorder(stream, options);
    } catch {
      recorder = new MediaRecorder(stream);
    }
    recRecorderRef.current = recorder;

    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data);
    };

    recorder.onstop = () => {
      if (recTimerRef.current) {
        window.clearInterval(recTimerRef.current);
        recTimerRef.current = null;
      }
      setRecActive(false);
      if (recDiscardRef.current || chunks.length === 0) return;

      const finalMime = (recorder.mimeType || mimeType || "video/mp4").split(";")[0];
      const ext = finalMime.includes("webm") ? "webm" : "mp4";
      const file = new File(chunks, `clip.${ext}`, { type: finalMime });

      if (recStreamRef.current) {
        recStreamRef.current.getTracks().forEach((t) => t.stop());
        recStreamRef.current = null;
      }
      setRecOpen(false);
      setRecSeconds(0);
      void saveUploadedVideo(file, target);
    };

    recorder.start(250);
    setRecActive(true);
    setRecSeconds(0);
    const startedAt = Date.now();
    recTimerRef.current = window.setInterval(() => {
      const elapsed = Math.min(15, Math.floor((Date.now() - startedAt) / 1000));
      setRecSeconds(elapsed);
      if (Date.now() - startedAt >= 15000 && recorder.state === "recording") {
        recorder.stop();
      }
    }, 200);
  }

  function stopInAppRecording() {
    if (recRecorderRef.current && recRecorderRef.current.state === "recording") {
      recRecorderRef.current.stop();
    }
  }

  function readVideoDuration(file: File): Promise<number> {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const vid = document.createElement("video");
      vid.preload = "metadata";
      vid.onloadedmetadata = () => {
        const d = vid.duration;
        URL.revokeObjectURL(url);
        resolve(Number.isFinite(d) ? d : 0);
      };
      vid.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error("อ่านไฟล์วิดีโอไม่สำเร็จ กรุณาใช้ MP4/MOV/WebM"));
      };
      vid.src = url;
    });
  }

  async function handleVideoPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !boothTarget) return;
    setVideoError(null);

    if (file.size > 12 * 1024 * 1024) {
      setVideoError(
        `ไฟล์ใหญ่ ${(file.size / (1024 * 1024)).toFixed(1)} MB (เกิน 12 MB) — แนะนำใช้ปุ่ม "อัดคลิปในเว็บ" เพื่อบีบอัดอัตโนมัติเหลือ ~2 MB`
      );
      return;
    }

    try {
      const duration = await readVideoDuration(file);
      if (duration > 15.5) {
        setVideoError(
          `คลิปยาว ${Math.ceil(duration)} วินาที กรุณาถ่ายหรือตัดให้ไม่เกิน 15 วินาที`
        );
        return;
      }
      await saveUploadedVideo(file, boothTarget);
    } catch (err) {
      setVideoError(err instanceof Error ? err.message : "อ่านไฟล์วิดีโอไม่สำเร็จ");
    }
  }

  async function handleDeleteVideo() {
    if (!boothTarget?.video_url) return;
    if (!window.confirm(`ยืนยันลบคลิปแนะนำตัวของหมายเลข ${formatNumber(boothTarget.number)}?`)) {
      return;
    }
    setVideoBusy(true);
    setVideoError(null);
    try {
      const res = await fetch(`/api/admin/contestants/${boothTarget.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ video_url: null, video_path: null }),
      });
      const data = await res.json();
      if (res.ok) {
        setBoothTarget(data.contestant);
        setContestants((prev) =>
          prev.map((item) => (item.id === boothTarget.id ? data.contestant : item))
        );
        notify(`ลบคลิปหมายเลข ${formatNumber(boothTarget.number)} แล้ว`);
        void loadAll();
      }
    } finally {
      setVideoBusy(false);
    }
  }

  async function handleResetVotes() {
    const count = snapshot?.stats.voted_voters ?? 0;
    if (
      !window.confirm(
        `ยืนยันล้างผลโหวตทั้งหมด (${count} โหวต) และรีเซ็ตหน้าจอเวทีกลับ Standby?\n(รายชื่อ รูปถ่าย คลิป และบัตร QR ผู้มีสิทธิโหวตจะยังอยู่ครบ)`
      )
    ) {
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/admin/results", { method: "DELETE" });
      if (res.ok) {
        const updated: ResultsSnapshot = await res.json();
        setSnapshot(updated);
        notify("รีเซ็ตผลโหวตทั้งหมดเรียบร้อยแล้ว");
        void loadAll();
      } else {
        notify("รีเซ็ตผลโหวตไม่สำเร็จ");
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleFilePick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setPhotoError(null);
    try {
      const blob = await compressPhoto(file, 1200, 0.82);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPendingBlob(blob);
      setPreviewUrl(URL.createObjectURL(blob));
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : "อ่านไฟล์รูปไม่สำเร็จ");
    }
  }

  async function handleSavePhoto() {
    if (!boothTarget) return;
    setPhotoSaving(true);
    setPhotoError(null);
    try {
      const form = new FormData();
      form.append("costume_name", costumeInput.trim());
      if (pendingBlob) {
        form.append("photo", new File([pendingBlob], "photo.jpg", { type: "image/jpeg" }));
      }
      const res = await fetch(`/api/admin/contestants/${boothTarget.id}/photo`, {
        method: "POST",
        body: form,
      });
      const data = await res.json();
      if (!res.ok) {
        setPhotoError(data.error || "อัปโหลดไม่สำเร็จ");
        return;
      }
      setContestants((prev) =>
        prev.map((item) => (item.id === boothTarget.id ? data.contestant : item))
      );
      notify(`บันทึกข้อมูลหมายเลข ${formatNumber(boothTarget.number)} แล้ว`);
      closeBooth();
      void loadAll();
    } finally {
      setPhotoSaving(false);
    }
  }

  async function handleDeletePhoto() {
    if (!boothTarget || !boothTarget.photo_url) return;
    if (
      !window.confirm(
        `ยืนยันลบรูปของหมายเลข ${formatNumber(boothTarget.number)} ${displayName(boothTarget)}`
      )
    ) {
      return;
    }
    setPhotoSaving(true);
    try {
      const res = await fetch(`/api/admin/contestants/${boothTarget.id}/photo`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (res.ok) {
        setContestants((prev) =>
          prev.map((item) => (item.id === boothTarget.id ? data.contestant : item))
        );
        notify(`ลบรูปหมายเลข ${formatNumber(boothTarget.number)} แล้ว`);
        closeBooth();
        void loadAll();
      }
    } finally {
      setPhotoSaving(false);
    }
  }

  async function handleAddContestant(e: React.FormEvent) {
    e.preventDefault();
    if (!newFullName.trim()) return;
    setBusy(true);
    try {
      const res = await fetch("/api/admin/contestants", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nickname: newNickname.trim() || null,
          full_name: newFullName.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || "เพิ่มรายชื่อไม่สำเร็จ");
        return;
      }
      setNewNickname("");
      setNewFullName("");
      setShowAddForm(false);
      notify(`เพิ่มหมายเลข ${formatNumber(data.contestant.number)} แล้ว`);
      await loadAll();
    } finally {
      setBusy(false);
    }
  }

  async function handleBulkAdd() {
    const lines = bulkText
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (lines.length === 0) return;
    setBusy(true);
    try {
      const res = await fetch("/api/admin/contestants", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bulk: lines }),
      });
      const data = await res.json();
      if (res.ok) {
        setBulkText("");
        setShowAddForm(false);
        notify(`เพิ่มผู้เข้าประกวด ${data.contestants?.length ?? 0} ท่านแล้ว`);
        await loadAll();
      }
    } finally {
      setBusy(false);
    }
  }

  async function toggleContestantActive(c: Contestant) {
    const res = await fetch(`/api/admin/contestants/${c.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_active: !c.is_active }),
    });
    if (res.ok) {
      await loadAll();
      notify(
        c.is_active
          ? `ซ่อนหมายเลข ${formatNumber(c.number)} แล้ว`
          : `เปิดแสดงหมายเลข ${formatNumber(c.number)} แล้ว`
      );
    }
  }

  async function handleCreateVoters(e: React.FormEvent) {
    e.preventDefault();
    const lines = voterNames
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (lines.length === 0) return;
    setBusy(true);
    try {
      const res = await fetch("/api/admin/voters", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          labels: lines,
          role: voterRole,
          vote_weight: voterWeight,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setVoterNames("");
        notify(`สร้างรหัสโหวต ${data.voters?.length ?? 0} ชุดแล้ว`);
        await loadAll();
      } else {
        notify(data.error || "สร้างรหัสไม่สำเร็จ");
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleUpdateVoterWeight(v: Voter, nextWeight: number) {
    if (nextWeight < 1 || nextWeight > 20) return;
    const res = await fetch("/api/admin/voters", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: v.id, vote_weight: nextWeight }),
    });
    if (res.ok) {
      await loadAll();
      notify(`ปรับน้ำหนัก ${v.label} เป็น ${nextWeight} คะแนน`);
    }
  }

  async function handleDeleteVoter(v: Voter) {
    if (
      !window.confirm(
        `ลบผู้มีสิทธิโหวต "${v.label}" (${v.code})${v.has_voted ? " คะแนนที่ลงไว้จะถูกลบด้วย" : ""}`
      )
    ) {
      return;
    }
    const res = await fetch(`/api/admin/voters?id=${v.id}`, { method: "DELETE" });
    if (res.ok) {
      await loadAll();
      notify(`ลบ ${v.label} แล้ว`);
    }
  }

  async function handleTieSwap(indexA: number, indexB: number) {
    if (!snapshot) return;
    const list = snapshot.rankings;
    const a = list[indexA];
    const b = list[indexB];
    if (!a || !b || a.total_score !== b.total_score) return;

    const sameScore = list.filter((item) => item.total_score === a.total_score);
    const orderedIds = sameScore.map((item) => item.id);
    const posA = orderedIds.indexOf(a.id);
    const posB = orderedIds.indexOf(b.id);
    if (posA < 0 || posB < 0) return;
    [orderedIds[posA], orderedIds[posB]] = [orderedIds[posB], orderedIds[posA]];

    setBusy(true);
    try {
      const res = await fetch("/api/admin/results", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderedIds }),
      });
      if (res.ok) {
        const updated: ResultsSnapshot = await res.json();
        setSnapshot(updated);
        notify("อัปเดตลำดับผู้ที่คะแนนเท่ากันแล้ว");
      }
    } finally {
      setBusy(false);
    }
  }

  function copyVoterLink(code: string) {
    const url = `${window.location.origin}/?code=${encodeURIComponent(code)}`;
    void navigator.clipboard.writeText(url);
    setCopiedCode(code);
    notify(`คัดลอกลิงก์โหวต (${code}) แล้ว`);
    window.setTimeout(() => setCopiedCode(null), 1800);
  }

  function copyVoterLineMessage(v: Voter) {
    const url = `${window.location.origin}/?code=${encodeURIComponent(v.code)}`;
    const roleLabel = v.role === "executive" ? "ผู้บริหาร" : "ผู้มีสิทธิโหวต";
    const title = snapshot?.settings.event_title || "Zoo Costume Award";
    const msg = `บัตรโหวต ${title}\nสำหรับ: ${v.label} (${roleLabel} · ${v.vote_weight} คะแนน)\nรหัสโหวต: ${v.code}\nกดลิงก์เพื่อเข้าโหวตทันที: ${url}`;
    void navigator.clipboard.writeText(msg);
    setCopiedCode(`line-${v.code}`);
    notify(`คัดลอกข้อความส่ง LINE ของ ${v.label} แล้ว`);
    window.setTimeout(() => setCopiedCode(null), 1800);
  }

  async function openVoterQr(v: Voter) {
    setQrTarget(v);
    setQrDataUrl(null);
    const url = `${window.location.origin}/?code=${encodeURIComponent(v.code)}`;
    const dataUrl = await QRCode.toDataURL(url, {
      width: 320,
      margin: 2,
      color: { dark: "#01428D", light: "#FFFFFF" },
    });
    setQrDataUrl(dataUrl);
  }

  useEffect(() => {
    if (!qrTarget) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setQrTarget(null);
    };
    window.addEventListener("keydown", onEsc);
    return () => window.removeEventListener("keydown", onEsc);
  }, [qrTarget]);

  function exportVotersCsv() {
    const origin = window.location.origin;
    const header = [
      "ชื่อผู้มีสิทธิโหวต",
      "กลุ่ม",
      "น้ำหนักคะแนน",
      "รหัสโหวต",
      "ลิงก์โหวตส่วนตัว",
      "สถานะ",
    ];
    const rows = voters.map((v) => [
      v.label,
      v.role === "executive" ? "ผู้บริหาร" : "ผู้มีสิทธิโหวต",
      String(v.vote_weight),
      v.code,
      `${origin}/?code=${v.code}`,
      v.has_voted ? "โหวตแล้ว" : "ยังไม่โหวต",
    ]);
    const csv =
      "\uFEFF" +
      [header, ...rows]
        .map((r) => r.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(","))
        .join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "zoo-voters-links.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleLogout() {
    await fetch("/api/auth/login", { method: "DELETE" });
    router.replace("/admin/login");
  }

  const activeContestants = useMemo(() => contestants.filter((c) => c.is_active), [contestants]);
  const photoDoneCount = useMemo(
    () => activeContestants.filter((c) => Boolean(c.photo_url)).length,
    [activeContestants]
  );
  const photoPct = activeContestants.length
    ? Math.round((photoDoneCount / activeContestants.length) * 100)
    : 0;

  const filteredContestants = useMemo(() => {
    const q = cSearch.trim().toLowerCase().replace(/^#/, "");
    return contestants.filter((c) => {
      if (cFilter === "missing" && (!c.is_active || c.photo_url)) return false;
      if (cFilter === "done" && !c.photo_url) return false;
      if (!q) return true;
      return (
        String(c.number) === q ||
        String(c.number).padStart(2, "0").includes(q) ||
        (c.nickname && c.nickname.toLowerCase().includes(q)) ||
        c.full_name.toLowerCase().includes(q) ||
        (c.costume_name && c.costume_name.toLowerCase().includes(q))
      );
    });
  }, [contestants, cFilter, cSearch]);

  const settings = snapshot?.settings;
  const top10 = snapshot?.top10 ?? [];
  const poolSize = top10.length;
  const revealedCount = settings?.stage_revealed_count ?? 0;
  const nextRevealIndex = poolSize - revealedCount - 1;
  const nextRevealWinner =
    nextRevealIndex >= 0 && nextRevealIndex < poolSize ? top10[nextRevealIndex] : null;
  const currentRevealIndex = poolSize - revealedCount;
  const currentRevealWinner =
    revealedCount > 0 && currentRevealIndex >= 0 && currentRevealIndex < poolSize
      ? top10[currentRevealIndex]
      : null;

  return (
    <MotionConfig reducedMotion="user">
      <div className="grain-surface min-h-[100dvh] relative overflow-x-clip bg-[#EEF7FF] text-[#0B2A52] pb-20">
        <ZooBackdrop subtle />
        {/* Single-line Sticky Navigation */}
        <nav className="sticky top-0 z-30 bg-white/92 sm:bg-white/88 backdrop-blur-md border-b border-[#C2E0FA]">
          <div className="max-w-[1360px] mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-3">
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <Link href="/" className="shrink-0" aria-label="กลับหน้าคลังภาพ IN GLOBE">
                <InGlobeLogo variant="blue" className="h-6 sm:h-9 w-auto" />
              </Link>
              <div className="hidden sm:block min-w-0 border-l border-[#D6E4F2] pl-3">
                <span className="font-display text-sm sm:text-base font-bold tracking-[-0.01em] block truncate leading-tight">
                  ศูนย์จัดการงานปีใหม่
                </span>
                <span className="hidden md:block text-[11px] text-[#384863] truncate">
                  บริษัท อิน โกลบ แลบบอราทอรี จำกัด
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <a
                href="/stage"
                target="_blank"
                rel="noreferrer"
                className="pressable btn-zebra inline-flex items-center gap-1 sm:gap-1.5 h-9 sm:h-10 px-2.5 sm:px-3.5 rounded-full font-display text-xs sm:text-sm font-semibold whitespace-nowrap"
              >
                <MonitorPlay size={15} />
                <span>จอเวที</span>
                <ArrowSquareOut size={13} className="hidden sm:inline" />
              </a>
              <button
                type="button"
                onClick={() => void loadAll()}
                aria-label="รีเฟรชข้อมูล"
                className="pressable btn-giraffe w-10 h-10 inline-flex items-center justify-center rounded-full border border-[#D6E4F2] text-[#384863] hover:text-[#0B2A52] cursor-pointer"
              >
                <ArrowsClockwise size={17} />
              </button>
              <button
                type="button"
                onClick={handleLogout}
                aria-label="ออกจากระบบ"
                className="pressable btn-giraffe w-10 h-10 inline-flex items-center justify-center rounded-full border border-[#D6E4F2] text-[#384863] hover:text-[#B42318] cursor-pointer"
              >
                <SignOut size={17} />
              </button>
            </div>
          </div>

          {/* Animated Sliding Tab Bar */}
          <div className="max-w-[1360px] mx-auto px-3 sm:px-6 flex gap-1 overflow-x-auto no-scrollbar border-t border-[#D6E4F2]/70">
            {(
              [
                ["booth", `ถ่ายรูป & รายชื่อ (${photoDoneCount}/${activeContestants.length})`, Camera],
                ["control", "ควบคุมงาน & รีโมตเวที", SlidersHorizontal],
                ["voters", `ผู้มีสิทธิโหวต (${voters.length})`, Crown],
                ["results", "ผลคะแนน Top 10", Trophy],
              ] as const
            ).map(([key, label, Icon]) => {
              const active = tab === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTab(key)}
                  className={`relative flex items-center gap-1.5 px-3.5 py-3 text-xs sm:text-sm font-display font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    active ? "text-[#01428D]" : "text-[#384863] hover:text-[#0B2A52]"
                  }`}
                >
                  <Icon size={16} weight={active ? "fill" : "regular"} />
                  <span>{label}</span>
                  {active && (
                    <motion.span
                      layoutId="admin-tab-indicator"
                      transition={{ type: "spring", duration: 0.34, bounce: 0.14 }}
                      className="absolute bottom-0 inset-x-3 h-[2px] bg-[#01428D] rounded-full"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </nav>

        <main className="relative z-10 max-w-[1360px] mx-auto px-3 sm:px-6 pt-5 sm:pt-6 space-y-6">
          {loading || !snapshot || !settings ? (
            <div className="space-y-4">
              <div className="h-20 rounded-xl bg-[#E3EAF2] animate-pulse" />
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="h-20 rounded-xl bg-[#E3EAF2] animate-pulse" />
                ))}
              </div>
            </div>
          ) : (
            <AnimatePresence mode="wait">
              {/* TAB 1: UNIFIED PHOTO BOOTH & CONTESTANT ROSTER */}
              {tab === "booth" && (
                <motion.section
                  key="tab-booth"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.18, ease: EASE_OUT }}
                  className="space-y-5"
                >
                  <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-[#D6E4F2]">
                    <div className="space-y-2 max-w-md w-full">
                      <div className="flex items-baseline justify-between">
                        <h1 className="font-display text-xl sm:text-2xl font-semibold tracking-[-0.02em]">
                          ถ่ายรูปและจัดการผู้เข้าประกวด
                        </h1>
                        <span className="font-mono text-sm font-bold text-[#01428D] tabular-nums">
                          {photoPct}%
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-[#D6E4F2] overflow-hidden">
                        <motion.div
                          className="h-full bg-[#01428D]"
                          initial={false}
                          animate={{ width: `${photoPct}%` }}
                          transition={{ type: "spring", duration: 0.5, bounce: 0.08 }}
                        />
                      </div>
                      <p className="text-xs text-[#384863] tabular-nums">
                        ถ่ายรูปแล้ว {photoDoneCount} จาก {activeContestants.length} ท่าน — แตะที่ชื่อเพื่อถ่ายหรือเปลี่ยนรูปได้ทันที
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => setShowAddForm((v) => !v)}
                      className="pressable btn-giraffe inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#D6E4F2] text-sm font-display font-medium hover:border-[#0B2A52]/40 cursor-pointer self-start md:self-auto"
                    >
                      <Plus size={16} />
                      <span>{showAddForm ? "ปิดฟอร์มเพิ่มรายชื่อ" : "เพิ่มผู้เข้าประกวด"}</span>
                    </button>
                  </div>

                  {/* Animated Collapsible Add Contestant Panel */}
                  <AnimatePresence>
                    {showAddForm && (
                      <motion.div
                        initial={{ opacity: 0, y: -8, scale: 0.99 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -6, scale: 0.99 }}
                        transition={{ duration: 0.2, ease: EASE_OUT }}
                        className="rounded-xl bg-white/94 backdrop-blur-xs border border-[#D6E4F2] p-5 space-y-4"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <h2 className="font-display text-sm font-semibold">
                            เพิ่มผู้เข้าประกวด (รันหมายเลขต่อท้ายอัตโนมัติ)
                          </h2>
                          <div className="inline-flex p-0.5 rounded-lg bg-[#F4F9FF] border border-[#D6E4F2] text-xs">
                            <button
                              type="button"
                              onClick={() => setAddMode("single")}
                              className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                                addMode === "single"
                                  ? "bg-white text-[#0B2A52] shadow-xs"
                                  : "text-[#384863]"
                              }`}
                            >
                              เพิ่มทีละท่าน
                            </button>
                            <button
                              type="button"
                              onClick={() => setAddMode("bulk")}
                              className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                                addMode === "bulk"
                                  ? "bg-white text-[#0B2A52] shadow-xs"
                                  : "text-[#384863]"
                              }`}
                            >
                              วางทีละหลายชื่อ
                            </button>
                          </div>
                        </div>

                        {addMode === "single" ? (
                          <form
                            onSubmit={handleAddContestant}
                            className="grid sm:grid-cols-3 gap-3 items-end"
                          >
                            <div className="space-y-1.5">
                              <label
                                htmlFor="add-nick"
                                className="block text-xs font-medium text-[#0B2A52]"
                              >
                                ชื่อเล่น (ไม่บังคับ)
                              </label>
                              <input
                                id="add-nick"
                                type="text"
                                value={newNickname}
                                onChange={(e) => setNewNickname(e.target.value)}
                                placeholder="เช่น นนท์"
                                className="w-full px-3 py-2 rounded-lg bg-[#F4F9FF] border border-[#D6E4F2] text-base sm:text-sm focus:outline-none focus:bg-white focus:border-[#01428D]"
                              />
                            </div>
                            <div className="space-y-1.5">
                              <label
                                htmlFor="add-full"
                                className="block text-xs font-medium text-[#0B2A52]"
                              >
                                ชื่อ-นามสกุล
                              </label>
                              <input
                                id="add-full"
                                type="text"
                                required
                                value={newFullName}
                                onChange={(e) => setNewFullName(e.target.value)}
                                placeholder="กรอกชื่อ-นามสกุล"
                                className="w-full px-3 py-2 rounded-lg bg-[#F4F9FF] border border-[#D6E4F2] text-base sm:text-sm focus:outline-none focus:bg-white focus:border-[#01428D]"
                              />
                            </div>
                            <button
                              type="submit"
                              disabled={busy}
                              className="pressable btn-zebra py-2 px-5 rounded-full font-display text-sm font-semibold cursor-pointer"
                            >
                              บันทึกรายชื่อ
                            </button>
                          </form>
                        ) : (
                          <div className="space-y-3">
                            <div className="space-y-1.5">
                              <label
                                htmlFor="bulk-names"
                                className="block text-xs font-medium text-[#0B2A52]"
                              >
                                รายชื่อ (1 บรรทัดต่อ 1 ท่าน รูปแบบ ชื่อเล่น, ชื่อ-นามสกุล)
                              </label>
                              <textarea
                                id="bulk-names"
                                rows={4}
                                value={bulkText}
                                onChange={(e) => setBulkText(e.target.value)}
                                placeholder={
                                  "กวาง, กัญญ์ไอริณ ภัทรฐิตินนท์\nภูมิ, ศรัณย์กร อมรรัตนศิริกุล"
                                }
                                className="w-full p-3 rounded-lg bg-[#F4F9FF] border border-[#D6E4F2] text-base sm:text-sm focus:outline-none focus:bg-white focus:border-[#01428D]"
                              />
                            </div>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={handleBulkAdd}
                              className="pressable btn-zebra px-5 py-2 rounded-full font-display text-sm font-semibold cursor-pointer"
                            >
                              นำเข้ารายชื่อ
                            </button>
                          </div>
                        )}
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Search + Animated Sliding Filter Pills */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="relative flex-1 sm:max-w-sm">
                      <label htmlFor="booth-search" className="sr-only">
                        ค้นหาหมายเลขหรือชื่อเล่น
                      </label>
                      <MagnifyingGlass
                        size={16}
                        className="text-[#384863] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      />
                      <input
                        id="booth-search"
                        type="text"
                        value={cSearch}
                        onChange={(e) => setCSearch(e.target.value)}
                        placeholder="พิมพ์หมายเลข 01–64 หรือชื่อเล่น"
                        className="w-full pl-9 pr-8 py-2.5 rounded-lg bg-white border border-[#D6E4F2] text-base sm:text-sm focus:outline-none focus:border-[#01428D] focus:ring-2 focus:ring-[#01428D]/15"
                      />
                      {cSearch && (
                        <button
                          type="button"
                          onClick={() => setCSearch("")}
                          aria-label="ล้างคำค้นหา"
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#384863] cursor-pointer"
                        >
                          <X size={15} />
                        </button>
                      )}
                    </div>

                    <div className="inline-flex max-w-full overflow-x-auto no-scrollbar p-1 rounded-lg bg-[#E7E7E7] gap-1 self-start sm:self-auto">
                      {(
                        [
                          ["missing", `ยังไม่ถ่าย (${activeContestants.length - photoDoneCount})`],
                          ["done", `ถ่ายแล้ว (${photoDoneCount})`],
                          ["all", `ทั้งหมด (${contestants.length})`],
                        ] as const
                      ).map(([key, label]) => {
                        const active = cFilter === key;
                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() => setCFilter(key)}
                            className={`relative px-3 py-1.5 rounded-md font-display text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                              active ? "text-[#0B2A52]" : "text-[#384863] hover:text-[#0B2A52]"
                            }`}
                          >
                            {active && (
                              <motion.span
                                layoutId="booth-filter-pill"
                                transition={{ type: "spring", duration: 0.3, bounce: 0.1 }}
                                className="absolute inset-0 rounded-md bg-white shadow-xs"
                              />
                            )}
                            <span className="relative z-10">{label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Contestant Compact Grid */}
                  {filteredContestants.length === 0 ? (
                    <div className="py-14 text-center rounded-xl border border-dashed border-[#B8C8DA] bg-white/60 text-sm text-[#384863]">
                      ไม่พบรายชื่อในหมวดนี้
                    </div>
                  ) : (
                    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {filteredContestants.map((c) => (
                        <div
                          key={c.id}
                          className={`rounded-xl bg-white/94 backdrop-blur-xs border border-[#D6E4F2] p-3 flex items-center gap-3 transition-[border-color,opacity] duration-150 ${
                            c.is_active ? "hover:border-[#01428D]/40" : "opacity-50"
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => openBooth(c)}
                            className="relative w-14 h-[72px] rounded-lg overflow-hidden bg-[#EDF2F7] border border-[#D6E4F2] shrink-0 flex items-center justify-center text-[#384863] cursor-pointer"
                            title="เปิดกล้องหรืออัปโหลดรูป"
                          >
                            {c.photo_url ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={c.photo_url}
                                alt={displayName(c)}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <Camera size={20} />
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => openBooth(c)}
                            className="flex-1 min-w-0 text-left cursor-pointer"
                          >
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono text-xs font-bold text-[#01428D] tabular-nums">
                                {formatNumber(c.number)}
                              </span>
                              <span className="font-display text-sm font-semibold text-[#0B2A52] truncate">
                                {displayName(c)}
                              </span>
                            </div>
                            {c.nickname && (
                              <p className="text-xs text-[#384863] truncate mt-0.5">
                                {c.full_name}
                              </p>
                            )}
                            <div className="flex items-center gap-1.5 mt-1 min-w-0">
                              <p className="text-xs truncate">
                                {c.costume_name ? (
                                  <span className="text-[#01428D] font-medium">{c.costume_name}</span>
                                ) : c.photo_url ? (
                                  <span className="text-[#384863]">ถ่ายรูปแล้ว</span>
                                ) : (
                                  <span className="text-[#384863]/70">รอถ่ายรูป</span>
                                )}
                              </p>
                              {c.video_url && (
                                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-[#E3F1FF] text-[#01428D] text-[10px] font-semibold shrink-0">
                                  <VideoCamera size={10} weight="fill" />
                                  คลิป
                                </span>
                              )}
                            </div>
                          </button>

                          <div className="flex flex-col items-end gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => openBooth(c)}
                              className={`pressable px-3 py-1.5 rounded-full font-display text-xs font-semibold cursor-pointer ${
                                c.photo_url
                                  ? "btn-giraffe border border-[#A0D7FF]"
                                  : "btn-leopard"
                              }`}
                            >
                              {c.photo_url ? "เปลี่ยนรูป" : "ถ่ายรูป"}
                            </button>
                            <button
                              type="button"
                              onClick={() => void toggleContestantActive(c)}
                              title={c.is_active ? "ซ่อนจากหน้าโหวต" : "เปิดแสดงในหน้าโหวต"}
                              className="p-1 rounded-md text-[#384863] hover:text-[#0B2A52] cursor-pointer"
                            >
                              {c.is_active ? <Eye size={15} /> : <EyeSlash size={15} />}
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </motion.section>
              )}

              {/* TAB 2: CONTROL & STAGE REMOTE */}
              {tab === "control" && (
                <motion.section
                  key="tab-control"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.18, ease: EASE_OUT }}
                  className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start"
                >
                  <div className="min-w-0 lg:col-span-6 space-y-5">
                    <div className="grid grid-cols-2 divide-x divide-[#D6E4F2] rounded-xl bg-white/94 backdrop-blur-xs border border-[#D6E4F2]">
                      <div className="p-3.5 sm:p-5 min-w-0">
                        <p className="text-xs text-[#384863] truncate">ผู้มีสิทธิลงคะแนนแล้ว</p>
                        <p className="font-mono text-2xl sm:text-3xl font-bold text-[#0B2A52] tabular-nums mt-1">
                          {snapshot.stats.voted_voters}
                          <span className="text-sm sm:text-base font-normal text-[#384863]">
                            {" "}
                            / {snapshot.stats.total_voters}
                          </span>
                        </p>
                      </div>
                      <div className="p-3.5 sm:p-5 min-w-0">
                        <p className="text-xs text-[#384863] truncate">ผู้เข้าประกวดที่มีรูป</p>
                        <p className="font-mono text-2xl sm:text-3xl font-bold text-[#01428D] tabular-nums mt-1">
                          {snapshot.stats.photographed_contestants}
                          <span className="text-sm sm:text-base font-normal text-[#384863]">
                            {" "}
                            / {snapshot.stats.total_contestants}
                          </span>
                        </p>
                      </div>
                    </div>

                    <div className="rounded-xl bg-white/94 backdrop-blur-xs border border-[#D6E4F2] p-4 sm:p-5 space-y-5">
                      <div className="space-y-2">
                        <p className="text-xs font-medium text-[#0B2A52]">สถานะการโหวต</p>
                        <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#F4F9FF] border border-[#D6E4F2]">
                          {(
                            [
                              ["preparing", "เตรียมงาน", "bg-[#0B2A52]"],
                              ["open", "เปิดโหวต", "bg-[#01428D]"],
                              ["closed", "ปิดโหวต", "bg-[#B42318]"],
                            ] as const
                          ).map(([status, label, pillColor]) => {
                            const isCur = settings.voting_status === status;
                            return (
                              <button
                                key={status}
                                type="button"
                                disabled={busy}
                                onClick={() => {
                                  void patchSettings({ voting_status: status });
                                  notify(`เปลี่ยนสถานะเป็น "${label}" แล้ว`);
                                }}
                                className={`relative py-2.5 px-1.5 sm:px-3 rounded-md font-display text-xs sm:text-sm font-semibold cursor-pointer transition-colors ${
                                  isCur ? "text-white" : "text-[#384863] hover:text-[#0B2A52]"
                                }`}
                              >
                                {isCur && (
                                  <motion.span
                                    layoutId="voting-status-pill"
                                    transition={{ type: "spring", duration: 0.34, bounce: 0.14 }}
                                    className={`absolute inset-0 rounded-md ${pillColor}`}
                                  />
                                )}
                                <span className="relative z-10">{label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="pt-4 border-t border-[#D6E4F2] space-y-2">
                        <label
                          htmlFor="event-title"
                          className="block text-xs font-medium text-[#0B2A52]"
                        >
                          ชื่อหัวข้อกิจกรรม
                        </label>
                        <div className="flex gap-2 min-w-0">
                          <input
                            id="event-title"
                            type="text"
                            value={titleDraft}
                            onChange={(e) => setTitleDraft(e.target.value)}
                            className="flex-1 min-w-0 w-full px-3 py-2.5 rounded-lg bg-[#F4F9FF] border border-[#D6E4F2] text-base sm:text-sm focus:outline-none focus:bg-white focus:border-[#01428D]"
                          />
                          <button
                            type="button"
                            disabled={busy || !titleDraft.trim()}
                            onClick={() => {
                              void patchSettings({ event_title: titleDraft.trim() });
                              notify("บันทึกชื่อกิจกรรมแล้ว");
                            }}
                            className="pressable btn-zebra shrink-0 px-4 sm:px-5 py-2.5 rounded-full font-display text-sm font-semibold cursor-pointer"
                          >
                            บันทึก
                          </button>
                        </div>
                      </div>

                      <div className="pt-4 border-t border-[#D6E4F2] flex flex-wrap items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#B42318]">
                            ล้างผลโหวตหลังทดลองใช้
                          </p>
                          <p className="text-[11px] text-[#384863]">
                            ลบเฉพาะคะแนนโหวตและรีเซ็ตจอเวที (รูป คลิป และบัตร QR ยังอยู่ครบ)
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleResetVotes()}
                          className="pressable inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-[#B42318]/40 bg-[#B42318]/5 text-[#B42318] hover:bg-[#B42318] hover:text-white font-display text-xs font-semibold disabled:opacity-40 cursor-pointer shrink-0"
                        >
                          <ArrowCounterClockwise size={14} />
                          รีเซ็ตผลโหวตทั้งหมด
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Stage Remote Control with Sliding Pill */}
                  <div className="min-w-0 lg:col-span-6 rounded-xl bg-white/94 backdrop-blur-xs border border-[#D6E4F2] p-4 sm:p-5 space-y-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h2 className="font-display text-base font-semibold text-[#0B2A52]">
                          รีโมตควบคุมจอเวที (/stage)
                        </h2>
                        <p className="text-xs text-[#384863] mt-0.5">
                          กดจากมือถือนี้ จอโปรเจกเตอร์จะซิงก์ตามอัตโนมัติทุก 1.5 วินาที
                        </p>
                      </div>
                      <a
                        href="/stage"
                        target="_blank"
                        rel="noreferrer"
                        className="pressable inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#D6E4F2] text-xs font-medium text-[#0B2A52] hover:bg-[#F4F9FF] shrink-0"
                      >
                        เปิดจอ
                        <ArrowSquareOut size={13} />
                      </a>
                    </div>

                    <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#F4F9FF] border border-[#D6E4F2]">
                      {(
                        [
                          ["standby", "Standby QR"],
                          ["reveal", "เปิดลุ้น 10→1"],
                          ["summary", "สรุป Top 10"],
                        ] as const
                      ).map(([mode, label]) => {
                        const active = settings.stage_mode === mode;
                        return (
                          <button
                            key={mode}
                            type="button"
                            disabled={busy}
                            onClick={() => void patchSettings({ stage_mode: mode })}
                            className={`relative py-2 px-1.5 sm:px-2 rounded-md font-display text-[11px] sm:text-sm font-semibold cursor-pointer transition-colors ${
                              active ? "text-white" : "text-[#384863] hover:text-[#0B2A52]"
                            }`}
                          >
                            {active && (
                              <motion.span
                                layoutId="stage-mode-pill"
                                transition={{ type: "spring", duration: 0.34, bounce: 0.14 }}
                                className="absolute inset-0 rounded-md bg-[#0B2A52]"
                              />
                            )}
                            <span className="relative z-10">{label}</span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="rounded-lg bg-[#E3F1FF] border border-[#A0D7FF] p-3.5 sm:p-4 space-y-1">
                      <div className="flex items-center justify-between text-xs text-[#01428D] font-medium">
                        <span>สถานะบนจอเวทีตอนนี้</span>
                        <span className="font-mono tabular-nums">
                          {revealedCount} / {poolSize}
                        </span>
                      </div>
                      {settings.stage_mode === "standby" ? (
                        <p className="text-sm text-[#0B2A52]">
                          แสดง QR กลาง และยอดผู้ลงคะแนน ({snapshot.stats.voted_voters}/
                          {snapshot.stats.total_voters} ท่าน) โดยไม่แสดงคะแนน
                        </p>
                      ) : settings.stage_mode === "summary" ? (
                        <p className="text-sm text-[#0B2A52]">
                          แสดงกระดานสรุปผู้ชนะ Top {poolSize} ครบทุกท่าน
                        </p>
                      ) : currentRevealWinner ? (
                        <div className="flex items-center gap-3 pt-1 min-w-0">
                          <RankBadge rank={currentRevealWinner.rank} className="w-11 h-11 text-xl" />
                          <div className="min-w-0 flex-1">
                            <p className="font-display text-sm sm:text-base font-semibold text-[#0B2A52] break-words">
                              อันดับที่ {currentRevealWinner.rank} — หมายเลข{" "}
                              <span className="font-mono">
                                {formatNumber(currentRevealWinner.number)}
                              </span>{" "}
                              {displayName(currentRevealWinner)}
                            </p>
                            <p className="text-xs text-[#01428D] tabular-nums">
                              {currentRevealWinner.total_score} คะแนน ({currentRevealWinner.vote_count}{" "}
                              โหวต)
                            </p>
                          </div>
                        </div>
                      ) : (
                        <p className="text-sm text-[#0B2A52]">
                          หน้าม่านพร้อมเริ่มประกาศผลจากอันดับที่ {poolSize}
                        </p>
                      )}
                    </div>

                    <div className="space-y-2.5">
                      <button
                        type="button"
                        disabled={busy || poolSize === 0 || revealedCount >= poolSize}
                        onClick={() =>
                          void patchSettings({
                            stage_mode: "reveal",
                            stage_revealed_count: Math.min(poolSize, revealedCount + 1),
                          })
                        }
                        className="pressable btn-leopard w-full py-3.5 px-4 sm:px-5 rounded-full font-display text-sm sm:text-base font-semibold disabled:opacity-40 cursor-pointer break-words"
                      >
                        {revealedCount >= poolSize && poolSize > 0
                          ? "เปิดครบทุกอันดับแล้ว"
                          : nextRevealWinner
                            ? `เปิดอันดับที่ ${nextRevealWinner.rank} — ${formatNumber(nextRevealWinner.number)} ${displayName(nextRevealWinner)}`
                            : "ยังไม่มีผู้เข้าประกวดที่มีรูป"}
                      </button>

                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          disabled={busy || revealedCount <= 0}
                          onClick={() =>
                            void patchSettings({
                              stage_mode: "reveal",
                              stage_revealed_count: Math.max(0, revealedCount - 1),
                            })
                          }
                          className="pressable btn-giraffe py-2.5 px-2.5 rounded-full border border-[#D6E4F2] text-xs sm:text-sm font-medium disabled:opacity-35 cursor-pointer"
                        >
                          ย้อนกลับ 1 อันดับ
                        </button>
                        <button
                          type="button"
                          disabled={busy || revealedCount === 0}
                          onClick={() =>
                            void patchSettings({
                              stage_mode: "reveal",
                              stage_revealed_count: 0,
                            })
                          }
                          className="pressable btn-giraffe py-2.5 px-2.5 rounded-full border border-[#D6E4F2] text-xs sm:text-sm font-medium disabled:opacity-35 inline-flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <ArrowCounterClockwise size={15} />
                          ปิดม่านเริ่มใหม่
                        </button>
                      </div>
                    </div>
                  </div>
                </motion.section>
              )}

              {/* TAB 3: VOTERS & QR */}
              {tab === "voters" && (
                <motion.section
                  key="tab-voters"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.18, ease: EASE_OUT }}
                  className="space-y-5"
                >
                  <form
                    onSubmit={handleCreateVoters}
                    className="rounded-xl bg-white/94 backdrop-blur-xs border border-[#D6E4F2] p-5 space-y-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h2 className="font-display text-lg font-semibold text-[#0B2A52]">
                          ผู้มีสิทธิโหวต (ผู้บริหารและผู้ได้รับเลือก)
                        </h2>
                        <p className="text-xs text-[#384863] mt-0.5">
                          ทุกคนเลือกผู้เข้าประกวดได้ 1 ท่าน เปลี่ยนใจได้ก่อนปิดโหวต และกำหนดน้ำหนักคะแนนแยกตามกลุ่มได้
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <a
                          href="/admin/voters/print"
                          target="_blank"
                          rel="noreferrer"
                          className="pressable btn-zebra inline-flex items-center gap-1.5 px-4 py-2 rounded-full font-display text-xs font-semibold"
                        >
                          <Printer size={15} />
                          พิมพ์บัตร QR (A4)
                        </a>
                        <button
                          type="button"
                          disabled={voters.length === 0}
                          onClick={exportVotersCsv}
                          className="pressable btn-giraffe inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#D6E4F2] text-xs font-medium disabled:opacity-40 cursor-pointer"
                        >
                          <DownloadSimple size={15} />
                          Export CSV
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                      <div className="min-w-0 md:col-span-8 space-y-1.5">
                        <label
                          htmlFor="voter-names"
                          className="block text-xs font-medium text-[#0B2A52]"
                        >
                          รายชื่อผู้มีสิทธิโหวต (1 บรรทัด = 1 รหัสโหวต)
                        </label>
                        <textarea
                          id="voter-names"
                          rows={3}
                          required
                          value={voterNames}
                          onChange={(e) => setVoterNames(e.target.value)}
                          placeholder={"คุณสมชาย (MD)\nคุณวิไล (รองกรรมการ)\nกรรมการรับเชิญ 1"}
                          className="w-full p-3 rounded-lg bg-[#F4F9FF] border border-[#D6E4F2] text-base sm:text-sm focus:outline-none focus:bg-white focus:border-[#01428D]"
                        />
                      </div>

                      <div className="min-w-0 md:col-span-4 space-y-3">
                        <div className="space-y-1.5">
                          <span className="block text-xs font-medium text-[#0B2A52]">
                            กลุ่มผู้โหวต
                          </span>
                          <div className="grid grid-cols-2 gap-1.5 p-0.5 rounded-lg bg-[#F4F9FF] border border-[#D6E4F2]">
                            <button
                              type="button"
                              onClick={() => {
                                setVoterRole("executive");
                                if (voterWeight < 2) setVoterWeight(3);
                              }}
                              className={`py-1.5 rounded-md font-display text-xs font-semibold cursor-pointer ${
                                voterRole === "executive"
                                  ? "bg-[#01428D] text-white"
                                  : "text-[#384863]"
                              }`}
                            >
                              ผู้บริหาร
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setVoterRole("voter");
                                setVoterWeight(1);
                              }}
                              className={`py-1.5 rounded-md font-display text-xs font-semibold cursor-pointer ${
                                voterRole === "voter"
                                  ? "bg-[#0B2A52] text-white"
                                  : "text-[#384863]"
                              }`}
                            >
                              ผู้ได้รับเลือก
                            </button>
                          </div>
                        </div>

                        <div className="flex items-end gap-2">
                          <div className="w-24 space-y-1.5">
                            <label
                              htmlFor="voter-weight"
                              className="block text-xs font-medium text-[#0B2A52]"
                            >
                              น้ำหนักคะแนน
                            </label>
                            <input
                              id="voter-weight"
                              type="number"
                              min={1}
                              max={20}
                              value={voterWeight}
                              onChange={(e) =>
                                setVoterWeight(Math.max(1, Number(e.target.value) || 1))
                              }
                              className="w-full px-3 py-2 rounded-lg bg-[#F4F9FF] border border-[#D6E4F2] font-mono text-base sm:text-sm font-bold tabular-nums focus:outline-none focus:bg-white focus:border-[#01428D]"
                            />
                          </div>
                          <button
                            type="submit"
                            disabled={busy}
                            className="pressable btn-zebra flex-1 py-2.5 px-4 rounded-full font-display text-sm font-semibold cursor-pointer"
                          >
                            สร้างรหัส
                          </button>
                        </div>
                      </div>
                    </div>
                  </form>

                  <div className="rounded-xl bg-white/94 backdrop-blur-xs border border-[#D6E4F2] overflow-x-auto">
                    {voters.length === 0 ? (
                      <p className="text-center py-12 text-sm text-[#384863]">
                        ยังไม่มีผู้มีสิทธิโหวต เพิ่มรายชื่อผู้บริหารหรือกรรมการด้านบนเพื่อออกบัตร QR
                      </p>
                    ) : (
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b border-[#D6E4F2] text-left text-xs text-[#384863] bg-[#F4F9FF]/60">
                            <th className="py-3 px-4 font-medium">ชื่อผู้มีสิทธิ</th>
                            <th className="py-3 px-3 font-medium">กลุ่ม</th>
                            <th className="py-3 px-3 font-medium">น้ำหนัก</th>
                            <th className="py-3 px-3 font-medium">รหัสโหวต</th>
                            <th className="py-3 px-3 font-medium">สถานะ</th>
                            <th className="py-3 px-4 text-right font-medium">จัดการ</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#D6E4F2]">
                          {voters.map((v) => (
                            <tr key={v.id} className="hover:bg-[#F4F9FF]/50">
                              <td className="py-3 px-4 font-medium text-[#0B2A52]">{v.label}</td>
                              <td className="py-3 px-3">
                                {v.role === "executive" ? (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#E3F1FF] text-[#01428D] text-xs font-semibold">
                                    <Crown size={12} weight="fill" />
                                    ผู้บริหาร
                                  </span>
                                ) : (
                                  <span className="inline-block px-2 py-0.5 rounded-md bg-[#EDF2F7] text-[#384863] text-xs font-medium">
                                    ผู้ได้รับเลือก
                                  </span>
                                )}
                              </td>
                              <td className="py-3 px-3">
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void handleUpdateVoterWeight(v, v.vote_weight - 1)
                                    }
                                    className="pressable w-8 h-8 rounded-full border border-[#D6E4F2] text-sm font-semibold hover:bg-[#F4F9FF] cursor-pointer"
                                  >
                                    -
                                  </button>
                                  <span className="w-7 text-center font-mono font-bold tabular-nums">
                                    {v.vote_weight}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void handleUpdateVoterWeight(v, v.vote_weight + 1)
                                    }
                                    className="pressable w-8 h-8 rounded-full border border-[#D6E4F2] text-sm font-semibold hover:bg-[#F4F9FF] cursor-pointer"
                                  >
                                    +
                                  </button>
                                </div>
                              </td>
                              <td className="py-3 px-3 font-mono font-bold tracking-wider text-[#01428D]">
                                {v.code}
                              </td>
                              <td className="py-3 px-3">
                                {v.has_voted ? (
                                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#01428D]">
                                    <span className="w-1.5 h-1.5 rounded-full bg-[#01428D]" />
                                    โหวตแล้ว
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1.5 text-xs text-[#384863]">
                                    <span className="w-1.5 h-1.5 rounded-full bg-[#B8C8DA]" />
                                    ยังไม่โหวต
                                  </span>
                                )}
                              </td>
                              <td className="py-3 px-4 text-right whitespace-nowrap space-x-1.5">
                                <button
                                  type="button"
                                  onClick={() => void openVoterQr(v)}
                                  className="pressable btn-giraffe inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-[#C2E0FA] text-xs font-medium cursor-pointer"
                                >
                                  <QrCode size={13} />
                                  QR
                                </button>
                                <button
                                  type="button"
                                  onClick={() => copyVoterLineMessage(v)}
                                  className="pressable btn-zebra inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium cursor-pointer"
                                >
                                  {copiedCode === `line-${v.code}` ? (
                                    <Check size={13} />
                                  ) : (
                                    <ChatCircleText size={13} />
                                  )}
                                  ส่ง LINE
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteVoter(v)}
                                  aria-label={`ลบ ${v.label}`}
                                  className="pressable p-1.5 rounded-md text-[#384863] hover:text-[#B42318] hover:bg-[#B42318]/8 cursor-pointer"
                                >
                                  <Trash size={15} />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>
                </motion.section>
              )}

              {/* TAB 4: RESULTS & LIVE LAYOUT-ANIMATED TIE-BREAK */}
              {tab === "results" && (
                <motion.section
                  key="tab-results"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.18, ease: EASE_OUT }}
                  className="space-y-4"
                >
                  <div className="flex flex-wrap items-end justify-between gap-3">
                    <div>
                      <h2 className="font-display text-xl font-semibold text-[#0B2A52]">
                        ตารางคะแนนสด Top 10
                      </h2>
                      <p className="text-xs text-[#384863] mt-0.5">
                        เรียงตามคะแนนรวม → ลำดับที่ปรับกรณีคะแนนเท่ากัน → คะแนนจากผู้บริหาร → เวลาถึงยอดก่อน
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleResetVotes()}
                        className="pressable inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-[#B42318]/40 bg-white text-[#B42318] hover:bg-[#B42318] hover:text-white text-xs font-semibold disabled:opacity-40 cursor-pointer"
                      >
                        <ArrowCounterClockwise size={14} />
                        รีเซ็ตผลโหวต
                      </button>
                      <button
                        type="button"
                        onClick={() => void loadAll()}
                        className="pressable btn-giraffe inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-[#D6E4F2] text-xs font-medium cursor-pointer"
                      >
                        <ArrowsClockwise size={14} />
                        อัปเดตคะแนน
                      </button>
                    </div>
                  </div>

                  <div className="rounded-xl bg-white/94 backdrop-blur-xs border border-[#D6E4F2] overflow-x-auto">
                    {snapshot.rankings.length === 0 ? (
                      <p className="text-center py-12 text-sm text-[#384863]">
                        ยังไม่มีผู้เข้าประกวดที่อัปโหลดรูป
                      </p>
                    ) : (
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b border-[#D6E4F2] text-left text-xs text-[#384863] bg-[#F4F9FF]/60">
                            <th className="py-3 px-4 font-medium">อันดับ</th>
                            <th className="py-3 px-3 font-medium">ผู้เข้าประกวด</th>
                            <th className="py-3 px-3 font-medium">คะแนนรวม</th>
                            <th className="py-3 px-3 font-medium">จากผู้บริหาร</th>
                            <th className="py-3 px-3 font-medium">จำนวนโหวต</th>
                            <th className="py-3 px-4 text-right font-medium">
                              ปรับลำดับคะแนนเท่ากัน
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#D6E4F2]">
                          {snapshot.rankings.map((item, idx) => {
                            const prevSame =
                              idx > 0 &&
                              snapshot.rankings[idx - 1].total_score === item.total_score &&
                              item.total_score > 0;
                            const nextSame =
                              idx < snapshot.rankings.length - 1 &&
                              snapshot.rankings[idx + 1].total_score === item.total_score &&
                              item.total_score > 0;

                            return (
                              <motion.tr
                                key={item.id}
                                layout="position"
                                transition={{ type: "spring", duration: 0.36, bounce: 0.12 }}
                                className={item.rank <= 10 ? "bg-[#E3F1FF]/35" : ""}
                              >
                                <td className="py-3 px-4">
                                  {item.rank <= 10 ? (
                                    <div className="inline-flex items-center gap-2.5">
                                      <span className={`w-1.5 h-10 rounded-full shrink-0 ${rankAnimal(item.rank).pattern}`} />
                                      <RankBadge rank={item.rank} className="w-10 h-10 text-lg" />
                                    </div>
                                  ) : (
                                    <span className="inline-flex items-center justify-center w-8 h-8 rounded-md font-mono text-sm font-bold tabular-nums text-[#384863]">
                                      {formatNumber(item.rank)}
                                    </span>
                                  )}
                                </td>
                                <td className="py-3 px-3">
                                  <div className="flex items-center gap-3">
                                    {item.photo_url && (
                                      // eslint-disable-next-line @next/next/no-img-element
                                      <img
                                        src={item.photo_url}
                                        alt={displayName(item)}
                                        className="w-10 h-12 rounded-md object-cover border border-[#D6E4F2] shrink-0"
                                      />
                                    )}
                                    <div className="min-w-0">
                                      <div className="flex items-center gap-1.5 flex-wrap">
                                        <span className="font-mono text-xs font-bold text-[#01428D] tabular-nums">
                                          {formatNumber(item.number)}
                                        </span>
                                        <span className="font-display font-semibold text-[#0B2A52]">
                                          {displayName(item)}
                                        </span>
                                        {item.is_tied && (
                                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-900 text-[11px] font-medium">
                                            <Warning size={12} weight="fill" />
                                            คะแนนเท่ากัน
                                          </span>
                                        )}
                                      </div>
                                      <p className="text-xs text-[#384863] truncate">
                                        {item.costume_name || item.full_name}
                                      </p>
                                    </div>
                                  </div>
                                </td>
                                <td className="py-3 px-3 font-mono text-lg font-bold tabular-nums text-[#01428D]">
                                  {item.total_score}
                                </td>
                                <td className="py-3 px-3 font-mono tabular-nums text-[#0B2A52]">
                                  {item.exec_score}
                                </td>
                                <td className="py-3 px-3 tabular-nums text-[#384863]">
                                  {item.vote_count} ท่าน
                                </td>
                                <td className="py-3 px-4 text-right whitespace-nowrap">
                                  {prevSame || nextSame ? (
                                    <div className="inline-flex gap-1">
                                      <button
                                        type="button"
                                        disabled={!prevSame || busy}
                                        onClick={() => void handleTieSwap(idx, idx - 1)}
                                        aria-label="เลื่อนอันดับขึ้น"
                                        className="pressable p-2 rounded-full border border-[#D6E4F2] bg-white hover:bg-[#F4F9FF] disabled:opacity-30 cursor-pointer"
                                      >
                                        <ArrowUp size={15} />
                                      </button>
                                      <button
                                        type="button"
                                        disabled={!nextSame || busy}
                                        onClick={() => void handleTieSwap(idx, idx + 1)}
                                        aria-label="เลื่อนอันดับลง"
                                        className="pressable p-2 rounded-full border border-[#D6E4F2] bg-white hover:bg-[#F4F9FF] disabled:opacity-30 cursor-pointer"
                                      >
                                        <ArrowDown size={15} />
                                      </button>
                                    </div>
                                  ) : (
                                    <span className="text-xs text-[#384863]/50">—</span>
                                  )}
                                </td>
                              </motion.tr>
                            );
                          })}
                        </tbody>
                      </table>
                    )}
                  </div>
                </motion.section>
              )}
            </AnimatePresence>
          )}
        </main>

        {/* Animated Spring Photo Capture Drawer */}
        <AnimatePresence>
          {boothTarget && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="fixed inset-0 z-50 bg-[#0B2A52]/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
              onClick={() => !photoSaving && closeBooth()}
            >
              <motion.div
                initial={{ opacity: 0, y: 36, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 24, scale: 0.98 }}
                transition={{ type: "spring", duration: 0.36, bounce: 0.08 }}
                className="w-full sm:max-w-md bg-white rounded-t-2xl sm:rounded-2xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-6 space-y-4 max-h-[92dvh] overflow-y-auto border border-[#D6E4F2] shadow-2xl"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono text-xs font-bold text-[#01428D] tabular-nums">
                      หมายเลข {formatNumber(boothTarget.number)}
                    </span>
                    <h2 className="font-display text-xl font-semibold text-[#0B2A52]">
                      {displayName(boothTarget)}
                    </h2>
                    {boothTarget.nickname && (
                      <p className="text-xs text-[#384863]">{boothTarget.full_name}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={closeBooth}
                    aria-label="ปิดหน้าต่าง"
                    className="p-1.5 rounded-lg text-[#384863] hover:text-[#0B2A52] hover:bg-[#F4F9FF] cursor-pointer"
                  >
                    <X size={18} />
                  </button>
                </div>

                <div className="relative aspect-[3/4] max-h-72 w-full rounded-xl overflow-hidden bg-[#F4F9FF] border border-[#D6E4F2] flex items-center justify-center">
                  {previewUrl || boothTarget.photo_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={previewUrl || boothTarget.photo_url || ""}
                      alt={displayName(boothTarget)}
                      className="w-full h-full object-contain bg-[#0B2A52]/5"
                    />
                  ) : (
                    <div className="text-center text-[#384863] p-4 space-y-1.5">
                      <Camera size={32} className="mx-auto opacity-55" />
                      <p className="text-xs">ยังไม่มีภาพถ่าย</p>
                    </div>
                  )}
                  {pendingBlob && (
                    <span className="absolute bottom-2.5 right-2.5 px-2 py-0.5 rounded-md bg-[#0B2A52]/80 text-white font-mono text-[11px] tabular-nums">
                      {Math.round(pendingBlob.size / 1024)} KB
                    </span>
                  )}
                </div>

                <input
                  ref={cameraRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={handleFilePick}
                />
                <input
                  ref={galleryRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleFilePick}
                />

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => cameraRef.current?.click()}
                    className="pressable btn-zebra py-2.5 px-3 rounded-full font-display text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Camera size={17} />
                    เปิดกล้องถ่าย
                  </button>
                  <button
                    type="button"
                    onClick={() => galleryRef.current?.click()}
                    className="pressable btn-giraffe py-2.5 px-3 rounded-full border border-[#D6E4F2] font-display text-sm font-medium inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Images size={17} />
                    เลือกจากอัลบั้ม
                  </button>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="costume-name" className="block text-xs font-medium text-[#0B2A52]">
                    ชื่อชุด / สัตว์ที่แต่ง (ไม่บังคับ)
                  </label>
                  <input
                    id="costume-name"
                    type="text"
                    value={costumeInput}
                    onChange={(e) => setCostumeInput(e.target.value)}
                    placeholder="เช่น ยีราฟ, สิงโต, หมีแพนด้า"
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#F4F9FF] border border-[#D6E4F2] text-base sm:text-sm focus:outline-none focus:bg-white focus:border-[#01428D]"
                  />
                </div>

                {photoError && <p className="text-xs text-[#B42318] font-medium">{photoError}</p>}

                <div className="flex items-center gap-2 pt-1">
                  {boothTarget.photo_url && (
                    <button
                      type="button"
                      disabled={photoSaving}
                      onClick={handleDeletePhoto}
                      aria-label="ลบรูปถ่าย"
                      className="pressable p-2.5 rounded-lg border border-[#B42318]/30 text-[#B42318] hover:bg-[#B42318]/8 cursor-pointer"
                    >
                      <Trash size={17} />
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={
                      photoSaving ||
                      (!pendingBlob && !boothTarget.photo_url && !costumeInput.trim())
                    }
                    onClick={handleSavePhoto}
                    className="pressable btn-leopard flex-1 py-2.5 px-4 rounded-full font-display text-sm font-semibold disabled:opacity-45 cursor-pointer"
                  >
                    {photoSaving ? "กำลังบันทึก..." : "บันทึกรูปและข้อมูล"}
                  </button>
                </div>

                {/* Short Intro Video Section (<= 15s, auto-compressed in-app recorder ~1.8 MB) */}
                <div className="pt-3 border-t border-[#D6E4F2] space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#01428D]">
                      <VideoCamera size={15} weight="fill" />
                      คลิปแนะนำตัว (≤15 วิ · บีบอัดอัตโนมัติ)
                    </span>
                    {boothTarget.video_url && !recOpen && (
                      <button
                        type="button"
                        disabled={videoBusy}
                        onClick={() => void handleDeleteVideo()}
                        className="pressable text-[11px] text-[#B42318] hover:underline cursor-pointer"
                      >
                        ลบคลิป
                      </button>
                    )}
                  </div>

                  {recOpen ? (
                    <div className="space-y-2">
                      <div className="relative w-full h-72 rounded-xl overflow-hidden bg-[#021A38] border border-[#C2E0FA]">
                        <video
                          ref={liveVideoRef}
                          autoPlay
                          muted
                          playsInline
                          className="w-full h-full object-contain"
                        />
                        <div className="absolute top-2.5 left-2.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#021A38]/80 text-white font-mono text-xs font-bold tabular-nums">
                          {recActive && (
                            <span className="w-2 h-2 rounded-full bg-[#F87171] animate-pulse" />
                          )}
                          {String(recSeconds).padStart(2, "0")} / 15 วิ
                        </div>
                        {!recActive && (
                          <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
                            {recFacing === "environment" && rearCameras.length > 1 && (
                              <button
                                type="button"
                                onClick={() => {
                                  const idx = rearCameras.findIndex(
                                    (c) => c.deviceId === activeDeviceId
                                  );
                                  const next =
                                    rearCameras[(idx + 1) % rearCameras.length] ?? rearCameras[0];
                                  if (next) void openInAppRecorder("environment", next.deviceId);
                                }}
                                aria-label="เปลี่ยนเลนส์กล้องหลัง"
                                className="pressable px-2.5 py-1.5 rounded-full bg-[#021A38]/75 text-white hover:bg-[#021A38] text-[11px] font-display font-semibold cursor-pointer"
                              >
                                เลนส์{" "}
                                {(Math.max(
                                  0,
                                  rearCameras.findIndex((c) => c.deviceId === activeDeviceId)
                                ) +
                                  1)}
                                /{rearCameras.length}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                void openInAppRecorder(
                                  recFacing === "environment" ? "user" : "environment"
                                )
                              }
                              aria-label="สลับกล้องหน้าหลัง"
                              className="pressable p-2 rounded-full bg-[#021A38]/75 text-white hover:bg-[#021A38] cursor-pointer"
                            >
                              <ArrowsClockwise size={16} />
                            </button>
                          </div>
                        )}
                        <div className="absolute bottom-0 inset-x-0 h-1 bg-white/20">
                          <div
                            className="h-full bg-[#F37021] transition-[width] duration-200"
                            style={{ width: `${(recSeconds / 15) * 100}%` }}
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        {!recActive ? (
                          <>
                            <button
                              type="button"
                              onClick={stopRecorderCleanup}
                              className="pressable btn-giraffe py-2 px-3 rounded-full border border-[#D6E4F2] font-display text-xs font-medium cursor-pointer"
                            >
                              ปิดกล้อง
                            </button>
                            <button
                              type="button"
                              onClick={startInAppRecording}
                              className="pressable py-2 px-3 rounded-full bg-[#B42318] text-white font-display text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                              <Record size={15} weight="fill" />
                              เริ่มอัดคลิป
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={stopInAppRecording}
                            className="pressable col-span-2 py-2.5 px-4 rounded-full bg-[#B42318] text-white font-display text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                          >
                            <Stop size={16} weight="fill" />
                            หยุดอัดและอัปโหลดทันที ({15 - recSeconds} วิ)
                          </button>
                        )}
                      </div>
                    </div>
                  ) : (
                    <>
                      {boothTarget.video_url && (
                        <video
                          src={boothTarget.video_url}
                          controls
                          playsInline
                          className="w-full max-h-48 rounded-xl bg-[#021A38] border border-[#D6E4F2]"
                        />
                      )}

                      <input
                        ref={videoGalleryRef}
                        type="file"
                        accept="video/*"
                        className="hidden"
                        onChange={handleVideoPick}
                      />

                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          disabled={videoBusy}
                          onClick={() => void openInAppRecorder("environment")}
                          className="pressable btn-zebra py-2 px-3 rounded-full font-display text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                        >
                          <VideoCamera size={15} />
                          {videoBusy ? "กำลังอัปโหลด..." : "อัดคลิปในเว็บ"}
                        </button>
                        <button
                          type="button"
                          disabled={videoBusy}
                          onClick={() => videoGalleryRef.current?.click()}
                          className="pressable btn-giraffe py-2 px-3 rounded-full border border-[#D6E4F2] font-display text-xs font-medium inline-flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                        >
                          <FilmStrip size={15} />
                          เลือกจากเครื่อง
                        </button>
                      </div>
                    </>
                  )}

                  {videoError && <p className="text-xs text-[#B42318] font-medium">{videoError}</p>}
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Per-Voter QR Pop-up Modal */}
        <AnimatePresence>
          {qrTarget && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="fixed inset-0 z-50 bg-[#021A38]/70 backdrop-blur-xs flex items-center justify-center p-4"
              onClick={() => setQrTarget(null)}
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.94, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: 8 }}
                transition={{ type: "spring", duration: 0.34, bounce: 0.12 }}
                className="w-full max-w-sm bg-white rounded-2xl p-6 border border-[#C2E0FA] shadow-2xl text-center space-y-4"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between gap-2">
                  <InGlobeLogo variant="blue" className="h-6 w-auto" />
                  <button
                    type="button"
                    onClick={() => setQrTarget(null)}
                    aria-label="ปิด QR"
                    className="p-1.5 rounded-full text-[#384863] hover:text-[#0B2A52] hover:bg-[#EEF7FF] cursor-pointer"
                  >
                    <X size={18} />
                  </button>
                </div>

                <div className="space-y-1">
                  <h3 className="font-display text-lg font-bold text-[#01428D]">
                    {qrTarget.label}
                  </h3>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#E3F1FF] text-[#01428D] text-xs font-display font-semibold">
                    {qrTarget.role === "executive" && <Crown size={12} weight="fill" />}
                    {qrTarget.role === "executive" ? "ผู้บริหาร" : "ผู้มีสิทธิโหวต"} · {qrTarget.vote_weight} คะแนน
                  </span>
                </div>

                <div className="w-56 h-56 mx-auto rounded-2xl border border-[#C2E0FA] bg-white p-2.5 flex items-center justify-center shadow-inner">
                  {qrDataUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={qrDataUrl} alt={`QR ${qrTarget.code}`} className="w-full h-full" />
                  ) : (
                    <div className="w-full h-full rounded-xl bg-[#EEF7FF] animate-pulse" />
                  )}
                </div>

                <div className="space-y-0.5">
                  <p className="font-mono text-2xl font-bold tracking-[0.25em] text-[#01428D]">
                    {qrTarget.code}
                  </p>
                  <p className="text-xs text-[#384863]">
                    สแกน QR นี้เพื่อเข้าสู่ระบบโหวตทันที
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => copyVoterLineMessage(qrTarget)}
                    className="pressable btn-zebra py-2.5 px-3 rounded-full font-display text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {copiedCode === `line-${qrTarget.code}` ? <Check size={14} /> : <ChatCircleText size={14} />}
                    ข้อความส่ง LINE
                  </button>
                  <button
                    type="button"
                    onClick={() => copyVoterLink(qrTarget.code)}
                    className="pressable btn-giraffe py-2.5 px-3 rounded-full border border-[#C2E0FA] font-display text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {copiedCode === qrTarget.code ? <Check size={14} /> : <Copy size={14} />}
                    เฉพาะลิงก์
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Spring Toast */}
        <AnimatePresence>
          {toast && (
            <motion.div
              initial={{ opacity: 0, y: 20, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.96 }}
              transition={{ type: "spring", duration: 0.36, bounce: 0.16 }}
              className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-lg shadow-lg text-sm font-medium text-[#F4F9FF] bg-[#0B2A52] border border-white/10"
            >
              {toast}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
