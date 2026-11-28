import { ArrowRightLeft, Clock3, ListOrdered, LogOut, MapPin, MoreHorizontal, Star, UsersRound, X } from 'lucide-react'
import { useRef, useState } from 'react'
import { toast } from 'sonner'
import { cancelAfterCheckIn, transferDoctor, updateQueuePriority } from '../../api/queueApi'
import { getWalkInAvailableSlots, type WalkInAvailableSlotResponse } from '../../api/receptionistApi'
import { getCommandErrorMessage, getErrorMessage } from '../../utils/errorUtils'
import type { DoctorAvailabilitySignal, QueueEntrySummary } from '../../types/queue'
import { createIdempotencyKey } from '../../utils/idempotency'
import DialogA11y from "../../components/shared/DialogA11y";

interface ReceptionistQueueBoardProps {
  entries: QueueEntrySummary[]
  loading: boolean
  onQueueChanged: () => Promise<void>
  // "lane": hiển thị gọn trong một cột của bảng luồng Vận hành trong ngày
  variant?: 'card' | 'lane'
  // Chỉ dùng ở chế độ lane: ca đang khám và tín hiệu bác sĩ rảnh để hiện ở đầu nhóm từng bác sĩ
  calledPatients?: QueueEntrySummary[]
  signals?: DoctorAvailabilitySignal[]
  acknowledgingSignalId?: string | null
  onAcknowledgeSignal?: (signalId: string) => void
}

// Số phút từ lúc vào hàng chờ đến hiện tại
const minutesWaiting = (enteredAt: string) => Math.max(0, Math.floor((Date.now() - new Date(enteredAt).getTime()) / 60_000))

// Chữ thời lượng chờ: phút, giờ, hoặc ngày khi quá 24 giờ
const formatWaited = (minutes: number) => minutes >= 1440 ? `${Math.floor(minutes / 1440)} ngày` : minutes >= 60 ? `${Math.floor(minutes / 60)} giờ ${minutes % 60} phút` : `${minutes} phút`

const fmtTime = (value: string | null): string => value?.slice(0, 5) ?? 'Không có giờ hẹn'

