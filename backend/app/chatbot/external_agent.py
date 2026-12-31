"""External OpenAPI / REST sub-agent with granular allowed-method guardrails."""

import base64
import json
import logging
import re
import time
from typing import Any
from urllib.parse import urlencode

import httpx
from langchain_core.language_models.chat_models import BaseChatModel
from langchain_core.messages import SystemMessage, ToolMessage
from langchain_core.runnables import RunnableConfig
from langchain_core.tools import tool
from langgraph.graph import END
from langgraph.types import Command
from pydantic import BaseModel, Field

from app.chatbot.state import GraphState, data_sources_store, extract_text
from app.llm import create_llm
from app.models import (
    ExternalEndpointSpec,
    ExternalServiceSpec,
    ParamSpec,
    RestDataSourceConfig,
)

logger = logging.getLogger(__name__)

_spec_cache: dict[str, ExternalServiceSpec] = {}


def clear_spec_cache(key: str | None = None) -> None:
    if key:
        _spec_cache.pop(key, None)
    else:
        _spec_cache.clear()


def is_openapi_spec(data: Any) -> bool:
    return isinstance(data, dict) and (
        isinstance(data.get("openapi"), str) or isinstance(data.get("swagger"), str)
    )


def convert_openapi_to_external_spec(
    source_id: str, openapi_data: dict[str, Any]
) -> ExternalServiceSpec:
    info = openapi_data.get("info") if isinstance(openapi_data.get("info"), dict) else {}
    name = info.get("title") if isinstance(info.get("title"), str) else source_id
    description = (
        info.get("description")
        if isinstance(info.get("description"), str)
        else f"Auto-discovered OpenAPI spec for {source_id}"
    )

    endpoints: list[ExternalEndpointSpec] = []
    paths = openapi_data.get("paths")
    if isinstance(paths, dict):
        for path, methods in paths.items():
            if not isinstance(methods, dict):
                continue
            for method, operation in methods.items():
                method_lower = method.lower()
                if method_lower not in {"get", "post", "put", "patch", "delete"}:
                    continue
                if not isinstance(operation, dict):
                    continue

                op_id = operation.get("operationId")
                endpoint_id = (
                    op_id
                    if isinstance(op_id, str) and op_id
                    else f"{method_lower}-{re.sub(r'[^a-zA-Z0-9]', '-', path)}"
                )
                endpoint_desc = (
                    operation.get("summary")
                    or operation.get("description")
                    or f"{method.upper()} {path}"
                )

                path_params: list[ParamSpec] = []
                query_params: list[ParamSpec] = []
                for param in operation.get("parameters") or []:
                    if not isinstance(param, dict):
                        continue
                    p_name = param.get("name")
                    if not isinstance(p_name, str) or not p_name:
                        continue
                    p_in = param.get("in")
                    p_desc = str(param.get("description") or "")
                    p_req = (
                        bool(param["required"])
                        if isinstance(param.get("required"), bool)
                        else (p_in == "path")
                    )
                    schema = (
                        param.get("schema")
                        if isinstance(param.get("schema"), dict)
                        else {}
                    )
                    p_type = str(schema.get("type") or "string")
                    spec = ParamSpec(
                        name=p_name, description=p_desc, required=p_req, type=p_type
                    )
                    if p_in == "path":
                        path_params.append(spec)
                    elif p_in == "query":
                        query_params.append(spec)

                body_schema: dict[str, Any] | None = None
                req_body = operation.get("requestBody")
                if isinstance(req_body, dict):
                    content = req_body.get("content")
                    if isinstance(content, dict):
                        app_json = content.get("application/json")
                        if isinstance(app_json, dict) and isinstance(
                            app_json.get("schema"), dict
                        ):
                            body_schema = app_json["schema"]

                endpoints.append(
                    ExternalEndpointSpec(
                        id=endpoint_id,
                        method=method.upper(),  # type: ignore[arg-type]
                        path=path,
                        description=str(endpoint_desc),
                        pathParams=path_params or None,
                        queryParams=query_params or None,
                        bodySchema=body_schema,
                    )
                )

    return ExternalServiceSpec(name=name, description=description, endpoints=endpoints)


async def fetch_service_spec(source_id: str, spec_url: str) -> ExternalServiceSpec:
    async with httpx.AsyncClient(timeout=15.0) as client:
        resp = await client.get(spec_url)
        resp.raise_for_status()
        data = resp.json()

    if is_openapi_spec(data):
        return convert_openapi_to_external_spec(source_id, data)
    return ExternalServiceSpec.model_validate(data)


