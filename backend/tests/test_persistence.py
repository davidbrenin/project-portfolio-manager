"""Persistence across backend restarts."""

from __future__ import annotations

from fastapi.testclient import TestClient

from app.main import create_app


def test_created_and_edited_records_survive_restart(settings):
    with TestClient(create_app(settings)) as first_client:
        created = first_client.post(
            "/projects",
            json={
                "name": "Restart Proof",
                "budget_cents": 100000,
                "forecast_cost_cents": 90000,
                "start_date": "2027-02-01",
                "deadline": "2027-02-28",
                "priority": "low",
                "progress": 5,
            },
        ).json()
        assert first_client.patch("/projects/2", json={"progress": 55}).status_code == 200
        assert first_client.patch(
            "/employees/3", json={"weekly_capacity_hours": 24}
        ).status_code == 200

    with TestClient(create_app(settings)) as second_client:
        assert second_client.get(f"/projects/{created['id']}").json() == created
        assert second_client.get("/projects/2").json()["progress"] == 55
        assert second_client.get("/employees/3").json()["weekly_capacity_hours"] == 24
        assert len(second_client.get("/projects").json()) == 6
        assert len(second_client.get("/employees").json()) == 5


def test_database_file_is_created_at_configured_path(settings):
    assert not settings.db_path.exists()

    with TestClient(create_app(settings)):
        pass

    assert settings.db_path.exists()