// Hiển thị hàng chờ theo từng bác sĩ và giữ các thao tác điều phối trong menu gọn.
export default function ReceptionistQueueBoard({
  entries,
  loading,
  onQueueChanged,
  variant = 'card',
  calledPatients = [],
  signals = [],
  acknowledgingSignalId = null,
  onAcknowledgeSignal,
}: ReceptionistQueueBoardProps) {
  const [openActionEntryId, setOpenActionEntryId] = useState<string | null>(null)
  const [leavingEntryId, setLeavingEntryId] = useState<string | null>(null)
  const [leaveReason, setLeaveReason] = useState('')
  const [submittingLeave, setSubmittingLeave] = useState(false)
  const [priorityEntry, setPriorityEntry] = useState<QueueEntrySummary | null>(null)
  const [priorityReason, setPriorityReason] = useState('')
  const [submittingPriority, setSubmittingPriority] = useState(false)
  const [transferEntry, setTransferEntry] = useState<QueueEntrySummary | null>(null)
  const [transferSlots, setTransferSlots] = useState<WalkInAvailableSlotResponse[]>([])
  const [targetScheduleId, setTargetScheduleId] = useState('')
  const [patientConsent, setPatientConsent] = useState(false)
  const [transferReason, setTransferReason] = useState('')
  const [loadingTransferSlots, setLoadingTransferSlots] = useState(false)
  const [submittingTransfer, setSubmittingTransfer] = useState(false)
  const cancelRequest = useRef<{ signature: string; key: string } | null>(null)
  const priorityRequest = useRef<{ signature: string; key: string } | null>(null)
  const transferRequest = useRef<{ signature: string; key: string } | null>(null)
  const groups = entries.reduce<Record<string, QueueEntrySummary[]>>((result, entry) => {
    const key = entry.doctorId
    result[key] = result[key] ? [...result[key], entry] : [entry]
    return result
  }, {})

  const handleLeaveQueue = async (entry: QueueEntrySummary) => {
    if (!leaveReason.trim()) {
      toast.warning('Vui lòng nhập lý do bệnh nhân rời hàng đợi.')
      return
    }
    const reason = leaveReason.trim()
    const signature = `${entry.bookingId}|${reason}`
    if (cancelRequest.current?.signature !== signature) {
      cancelRequest.current = { signature, key: createIdempotencyKey() }
    }

    setSubmittingLeave(true)
    try {
      await cancelAfterCheckIn(entry.bookingId, reason, cancelRequest.current.key)
      toast.success(`Đã đưa ${entry.patientName} ra khỏi hàng đợi.`)
      setLeavingEntryId(null)
      setLeaveReason('')
      cancelRequest.current = null
      await onQueueChanged()
    } catch (error) {
      toast.error(getCommandErrorMessage(error, 'Không thể cập nhật hàng đợi'))
      await onQueueChanged()
    } finally {
      setSubmittingLeave(false)
    }
  }

  const openPriorityModal = (entry: QueueEntrySummary) => {
    setPriorityEntry(entry)
    setPriorityReason('')
    priorityRequest.current = null
  }

  const closePriorityModal = () => {
    if (submittingPriority) return
    setPriorityEntry(null)
    setPriorityReason('')
    priorityRequest.current = null
  }

  const handlePriority = async () => {
    if (!priorityEntry || !priorityReason.trim()) {
      toast.warning('Vui lòng nhập lý do thay đổi ưu tiên.')
      return
    }
    const nextPriority = !priorityEntry.priority
    const reason = priorityReason.trim()
    const signature = `${priorityEntry.queueEntryId}|${nextPriority}|${reason}`
    if (priorityRequest.current?.signature !== signature) {
      priorityRequest.current = { signature, key: createIdempotencyKey() }
    }

    setSubmittingPriority(true)
    try {
      await updateQueuePriority(
        priorityEntry.queueEntryId,
        nextPriority,
        reason,
        priorityRequest.current.key,
      )
      toast.success(nextPriority
        ? `Đã ưu tiên ${priorityEntry.patientName}.`
        : `Đã gỡ ưu tiên của ${priorityEntry.patientName}.`)
      setPriorityEntry(null)
      setPriorityReason('')
      priorityRequest.current = null
      await onQueueChanged()
    } catch (error) {
      toast.error(getCommandErrorMessage(error, 'Không thể cập nhật ưu tiên'))
      await onQueueChanged()
    } finally {
      setSubmittingPriority(false)
    }
  }

  const openTransferModal = async (entry: QueueEntrySummary) => {
    setTransferEntry(entry)
    setTargetScheduleId('')
    setPatientConsent(false)
    setTransferReason('')
    setTransferSlots([])
    transferRequest.current = null
    setLoadingTransferSlots(true)
    try {
      const response = await getWalkInAvailableSlots({ workDate: entry.queueDate })
      setTransferSlots(response.data.data.filter((slot) =>
        slot.confirmStatus === 2 && slot.doctorStaffId !== entry.doctorId))
    } catch (error) {
      toast.error(getErrorMessage(error, 'Không thể tải lịch bác sĩ đích'))
    } finally {
      setLoadingTransferSlots(false)
    }
  }

  const closeTransferModal = () => {
    if (submittingTransfer) return
    setTransferEntry(null)
    transferRequest.current = null
  }

  const handleTransfer = async () => {
    if (!transferEntry || !targetScheduleId || !patientConsent || !transferReason.trim()) return
    const reason = transferReason.trim()
    const signature = `${transferEntry.bookingId}|${targetScheduleId}|${patientConsent}|${reason}`
    if (transferRequest.current?.signature !== signature) {
      transferRequest.current = { signature, key: createIdempotencyKey() }
    }
    setSubmittingTransfer(true)
    try {
      await transferDoctor(
        transferEntry.bookingId,
        targetScheduleId,
        patientConsent,
        reason,
        transferRequest.current.key,
      )
      toast.success(`Đã chuyển ${transferEntry.patientName} sang bác sĩ mới.`)
      setTransferEntry(null)
      transferRequest.current = null
      await onQueueChanged()
    } catch (error) {
      toast.error(getCommandErrorMessage(error, 'Không thể chuyển bác sĩ'))
      await onQueueChanged()
    } finally {
      setSubmittingTransfer(false)
    }
  }

  // Danh sách bác sĩ của chế độ lane: gồm bác sĩ có người chờ, đang khám hoặc vừa báo rảnh
  const laneDoctors = (() => {
    const map = new Map<string, { doctorId: string; doctorName: string; rooms: string[]; waiting: QueueEntrySummary[]; current: QueueEntrySummary | null; signal: DoctorAvailabilitySignal | null }>()
    const ensure = (doctorId: string, doctorName: string) => {
      if (!map.has(doctorId)) map.set(doctorId, { doctorId, doctorName, rooms: [], waiting: [], current: null, signal: null })
      return map.get(doctorId)!
    }
    const addRoom = (group: { rooms: string[] }, room: string | null) => {
      const trimmed = room?.trim()
      if (trimmed && !group.rooms.includes(trimmed)) group.rooms.push(trimmed)
    }
    entries.forEach((entry) => { const group = ensure(entry.doctorId, entry.doctorName); group.waiting.push(entry); addRoom(group, entry.roomName) })
    calledPatients.forEach((entry) => { const group = ensure(entry.doctorId, entry.doctorName); group.current = entry; addRoom(group, entry.roomName) })
    signals.forEach((signal) => { const group = ensure(signal.doctorStaffId, signal.doctorName); group.signal = signal; addRoom(group, signal.roomName) })
    // Bác sĩ báo rảnh lên đầu để lễ tân xếp khách ngay, sau đó tới nhóm đông người chờ
    return [...map.values()].sort((a, b) => Number(!!b.signal) - Number(!!a.signal) || b.waiting.length - a.waiting.length)
  })()

  // Một dòng bệnh nhân trong cột hàng chờ: số thứ tự, tên, thời gian đã chờ, menu thao tác
  const renderLaneEntry = (entry: QueueEntrySummary) => {
    const waited = minutesWaiting(entry.enteredAt)
    return (
      <li key={entry.queueEntryId} className="relative border-t border-neutral-100 px-3.5 py-2.5">
        <div className="grid grid-cols-[36px_minmax(0,1fr)_auto] items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-dental-50 text-[13px] font-medium tabular-nums text-dental-700">{entry.queueNumber}</span>
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="flex flex-wrap items-center gap-1.5">
              <span className="truncate text-sm font-medium text-neutral-900">{entry.patientName}</span>
              {entry.priority && <span className="badge badge-warning">Ưu tiên</span>}
              {entry.late && <span className="badge badge-danger">Đến muộn</span>}
              {entry.walkIn && <span className="badge badge-info">Vãng lai</span>}
            </span>
            <span className={`text-xs tabular-nums ${waited >= 20 ? 'font-medium text-red-700' : 'text-neutral-500'}`}>
              Đã chờ {formatWaited(waited)} · hẹn {fmtTime(entry.appointmentTime)}
            </span>
          </span>
          <button
            type="button"
            className="min-h-9 rounded-lg border border-neutral-200 bg-surface-raised px-2.5 text-xs font-medium text-neutral-700 hover:bg-neutral-50"
            aria-expanded={openActionEntryId === entry.queueEntryId}
            onClick={() => setOpenActionEntryId((current) => current === entry.queueEntryId ? null : entry.queueEntryId)}
          >
            Ưu tiên, chuyển…
          </button>
        </div>
        {openActionEntryId === entry.queueEntryId && (
          <div className="absolute right-3 top-12 z-20 w-48 rounded-xl border border-neutral-200 bg-surface-raised p-1.5 shadow-lg">
            <button type="button" className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-neutral-700 hover:bg-surface-subtle" onClick={() => { setOpenActionEntryId(null); openTransferModal(entry) }}>
              <ArrowRightLeft size={14} /> Chuyển bác sĩ
            </button>
            <button type="button" className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-neutral-700 hover:bg-surface-subtle" onClick={() => { setOpenActionEntryId(null); openPriorityModal(entry) }}>
              <Star size={14} /> {entry.priority ? 'Gỡ ưu tiên' : 'Đặt ưu tiên'}
            </button>
            <button type="button" className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-red-600 hover:bg-red-50" onClick={() => { setOpenActionEntryId(null); setLeavingEntryId(entry.queueEntryId); setLeaveReason(''); cancelRequest.current = null }}>
              <LogOut size={14} /> Bệnh nhân đã rời
            </button>
          </div>
        )}
        {leavingEntryId === entry.queueEntryId && (
          <div className="mt-3 border-t border-neutral-200 pt-3">
            <label className="form-label" htmlFor={`leave-${entry.queueEntryId}`}>Lý do rời hàng đợi</label>
            <textarea
              id={`leave-${entry.queueEntryId}`}
              className="form-input"
              rows={2}
              value={leaveReason}
              onChange={(event) => setLeaveReason(event.target.value)}
              placeholder="Ví dụ: Không liên hệ được, bệnh nhân có việc về trước"
            />
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" className="btn btn-danger" disabled={submittingLeave} onClick={() => handleLeaveQueue(entry)}>
                {submittingLeave ? 'Đang cập nhật...' : 'Xác nhận rời hàng đợi'}
              </button>
              <button type="button" className="btn btn-secondary" disabled={submittingLeave} onClick={() => { setLeavingEntryId(null); setLeaveReason(''); cancelRequest.current = null }}>
                Giữ trong hàng đợi
              </button>
            </div>
          </div>
        )}
      </li>
    )
  }

  // Nội dung cột hàng chờ trong bảng luồng: mỗi bác sĩ một khối, đầu khối cho biết đang khám ai và có báo rảnh không
  const renderLane = () => {
    if (loading && laneDoctors.length === 0) {
      return <div className="space-y-3">{[0, 1].map((item) => <div key={item} className="h-28 animate-pulse rounded-xl bg-surface-subtle" />)}</div>
    }
    if (laneDoctors.length === 0) {
      return (
        <div className="rounded-xl border border-dashed border-neutral-200 bg-surface-raised px-4 py-8 text-center">
          <UsersRound size={22} className="mx-auto text-neutral-400" />
          <p className="mt-2 text-sm font-medium text-neutral-700">Chưa có bệnh nhân trong hàng chờ</p>
          <p className="mt-1 text-xs text-neutral-500">Bệnh nhân vào đây sau khi được xác nhận đến khám.</p>
        </div>
      )
    }
    return (
      <div className="flex flex-col gap-3">
        {laneDoctors.map((group) => (
          <div key={group.doctorId} className="overflow-hidden rounded-xl border border-neutral-200 bg-surface-raised">
            <div className="flex flex-col gap-1 border-b border-neutral-100 px-3.5 py-3">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-sm font-medium text-neutral-900">{group.doctorName}{group.rooms.length > 0 ? ` · ${group.rooms.join(', ')}` : ''}</span>
                {group.signal
                  ? <span className="badge badge-success shrink-0">Nhận thêm được {group.signal.availableSlots}</span>
                  : group.current ? <span className="badge badge-info shrink-0">Đang bận</span> : null}
              </div>
              <span className="text-xs text-neutral-500">
                {group.current ? `Đang khám: ${group.current.patientName}${group.current.calledAt ? `, từ ${group.current.calledAt.slice(11, 16)}` : ''}` : 'Không có ca đang khám'}
              </span>
              {group.signal && onAcknowledgeSignal && (
                <button
                  type="button"
                  className="mt-1 self-start rounded-lg border border-neutral-200 px-2.5 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-50"
                  disabled={acknowledgingSignalId === group.signal.signalId}
                  onClick={() => onAcknowledgeSignal(group.signal!.signalId)}
                >
                  {acknowledgingSignalId === group.signal.signalId ? 'Đang cập nhật...' : 'Đã xếp bệnh nhân, tắt báo rảnh'}
                </button>
              )}
            </div>
            {group.waiting.length === 0
              ? <p className="px-3.5 py-3 text-[13px] text-neutral-500">Chưa có ai chờ bác sĩ này.</p>
              : <ol className="m-0 list-none p-0">{group.waiting.map(renderLaneEntry)}</ol>}
          </div>
        ))}
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {variant === 'lane' ? renderLane() : (
      <section className="card p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-medium text-neutral-900">
            <ListOrdered size={18} className="text-dental-600" />
            Hàng chờ theo bác sĩ
          </h2>
          <p className="mt-1 text-sm text-neutral-500">Vị trí được cập nhật từ hàng đợi hiện tại, không phải số đã lưu cố định.</p>
        </div>
        <span className="badge badge-info">{entries.length} bệnh nhân đang chờ</span>
      </div>

      {loading && entries.length === 0 ? (
        <div className="mt-4 grid gap-3 lg:grid-cols-2">
          {[0, 1].map((item) => (
            <div key={item} className="h-28 animate-pulse rounded-2xl bg-surface-subtle" />
          ))}
        </div>
      ) : entries.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-dashed border-neutral-200 bg-surface-subtle px-4 py-8 text-center">
          <UsersRound size={22} className="mx-auto text-neutral-400" />
          <p className="mt-2 text-sm font-medium text-neutral-700">Chưa có bệnh nhân trong hàng chờ</p>
          <p className="mt-1 text-xs text-neutral-500">Bệnh nhân sẽ xuất hiện tại đây sau khi được xác nhận đến khám.</p>
        </div>
      ) : (
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          {Object.values(groups).map((doctorEntries) => (
            <div key={doctorEntries[0].doctorId} className="rounded-2xl border border-neutral-200 bg-surface-raised p-4">
              <div className="flex items-center justify-between gap-3 border-b border-neutral-100 pb-3">
                <div>
                  <p className="font-medium text-neutral-900">{doctorEntries[0].doctorName}</p>
                  <p className="mt-1 flex items-center gap-1 text-xs font-medium text-dental-700">
                    <MapPin size={13} className="shrink-0" />
                    {[...new Set(doctorEntries.map((entry) => entry.roomName?.trim()).filter(Boolean))].join(' · ') || 'Lịch bác sĩ chưa có phòng'}
                  </p>
                  <p className="mt-0.5 text-xs text-neutral-500">{doctorEntries.length} bệnh nhân đang chờ</p>
                </div>
                <Clock3 size={17} className="text-neutral-400" />
              </div>
              <div className="mt-3 space-y-2">
                {doctorEntries.map((entry) => (
                  <div key={entry.queueEntryId} className="relative rounded-xl bg-surface-subtle px-3 py-2.5">
                    <div className="flex items-center gap-3">
                      <div className="flex min-w-12 flex-col items-center rounded-xl bg-dental-100 px-2 py-1 text-dental-700">
                      <span className="text-xs">Số</span>
                      <span className="font-medium">{entry.queueNumber}</span>
                      </div>
                      <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="truncate text-sm font-medium text-neutral-900">{entry.patientName}</p>
                        {entry.priority && <span className="badge badge-warning">Ưu tiên</span>}
                        {entry.late && <span className="badge badge-danger">Đến muộn</span>}
                        {entry.walkIn && <span className="badge badge-info">Khách đến trực tiếp</span>}
                      </div>
                      <p className="mt-1 flex items-center gap-1 text-xs font-medium text-dental-700">
                        <MapPin size={12} className="shrink-0" />
                        {entry.roomName?.trim() || 'Lịch khám chưa có phòng'}
                      </p>
                      <p className="mt-1 truncate text-xs text-neutral-500" title={`Vị trí ${entry.queuePosition} · ${fmtTime(entry.appointmentTime)} · ${entry.bookingCode}`}>
                        Vị trí {entry.queuePosition} · {fmtTime(entry.appointmentTime)} · {entry.bookingCode}
                      </p>
                      </div>
                      <button
                        type="button"
                        className="shrink-0 rounded-xl border border-neutral-200 bg-surface-raised p-2 text-neutral-600 hover:bg-neutral-50"
                        aria-label={`Mở thao tác cho ${entry.patientName}`}
                        aria-expanded={openActionEntryId === entry.queueEntryId}
                        onClick={() => setOpenActionEntryId((current) => current === entry.queueEntryId ? null : entry.queueEntryId)}
                      >
                        <MoreHorizontal size={18} />
                      </button>
                    </div>
                    {openActionEntryId === entry.queueEntryId && (
                      <div className="absolute right-3 top-12 z-20 w-48 rounded-xl border border-neutral-200 bg-surface-raised p-1.5 shadow-lg">
                        <button type="button" className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-neutral-700 hover:bg-surface-subtle" onClick={() => { setOpenActionEntryId(null); openTransferModal(entry) }}>
                          <ArrowRightLeft size={14} /> Chuyển bác sĩ
                        </button>
                        <button type="button" className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-neutral-700 hover:bg-surface-subtle" onClick={() => { setOpenActionEntryId(null); openPriorityModal(entry) }}>
                          <Star size={14} /> {entry.priority ? 'Gỡ ưu tiên' : 'Đặt ưu tiên'}
                        </button>
                        <button type="button" className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-red-600 hover:bg-red-50" onClick={() => { setOpenActionEntryId(null); setLeavingEntryId(entry.queueEntryId); setLeaveReason(''); cancelRequest.current = null }}>
                          <LogOut size={14} /> Bệnh nhân đã rời
                        </button>
                      </div>
                    )}
                    {leavingEntryId === entry.queueEntryId && (
                      <div className="mt-3 border-t border-neutral-200 pt-3">
                        <label className="form-label">Lý do rời hàng đợi</label>
                        <textarea
                          className="form-input"
                          rows={2}
                          value={leaveReason}
                          onChange={(event) => setLeaveReason(event.target.value)}
                          placeholder="Ví dụ: Không liên hệ được, bệnh nhân có việc về trước"
                        />
                        <div className="mt-2 flex gap-2">
                          <button type="button" className="btn btn-danger" disabled={submittingLeave} onClick={() => handleLeaveQueue(entry)}>
                            {submittingLeave ? 'Đang cập nhật...' : 'Xác nhận rời hàng đợi'}
                          </button>
                          <button type="button" className="btn btn-secondary" disabled={submittingLeave} onClick={() => { setLeavingEntryId(null); setLeaveReason(''); cancelRequest.current = null }}>
                            Giữ trong hàng đợi
                          </button>
                        </div>
                      </div>
                    )}
                    </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
      </section>
      )}

      {priorityEntry && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-900/40 p-4">
          <DialogA11y onClose={() => setPriorityEntry(null)} />
          <div className="w-full max-w-lg rounded-2xl border border-neutral-200 bg-surface-raised p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-medium text-neutral-900">
                  {priorityEntry.priority ? 'Gỡ ưu tiên' : 'Đặt ưu tiên'} cho bệnh nhân
                </h3>
                <p className="mt-1 text-sm text-neutral-500">
                  Số {priorityEntry.queueNumber}, {priorityEntry.patientName}. Số tiếp nhận sẽ được giữ nguyên.
                </p>
              </div>
              <button type="button" className="rounded-xl p-2 text-neutral-500 hover:bg-surface-subtle" disabled={submittingPriority} onClick={closePriorityModal}>
                <X size={18} />
              </button>
            </div>

            <div className="mt-4">
              <label className="form-label">Lý do {priorityEntry.priority ? 'gỡ ưu tiên' : 'ưu tiên'}</label>
              <textarea
                className="form-input"
                rows={3}
                maxLength={500}
                value={priorityReason}
                onChange={(event) => setPriorityReason(event.target.value)}
                placeholder={priorityEntry.priority
                  ? 'Ví dụ: Tình trạng ưu tiên đã được xử lý'
                  : 'Ví dụ: Người cao tuổi hoặc cần điều phối khám sớm'}
                autoFocus
              />
              <p className="mt-1 text-right text-xs text-neutral-400">{priorityReason.length}/500</p>
            </div>

            <div className="mt-4 flex justify-end gap-2">
              <button type="button" className="btn btn-secondary" disabled={submittingPriority} onClick={closePriorityModal}>
                Hủy
              </button>
              <button type="button" className="btn btn-primary" disabled={submittingPriority || !priorityReason.trim()} onClick={handlePriority}>
                {submittingPriority ? 'Đang cập nhật...' : priorityEntry.priority ? 'Xác nhận gỡ ưu tiên' : 'Xác nhận ưu tiên'}
              </button>
            </div>
          </div>
        </div>
      )}

      {transferEntry && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-900/40 p-4">
          <DialogA11y onClose={() => setTransferEntry(null)} />
          <div className="w-full max-w-lg rounded-2xl border border-neutral-200 bg-surface-raised p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-medium text-neutral-900">Chuyển bác sĩ</h3>
                <p className="mt-1 text-sm text-neutral-500">Số {transferEntry.queueNumber}, {transferEntry.patientName}</p>
              </div>
              <button type="button" className="rounded-xl p-2 text-neutral-500 hover:bg-surface-subtle" disabled={submittingTransfer} onClick={closeTransferModal}>
                <X size={18} />
              </button>
            </div>
            <div className="mt-4 space-y-4">
              <div>
                <label className="form-label">Lịch bác sĩ đích</label>
                <select className="form-input" value={targetScheduleId} disabled={loadingTransferSlots || submittingTransfer} onChange={(event) => setTargetScheduleId(event.target.value)}>
                  <option value="">{loadingTransferSlots ? 'Đang tải lịch...' : 'Chọn bác sĩ và khung giờ'}</option>
                  {transferSlots.map((slot) => (
                    <option key={slot.doctorScheduleId} value={slot.doctorScheduleId}>
                      {slot.doctorName}, {slot.startTime.slice(0, 5)}-{slot.endTime?.slice(0, 5) ?? ''}, còn {slot.remainingSlots} chỗ
                    </option>
                  ))}
                </select>
                {!loadingTransferSlots && transferSlots.length === 0 && (
                  <p className="mt-1 text-xs text-red-600">Không có lịch của bác sĩ khác còn chỗ trong ngày.</p>
                )}
              </div>
              <label className="flex items-start gap-2 text-sm text-neutral-700">
                <input type="checkbox" className="mt-0.5" checked={patientConsent} disabled={submittingTransfer} onChange={(event) => setPatientConsent(event.target.checked)} />
                Bệnh nhân đã đồng ý chuyển sang bác sĩ khác
              </label>
              <div>
                <label className="form-label">Lý do chuyển bác sĩ</label>
                <textarea className="form-input" rows={3} maxLength={500} value={transferReason} disabled={submittingTransfer} onChange={(event) => setTransferReason(event.target.value)} />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" className="btn btn-secondary" disabled={submittingTransfer} onClick={closeTransferModal}>Hủy</button>
              <button type="button" className="btn btn-primary" disabled={submittingTransfer || !targetScheduleId || !patientConsent || !transferReason.trim()} onClick={handleTransfer}>
                {submittingTransfer ? 'Đang chuyển...' : 'Xác nhận chuyển'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
