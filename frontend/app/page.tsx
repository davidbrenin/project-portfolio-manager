import Link from "next/link";
import { buttonClass } from "@/components/ui/Button";

const AREAS = [
  {
    href: "/projects",
    title: "Projects",
    description: "Create and edit projects with budget, forecast cost, schedule, priority and progress.",
    action: "Open projects",
  },
  {
    href: "/employees",
    title: "Employees",
    description: "Manage the people available to staff projects and their weekly capacity.",
    action: "Open employees",
  },
  {
    href: "/resources",
    title: "Resources",
    description: "Plan weekly assignments, compare hours with capacity and resolve overloads.",
    action: "Open resources",
  },
  {
    href: "/risks",
    title: "Portfolio risks",
    description: "Review budget, schedule and staffing flags for a chosen reference date.",
    action: "Open portfolio risks",
  },
];

export default function OverviewPage() {
  return (
    <div className="space-y-8">
      <header className="max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-700">
          Milestone 3 · Portfolio risks
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-ink">Portfolio workspace</h1>
        <p className="mt-3 text-sm leading-6 text-slate-600">
          One place to see the projects Meridian Digital is running, the people available to
          deliver them, how their weekly hours compare with capacity and where budget, schedule
          and staffing risks need attention.
        </p>
      </header>

      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {AREAS.map((area) => (
          <li
            key={area.href}
            className="flex flex-col rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
          >
            <h2 className="text-lg font-semibold text-ink">{area.title}</h2>
            <p className="mt-2 flex-1 text-sm leading-6 text-slate-600">{area.description}</p>
            <Link href={area.href} className={`${buttonClass("secondary")} mt-5 self-start`}>
              {area.action}
            </Link>
          </li>
        ))}
      </ul>

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-base font-semibold text-ink">Included in this milestone</h2>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-slate-600">
          <li>Project and employee lists with create and edit forms.</li>
          <li>Weekly resource plan with capacity, assigned, available and overload hours.</li>
          <li>Assignment creation, editing and removal with confirmation.</li>
          <li>
            Portfolio risk page with reference-date checks, severity and the numbers behind every
            flag.
          </li>
          <li>Loading, empty, validation and API error states on every screen.</li>
        </ul>
        <h2 className="mt-6 text-base font-semibold text-ink">Planned for later milestones</h2>
        <p className="mt-2 text-sm text-slate-600">
          AI recommendations, decision approvals and schedule changes are outside milestone 3 and
          will be added when their milestones are approved.
        </p>
      </section>
    </div>
  );
}
