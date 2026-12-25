import type { Assignment, Employee, EmployeeWeekLoad, Project, WeeklyLoad } from "@/lib/types";

export interface WeeklyLoadInput {
  weekStart: string;
  employees: Employee[];
  projects: Project[];
  assignments: Assignment[];
}

export function buildWeeklyLoad({
  weekStart,
  employees,
  projects,
  assignments,
}: WeeklyLoadInput): WeeklyLoad {
  const projectNames = new Map(projects.map((project) => [project.id, project.name]));

  const loads: EmployeeWeekLoad[] = [...employees]
    .sort((left, right) => left.id - right.id)
    .map((employee) => {
      const employeeAssignments = assignments
        .filter(
          (assignment) =>
            assignment.week_start === weekStart && assignment.employee_id === employee.id,
        )
        .sort((left, right) => left.id - right.id);

      const assignedHours = employeeAssignments.reduce(
        (total, assignment) => total + assignment.hours,
        0,
      );
      const capacity = employee.weekly_capacity_hours;

      return {
        employee_id: employee.id,
        name: employee.name,
        role: employee.role,
        capacity_hours: capacity,
        assigned_hours: assignedHours,
        overload_hours: Math.max(0, assignedHours - capacity),
        available_hours: Math.max(0, capacity - assignedHours),
        assignments: employeeAssignments.map((assignment) => ({
          assignment_id: assignment.id,
          project_id: assignment.project_id,
          project_name: projectNames.get(assignment.project_id) ?? `Project ${assignment.project_id}`,
          hours: assignment.hours,
        })),
      };
    });

  return { week_start: weekStart, employees: loads };
}
