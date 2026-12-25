"""SQL persistence for projects, employees and assignments."""

from __future__ import annotations

import sqlite3

PROJECT_COLUMNS = (
    "name",
    "budget_cents",
    "forecast_cost_cents",
    "start_date",
    "deadline",
    "priority",
    "progress",
)
EMPLOYEE_COLUMNS = ("name", "role", "weekly_capacity_hours")
ASSIGNMENT_COLUMNS = ("project_id", "employee_id", "week_start", "hours")


def count_rows(connection: sqlite3.Connection, table: str) -> int:
    return int(connection.execute(f"SELECT COUNT(*) FROM {table}").fetchone()[0])


def get_metadata(connection: sqlite3.Connection, key: str) -> str | None:
    row = connection.execute("SELECT value FROM app_metadata WHERE key = ?", (key,)).fetchone()
    return None if row is None else row["value"]


def set_metadata(connection: sqlite3.Connection, key: str, value: str) -> None:
    connection.execute(
        "INSERT INTO app_metadata (key, value) VALUES (?, ?) "
        "ON CONFLICT (key) DO UPDATE SET value = excluded.value",
        (key, value),
    )


def _placeholders(columns: tuple[str, ...]) -> str:
    return ", ".join("?" for _ in columns)


def _row_to_dict(row: sqlite3.Row | None) -> dict | None:
    return None if row is None else dict(row)


def _select(connection: sqlite3.Connection, table: str, columns: tuple[str, ...], record_id: int) -> dict | None:
    row = connection.execute(
        f"SELECT id, {', '.join(columns)} FROM {table} WHERE id = ?", (record_id,)
    ).fetchone()
    return _row_to_dict(row)


def _insert(
    connection: sqlite3.Connection,
    table: str,
    columns: tuple[str, ...],
    data: dict,
    record_id: int | None,
) -> int | None:
    """Insert a row, keeping the supplied id when given. Returns None on id conflict."""
    values = [data[column] for column in columns]
    if record_id is None:
        cursor = connection.execute(
            f"INSERT INTO {table} ({', '.join(columns)}) VALUES ({_placeholders(columns)})",
            values,
        )
        return int(cursor.lastrowid)
    cursor = connection.execute(
        f"INSERT INTO {table} (id, {', '.join(columns)}) "
        f"VALUES (?, {_placeholders(columns)}) ON CONFLICT (id) DO NOTHING",
        [record_id, *values],
    )
    return record_id if cursor.rowcount == 1 else None


def list_projects(connection: sqlite3.Connection) -> list[dict]:
    rows = connection.execute(
        f"SELECT id, {', '.join(PROJECT_COLUMNS)} FROM projects ORDER BY id"
    ).fetchall()
    return [dict(row) for row in rows]


def get_project(connection: sqlite3.Connection, project_id: int) -> dict | None:
    return _select(connection, "projects", PROJECT_COLUMNS, project_id)


def insert_project(connection: sqlite3.Connection, data: dict, project_id: int | None = None) -> int | None:
    return _insert(connection, "projects", PROJECT_COLUMNS, data, project_id)


def update_project(connection: sqlite3.Connection, project_id: int, data: dict) -> dict | None:
    assignments = ", ".join(f"{column} = ?" for column in PROJECT_COLUMNS)
    connection.execute(
        f"UPDATE projects SET {assignments} WHERE id = ?",
        [data[column] for column in PROJECT_COLUMNS] + [project_id],
    )
    return get_project(connection, project_id)


def list_employees(connection: sqlite3.Connection) -> list[dict]:
    rows = connection.execute(
        f"SELECT id, {', '.join(EMPLOYEE_COLUMNS)} FROM employees ORDER BY id"
    ).fetchall()
    return [dict(row) for row in rows]


def get_employee(connection: sqlite3.Connection, employee_id: int) -> dict | None:
    return _select(connection, "employees", EMPLOYEE_COLUMNS, employee_id)


def insert_employee(connection: sqlite3.Connection, data: dict, employee_id: int | None = None) -> int | None:
    return _insert(connection, "employees", EMPLOYEE_COLUMNS, data, employee_id)


def update_employee(connection: sqlite3.Connection, employee_id: int, data: dict) -> dict | None:
    assignments = ", ".join(f"{column} = ?" for column in EMPLOYEE_COLUMNS)
    connection.execute(
        f"UPDATE employees SET {assignments} WHERE id = ?",
        [data[column] for column in EMPLOYEE_COLUMNS] + [employee_id],
    )
    return get_employee(connection, employee_id)


def list_assignments(connection: sqlite3.Connection, week_start: str | None = None) -> list[dict]:
    query = f"SELECT id, {', '.join(ASSIGNMENT_COLUMNS)} FROM assignments"
    if week_start is None:
        rows = connection.execute(f"{query} ORDER BY id").fetchall()
    else:
        rows = connection.execute(f"{query} WHERE week_start = ? ORDER BY id", (week_start,)).fetchall()
    return [dict(row) for row in rows]


def get_assignment(connection: sqlite3.Connection, assignment_id: int) -> dict | None:
    return _select(connection, "assignments", ASSIGNMENT_COLUMNS, assignment_id)


def find_assignment(
    connection: sqlite3.Connection,
    project_id: int,
    employee_id: int,
    week_start: str,
    exclude_id: int | None = None,
) -> dict | None:
    """Return the assignment holding this employee/project/week combination."""
    row = connection.execute(
        f"SELECT id, {', '.join(ASSIGNMENT_COLUMNS)} FROM assignments "
        "WHERE employee_id = ? AND project_id = ? AND week_start = ? AND id IS NOT ?",
        (employee_id, project_id, week_start, exclude_id),
    ).fetchone()
    return _row_to_dict(row)


def insert_assignment(connection: sqlite3.Connection, data: dict, assignment_id: int | None = None) -> int | None:
    return _insert(connection, "assignments", ASSIGNMENT_COLUMNS, data, assignment_id)


def update_assignment(connection: sqlite3.Connection, assignment_id: int, data: dict) -> dict | None:
    assignments = ", ".join(f"{column} = ?" for column in ASSIGNMENT_COLUMNS)
    connection.execute(
        f"UPDATE assignments SET {assignments} WHERE id = ?",
        [data[column] for column in ASSIGNMENT_COLUMNS] + [assignment_id],
    )
    return get_assignment(connection, assignment_id)


def delete_assignment(connection: sqlite3.Connection, assignment_id: int) -> None:
    connection.execute("DELETE FROM assignments WHERE id = ?", (assignment_id,))


def list_assignments_with_project_name(connection: sqlite3.Connection, week_start: str) -> list[dict]:
    rows = connection.execute(
        "SELECT assignments.id, assignments.project_id, assignments.employee_id, "
        "assignments.week_start, assignments.hours, projects.name AS project_name "
        "FROM assignments JOIN projects ON projects.id = assignments.project_id "
        "WHERE assignments.week_start = ? ORDER BY assignments.id",
        (week_start,),
    ).fetchall()
    return [dict(row) for row in rows]
