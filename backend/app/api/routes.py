from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse, JSONResponse
import io
import csv
import json

from app.core.config import get_settings
from app.core.runtime import build_metrics_service, build_orchestrator, build_repository
from app.models.schemas import (
    AnalyzeRequest,
    AnalyzeResponse,
    BrandMetricsResponse,
    BrandProfile,
    CitationAnalyticsResponse,
    CompetitorAnalysisResponse,
    DashboardSummaryResponse,
    EvidenceSearchResponse,
    GeoMetricPoint,
    HealthResponse,
    PromptSet,
    PromptSetExecutionResponse,
    ProviderComparisonCard,
    QueryRunResponse,
    Recommendation,
    RunDetailResponse,
    RunPromptRequest,
)
from app.core.runtime import build_catalog
from app.vem.entity_detection import BrandCatalog
from app.vem.query_engine import RunOrchestrator
from app.vem.storage import Repository
from app.vem.visibility import MetricsService, build_analysis_prompt, build_analyze_response, resolve_tracked_brand

router = APIRouter()
settings = get_settings()


@router.get("/health", response_model=HealthResponse)
async def health_check() -> HealthResponse:
    settings = get_settings()
    return HealthResponse(status="ok", app=settings.app_name)


@router.get("/v1/brands", response_model=list[BrandProfile])
async def list_brands(repository: Repository = Depends(build_repository)) -> list[BrandProfile]:
    return await repository.list_brands()


@router.post("/analyze", response_model=AnalyzeResponse)
@router.post("/v1/analyze", response_model=AnalyzeResponse)
async def analyze_brand(
    request: AnalyzeRequest,
    catalog: BrandCatalog = Depends(build_catalog),
    orchestrator: RunOrchestrator = Depends(build_orchestrator),
) -> AnalyzeResponse:
    tracked_brand = resolve_tracked_brand(
        request.brand,
        catalog,
        product=request.product,
        domain=request.domain,
    )
    run = await orchestrator.create_run(
        RunPromptRequest(
            prompt=build_analysis_prompt(request.query, tracked_brand),
            providers=request.providers,
            use_cache=request.use_cache,
            tracked_brands=[tracked_brand],
        )
    )
    return build_analyze_response(run, request.query, tracked_brand)


@router.get("/v1/prompt-sets", response_model=list[PromptSet])
async def list_prompt_sets(repository: Repository = Depends(build_repository)) -> list[PromptSet]:
    return await repository.list_prompt_sets()


@router.post("/v1/runs", response_model=QueryRunResponse)
async def create_run(request: RunPromptRequest, orchestrator: RunOrchestrator = Depends(build_orchestrator)) -> QueryRunResponse:
    return await orchestrator.create_run(request)


@router.get("/v1/runs/{run_id}", response_model=RunDetailResponse)
async def get_run(run_id: str, repository: Repository = Depends(build_repository), orchestrator: RunOrchestrator = Depends(build_orchestrator)) -> RunDetailResponse:
    run = await repository.get_run(run_id)
    if run is None:
        raise HTTPException(status_code=404, detail="Run not found")

    similar_responses = []
    if run.providers:
        first_provider = run.providers[0]
        if first_provider.evidence:
            anchor = first_provider.evidence[0]
            for match in await orchestrator.similar_evidence(anchor.brand_id, anchor.sentence_text, exclude_run_id=run_id):
                metadata = match.get("metadata", {})
                similar_responses.append(
                    {
                        "run_id": metadata.get("run_id", run_id),
                        "provider": metadata.get("provider", "openai"),
                        "brand_id": metadata.get("brand_id", anchor.brand_id),
                        "mention": metadata.get("mention", anchor.mention),
                        "sentiment_label": metadata.get("sentiment_label", "neutral"),
                        "sentiment_score": metadata.get("sentiment_score", 0.0),
                        "sentence_text": metadata.get("text", ""),
                        "similar_text": metadata.get("text", ""),
                    }
                )

    return RunDetailResponse(**run.model_dump(), similar_responses=similar_responses)


@router.get("/v1/brands/{brand_id}/metrics", response_model=BrandMetricsResponse)
async def get_brand_metrics(
    brand_id: str,
    days: int = Query(default=30, ge=1, le=365),
    metrics_service: MetricsService = Depends(build_metrics_service),
) -> BrandMetricsResponse:
    metrics = await metrics_service.get_brand_metrics(brand_id=brand_id, days=days)
    if metrics is None:
        raise HTTPException(status_code=404, detail="Brand not found")
    return metrics


