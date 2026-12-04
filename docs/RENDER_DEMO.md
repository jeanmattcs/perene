# Render demo deployment

This is a disposable public demonstration with fictional data only, not a financial or legal production service. A free web service uses the existing private PostgreSQL 17 instance perene-demo-db in Virginia. The database expires 30 days after creation and has no provider backups. Free web services can sleep and are subject to usage limits. No paid plan is selected.

The root Dockerfile builds React and ASP.NET Core from the same checkout; the lab Dockerfile is unchanged. The Blueprint injects the existing internal database URL and generated role secrets; no secret is committed. At startup the bootstrap holds a session advisory lock, applies numbered SQL migrations, creates restricted roles using the original grants, executes a bounded retention batch, and replaces its process with the API with only the restricted connection string. This is a demo compromise: the platform stores the bootstrap owner credential in the web service configuration, even though it is removed from the actual API process. A real production deployment must use a separate migration job and independently managed maintenance and backup policy.

The Render HTTPS hostname is fixed by platform metadata. The API validates origins against that configured hostname without accepting arbitrary forwarded headers. Until ingress IP attribution is verified, IP limits remain conservative on proxy connection addresses. No runtime scope or financial authorization is relaxed.

Verify clean image build, schema 025 readiness, secure cookies, legitimate same-origin requests, denied cross-origin requests, PDF verification, and complete simulated succession. Do not claim deployment or production readiness until the public URL and these checks succeed.
