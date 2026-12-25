"""Connection threading behaviour and concurrent request handling.

FastAPI runs sync dependencies and sync endpoints in a worker thread pool, so a
request's connection can be opened, used and closed on different threads.
"""

from __future__ import annotations

import threading
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from app import database
from app.models import repository

PROJECT_ROW = {
    "name": "Threaded Project",
    "budget_cents": 1000,
    "forecast_cost_cents": 900,
    "start_date": "2027-02-01",
    "deadline": "2027-02-10",
    "priority": "low",
    "progress": 5,
}


def test_request_scoped_connection_is_usable_from_another_thread(db_path: Path):
    connection = database.connect(db_path)
    database.init_schema(connection)
    errors: list[BaseException] = []

    def use_connection():
        try:
            repository.insert_project(connection, PROJECT_ROW)
            connection.commit()
            repository.list_projects(connection)
        except BaseException as exc:  # noqa: BLE001 - reported through the assertion below
            errors.append(exc)

    worker = threading.Thread(target=use_connection)
    worker.start()
    worker.join()

    try:
        assert errors == []
        assert [project["name"] for project in repository.list_projects(connection)] == [
            "Threaded Project"
        ]
    finally:
        connection.close()


def test_connection_can_be_closed_on_a_different_thread(db_path: Path):
    connection = database.connect(db_path)
    database.init_schema(connection)
    errors: list[BaseException] = []

    def close_connection():
        try:
            connection.close()
        except BaseException as exc:  # noqa: BLE001 - reported through the assertion below
            errors.append(exc)

    worker = threading.Thread(target=close_connection)
    worker.start()
    worker.join()

    assert errors == []


def test_concurrent_read_requests_succeed(client):
    def fetch(_: int):
        return client.get("/projects")

    with ThreadPoolExecutor(max_workers=8) as pool:
        responses = list(pool.map(fetch, range(24)))

    assert {response.status_code for response in responses} == {200}
    assert all(len(response.json()) == 5 for response in responses)


def test_concurrent_write_requests_are_all_persisted(client):
    def create(index: int):
        return client.post("/projects", json={**PROJECT_ROW, "name": f"Concurrent {index}"})

    with ThreadPoolExecutor(max_workers=4) as pool:
        responses = list(pool.map(create, range(8)))

    assert [response.status_code for response in responses] == [201] * 8
    names = {project["name"] for project in client.get("/projects").json()}
    assert {f"Concurrent {index}" for index in range(8)} <= names