@router.get("/v1/dashboard/summary", response_model=DashboardSummaryResponse)
async def get_dashboard_summary(
    brand_id: str = Query(..., min_length=2),
    days: int = Query(default=30, ge=1, le=365),
    metrics_service: MetricsService = Depends(build_metrics_service),
) -> DashboardSummaryResponse:
    summary = await metrics_service.get_dashboard_summary(brand_id=brand_id, days=days)
    if summary is None:
        raise HTTPException(status_code=404, detail="Brand not found")
    return summary


@router.get("/v1/providers/comparison", response_model=list[ProviderComparisonCard])
async def get_provider_comparison(
    brand_id: str = Query(..., min_length=2),
    days: int = Query(default=30, ge=1, le=365),
    metrics_service: MetricsService = Depends(build_metrics_service),
) -> list[ProviderComparisonCard]:
    summary = await metrics_service.get_brand_metrics(brand_id=brand_id, days=days)
    if summary is None:
        raise HTTPException(status_code=404, detail="Brand not found")
    return await metrics_service.get_provider_comparison(brand_id=brand_id, days=days)


@router.get("/v1/geo/metrics", response_model=list[GeoMetricPoint])
async def get_geo_metrics(
    brand_id: str = Query(..., min_length=2),
    days: int = Query(default=30, ge=1, le=365),
    metrics_service: MetricsService = Depends(build_metrics_service),
) -> list[GeoMetricPoint]:
    metrics = await metrics_service.get_geo_metrics(brand_id=brand_id, days=days)
    if metrics is None:
        raise HTTPException(status_code=404, detail="Brand not found")
    return metrics


@router.get("/v1/citations/analytics", response_model=CitationAnalyticsResponse)
async def get_citation_analytics(
    brand_id: str = Query(..., min_length=2),
    days: int = Query(default=30, ge=1, le=365),
    metrics_service: MetricsService = Depends(build_metrics_service),
) -> CitationAnalyticsResponse:
    analytics = await metrics_service.get_citation_analytics(brand_id=brand_id, days=days)
    if analytics is None:
        raise HTTPException(status_code=404, detail="Brand not found")
    return analytics


@router.get("/v1/competitors/analysis", response_model=CompetitorAnalysisResponse)
async def get_competitor_analysis(
    brand_id: str = Query(..., min_length=2),
    days: int = Query(default=30, ge=1, le=365),
    metrics_service: MetricsService = Depends(build_metrics_service),
) -> CompetitorAnalysisResponse:
    analysis = await metrics_service.get_competitor_analysis(brand_id=brand_id, days=days)
    if analysis is None:
        raise HTTPException(status_code=404, detail="Brand not found")
    return analysis


@router.get("/v1/recommendations", response_model=list[Recommendation])
async def get_recommendations(
    brand_id: str = Query(..., min_length=2),
    days: int = Query(default=30, ge=1, le=365),
    metrics_service: MetricsService = Depends(build_metrics_service),
) -> list[Recommendation]:
    metrics = await metrics_service.get_brand_metrics(brand_id=brand_id, days=days)
    if metrics is None:
        raise HTTPException(status_code=404, detail="Brand not found")
    return metrics.recommendations


@router.get("/v1/brands/{brand_id}/evidence")
async def get_brand_evidence(
    brand_id: str,
    repository: Repository = Depends(build_repository),
    metrics_service: MetricsService = Depends(build_metrics_service),
) -> dict:
    metrics = await metrics_service.get_brand_metrics(brand_id=brand_id, days=30)
    if metrics is None:
        raise HTTPException(status_code=404, detail="Brand not found")
    return {"brand_id": brand_id, "evidence": [item.model_dump() for item in metrics.recent_evidence]}


@router.get("/v1/evidence/search", response_model=EvidenceSearchResponse)
async def search_evidence(
    brand_id: str = Query(..., min_length=2),
    q: str = Query(default=""),
    provider: str | None = Query(default=None),
    sentiment: str | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    metrics_service: MetricsService = Depends(build_metrics_service),
) -> EvidenceSearchResponse:
    evidence = await metrics_service.search_evidence(
        brand_id=brand_id,
        query=q,
        provider=provider,
        sentiment=sentiment,
        page=page,
        page_size=page_size,
    )
    if evidence is None:
        raise HTTPException(status_code=404, detail="Brand not found")
    return evidence


@router.post("/v1/prompt-sets/{prompt_set_id}/execute", response_model=PromptSetExecutionResponse)
async def execute_prompt_set(
    prompt_set_id: str,
    limit: int = Query(default=settings.prompt_set_default_limit, ge=1, le=20),
    repository: Repository = Depends(build_repository),
    orchestrator: RunOrchestrator = Depends(build_orchestrator),
) -> PromptSetExecutionResponse:
    prompt_set = await repository.get_prompt_set(prompt_set_id)
    if prompt_set is None:
        raise HTTPException(status_code=404, detail="Prompt set not found")

    run_ids: list[str] = []
    for prompt in prompt_set.prompts[:limit]:
        run = await orchestrator.create_run(RunPromptRequest(prompt=prompt, prompt_set_id=prompt_set.id))
        run_ids.append(run.run_id)
    return PromptSetExecutionResponse(prompt_set=prompt_set, run_ids=run_ids)