async def get_spec_for_source(
    source_cfg: RestDataSourceConfig,
) -> ExternalServiceSpec | None:
    cache_key = source_cfg.specUrl or source_cfg.id
    raw_spec = _spec_cache.get(cache_key)

    if raw_spec is None and source_cfg.specUrl:
        try:
            raw_spec = await fetch_service_spec(source_cfg.id, source_cfg.specUrl)
            _spec_cache[cache_key] = raw_spec
        except Exception:
            logger.exception(
                "[external_agent] Failed to fetch spec for %s", source_cfg.id
            )
            return None

    if raw_spec is None:
        return None

    if source_cfg.allowedMethods:
        allowed = {m.upper() for m in source_cfg.allowedMethods}
        return ExternalServiceSpec(
            name=raw_spec.name,
            description=raw_spec.description,
            endpoints=[
                ep for ep in raw_spec.endpoints if ep.method.upper() in allowed
            ],
        )
    return raw_spec


async def execute_rest_query(
    source_cfg: RestDataSourceConfig,
    endpoint_id: str,
    args: dict[str, Any],
) -> dict[str, Any]:
    start = time.perf_counter()
    spec = await get_spec_for_source(source_cfg)
    if spec is None:
        return {
            "success": False,
            "error": {"message": f"No spec available for data source {source_cfg.id}"},
            "data": None,
        }

    endpoint = next((ep for ep in spec.endpoints if ep.id == endpoint_id), None)
    if endpoint is None:
        return {
            "success": False,
            "error": {
                "message": (
                    f"Endpoint {endpoint_id} not found in spec for {source_cfg.id}"
                )
            },
            "data": None,
        }

    if source_cfg.allowedMethods:
        allowed = [m.upper() for m in source_cfg.allowedMethods]
        if endpoint.method.upper() not in allowed:
            return {
                "success": False,
                "error": {
                    "message": (
                        f"Operation '{endpoint.method}' is not permitted for data "
                        f"source '{source_cfg.id}'. Allowed operations: "
                        f"[{', '.join(source_cfg.allowedMethods)}]."
                    )
                },
                "data": None,
            }

    url = f"{source_cfg.baseUrl.rstrip('/')}{endpoint.path}"
    path_args = args.get("path")
    if endpoint.pathParams and isinstance(path_args, dict):
        for key, val in path_args.items():
            url = url.replace(f"{{{key}}}", str(val)).replace(f":{key}", str(val))

    query_args = args.get("query")
    if endpoint.queryParams and isinstance(query_args, dict) and query_args:
        qs = urlencode({k: str(v) for k, v in query_args.items()})
        if qs:
            url = f"{url}?{qs}"

    headers: dict[str, str] = {
        "Content-Type": "application/json",
        **(source_cfg.headers or {}),
    }
    if source_cfg.auth:
        if source_cfg.auth.type == "bearer":
            headers["Authorization"] = f"Bearer {source_cfg.auth.token}"
        elif source_cfg.auth.type == "api_key":
            header_name = source_cfg.auth.headerName or "x-api-key"
            headers[header_name] = source_cfg.auth.token
        elif source_cfg.auth.type == "basic":
            b64 = base64.b64encode(source_cfg.auth.token.encode("utf-8")).decode(
                "ascii"
            )
            headers["Authorization"] = f"Basic {b64}"

    json_body = (
        args.get("body")
        if endpoint.method.upper() != "GET" and args.get("body") is not None
        else None
    )

    try:
        async with httpx.AsyncClient(timeout=20.0) as client:
            resp = await client.request(
                endpoint.method.upper(),
                url,
                headers=headers,
                json=json_body,
            )
        elapsed_ms = round((time.perf_counter() - start) * 1000)

        if resp.status_code >= 400:
            try:
                err_body: Any = resp.json()
            except Exception:
                err_body = resp.text
            return {
                "success": False,
                "error": {
                    "message": f"HTTP {resp.status_code}: {json.dumps(err_body)}",
                    "status": resp.status_code,
                },
                "metadata": {
                    "source_id": source_cfg.id,
                    "endpoint_id": endpoint_id,
                    "query_time_ms": elapsed_ms,
                },
                "data": None,
            }

        return {
            "success": True,
            "data": resp.json(),
            "metadata": {
                "source_id": source_cfg.id,
                "endpoint_id": endpoint_id,
                "query_time_ms": elapsed_ms,
            },
        }
    except Exception as exc:
        elapsed_ms = round((time.perf_counter() - start) * 1000)
        return {
            "success": False,
            "error": {"message": str(exc)},
            "metadata": {
                "source_id": source_cfg.id,
                "endpoint_id": endpoint_id,
                "query_time_ms": elapsed_ms,
            },
            "data": None,
        }


class QueryRestParams(BaseModel):
    path: dict[str, Any] | None = Field(default=None, description="Path parameters.")
    query: dict[str, Any] | None = Field(default=None, description="Query parameters.")
    body: dict[str, Any] | None = Field(default=None, description="Request body JSON.")


class QueryRestInput(BaseModel):
    source_id: str = Field(..., description="The ID of the data source to query.")
    endpoint_id: str = Field(
        ...,
        description="The ID of the endpoint to call (discoverable via list_sources).",
    )
    params: QueryRestParams | None = Field(
        default=None, description="Parameters for the request."
    )


