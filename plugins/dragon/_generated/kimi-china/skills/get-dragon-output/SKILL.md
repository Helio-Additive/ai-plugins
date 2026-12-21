---
name: get-dragon-output
description: Download a completed Helio Dragon artifact safely without opening or overwriting G-code files.
---

Use this skill when the user explicitly asks to download an artifact from a completed Dragon run.

Helio enables restricted engineering exports per account, including for selected enterprise users. Use only the connected Dragon tools with the signed-in account. Request only the specified files, original or optimized variant, and layers. Ask for any missing selection needed to identify the requested data. Never fetch engineering files during routine status checks.

Check the connected `get_dragon_run` input schema for `artifact`. When supported, pass the exact workflow `identity` and one `artifact` object per requested file. Omit `include_warping_summary`. The response holds only `identity`, `operation`, and `artifact`; it carries no run status or results.

* Set `kind` to `MESH` for a standard mesh, `EXTRA_MESH` for an extended mesh, `CONTACTS` for the contact graph, `EXTRUSION_PATHS` for extrusion paths, `COORDINATES` for coordinates, or `THERMAL_HISTORY` for a layer's thermal history.
* Set `variant` to `ORIGINAL` for Assess. For Enhance, only meshes and thermal histories also support `OPTIMIZED`. Supply `layer` only for thermal histories, using the exact nonnegative Dragon layer number without conversion.
* If the selector is unsupported, explain that this connection cannot retrieve it. Account permissions are unknown.
* If `artifact.status` is `DENIED`, explain that the account lacks access and stop that request. If the export is disabled for this account, explain that Helio must enable it. Never seek other credentials or use a different API to bypass the decision.
* If `artifact.status` is `NOT_AVAILABLE`, report that the requested file is unavailable. A missing link alone does not establish why a file is unavailable.
* Only use `artifact.url` when `artifact.status` is `READY`. Continue at step 3 and keep engineering files separate from printable G-code.
1. For print or preview files, call `get_dragon_run` first unless a fresh completed result is already in the conversation. Check the requested role in `printFile` or `previewFile` and download only when its `status` is `READY`, from the result field that its `urlField` names. `MISSING` means that file is unavailable. For Assess, the print file is the unchanged original upload (`status` `UNCHANGED`) identified by `printFile.gcodeId`. Use the caller's original, never a replacement. For Enhance, the print file is `optimizedGcodeUrl`. For preview only, the field is `thermalIndexGcodeUrl` for Assess or `optimizedGcodeWithThermalIndexesUrl` for Enhance. Never send a preview to a printer. If the role is unclear, ask which file the user wants.
2. If no ready URL exists, report that the artifact is unavailable. Never construct a download URL.
3. Give each download a distinct filename identifying its role, variant, and layer where applicable. Preserve the file extension. Stream to a private temporary file, then publish atomically without replacing existing files. Retry transient failures up to seven total attempts with a 180-second inactivity timeout. Never open, preview, or fetch G-code through a browser or load its contents into memory or chat.
4. Pass the complete HTTPS time-limited URL over standard input, never as a process argument. Do not add authorization headers, expose it, or persist it. Never overwrite an existing file: reserve a collision-free private file with exclusive creation, then write through that same open file descriptor for the entire transfer. Do not reserve a path, close it, and then use `curl --output` (or another downloader) to reopen that path.

Use this reusable helper after setting `download_url`, `destination`, and a safe metadata-derived `filename`. It preserves the extension and uses macOS-style duplicate names (`output.gcode`, `output 1.gcode`, and so on); substitute the destination OS convention where it is known. It reports HTTP failures, streams rather than buffering the artifact, and removes only its own partial file on failure.

```sh
printf '%s' "$download_url" | python3 -c '
import os
import sys
import secrets
from contextlib import contextmanager
import time
import http.client
import urllib.error
import urllib.request
import urllib.parse
from pathlib import Path

destination, filename = sys.argv[1:]
download_url = sys.stdin.read().strip()
initial_target = urllib.parse.urlsplit(download_url)
if initial_target.scheme != "https" or not initial_target.hostname:
    raise RuntimeError("artifact URL must use HTTPS")
class HTTPSOnlyRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        target = urllib.parse.urlsplit(newurl)
        if target.scheme != "https" or not target.hostname:
            raise RuntimeError("artifact redirect must use HTTPS")
        return super().redirect_request(req, fp, code, msg, headers, newurl)
directory = Path(destination)
source_name = Path(filename)
suffix = source_name.suffix
stem = source_name.name[:-len(suffix)] if suffix else source_name.name

def transfer(output):
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}), HTTPSOnlyRedirect())
    with opener.open(download_url, timeout=180) as response:
        raw_length = response.headers.get("Content-Length")
        if raw_length is None:
            expected_length = None
        else:
            raw_length = raw_length.strip()
            if not raw_length or not raw_length.isascii() or not all(character in "0123456789" for character in raw_length):
                raise RuntimeError("artifact returned an invalid Content-Length")
            expected_length = int(raw_length)
        total = 0
        while block := response.read(1024 * 1024):
            total += len(block)
            output.write(block)
        if expected_length is not None and total < expected_length:
            raise EOFError("artifact ended before its declared Content-Length")
        if expected_length is not None and total > expected_length:
            raise RuntimeError("artifact exceeded its declared Content-Length")
        if total == 0:
            raise RuntimeError("empty download")

@contextmanager
def private_file():
    folder = directory / (".dragon-" + secrets.token_hex(16))
    folder.mkdir(mode=0o700)
    partial = folder / "partial"
    try:
        yield partial
    finally:
        partial.unlink(missing_ok=True)
        folder.rmdir()

with private_file() as partial:
    for attempt in range(7):
        delay = (attempt + 1) * 5
        try:
            with os.fdopen(os.open(partial, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), "wb") as output:
                transfer(output)
            break
        except urllib.error.HTTPError as error:
            if error.code not in (408, 429) and error.code < 500:
                raise RuntimeError("artifact download failed") from None
        except (EOFError, http.client.IncompleteRead):
            delay = (attempt + 1) * 0.1
        except (ConnectionError, TimeoutError, urllib.error.URLError):
            pass
        except Exception:
            raise RuntimeError("artifact download failed") from None
        if attempt == 6:
            raise RuntimeError("artifact download failed")
        partial.unlink()
        time.sleep(delay)
    for number in range(0, 1_000_000):
        name = source_name.name if number == 0 else f"{stem} {number}{suffix}"
        output_path = directory / name
        try:
            os.link(partial, output_path)
            break
        except FileExistsError:
            continue
    else:
        raise RuntimeError("could not reserve an output filename")

print(output_path)
' "$destination" "$filename"

```

1. Confirm successful helper exit and a nonempty output file. On failure, remove only the partial file created by this attempt. If the URL expired, request a fresh link from the same Dragon tool for the same account and artifact. Retry once only if it returns a new link.

Return the local path and file size. For print downloads, keep the original source G-code separate and recommend reviewing optimized speeds before printing. Never automatically print or replace source files.
