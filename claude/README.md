# Pingstack

Pingstack monitors cron jobs and scheduled tasks, websites, SSL certificates,
domain renewals, DNS records and TCP ports, and alerts your team when something
fails or recovers.

This plugin connects Claude to your Pingstack account. You sign in with
Pingstack and choose what Claude may do. It can read checks, incidents and
uptime, and with your permission create and change checks, dashboards and
notification groups.

It includes three skills:

- **Monitor a cron job** creates a check that matches a job's schedule and helps you add the ping. It edits files in your project only after you agree. For a server's cron schedule or a systemd timer, it shows you the lines to add and leaves the change to you.
- **Client dashboard** builds a dashboard for a client, project or team and sets up who gets alerted.
- **Uptime report** writes up uptime, incidents and response times for a period.

Setup guides and the full list of tools are at
[docs.pingstack.io](https://docs.pingstack.io/mcp/overview/). For help, write to
support@pingstack.io.
