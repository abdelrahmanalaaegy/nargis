# Local Staging metrics collector — instructions

This collector is prepared but has NOT been run. It sends only HTTPS GET requests to the Supabase Management API Metrics endpoint and writes the response metrics to a local CSV outside the repository. It performs no SQL, no database writes, no schema changes, and no Supabase configuration changes.

## Required permission
Create a scoped Supabase Personal Access Token:
1. Open Supabase Dashboard → Account Settings → Access Tokens.
2. Generate a new token with a short expiry (for example 1 day).
3. Under Resource access choose Project, then the Nargis organization and the Staging project only (`tvjghotcgsdzafnkeudn`).
4. Set Project → Logs → Read only. The Metrics API uses the Logs read permission. Do not create a legacy/full-access token and do not use a service-role key.
5. Review the scope before creating. Keep the token private.

Official instructions: https://supabase.com/docs/guides/observability/metrics

## Run on Windows PowerShell
From the repository root, open a dedicated PowerShell window. Enter the token without echoing it:
```powershell
$secure = Read-Host "Supabase scoped PAT" -AsSecureString
$ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
try { $env:SUPABASE_ACCESS_TOKEN = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr) }
finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
$env:SUPABASE_PROJECT_REF = "tvjghotcgsdzafnkeudn"
$env:NARGIS_METRICS_INTERVAL_MS = "60000"
$env:NARGIS_METRICS_CSV = (Join-Path (Split-Path (Get-Location).Path -Parent) "nargis-staging-metrics.csv")
node scripts/drafts/supabase-staging-metrics-scrape.mjs
```
Keep that terminal open. Stop with Ctrl+C. The default is one sample per minute; the script allows 30–60 seconds. The output path is one directory above the repository and is rejected if it resolves inside the repository.

## Run in background on Windows
After setting the environment variables in the same PowerShell session:
```powershell
$collector = (Resolve-Path "scripts/drafts/supabase-staging-metrics-scrape.mjs").Path
$stderr = Join-Path (Split-Path $env:NARGIS_METRICS_CSV -Parent) "nargis-metrics-collector-errors.log"
$p = Start-Process -FilePath "node" -ArgumentList @($collector) -WorkingDirectory (Get-Location).Path -RedirectStandardError $stderr -PassThru
$p.Id
```
Stop it with `Stop-Process -Id <PID>`. Do not put the token in the command arguments or a committed file.

## Run on macOS/Linux
```bash
read -s -p "Supabase scoped PAT: " SUPABASE_ACCESS_TOKEN; export SUPABASE_ACCESS_TOKEN; echo
export SUPABASE_PROJECT_REF=tvjghotcgsdzafnkeudn
export NARGIS_METRICS_INTERVAL_MS=60000
export NARGIS_METRICS_CSV="$(dirname "$PWD")/nargis-staging-metrics.csv"
node scripts/drafts/supabase-staging-metrics-scrape.mjs
```
For background use, start the same command from a dedicated shell with the environment already set, or use a user-level process manager that inherits that environment. Stop the process when collection is complete.

## Analyze against Cron episodes
After collecting data:
```bash
node scripts/drafts/analyze-staging-metrics-v1.mjs docs/perf-evidence/cron-episodes-all-20261210-20261219.csv ../nargis-staging-metrics.csv
```
The analyzer prints a CSV summary with samples, average, max, and p95 per resource class for each episode. If the collector was not running during an episode, it will report zero samples. Historical episodes cannot be reconstructed from a collector started later.

## Revoke token after collection
Return to Account Settings → Access Tokens and revoke/delete the temporary token. Also clear it from the dedicated shell:
- PowerShell: `Remove-Item Env:SUPABASE_ACCESS_TOKEN`
- Bash: `unset SUPABASE_ACCESS_TOKEN`

Delete the local CSV when no longer needed, or move it to a protected local evidence folder. The collector does not upload it anywhere.
