# Technical traps already met

| Sign | Cause | Do |
|---|---|---|
| Old picture after a failed render | the command after `;` or a pipe hid the error | `set -o pipefail`, `&&`, and check the file time |
| "INSTALLED" or "done" printed after an error | `cmd \| tail && echo done` tests `tail` | same |
| zsh "no matches found" | zsh stops on a pattern without a file | quote the pattern, or run in `bash` |
| `timeout: command not found` | macOS has none | the tool's own option (`yt-dlp --socket-timeout 15`) |
| uv or model cache "not permitted" | sandbox | `UV_CACHE_DIR` and `HF_HOME` inside the project |
| Browser or port error while rendering | sandbox | run only the render command outside it |
| Render browser does not start | machine very busy | check `uptime`; `CONCURRENCY=2 nice -n 10`; one render at a time |
| Sound clips after encoding | AAC raises peaks after the limiter | measure the final MP4, leave room before encoding |
| yt-dlp 403 | temporary | run once more, then stop |
| A page refuses automated reading | the site's choice | use another source; no fake browser identity |
| Long wait on a render | sleep loops | a background command that notifies when it ends |
| Cover is wrong on the platform | the platform takes frame 0 | upload `cover.png` or choose the frame by hand |