@router.get("/v1/reports/export")
async def export_report(
    report_type: str = Query(..., min_length=1),
    format: str = Query("pdf"),
    brand_id: str | None = Query(default=None),
    days: int = Query(default=30, ge=1, le=365),
    repository: Repository = Depends(build_repository),
    metrics_service: MetricsService = Depends(build_metrics_service),
) -> StreamingResponse:
    # choose a brand if not provided
    if brand_id is None:
        brands = await repository.list_brands()
        if not brands:
            raise HTTPException(status_code=404, detail="No brands configured")
        brand_id = brands[0].id

    fmt = (format or "pdf").lower()
    if fmt not in ("pdf", "csv", "json"):
        raise HTTPException(status_code=400, detail="Unsupported format. Supported: pdf, csv, json")

    summary = await metrics_service.get_dashboard_summary(brand_id=brand_id, days=days)
    if summary is None:
        raise HTTPException(status_code=404, detail="Brand not found")

    filename_base = f"{brand_id}-{report_type.replace(' ', '_')}".lower()

    if fmt == "json":
        payload = json.dumps(summary.model_dump(), default=str, indent=2)
        payload_bytes = payload.encode("utf-8")
        headers = {"Content-Disposition": f'attachment; filename="{filename_base}.json"', "Content-Length": str(len(payload_bytes))}
        return StreamingResponse(io.BytesIO(payload_bytes), media_type="application/json", headers=headers)

    if fmt == "csv":
        out = io.StringIO()
        writer = csv.writer(out)
        writer.writerow(["section", "key", "value"])
        # KPIs
        for kpi in summary.kpis or []:
            writer.writerow(["kpi", kpi.label, str(kpi.value)])
        # Providers
        for card in summary.provider_cards or []:
            writer.writerow(["provider", card.display_name, str(getattr(card, "mention_rate", ""))])
        # Evidence
        for ev in summary.evidence or []:
            writer.writerow(["evidence", getattr(ev, "run_id", ""), getattr(ev, "sentence_text", "")[:200]])
        out.seek(0)
        csv_bytes = out.getvalue().encode("utf-8")
        headers = {"Content-Disposition": f'attachment; filename="{filename_base}.csv"', "Content-Length": str(len(csv_bytes))}
        return StreamingResponse(io.BytesIO(csv_bytes), media_type="text/csv", headers=headers)

    # PDF export using reportlab
    try:
        from reportlab.lib.pagesizes import letter
        from reportlab.pdfgen import canvas
    except Exception as exc:  # pragma: no cover - runtime dependency
        raise HTTPException(status_code=500, detail=f"PDF export dependency not available: {exc}")

    buffer = io.BytesIO()
    page_size = letter
    width, height = page_size
    c = canvas.Canvas(buffer, pagesize=page_size)
    y = height - 50
    c.setFont("Helvetica-Bold", 16)
    brand_name = getattr(summary.brand, "name", brand_id) if getattr(summary, "brand", None) else brand_id
    c.drawString(50, y, f"{report_type} - {brand_name}")
    y -= 28
    c.setFont("Helvetica", 10)
    c.drawString(50, y, f"Period: {summary.period_days} days")
    y -= 20

    c.setFont("Helvetica-Bold", 12)
    c.drawString(50, y, "KPIs")
    y -= 16
    c.setFont("Helvetica", 10)
    for kpi in summary.kpis or []:
        if y < 80:
            c.showPage()
            y = height - 50
        c.drawString(60, y, f"{kpi.label}: {kpi.value} — {kpi.subtitle}")
        y -= 14

    if y < 120:
        c.showPage()
        y = height - 50

    c.setFont("Helvetica-Bold", 12)
    c.drawString(50, y, "Providers")
    y -= 16
    c.setFont("Helvetica", 10)
    for card in summary.provider_cards or []:
        if y < 60:
            c.showPage()
            y = height - 50
        c.drawString(60, y, f"{card.display_name}: score {getattr(card, 'average_visibility_score', '')}, mentions {getattr(card, 'mention_rate', '')}")
        y -= 12

    c.showPage()
    c.save()
    buffer.seek(0)
    pdf_bytes = buffer.getvalue()
    headers = {"Content-Disposition": f'attachment; filename="{filename_base}.pdf"', "Content-Length": str(len(pdf_bytes))}
    return StreamingResponse(io.BytesIO(pdf_bytes), media_type="application/pdf", headers=headers)
