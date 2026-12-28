# Reading statistics from the browser

Read only. The user logs in with their own hands; never ask for a password in chat. Layouts change: if a page looks different, read its text and adapt.

## Method
1. Open your **own** tabs in the logged-in browser profile. A tab the user logged in on belongs to them and refuses navigation.
2. One page per call. Wait 3-6 s, then read `document.body.innerText`; several clicks in one call hit the 15 s limit.
3. Write the reading time, and hours since posting, next to every number. Compare videos at the same age only.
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

## What to conclude
- Main number: of the people still there at second 1, how many reach second 3.
- Left in the first 3 s → the hook. Left in the middle → shorten or strengthen. Finished without reacting → the ending or the topic.
- Views, likes and countries of one video are noise. Write "hypothesis", the evidence and the test. Name what else differed (platform, hour, cover, length).
- A posting hour is a hypothesis until this page has several videos per time slot.
- Do not delete and repost a video that is still getting views; a new post starts from zero.
