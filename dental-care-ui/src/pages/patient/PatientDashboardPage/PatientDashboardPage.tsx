import { useEffect, useState } from "react"
import PageHeader from "../../../components/ui/PageHeader"
import { getPatientActivePlans, getPatientDashboardSummary, getPatientRecentHistory } from "../../../api/dashboardApi"
import type { PatientActivePlans, PatientNextBookingSummary, PatientRecentHistory } from "../../../types/dashboard"
import { ActivePlans, QuickActions, RecentHistory } from "./DashboardDetails"
import { NextBookingBanner, SummaryCards } from "./DashboardOverview"
import { DashboardError, DashboardSkeleton } from "./DashboardSkeleton"

export default function PatientDashboardPage() {
  const [summary, setSummary] = useState<PatientNextBookingSummary | null>(null)
  const [plans, setPlans] = useState<PatientActivePlans | null>(null)
  const [history, setHistory] = useState<PatientRecentHistory | null>(null)
  const [errors, setErrors] = useState<string[]>([])

  useEffect(() => {
    let active = true
    const fail = (section: string) => active && setErrors(current => current.includes(section) ? current : [...current, section])
    // Ba khu vực tải song song và hiển thị độc lập để trang có dữ liệu sớm nhất.
    getPatientDashboardSummary().then(data => active && setSummary(data)).catch(() => fail("summary"))
    getPatientActivePlans().then(data => active && setPlans(data)).catch(() => fail("plans"))
    getPatientRecentHistory().then(data => active && setHistory(data)).catch(() => fail("history"))
    return () => { active = false }
  }, [])

  return <div className="space-y-6 animate-fadeIn px-4 py-6 sm:px-6 lg:px-8"><PageHeader breadcrumb={[{ label: "Bệnh nhân" }]} title="Tổng quan sức khỏe răng miệng" subtitle="Lịch hẹn, kế hoạch điều trị và lịch sử gần đây của bạn"/>
    {summary ? <><NextBookingBanner data={summary}/><SummaryCards data={summary}/></> : errors.includes("summary") ? <DashboardError message="Không thể tải lịch hẹn và số liệu tổng quan."/> : <><DashboardSkeleton className="h-64"/><div className="grid grid-cols-1 gap-4 sm:grid-cols-3">{[0, 1, 2].map(item => <DashboardSkeleton key={item}/>)}</div></>}
    {plans ? <ActivePlans plans={plans.plans}/> : errors.includes("plans") ? <DashboardError message="Không thể tải kế hoạch điều trị đang theo."/> : <DashboardSkeleton className="h-72"/>}
    {history ? <RecentHistory bookings={history.bookings}/> : errors.includes("history") ? <DashboardError message="Không thể tải lịch sử khám gần đây."/> : <DashboardSkeleton className="h-64"/>}
    <QuickActions/>
  </div>
}
