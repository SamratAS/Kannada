# Kannada Daily

Start with **Day 60 on Friday, 1 January 2027 at 8:00 AM IST**. The last automatic feed post is Day 365 on 2 November 2027. Each of the 306 scheduled dates has one lesson. Automation starts off.

## Update your existing website

1. Unzip the GitHub package. In GitHub Desktop, clone [SamratAS/Kannada](https://github.com/SamratAS/Kannada) or open your existing clone and pull the latest main branch. Keep a copy of any uncommitted changes.
2. Copy the **contents** into the repository root, alongside the existing README. Replace the old index.html with the new one after reviewing any edits you have made. Keep the fonts, automation, tests and hidden .github folders. If your file manager hides dot folders, show hidden files. Leave the repository's .git folder alone.
3. Review, commit and push the changes to main. If you use a pull request, merge it into main. The workflow path must be `.github/workflows/kannada-daily.yml`. Uploading the ZIP alone will not run it.
4. Check [GitHub Pages settings](https://github.com/SamratAS/Kannada/settings/pages) and open [your studio](https://samratas.github.io/Kannada/). The existing site uses the repository root. Confirm the [Actions tab](https://github.com/SamratAS/Kannada/actions) shows Kannada Daily. The workflow needs permission to write images and the public run history to a separate branch called `kannada-delivery`.

Manual Instagram marks from the original planner use the same browser storage key, `kn_ig`. Open the original GitHub Pages address in the same browser to retain them. A different domain, private preview or new browser has independent local marks. The new date plan fixes Day 60 to 1 January. It preserves the earlier cards and leaves the old stored start date alone. Review past marks because the original app recorded handoffs as posted.

## Connect your Creator account

1. Open [Meta for Developers](https://developers.facebook.com/apps/). Create or select a Meta business app with the Instagram API and Instagram Login. Use your own professional Instagram account. Add it as a tester and accept the invitation if prompted. Meta's [getting started guide](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-instagram-login/get-started) covers account access.
2. Grant `instagram_business_basic` and `instagram_business_content_publish`. In the app dashboard, open Instagram, select API setup with Instagram business login, and generate a token for the correct account. Use the long-lived Instagram user token. Keep tokens out of this repository, browser code, chat and screenshots.
3. Save two **repository secrets** in [Actions secrets](https://github.com/SamratAS/Kannada/settings/secrets/actions).

| Name | Value |
| --- | --- |
| IG_USERNAME | Your Instagram handle, with or without @ |
| IG_ACCESS_TOKEN | The long-lived token from the app dashboard |

4. Go to [Actions → Kannada Daily](https://github.com/SamratAS/Kannada/actions/workflows/kannada-daily.yml). Select **Run workflow** on main and choose **preview**. Download the preview artifact and review the JPEG and caption. Run **check** next to verify that the token belongs to your expected username. Neither step publishes. The account check confirms identity only. Meta verifies publishing permission during a live post.
5. When ready to allow public daily posts, create the **repository variable** `KANNADA_LIVE` with the exact value `true` in [Actions variables](https://github.com/SamratAS/Kannada/settings/variables/actions). Do this before the first run. The next scheduled run uses the lesson for that calendar date. Use `false` to pause future runs. To stop work already in progress, cancel the active workflow and check Instagram.

The site never asks for a password or token. GitHub runs the schedule while your phone is offline. It publishes the floral 1080 × 1350 JPEG and caption to your Instagram **feed**. Story and Classic exports are manual. Instagram needs a public JPEG. Each due image and the dates and results of runs will be publicly readable on the delivery branch of this public repository. No WhatsApp contacts or account tokens belong there.

## Keep posting through November

- Dashboard tokens generally last 60 days. If you prefer manual renewal, replace IG_ACCESS_TOKEN before expiry. Check it monthly and promptly replace any revoked token. [Meta token renewal guide](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-instagram-login/business-login)
- **Optional automatic renewal** uses another repository secret, `IG_SECRET_WRITER`. It must be a fine-grained GitHub token limited to this repository with repository Secrets read and write access. This authorizes updates to repository secrets. Omit it if you prefer to rotate manually. Choose an expiry you can maintain and review workflow edits. The scheduled job attempts renewal every 28 days from Day 60, starting 29 January, after a successful run. Check the Actions logs if a renewal fails. Renew an expired token through Meta.
- The [scheduled trigger](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule) targets 02:30 UTC every day. GitHub can delay or skip a run. Verify the workflow stays enabled, particularly after long periods of repository inactivity. The website reads public run history, which may be cached. Check Actions for the current state.
- Only **publish** can make a manual live run. It requires KANNADA_LIVE to be true, the date to be within the series and the time to be at least 8:00 AM IST. It never publishes earlier dates in bulk. If a run is missed, use publish on the same day or share the missed card manually.
- A successful post is recorded once per day. Before publishing, the workflow checks recent Instagram captions for the same day number and date. Local browser checkboxes do not control the job. If manually posting, pause the workflow first and check the feed.
- If a run shows **check** in `kannada-run.json` on the delivery branch, the request may have reached Instagram. Inspect the feed before retrying. If the post exists, set that day's value to `"published"` in the feed object. Only if you have verified it failed, remove that day's entry and retry on the same date. Preserve the other entries. A failed first check does not block the next day's lesson.

## Share one card on WhatsApp

1. Open the studio in Chrome on your Android phone. Choose the lesson, Feed or Story, and the style.
2. Tap the green **Share** beside **WhatsApp groups**. Choose WhatsApp in the phone’s share sheet, then select a chat or group. Check the picture and caption before tapping **Send**. Only you can choose the recipient or send the message.
3. If an in-app browser blocks file sharing, use **Open this card in Chrome** or **Copy card link**. Open the link in your phone’s browser and tap **Share** again. The link preserves the day, format and style.
4. If the browser lacks file sharing, read the note below the green button. **Share** will either copy the image or download it and open WhatsApp with the caption. Paste the picture into your chat or attach it from Downloads. If the new tab was blocked, tap **Open WhatsApp**. Check the caption in the photo preview, as some app versions separate or omit text. You can copy the caption from the studio as a backup.

For Instagram feed posts, copy your caption before sharing. Mark a post as sent only after you check it in the app.

## Schedule your existing WhatsApp groups

In **Schedule → WhatsApp**, select **Prepare cards**, then **Save ZIP**. Extract the images and matching caption files. The rolling list covers dates up to two weeks ahead, leaving at least ten minutes before the selected time. Cards marked queued or sent are excluded.

1. In each WhatsApp group, attach the dated image. Add its text if desired. Check the group and audience.
2. Press and hold **Send**. Choose the card's date and **8:00 AM** in India time, then confirm. If your version lacks scheduling on the image screen, use **Text draft** and schedule from the chat. The text link includes only the caption.
3. Check WhatsApp's scheduled messages. Mark **Queued** in the planner after scheduling the message in all intended groups. Mark **WhatsApp sent** after you verify delivery. These checkboxes only update this device. Changing them never sends or cancels a message.
4. Return regularly for the next batch. New members who join after you draft a scheduled message may miss it. Reference the [WhatsApp scheduling guide](https://faq.whatsapp.com/26520821867570209/?cms_platform=android) and [Meta's Groups API requirements](https://developers.facebook.com/documentation/business-messaging/whatsapp/groups).

## Local checks

Use Node 24 from the repository root. Only the JPEG renderer requires the locked npm dependency.

```sh
npm ci --prefix automation --ignore-scripts --no-fund --no-audit
node --test tests/*.test.cjs
node automation/render.cjs 60
```

The tests use local mocks and no credentials. The renderer writes post.jpg and caption.txt. For the browser interface, open index.html or run `python -m http.server 8000` locally. Native sharing depends on HTTPS or a supported secure context.

The word list is preserved from [the original Kannada project](https://github.com/SamratAS/Kannada/blob/ed4cc35ce7a30ab775c1ac4c5e1a66b38b953129/index.html). DM Sans and Noto Sans Kannada are distributed under the SIL Open Font License in fonts/OFL.txt.
