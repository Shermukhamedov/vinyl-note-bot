import asyncio
import hmac
import logging
import math
import os
import shutil
import tempfile
from pathlib import Path
from typing import Any, Optional

import httpx
from fastapi import BackgroundTasks, FastAPI, Header, HTTPException
from pydantic import BaseModel, Field

from vinyl import (
    VIDEO_SIZE,
    build_disc_and_overlay,
    get_audio_info,
    mux_video_note_segment,
    render_spin_loop,
)

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
)
logger = logging.getLogger("vinyl-renderer")

RENDER_SHARED_SECRET = os.getenv("RENDER_SHARED_SECRET", "").strip()
TELEGRAM_BOT_TOKEN = os.getenv("TELEGRAM_BOT_TOKEN", "").strip()
MAX_SPLIT_PARTS = 5

app = FastAPI(title="Vinyl Note Renderer")


class PreferencesPayload(BaseModel):
    style: str = "center_label"
    labelScale: Optional[int] = None
    discColor: str = "#141418"
    tonearm: bool = True
    rpm: float = 12.0
    longAudioMode: str = "trim"


class RenderJobPayload(BaseModel):
    jobId: str
    chatId: int
    replyToMessageId: Optional[int] = None
    statusMessageId: Optional[int] = None
    workerBaseUrl: Optional[str] = None
    audioFileId: str
    audioFileName: str = "audio.mp3"
    audioMimeType: Optional[str] = None
    audioDurationHintSec: Optional[float] = None
    photoFileId: Optional[str] = None
    photoKind: Optional[str] = None
    preferences: PreferencesPayload = Field(default_factory=PreferencesPayload)


def verify_bearer(authorization: Optional[str]) -> bool:
    if not RENDER_SHARED_SECRET:
        return True
    if not authorization or not authorization.startswith("Bearer "):
        return False
    provided = authorization[7:].strip()
    return hmac.compare_digest(provided, RENDER_SHARED_SECRET)


async def download_telegram_file(
    client: httpx.AsyncClient,
    file_id: str,
    worker_base_url: Optional[str],
) -> bytes:
    if TELEGRAM_BOT_TOKEN:
        info_res = await client.post(
            f"https://api.telegram.org/bot{TELEGRAM_BOT_TOKEN}/getFile",
            json={"file_id": file_id},
        )
        info_res.raise_for_status()
        file_path = info_res.json().get("result", {}).get("file_path")
        if not file_path:
            raise RuntimeError(f"Telegram getFile returned no file_path for {file_id}")
        file_res = await client.get(
            f"https://api.telegram.org/file/bot{TELEGRAM_BOT_TOKEN}/{file_path}"
        )
        file_res.raise_for_status()
        return file_res.content

    if not worker_base_url:
        raise RuntimeError("Neither TELEGRAM_BOT_TOKEN nor workerBaseUrl is configured")

    headers = {}
    if RENDER_SHARED_SECRET:
        headers["authorization"] = f"Bearer {RENDER_SHARED_SECRET}"
    res = await client.get(
        f"{worker_base_url.rstrip('/')}/internal/file/{file_id}",
        headers=headers,
    )
    res.raise_for_status()
    return res.content


async def call_telegram_json(
    client: httpx.AsyncClient,
    method: str,
    payload: dict[str, Any],
    worker_base_url: Optional[str],
) -> dict[str, Any]:
    if TELEGRAM_BOT_TOKEN:
        res = await client.post(
            f"https://api.telegram.org/bot{TELEGRAM_BOT_TOKEN}/{method}",
            json=payload,
        )
        return res.json()

    if not worker_base_url:
        raise RuntimeError("No Telegram transport configured")
    headers = {}
    if RENDER_SHARED_SECRET:
        headers["authorization"] = f"Bearer {RENDER_SHARED_SECRET}"
    res = await client.post(
        f"{worker_base_url.rstrip('/')}/internal/tg/{method}",
        headers=headers,
        json=payload,
    )
    return res.json()


