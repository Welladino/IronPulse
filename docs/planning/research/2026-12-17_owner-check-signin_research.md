# Research Brief

## Topic
- owner-check-signin

## Question
- A friend set up their own sheet and script, then got the script's refusal page ("This isn't your IronPulse sheet") when signing in from welladino-ironpulse.netlify.app. Why can a real owner fail the owner check, and how do we get new users through setup reliably without letting anyone but the owner sign in?

## Summary
- The check (`active user == effective user`, non-empty) is right, but Google only tells a consumer script **who is looking** when the viewer is the owner *and* the request carries the owner's Google session. With several Google accounts in one browser, Google uses the default (first) account. If that isn't the owner, the script sees an empty address and refuses. Not being signed in to Google at all in that browser (another browser, a phone, a private window) does the same. These are the likely causes for the friend.
- The old refusal page couldn't tell these apart and only said "use a window with one account". It now says what Google saw and gives steps.
- A second weakness turned up: the forum fix for this error is "set Execute as: User accessing the web app". That makes active == effective for **every** visitor, so the old check would let anyone in. The script now pins the owner's address (`OWNER_EMAIL`) on `setup` or the first sign-in, and refuses anyone else.

## Sources
- `apps-script/Code.gs` (`visitor_`, `signInPage_`), `apps-script/appsscript.json` (`USER_DEPLOYING`, `ANYONE_ANONYMOUS`, `userinfo.email` scope).
- Feasibility test of 2026-12-12 (project memory): sign-in worked for a Workspace account and a personal Gmail, **only** in a browser profile signed in to that one account; multi-account browsers failed.
- Google, [Class Session](https://developers.google.com/apps-script/class_session): the active user's address is blank where security policy doesn't allow it, e.g. a web app deployed to execute as the developer, unless the viewer is the developer or in the same Workspace domain.
- [getActiveUser vs getEffectiveUser](https://sites.google.com/view/appsscripts/web-apps/getactiveuser-vs-geteffectiveuser): with Execute as Me and access Anyone, the owner gets their address, everyone else gets nothing.
- Apps Script community: [multiple accounts bug in add-ons](https://discuss.google.dev/t/how-is-everyone-handling-the-dreaded-authuser-0-multiple-accounts-bug-in-apps-script-add-ons/363446), [multiple accounts / third-party cookies](https://groups.google.com/g/google-apps-script-community/c/4t5TqPYPGrA). No known workaround but separate browser profiles.

## Findings

Causes, most likely first:

| Cause | What the script sees | Likely? |
|---|---|---|
| Several Google accounts in the browser; the owner isn't the default (`/u/0`) one | Empty address (consumer accounts hide each other), or another address if the default is in the owner's Workspace domain | **High.** Matches the 2026-12-12 test. Setup copy warned, but in small print. |
| Not signed in to Google in the browser used for IronPulse (set up on a laptop, signed in on a phone, Safari vs Chrome, in-app browser) | Empty address. "Anyone" access doesn't force a Google sign-in | **High** for first setup |
| Deployment "Execute as: User accessing the web app" | Viewer as both users: the old check passed for **anyone**. Not the friend's failure, but a security hole if someone "fixes" the error this way | Security risk, fixed |
| "Who has access" other than Anyone | Google's own error page, or the app can't reach the script (the `fetch` POSTs carry no cookies). Not our refusal page | Low |
| Script hasn't been authorised | Deploying with Execute as Me asks for authorisation, and the manifest lists `userinfo.email`, so the owner's address is available after deploy | Low |
| Sheet copy owned by someone else | Whoever deploys is the effective user, so the deployer passes. A friend can't deploy a sheet they can't edit | Low |
| Workspace owner | Works (tested 2026-12-12). A colleague in the same domain is shown by address and refused | Low |

Other points:
- The app's sign-in is a top-level page load of `script.google.com`, so third-party cookie blocking doesn't apply.
- `/macros/u/1/s/…/exec` can pick another signed-in account, but it isn't documented for web apps and the index differs per browser, so we don't rely on it. `normalizeScriptUrl` still rejects it.
- "Who has access: Anyone with a Google account" would force a sign-in, but the app's data requests are cookieless POSTs and would be sent to a login page. Not an option.
- The refusal page must not show the owner's address: anyone with the script URL can open it.

## Recommendation
Done in this change (no app/bridge version bump; the app works with old and new scripts):
1. **Refusal page says what Google saw** (`notOwnerPage_` in `Code.gs`):
   - no account seen → "Sign in with the account that owns this sheet", with the cause (not signed in, or several accounts);
   - another account → "This isn't your IronPulse sheet", showing the *viewer's* address;
   - not the pinned owner → "This sheet is set up for another account", and how to reset `OWNER_EMAIL`.
   Each gives the same steps: private window, sign in to only the owner's account, open IronPulse there (link back when the return address is allowed), paste the web app URL, Sign in. Then a check of Execute as: Me and Who has access: Anyone. The Access tab logs which case it was.
2. **Pin the owner.** `setup` and the first successful sign-in save `OWNER_EMAIL`. After that, a viewer must match it as well as the effective user, so switching to "User accessing the web app" doesn't let anyone in. Deleting the property resets it.
3. **Setup copy**: the Sign in step says to be signed in to Google with the owner's account, and to use a private window or profile when several accounts are signed in.
4. Runbook (troubleshooting, sign-in and security, sheet and script, script updates) updated; security tests cover each refusal case, escaping, the pin, and that the owner's address never appears.

Users already set up get the new page only after pasting the new `Code.gs` and deploying a new version; the friend should do that, or just follow the private-window steps.

## Open Questions
- Confirm with the friend which case it was (the new Access tab row says so after they update the script).
- Worth testing for real: does a consumer owner who is a *non-default* account get an empty address (expected) or Google's own "unable to open" page? Either way the steps are the same.
- Could the setup screen check the account before sending the user to Google? Not without a Google sign-in on the site, which IronPulse avoids. Leave it.
