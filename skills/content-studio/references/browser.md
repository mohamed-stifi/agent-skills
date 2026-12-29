# Reading statistics from the browser

Read only. The user logs in with their own hands; never ask for a password in chat. Layouts change: if a page looks different, read its text and adapt.

## Method
1. Open your **own** tabs in the logged-in browser profile. A tab the user logged in on belongs to them and refuses navigation.
2. One page per call. Wait 3-6 s, then read `document.body.innerText`; several clicks in one call hit the 15 s limit.
3. One row per video and platform in `content/stats.csv`, with the reading time and the posting time (24 h clock, the page owner's time zone). Not seen = empty. Then `node content/stats.mjs check`.
4. Close your tabs.

## TikTok
| Page | What it has |
|---|---|
| `tiktok.com/tiktokstudio/content` | list: date, views, likes, comments, privacy; links `a[href*="/video/"]` |
| `tiktok.com/tiktokstudio/analytics/<videoId>/overview` | views, average watch, watched full, saves, shares, followers, where most people stopped, traffic sources |
| `tiktok.com/tiktokstudio/analytics/<videoId>/viewers` | age, gender, countries |

The percentage still watching at second 1 and 3 is in the chart, not in the page text: hover the chart or read the page's own analytics responses. If you cannot, write "not read".
Some fields say "being processed" for more than a day.

## Instagram
- `instagram.com/<page>/reels/`: links `a[href*="/reel/"]`, the text is the view count.
- Insights use a numeric id made from the reel's short code, in the page:
  `[...code].reduce((n,c)=>n*64n+BigInt('ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'.indexOf(c)),0n)`
  then `instagram.com/insights/media/<id>/`: views, viewers, likes, comments, saves, shares, follows.
- Average watch time, retention and countries were not on the web page: ask the user for a phone screenshot.

## Facebook
- `web.facebook.com/professional_dashboard/content/content_library/`: list with views, viewers, interactions, average watch, 3 s views.
- Details: the row's `a[href*="content/insights"]`. Labels are in the account's language.

## YouTube
- `studio.youtube.com/channel/<id>/videos/short`: the list. Links `a[href*="/video/"]`.
- `studio.youtube.com/video/<id>/analytics/tab-overview/period-default`: views, watch hours, "stayed to watch", likes, traffic, countries. The first period shown may not be "Since published": check the label.
- Average watch time = watch hours x 3600 / views, only when both cover the same period.