async def send_video_note(
    client: httpx.AsyncClient,
    chat_id: int,
    video_path: Path,
    duration_sec: int,
    reply_to_message_id: Optional[int],
    worker_base_url: Optional[str],
) -> dict[str, Any]:
    data: dict[str, str] = {
        "chat_id": str(chat_id),
        "duration": str(max(1, min(60, duration_sec))),
        "length": str(VIDEO_SIZE),
    }
    if reply_to_message_id:
        data["reply_to_message_id"] = str(reply_to_message_id)

    with open(video_path, "rb") as f:
        files = {"video_note": ("vinyl-note.mp4", f, "video/mp4")}
        if TELEGRAM_BOT_TOKEN:
            res = await client.post(
                f"https://api.telegram.org/bot{TELEGRAM_BOT_TOKEN}/sendVideoNote",
                data=data,
                files=files,
            )
            res.raise_for_status()
            return res.json()

        if not worker_base_url:
            raise RuntimeError("No Telegram transport configured")
        headers = {}
        if RENDER_SHARED_SECRET:
            headers["authorization"] = f"Bearer {RENDER_SHARED_SECRET}"
        res = await client.post(
            f"{worker_base_url.rstrip('/')}/internal/tg/sendVideoNote",
            headers=headers,
            data=data,
            files=files,
        )
        res.raise_for_status()
        return res.json()


