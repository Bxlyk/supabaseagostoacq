import HRHeader from "@/components/space/dashboard-shell-13/hr-header";
import QuickStats from "@/components/space/dashboard-shell-13/quick-stats";
import InterviewTracker from "@/components/space/dashboard-shell-13/interview-tracker";
import WorkingFormat from "@/components/space/dashboard-shell-13/working-format";
import WorkActivity from "@/components/space/dashboard-shell-13/work-activity";
import Departments from "@/components/space/dashboard-shell-13/departments";
import HRCalendar from "@/components/space/dashboard-shell-13/hr-calendar";
import LeaveRequests from "@/components/space/dashboard-shell-13/leave-requests";
import type { BackOfficeHomeData, BackOfficeRole } from "@/components/space/dashboard-shell-13/types";

export default function BackOfficeHome({ data, role }: { data: BackOfficeHomeData; role: BackOfficeRole }) {
    const hiresHref = role === "admin" ? "/admin/hires" : undefined;

    return (
        // --hr-accent is the single highlight colour (cards, today marker); change it here to retheme the shell
        <div
            className="contain-layout mx-auto w-full max-w-7xl p-4 md:p-6 [--hr-accent:var(--color-teal-100)] [--hr-accent-strong:var(--color-teal-400)] dark:[--hr-accent:var(--color-teal-200)] dark:[--hr-accent-strong:var(--color-teal-300)]"
            id="dashboard-shell-13"
        >
            <h1 className="sr-only">{role === "admin" ? "Admin overview" : "Staff overview"}</h1>
            <div className="grid grid-cols-12 gap-4">
                <div className="lg:col-span-9 col-span-12">
                    <HRHeader
                        firstName={data.firstName}
                        seekers={data.seekers}
                        hiresThisMonth={data.hiresThisMonth}
                        openRoles={data.openRoles}
                        pipeline={data.pipeline}
                    />
                </div>
                <div className="lg:col-span-3 col-span-12">
                    <LeaveRequests applicants={data.pendingApplicants} moreHref={hiresHref} />
                </div>

                {/* Bento: stats column | interviews + job types over schedule | activity column */}
                <div className="lg:col-span-3 md:col-span-6 col-span-12 lg:row-span-2">
                    <QuickStats
                        avgDaysToFill={data.avgDaysToFill}
                        openRoles={data.openRoles}
                        feesThisMonth={data.feesThisMonth}
                        feesChangePct={data.feesChangePct}
                        invoiceRun={data.invoiceRun}
                        reviewHref={hiresHref ?? "/staff"}
                    />
                </div>
                <div className="lg:col-span-3 md:col-span-6 col-span-12">
                    <InterviewTracker interviews={data.interviewsToday} />
                </div>
                <div className="lg:col-span-3 md:col-span-6 col-span-12">
                    <WorkingFormat split={data.jobTypes} />
                </div>
                <div className="lg:col-span-3 md:col-span-6 col-span-12 lg:row-span-2 flex flex-col gap-4">
                    <WorkActivity counts={data.chatActivity} total={data.messagesLast28Days} />
                    <Departments clients={data.clients} />
                </div>
                <div className="lg:col-span-6 col-span-12">
                    <HRCalendar
                        weekStart={data.weekStart}
                        todayIndex={data.todayIndex}
                        schedule={data.schedule}
                        schedulable={data.schedulable}
                    />
                </div>
            </div>
        </div>
    );
}
