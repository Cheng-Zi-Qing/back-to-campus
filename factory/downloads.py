import http.client
import time
import urllib.error
import urllib.request

AGENT = {"User-Agent": "campus-map-fetch/1.0"}
PAUSES_BEFORE_TRYING = (0, 5, 15, 30, 60, 120, 240)

NOT_WORTH_REPEATING = 400


class Refused(RuntimeError):
    def __init__(self, code):
        super().__init__(f"the server refused the request: {code}")
        self.code = code


def download(url, body=None, is_whole=lambda content: True):
    for pause in PAUSES_BEFORE_TRYING:
        if pause:
            print(f"busy or interrupted, trying again in {pause} s: {url.split('?')[0]}", flush=True)
        time.sleep(pause)
        try:
            content = urllib.request.urlopen(urllib.request.Request(url, data=body, headers=AGENT), timeout=180).read()
            if is_whole(content):
                return content
            failure = RuntimeError(f"unfinished answer: {content[-300:].decode(errors='replace')}")
        except urllib.error.HTTPError as error:
            if error.code == NOT_WORTH_REPEATING:
                raise Refused(error.code) from error
            failure = error
        except (OSError, http.client.HTTPException) as error:
            failure = error
    raise RuntimeError(f"download failed: {url}") from failure


def kept(folder, name, fetch):
    path = folder / name
    if not path.exists():
        folder.mkdir(parents=True, exist_ok=True)
        unfinished = folder / f"{name}.part"
        unfinished.write_bytes(fetch())
        unfinished.replace(path)
    return path.read_bytes()