async def process_render_job(job: RenderJobPayload) -> None:
    work_dir = Path(tempfile.mkdtemp(prefix=f"vinyl_{job.jobId[:8]}_"))
    logger.info(
        "Starting render job %s (chat=%s, labelScale=%s, discColor=%s, photoKind=%s)",
        job.jobId,
        job.chatId,
        job.preferences.labelScale,
        job.preferences.discColor,
        job.photoKind,
    )

    try:
        async with httpx.AsyncClient(timeout=httpx.Timeout(180.0, connect=20.0)) as client:
            stop_heartbeat = asyncio.Event()

            async def chat_action_heartbeat() -> None:
                while not stop_heartbeat.is_set():
                    try:
                        await call_telegram_json(
                            client,
                            "sendChatAction",
                            {"chat_id": job.chatId, "action": "record_video_note"},
                            job.workerBaseUrl,
                        )
                    except Exception:
                        pass
                    try:
                        await asyncio.wait_for(stop_heartbeat.wait(), timeout=4.5)
                    except asyncio.TimeoutError:
                        pass

            heartbeat_task = asyncio.create_task(chat_action_heartbeat())
            try:
                # 1. Download audio and optional cover photo/sticker in parallel
                async def _fetch_cover() -> Optional[bytes]:
                    if not job.photoFileId:
                        return None
                    try:
                        return await download_telegram_file(
                            client, job.photoFileId, job.workerBaseUrl
                        )
                    except Exception as cover_err:
                        logger.warning("Could not download cover %s: %s", job.photoFileId, cover_err)
                        return None

                audio_bytes, cover_bytes = await asyncio.gather(
                    download_telegram_file(client, job.audioFileId, job.workerBaseUrl),
                    _fetch_cover(),
                )
                ext = Path(job.audioFileName).suffix.lower() or ".mp3"
                audio_path = work_dir / f"input{ext}"
                audio_path.write_bytes(audio_bytes)

                # 2. Build vinyl disc + overlay images in worker thread AND probe audio info in parallel
                prefs = job.preferences
                label_scale = (
                    prefs.labelScale
                    if prefs.labelScale is not None
                    else (100 if prefs.style == "full_disc" else 38)
                )
                disc_path = work_dir / "disc.png"
                overlay_path = work_dir / "overlay.png"

                _, (total_dur, audio_codec) = await asyncio.gather(
                    asyncio.to_thread(
                        build_disc_and_overlay,
                        disc_path,
                        overlay_path,
                        label_scale=label_scale,
                        disc_color=prefs.discColor,
                        tonearm=prefs.tonearm,
                        cover_bytes=cover_bytes,
                        photo_kind=job.photoKind,
                    ),
                    get_audio_info(audio_path),
                )

                # 3. Determine segments (Trim 60s vs Split into 60s parts)
                if total_dur <= 0 and job.audioDurationHintSec:
                    total_dur = float(job.audioDurationHintSec)
                if total_dur <= 0:
                    total_dur = 15.0

                if prefs.longAudioMode == "split" and total_dur > 60.0:
                    part_count = min(MAX_SPLIT_PARTS, math.ceil(total_dur / 60.0))
                    segments = [
                        (i * 60.0, min(60.0, total_dur - i * 60.0))
                        for i in range(part_count)
                        if total_dur - i * 60.0 >= 0.8
                    ]
                else:
                    segments = [(0.0, min(60.0, total_dur))]

                # 4. Render ONE single 360-degree spin loop and reuse it across all segments
                loop_path = work_dir / "spin_loop.mp4"
                await render_spin_loop(disc_path, overlay_path, loop_path, rpm=prefs.rpm)

                # 5. Fast stream-copy mux + upload for each Video Note segment
                for idx, (start_sec, seg_dur) in enumerate(segments):
                    out_mp4 = work_dir / f"part_{idx + 1}.mp4"
                    await mux_video_note_segment(
                        loop_path,
                        audio_path,
                        out_mp4,
                        start_sec=start_sec,
                        duration_sec=seg_dur,
                        audio_codec=audio_codec,
                    )
                    await call_telegram_json(
                        client,
                        "sendChatAction",
                        {"chat_id": job.chatId, "action": "upload_video_note"},
                        job.workerBaseUrl,
                    )
                    res = await send_video_note(
                        client,
                        job.chatId,
                        out_mp4,
                        int(round(seg_dur)),
                        job.replyToMessageId if idx == 0 else None,
                        job.workerBaseUrl,
                    )
                    if not res.get("ok"):
                        raise RuntimeError(f"Telegram sendVideoNote error: {res.get('description', res)}")

                # 6. Clean up status message
                if job.statusMessageId:
                    await call_telegram_json(
                        client,
                        "deleteMessage",
                        {"chat_id": job.chatId, "message_id": job.statusMessageId},
                        job.workerBaseUrl,
                    )

                logger.info("Finished render job %s (%d part(s))", job.jobId, len(segments))
            finally:
                stop_heartbeat.set()
                heartbeat_task.cancel()
                try:
                    await heartbeat_task
                except asyncio.CancelledError:
                    pass

    except Exception as exc:
        logger.exception("Render job %s failed", job.jobId)
        try:
            async with httpx.AsyncClient(timeout=20.0) as client:
                err_text = f"⚠️ Could not press your vinyl note.\nDetails: {str(exc)[:300]}"
                if job.statusMessageId:
                    await call_telegram_json(
                        client,
                        "editMessageText",
                        {
                            "chat_id": job.chatId,
                            "message_id": job.statusMessageId,
                            "text": err_text,
                        },
                        job.workerBaseUrl,
                    )
                else:
                    await call_telegram_json(
                        client,
                        "sendMessage",
                        {"chat_id": job.chatId, "text": err_text},
                        job.workerBaseUrl,
                    )
        except Exception:
            logger.exception("Failed sending error status back to Telegram")
    finally:
        shutil.rmtree(work_dir, ignore_errors=True)


@app.get("/health")
async def health() -> dict[str, Any]:
    return {
        "ok": True,
        "service": "vinyl-note-renderer",
        "version": "1.2.2",
        "features": ["static_stickers", "label_scale_0_100", "custom_disc_color", "single_loop_fast_render"],
    }


@app.post("/render", status_code=202)
async def enqueue_render(
    job: RenderJobPayload,
    background_tasks: BackgroundTasks,
    authorization: Optional[str] = Header(default=None),
) -> dict[str, Any]:
    if not verify_bearer(authorization):
        raise HTTPException(status_code=403, detail="Forbidden")
    background_tasks.add_task(process_render_job, job)
    return {"ok": True, "accepted": True, "jobId": job.jobId}
