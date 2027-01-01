---
name: monitor-cron-job
description: Add Pingstack heartbeat monitoring to a cron job or scheduled task. Creates a check that matches the job's schedule, then adds the ping to a job defined in the project, or shows the exact line to add to a server's cron schedule or systemd timer. Use when the user wants to know if a cron job, backup, scheduled task or worker stops running or fails.
---

# Monitor a cron job with Pingstack

A heartbeat check expects the job to call a ping URL each time it finishes. If
the ping doesn't arrive on schedule, Pingstack opens an incident and alerts.
This skill creates the check, then helps add the ping to the job. It uses the
`pingstack` MCP server's tools.

Only edit files in the user's project, such as a GitHub Actions workflow. Never
change what runs on the machine itself: its cron schedule, systemd services and
timers, and shell profiles. For those, show the user the exact lines and let
them make the change, even if they ask you to do it.

## 1. Find the job and its schedule

Read the job's definition before asking the user anything. Look for:

- an entry in the server's cron schedule
- the schedule trigger in a GitHub Actions workflow
- a Kubernetes CronJob
- a systemd timer
- an application scheduler, such as Whenever, Solid Queue, Celery beat or Vercel crons

Work out three things:

- **The schedule.** A five-field cron expression, or a plain interval such as every 15 minutes.
- **The time zone the schedule runs in.** A server's cron schedule uses the machine's zone. GitHub Actions and most hosted schedulers use UTC. If you can't tell, ask.
- **How long a run takes.** Ask if you can't tell from the code.

## 2. Check the account

Call `get_account_capabilities`. Note:

- `limits.check_limit` and `usage.checks`, to confirm there's room for one more check
- `effective_min_interval_seconds`, the shortest interval the plan allows
- `scopes`, to see what this connection may do. Creating needs `checks:create`.

If `checks:create` is missing, tell the user the connection needs that
permission and stop.

## 3. Propose the check

Build the check and show it to the user before creating anything:

- `name`: what the job does, such as "Nightly database backup"
- `kind`: `ping`
- For a cron schedule: `schedule_type: "cron"`, `cron_expression`, and `timezone` as an IANA name such as `America/New_York`
- For a plain interval: `schedule_type: "interval"` and `interval_seconds`
- `grace_period_seconds`: how late a ping may be before the check is marked late. Use the job's usual run time plus a margin. Ten minutes is a sensible start for a job that takes a few minutes.

Call `list_notification_groups` and ask which group should be alerted. Pass its
id in `notification_group_ids`. With no group, nobody is told when the job
stops.

Wait for the user to agree to the settings.

## 4. Create the check

Call `create_check` with the `check` object and an `idempotency_key`, such as a
new UUID. If the call fails partway and you retry, reuse the same key so you
don't create a duplicate.

If it returns `quota_exceeded`, nothing was created. Tell the user the limit,
and share `billing.upgrade_url` only if it isn't null.

## 5. Get the ping URL without exposing it

Treat the ping URL like a password. Anyone who has it can report the job as
done. Never print it in chat, write it into a file that gets committed, or put
it in a log.

- **The job is defined in the project.** If `get_check_ping_urls` is in your tool list, call it with the check's id and store the URL straight into the secret store the project already uses, such as GitHub Actions secrets or a Kubernetes Secret. Tell the user which secret you'll set, and wait for a yes first.
- **The job runs from a server's cron schedule or a systemd timer.** Don't fetch the URL. Ask the user to copy it from the check's page in Pingstack when they add the lines in step 6.
- **`get_check_ping_urls` isn't listed.** The connection doesn't have the permission. Ask the user to copy the URL from the check's page into the secret themselves.

## 6. Add the ping to the job

A ping is a plain web request to the check's ping URL. Write it in whatever the
job already uses: a shell line, a workflow step or application code.

- Send it only after the work succeeds, so a failed run doesn't count as healthy.
- Give it a 10 second limit and up to three retries, and treat an HTTP error as a failure.
- Read the URL from a secret or variable by name. Don't write it inline.
- A ping that fails must not make a good job look failed.

To alert right away when the job fails, and to record how long each run took,
send three kinds of ping:

- **Start:** the ping URL with `/start` added, before the work begins.
- **Success:** the ping URL itself, after the work succeeds.
- **Failure:** the ping URL with `/fail` added, and the job's exit code in an `exit_code` query parameter. The job should still finish with its own exit code.

### Jobs defined in the project

Show the user the change, then edit the file once they agree. Fit it to how the
job is defined: a final step in a GitHub Actions job, the last thing a
container runs, or code that runs after the job in the application.

### A server's cron schedule

Don't edit it. Show the user their own entry with the ping added so it runs
only when the job succeeds, plus the line that sets the variable holding the
ping URL, with a placeholder where the URL goes.

Keep their schedule and job exactly as they are, including the user name that
system-wide entries have. If there's more than one monitored job, give each its
own variable name. Ask the user to make the change themselves.

### Systemd timers

Don't edit any units or reload anything. Show the user what to add to the
service the timer starts, as an override:

- a step that runs after the main one and sends the ping, marked so that its failure is ignored
- the ping URL loaded from a separate file that only root can read

The service has to be the one-shot type, so the ping waits for the job to
finish. Check that first, and say so if it isn't. Ask the user to make the
change themselves.

## 7. Confirm it works

Tell the user the check stays `pending` until the first ping arrives. If they
have lines to add themselves, ask them to say when that's done. After the job's
next run, call `get_check`. A status of `up` with a recent
`last_activity_at` means the ping is wired correctly. If it's still `pending`
or has gone `late`, check that the secret is set where the job runs and that
the job reached the ping line.
