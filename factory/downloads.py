import http.client
import time
import urllib.request

AGENT = {"User-Agent": "campus-map-fetch/1.0"}
PAUSES_BEFORE_TRYING = (0, 2, 5, 10, 20)


def download(url, body=None):
    for pause in PAUSES_BEFORE_TRYING:
        time.sleep(pause)
        try:
            return urllib.request.urlopen(urllib.request.Request(url, data=body, headers=AGENT), timeout=180).read()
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
