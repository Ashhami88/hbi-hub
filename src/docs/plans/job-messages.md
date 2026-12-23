# Job messages

Status: Migrations 44 (messages) and 45 (notifications) are applied. The connected build is deployed to the protected Vercel preview. Role-by-role checks still need to finish.

## What the thread does

- One text-only thread is attached to each repair job.
- The tenant on that unit, the pro assigned to the job, and HBI Admin/Operations can read and send messages.
- Owners, other pros, and Leasing/Bookkeeper team members are excluded.
- Tenant repair detail, the assigned pro's job screen and HBI job cards open the same thread.
- An open thread refreshes every 20 seconds while its page is visible. It does not send push or email alerts when closed.
- The shared header shows an unread count and an optional quiet chime. The sound toggle must be enabled in the header; it plays while HBI Hub is open and visible. The in-app notification page lists new job messages and status changes, with a link back to the job. It does not send email, SMS or push notifications.
- Messages are limited to 2,000 characters and 10 per sender per minute. Phone-number and likely lockbox/access-code patterns are rejected. The screen also asks people not to share payment details.
- Messages are text only; no files, reactions, read receipts or edits. The latest 100 messages are shown.

## Privacy and access

The `job_messages` table has row-level security on and no direct access for signed-in people. Reads and sends go through checked database functions. They verify the tenant's current unit, the assigned pro, or HBI Admin/Operations on every request. Message text is not copied into the audit log.

A removed sender's profile can be deleted without deleting the conversation; the thread then labels them “Removed person.” Message retention still needs to be included in the attorney-reviewed retention schedule.

## Next checks

1. Verify a tenant, assigned pro, and Operations/Admin can message and receive alerts; verify an unrelated tenant, owner, other pro, Leasing and Bookkeeper cannot.
2. Confirm message and job-status alerts appear unread in the header and notification page, then can be marked read.
3. Check that phone numbers and entry-code patterns are rejected, and that long/rapid messages are limited.