@tool("list_sources")
async def list_sources(config: RunnableConfig) -> str:
    """List all configured external data sources and their available endpoints.

    ALWAYS run this first if you don't know the exact source_id and endpoint_id.
    """
    conversation_id = (config.get("configurable") or {}).get("thread_id")
    if not conversation_id:
        return json.dumps({"success": False, "error": "Missing conversation ID"})

    raw_sources = data_sources_store.get(conversation_id) or []
    if not raw_sources:
        return json.dumps({"sources": [], "message": "No data sources configured."})

    sources_info: list[dict[str, Any]] = []
    for raw in raw_sources:
        ds = RestDataSourceConfig.model_validate(raw)
        spec = await get_spec_for_source(ds)
        sources_info.append(
            {
                "id": ds.id,
                "baseUrl": ds.baseUrl,
                "name": spec.name if spec else ds.id,
                "description": spec.description if spec else "REST API",
                "allowedOperations": ds.allowedMethods
                or ["GET", "POST", "PUT", "PATCH", "DELETE"],
                "endpoints": [
                    ep.model_dump(exclude_none=True, exclude={"bodySchema"})
                    for ep in (spec.endpoints if spec else [])
                ],
            }
        )
    return json.dumps({"sources": sources_info}, indent=2)


@tool("query_rest", args_schema=QueryRestInput)
async def query_rest(
    source_id: str,
    endpoint_id: str,
    config: RunnableConfig,
    params: QueryRestParams | None = None,
) -> str:
    """Query a REST API data source configured for this conversation."""
    conversation_id = (config.get("configurable") or {}).get("thread_id")
    if not conversation_id:
        return json.dumps({"success": False, "error": "Missing conversation ID"})

    raw_sources = data_sources_store.get(conversation_id) or []
    matched = next((s for s in raw_sources if s.get("id") == source_id), None)
    if matched is None:
        return json.dumps(
            {
                "success": False,
                "error": f"Data source '{source_id}' not found for this conversation.",
            }
        )

    ds = RestDataSourceConfig.model_validate(matched)
    args = params.model_dump(exclude_none=True) if params else {}
    result = await execute_rest_query(ds, endpoint_id, args)
    return json.dumps(result, indent=2)


EXTERNAL_SYSTEM_PROMPT = """You are a data retrieval specialist.
Your role is to help the user find information from connected external APIs.

AVAILABLE TOOLS:
- list_sources: List all configured external APIs and their available endpoints.
- query_rest: Query a specific REST API endpoint.

RULES:
1. If you don't know the exact source_id or endpoint_id, ALWAYS call list_sources first.
2. Read the endpoint documentation carefully to understand which path or query parameters to pass.
3. If a query fails, check the error message and retry with corrected parameters if appropriate.
4. Summarize the retrieved data in a human-friendly format to answer the user's question directly.
5. You are running server-side, so you execute these requests directly via your tools. No need to ask the user to confirm read operations."""


def make_external_node(llm: BaseChatModel | None = None):
    cached_bound: Any = (
        llm.bind_tools([list_sources, query_rest]) if llm is not None else None
    )

    def get_bound() -> Any:
        nonlocal cached_bound
        if cached_bound is None:
            cached_bound = create_llm().bind_tools([list_sources, query_rest])
        return cached_bound

    async def external_subgraph_node(
        state: GraphState, config: RunnableConfig
    ) -> Command:
        bound_llm = get_bound()
        messages_with_system = [
            SystemMessage(content=EXTERNAL_SYSTEM_PROMPT),
            *state.get("messages", []),
        ]
        response = await bound_llm.ainvoke(messages_with_system, config)
        response_text = extract_text(response.content)

        tool_calls = getattr(response, "tool_calls", None) or []
        if tool_calls:
            current_response = response
            for _ in range(3):
                active_calls = getattr(current_response, "tool_calls", None) or []
                if not active_calls:
                    break

                tool_messages: list[ToolMessage] = []
                for tc in active_calls:
                    tc_name = tc.get("name", "")
                    tc_id = tc.get("id") or "unknown"
                    tc_args = tc.get("args") or {}
                    try:
                        if tc_name == "list_sources":
                            res = await list_sources.ainvoke(tc_args, config)
                        elif tc_name == "query_rest":
                            res = await query_rest.ainvoke(tc_args, config)
                        else:
                            res = json.dumps({"error": f"Unknown tool: {tc_name}"})
                        content_str = res if isinstance(res, str) else json.dumps(res)
                    except Exception as exc:
                        content_str = json.dumps({"error": str(exc)})

                    tool_messages.append(
                        ToolMessage(
                            tool_call_id=tc_id,
                            name=tc_name,
                            content=content_str,
                        )
                    )

                messages_with_system.append(current_response)
                messages_with_system.extend(tool_messages)
                current_response = await bound_llm.ainvoke(messages_with_system, config)

            response_text = extract_text(current_response.content)
            return Command(
                goto=END,
                update={
                    "messages": [current_response],
                    "final_response": response_text,
                },
            )

        return Command(
            goto=END,
            update={
                "messages": [response],
                "final_response": response_text,
            },
        )

    return external_subgraph_node
