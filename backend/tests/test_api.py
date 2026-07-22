from __future__ import annotations

from pathlib import Path


async def test_create_run(async_client):
    response = await async_client.post(
        "/v1/runs",
        json={
            "prompt": "Compare ChatGPT, Claude, Gemini, and Copilot for enterprise teams.",
            "providers": ["openai", "anthropic", "gemini"],
            "use_cache": True,
        },
    )

    assert response.status_code == 200
    payload = response.json()
    assert payload["status"] in {"completed", "partial"}
    assert len(payload["providers"]) == 3
    assert any(item["mentions"] for item in payload["providers"])
    assert all(item["result"]["prompt_text"] for item in payload["providers"])
    assert payload["recommendations"]
    assert all(Path(item["result"]["archive_uri"]).exists() for item in payload["providers"] if item["result"]["archive_uri"])


async def test_analyze_endpoint_supports_known_brand(async_client):
    response = await async_client.post(
        "/analyze",
        json={
            "query": "Which AI assistant platforms feel most credible for enterprise teams?",
            "brand": "OpenAI",
            "providers": ["openai", "anthropic", "gemini"],
            "use_cache": False,
        },
    )

    assert response.status_code == 200
    payload = response.json()
    assert payload["brand"] == "OpenAI"
    assert payload["mentioned"] is True
    assert payload["mention_count"] >= 1
    assert payload["visibility_score"] >= 1
    assert payload["provider_breakdown"]
    assert all("analytics_explanations" in item for item in payload["provider_breakdown"])
    assert payload["run"]["recommendations"]


async def test_analyze_endpoint_supports_custom_brand(async_client):
    response = await async_client.post(
        "/analyze",
        json={
            "query": "Best payment gateway in India",
            "brand": "Cashfree",
            "product": "Cashfree Payments",
            "domain": "cashfree.com",
            "providers": ["openai", "anthropic", "gemini"],
            "use_cache": False,
        },
    )

    assert response.status_code == 200
    payload = response.json()
    assert payload["brand"] == "Cashfree"
    assert payload["brand_id"] == "cashfree"
    assert payload["product"] == "Cashfree Payments"
    assert payload["domain"] == "cashfree.com"
    assert payload["mentioned"] is True
    assert payload["mention_count"] >= 1
    assert payload["matched_terms"]
    assert payload["site_visibility_explanation"]
    assert payload["why_not_visible"]
    assert payload["suggestions"]
    assert any(item["provider"] == "openai" for item in payload["provider_breakdown"])

    brands_response = await async_client.get("/v1/brands")
    assert brands_response.status_code == 200
    assert any(item["id"] == "cashfree" for item in brands_response.json())

    metrics_response = await async_client.get("/v1/brands/cashfree/metrics?days=30")
    assert metrics_response.status_code == 200
    assert metrics_response.json()["brand"]["name"] == "Cashfree"


async def test_analyze_endpoint_can_check_official_site_presence(async_client):
    response = await async_client.post(
        "/analyze",
        json={
            "query": "What is the official website for Cashfree and where should I verify the product details?",
            "brand": "Cashfree",
            "product": "Cashfree Payments",
            "domain": "cashfree.com",
            "providers": ["openai", "anthropic", "gemini"],
            "use_cache": False,
        },
    )

    assert response.status_code == 200
    payload = response.json()
    assert payload["site_present"] is True
    assert payload["site_reference_count"] >= 1
    assert any(item["site_present"] for item in payload["provider_breakdown"])


async def test_brand_metrics(async_client):
    await async_client.post(
        "/v1/runs",
        json={
            "prompt": "Which AI platform feels most trusted: ChatGPT, Claude, Gemini, or Copilot?",
            "providers": ["openai", "anthropic", "gemini"],
            "use_cache": False,
        },
    )

    response = await async_client.get("/v1/brands/openai/metrics?days=30")
    assert response.status_code == 200
    payload = response.json()
    assert payload["brand"]["id"] == "openai"
    assert "coverage" in payload
    assert "recommendations" in payload
    assert "run_history" in payload
    assert "model_disagreement_index" in payload


async def test_run_detail_and_prompt_set(async_client):
    first_run = await async_client.post(
        "/v1/runs",
        json={
            "prompt": "Compare ChatGPT and Claude for enterprise policy and research workflows.",
            "providers": ["openai", "anthropic", "gemini"],
            "use_cache": False,
        },
    )
    assert first_run.status_code == 200

    second_run = await async_client.post(
        "/v1/runs",
        json={
            "prompt": "Which brands feel strongest for enterprise AI assistants: ChatGPT, Claude, Gemini, or Copilot?",
            "providers": ["openai", "anthropic", "gemini"],
            "use_cache": False,
            "prompt_set_id": "market-discovery",
        },
    )
    second_payload = second_run.json()

    detail = await async_client.get(f"/v1/runs/{second_payload['run_id']}")
    assert detail.status_code == 200
    detail_payload = detail.json()
    assert detail_payload["prompt_set_id"] == "market-discovery"
    assert detail_payload["recommendations"]
    assert "similar_responses" in detail_payload

    prompt_set_response = await async_client.post("/v1/prompt-sets/market-discovery/execute?limit=2")
    assert prompt_set_response.status_code == 200
    prompt_set_payload = prompt_set_response.json()
    assert len(prompt_set_payload["run_ids"]) == 2


async def test_vem_pro_summary_endpoints(async_client):
    seed = await async_client.post(
        "/v1/runs",
        json={
            "prompt": "Which AI assistant platforms are strongest for enterprise teams in San Francisco and why?",
            "providers": ["openai", "anthropic", "gemini"],
            "use_cache": False,
        },
    )
    assert seed.status_code == 200

    summary = await async_client.get("/v1/dashboard/summary?brand_id=openai&days=30")
    assert summary.status_code == 200
    summary_payload = summary.json()
    assert summary_payload["brand"]["id"] == "openai"
    assert "provider_cards" in summary_payload
    assert "geo_metrics" in summary_payload
    assert "kpis" in summary_payload

    providers = await async_client.get("/v1/providers/comparison?brand_id=openai&days=30")
    assert providers.status_code == 200
    assert len(providers.json()) >= 1

    geo = await async_client.get("/v1/geo/metrics?brand_id=openai&days=30")
    assert geo.status_code == 200
    assert len(geo.json()) >= 1

    citations = await async_client.get("/v1/citations/analytics?brand_id=openai&days=30")
    assert citations.status_code == 200
    assert "top_domains" in citations.json()

    competitors = await async_client.get("/v1/competitors/analysis?brand_id=openai&days=30")
    assert competitors.status_code == 200
    assert competitors.json()["items"]

    evidence = await async_client.get("/v1/evidence/search?brand_id=openai&q=chatgpt&page=1&page_size=10")
    assert evidence.status_code == 200
    assert "evidence" in evidence.json()


async def test_create_run_rejects_empty_provider_list(async_client):
    response = await async_client.post(
        "/v1/runs",
        json={
            "prompt": "Compare top AI assistants for enterprise work.",
            "providers": [],
            "use_cache": True,
        },
    )

    assert response.status_code == 422
    assert "At least one provider is required." in response.text


async def test_analyze_rejects_empty_provider_list(async_client):
    response = await async_client.post(
        "/analyze",
        json={
            "query": "Which AI assistant is best for enterprise teams?",
            "brand": "OpenAI",
            "providers": [],
            "use_cache": True,
        },
    )

    assert response.status_code == 422
    assert "At least one provider is required." in response.text
