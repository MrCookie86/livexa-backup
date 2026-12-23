param(
    [ValidateSet("scan","status","checkpoint","verify","rollback","task","implementation","autonomous")]
    [string]$Command = "status",

    [string]$Task = "",
    [string]$PlanFile = ".workflow\autonomous-plan.json",
    [string]$Checkpoint = ""
)

$ErrorActionPreference = "Stop"

$Root = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$BackupRoot = Join-Path $Root "backups"
$WorkflowRoot = Join-Path $Root ".workflow"

function Show-Header {
    Write-Host ""
    Write-Host "========================================" -ForegroundColor Cyan
    Write-Host "       LIVE SOCIAL AUTONOMOUS V3" -ForegroundColor Green
    Write-Host "========================================" -ForegroundColor Cyan
    Write-Host "Project: $Root"
    Write-Host ""
}

function Ensure-Workflow {
    New-Item -ItemType Directory -Path $WorkflowRoot -Force | Out-Null
    New-Item -ItemType Directory -Path $BackupRoot -Force | Out-Null
}

function Get-ProductionFiles {
    $excludedDirs = @(
        "node_modules", ".git", ".expo", ".autobackups",
        "backups", ".workflow", "android\app\build",
        "android\app\.cxx", "android\.gradle"
    )

    $files = Get-ChildItem -Path $Root -Recurse -File -ErrorAction SilentlyContinue

    foreach ($file in $files) {
        $relative = $file.FullName.Substring($Root.Length).TrimStart('\')
        $name = $file.Name

        $skip = $false

        foreach ($dir in $excludedDirs) {
            if ($relative -like "$dir\*" -or $relative -eq $dir) {
                $skip = $true
                break
            }
        }

        if ($skip) { continue }

        if ($name -match '\.backup-' -or
            $name -match '\.before-' -or
            $name -match '\.old\.' -or
            $name -match '\.bak$' -or
            $name -match '\.tsx\.tsx$' -or
            $name -match '\.ts\.ts$') {
            continue
        }

        if ($relative -match '(^|\\)SfuLiveRoom(\.|\\)') {
            continue
        }

        if ($file.Extension -notin @(".ts",".tsx",".js",".jsx",".json")) {
            continue
        }

        [PSCustomObject]@{
            Path = $relative
            FullPath = $file.FullName
            Size = $file.Length
            LastWriteTime = $file.LastWriteTime
        }
    }
}

function Show-Status {
    Ensure-Workflow

    $count = @(Get-ChildItem -Path $BackupRoot -Directory -ErrorAction SilentlyContinue).Count
    $production = @(Get-ProductionFiles).Count

    Write-Host "STATUS" -ForegroundColor Green
    Write-Host "Project       : $Root"
    Write-Host "Workflow      : READY"
    Write-Host "Production files: $production"
    Write-Host "Checkpoints   : $count"

    if (Test-Path (Join-Path $Root "App.tsx")) {
        Write-Host "App.tsx       : PRESENT" -ForegroundColor Green
    } else {
        Write-Host "App.tsx       : MISSING" -ForegroundColor Red
    }

    if (Test-Path (Join-Path $Root "package.json")) {
        Write-Host "package.json  : PRESENT" -ForegroundColor Green
    } else {
        Write-Host "package.json  : MISSING" -ForegroundColor Red
    }

    Write-Host "Code changed  : NO"
}

function Invoke-Scan {
    Ensure-Workflow

    $files = @(Get-ProductionFiles)

    $map = [ordered]@{
        generatedAt = (Get-Date).ToString("o")
        project = "Live Social"
        productionFileCount = $files.Count
        files = @($files | ForEach-Object {
            [ordered]@{
                path = $_.Path
                size = $_.Size
                lastWriteTime = $_.LastWriteTime.ToString("o")
            }
        })
    }

    $jsonPath = Join-Path $WorkflowRoot "project-map.json"
    $map | ConvertTo-Json -Depth 8 | Set-Content $jsonPath -Encoding UTF8

    Write-Host ""
    Write-Host "SCAN COMPLETE" -ForegroundColor Green
    Write-Host "Production files: $($files.Count)"
    Write-Host "Map: $jsonPath"
    Write-Host "Code changed: NO"
}

function New-Checkpoint {
    Ensure-Workflow

    $timestamp = Get-Date -Format "yyyyMMdd-HHmmss"
    $destination = Join-Path $BackupRoot "workflow-checkpoint-$timestamp"

    New-Item -ItemType Directory -Path $destination -Force | Out-Null

    robocopy $Root $destination /E `
        /XD node_modules .expo .git .autobackups backups .workflow `
        /XF *.log `
        /R:1 /W:1 | Out-Null

    if ($LASTEXITCODE -gt 7) {
        throw "CHECKPOINT FAILED: robocopy exit code $LASTEXITCODE"
    }

    Write-Host ""
    Write-Host "CHECKPOINT CREATED" -ForegroundColor Green
    Write-Host "Location: $destination"
}

function Invoke-TaskPlan {
    if ([string]::IsNullOrWhiteSpace($Task)) {
        throw "TASK STOPPED: Provide -Task."
    }

    Ensure-Workflow

    $plan = [ordered]@{
        createdAt = (Get-Date).ToString("o")
        status = "PLANNED"
        codeChanged = $false
        task = $Task
        edits = @()
    }

    $path = Join-Path $WorkflowRoot "task-plan.json"
    $plan | ConvertTo-Json -Depth 8 | Set-Content $path -Encoding UTF8

    Write-Host "TASK PLAN CREATED" -ForegroundColor Green
    Write-Host "Task: $Task"
    Write-Host "Plan: $path"
    Write-Host "Code changed: NO"
}

function Invoke-ImplementationPlan {
    $taskPlanPath = Join-Path $WorkflowRoot "task-plan.json"

    if (-not (Test-Path $taskPlanPath)) {
        throw "IMPLEMENTATION PLAN STOPPED: task-plan.json not found. Run task first."
    }

    $taskPlan = Get-Content $taskPlanPath -Raw | ConvertFrom-Json

    $plan = [ordered]@{
        createdAt = (Get-Date).ToString("o")
        status = "READY_FOR_REVIEW"
        codeChanged = $false
        task = $taskPlan.task
        files = @()
        edits = @()
    }

    $path = Join-Path $WorkflowRoot "implementation-plan.json"
    $plan | ConvertTo-Json -Depth 8 | Set-Content $path -Encoding UTF8

    Write-Host "IMPLEMENTATION PLAN CREATED" -ForegroundColor Green
    Write-Host "Plan: $path"
    Write-Host "Code changed: NO"
}

function New-AutonomousBackup {
    Ensure-Workflow

    $timestamp = Get-Date -Format "yyyyMMdd-HHmmss"
    $destination = Join-Path $BackupRoot "autonomous-$timestamp"

    New-Item -ItemType Directory -Path $destination -Force | Out-Null

    robocopy $Root $destination /E `
        /XD node_modules .expo .git .autobackups backups .workflow `
        /XF *.log `
        /R:1 /W:1 | Out-Null

    if ($LASTEXITCODE -gt 7) {
        throw "AUTONOMOUS BACKUP FAILED: robocopy exit code $LASTEXITCODE"
    }

    return $destination
}

function Invoke-ProductionVerify {
    Ensure-Workflow

    $verifyConfig = Join-Path $WorkflowRoot "tsconfig.autonomous.json"

    $config = [ordered]@{
        extends = "../tsconfig.json"
        compilerOptions = [ordered]@{
            noEmit = $true
            skipLibCheck = $true
        }
        files = @(
            "../App.tsx"
            "../PKBattleScreen.tsx"
            "../ForYouFeed.tsx"
            "../components/LiveBottomControls.tsx"
            "../components/LiveGiftEngine.ts"
        )
    }

    $config | ConvertTo-Json -Depth 10 | Set-Content $verifyConfig -Encoding UTF8

    $output = & npx.cmd tsc --noEmit -p $verifyConfig --pretty false 2>&1
    $exitCode = $LASTEXITCODE

    if ($exitCode -eq 0) {
        Write-Host "PRODUCTION VERIFICATION: PASS" -ForegroundColor Green
        Write-Host "Historical/backup files excluded."
        Write-Host "Code changed: NO"
    } else {
        Write-Host "PRODUCTION VERIFICATION: FAIL" -ForegroundColor Red
        $output | Select-Object -First 40 | ForEach-Object { Write-Host $_ }
        exit $exitCode
    }
}
function Invoke-AutonomousPlan {
    if ([string]::IsNullOrWhiteSpace($PlanFile)) {
        throw "AUTONOMOUS STOPPED: Plan file is required."
    }

    $planPath = Join-Path $Root $PlanFile

    if (-not (Test-Path $planPath)) {
        throw "AUTONOMOUS STOPPED: Plan file not found: $PlanFile"
    }

    $plan = Get-Content $planPath -Raw | ConvertFrom-Json

    if (-not $plan.edits -or @($plan.edits).Count -eq 0) {
        throw "AUTONOMOUS STOPPED: No edits found in plan. No source changes will be made."
    }

    $backupPath = New-AutonomousBackup

    try {
        foreach ($edit in @($plan.edits)) {
            $relativePath = [string]$edit.path

            if ([string]::IsNullOrWhiteSpace($relativePath)) {
                throw "AUTONOMOUS EDIT FAILED: Missing edit path."
            }

            $blocked = $relativePath -match '(^|\\)(backups|\.autobackups|\.workflow)(\\|$)' -or
                       $relativePath -match '\.backup-' -or
                       $relativePath -match '\.before-' -or
                       $relativePath -match '\.old\.' -or
                       $relativePath -match '\.bak$'

            if ($blocked) {
                throw "AUTONOMOUS EDIT BLOCKED: Historical/backup target: $relativePath"
            }

            $target = Join-Path $Root $relativePath

            if (-not (Test-Path $target)) {
                throw "AUTONOMOUS EDIT FAILED: File not found: $relativePath"
            }

            $old = [string]$edit.old
            $new = [string]$edit.new

            if ([string]::IsNullOrEmpty($old)) {
                throw "AUTONOMOUS EDIT FAILED: Empty old text is not allowed."
            }

            $content = Get-Content $target -Raw

            $matches = ([regex]::Matches($content, [regex]::Escape($old))).Count

            if ($matches -ne 1) {
                throw "AUTONOMOUS EDIT FAILED: Expected exactly 1 match in $relativePath, found $matches"
            }

            $updated = $content.Replace($old, $new)
            Set-Content $target $updated -Encoding UTF8

            $verify = Get-Content $target -Raw

            if (-not $verify.Contains($new)) {
                throw "AUTONOMOUS EDIT VERIFICATION FAILED: $relativePath"
            }
        }

        $result = Invoke-ProductionVerify

        if ($result.ExitCode -ne 0) {
            Write-Host "AUTONOMOUS VERIFY FAILED" -ForegroundColor Yellow
            $result.Output | Select-Object -First 40 | ForEach-Object {
                Write-Host $_
            }
            throw "AUTONOMOUS VERIFICATION FAILED"
        }

        $checkpoint = New-Checkpoint

        Write-Host ""
        Write-Host "AUTONOMOUS EXECUTION PASSED" -ForegroundColor Green
        Write-Host "Backup: $backupPath"
        Write-Host "Verification: PASSED"
        Write-Host "Checkpoint: $checkpoint"
    }
    catch {
        Write-Host ""
        Write-Host "AUTONOMOUS FAILURE - RESTORING BACKUP" -ForegroundColor Red

        robocopy $backupPath $Root /E `
            /XD node_modules .expo .git .autobackups backups .workflow `
            /XF *.log `
            /R:1 /W:1 | Out-Null

        if ($LASTEXITCODE -gt 7) {
            throw "AUTONOMOUS ROLLBACK FAILED. Original error: $($_.Exception.Message)"
        }

        Write-Host "Rollback: PASSED" -ForegroundColor Green
        throw
    }
}

function Invoke-Rollback {
    if ([string]::IsNullOrWhiteSpace($Checkpoint)) {
        throw "ROLLBACK STOPPED: Provide -Checkpoint."
    }

    $source = Join-Path $BackupRoot $Checkpoint

    if (-not (Test-Path $source)) {
        throw "ROLLBACK STOPPED: Checkpoint not found: $Checkpoint"
    }

    Write-Host "ROLLBACK TARGET: $source" -ForegroundColor Yellow
    $confirm = Read-Host "Type ROLLBACK to continue"

    if ($confirm -ne "ROLLBACK") {
        Write-Host "Rollback cancelled. No changes made." -ForegroundColor Yellow
        return
    }

    $timestamp = Get-Date -Format "yyyyMMdd-HHmmss"
    $safetyPath = Join-Path $BackupRoot "pre-rollback-$timestamp"

    New-Item -ItemType Directory -Path $safetyPath -Force | Out-Null

    robocopy $Root $safetyPath /E `
        /XD node_modules .expo .git .autobackups backups .workflow `
        /XF *.log `
        /R:1 /W:1 | Out-Null

    if ($LASTEXITCODE -gt 7) {
        throw "ROLLBACK STOPPED: Safety snapshot failed."
    }

    robocopy $source $Root /E `
        /XD node_modules .expo .git .autobackups backups .workflow `
        /XF *.log `
        /R:1 /W:1 | Out-Null

    if ($LASTEXITCODE -gt 7) {
        throw "ROLLBACK FAILED: Restore operation failed."
    }

    foreach ($required in @("App.tsx","package.json","app.json","tools\LiveSocial.ps1")) {
        if (-not (Test-Path (Join-Path $Root $required))) {
            throw "ROLLBACK VERIFICATION FAILED: Missing $required"
        }
    }

    Write-Host "ROLLBACK COMPLETE" -ForegroundColor Green
    Write-Host "Restored from: $source"
    Write-Host "Safety backup: $safetyPath"
}

Ensure-Workflow
Show-Header

switch ($Command) {
    "scan" { Invoke-Scan }
    "status" { Show-Status }
    "checkpoint" { New-Checkpoint }
    "verify" { Invoke-ProductionVerify }
    "rollback" { Invoke-Rollback }
    "task" { Invoke-TaskPlan }
    "implementation" { Invoke-ImplementationPlan }
    "autonomous" { Invoke-AutonomousPlan }
}
