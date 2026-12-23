param(
    [Parameter(Mandatory=$true)]
    [ValidateSet("scan","status","checkpoint","rollback","task","implementation")]
    [string]$Command,

    [string]$Checkpoint,
    [string]$Task
)

$ErrorActionPreference = "Stop"

$Root = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$BackupRoot = Join-Path $Root "backups"
$WorkflowRoot = Join-Path $Root ".workflow"

function Show-Header {
    Write-Host ""
    Write-Host "========================================" -ForegroundColor Cyan
    Write-Host "       LIVE SOCIAL WORKFLOW V1" -ForegroundColor Green
    Write-Host "========================================" -ForegroundColor Cyan
    Write-Host "Project: $Root"
    Write-Host ""
}

function Invoke-Scan {
    $workflowDir = Join-Path $Root ".workflow"

    if (-not (Test-Path $workflowDir)) {
        New-Item -ItemType Directory -Path $workflowDir -Force | Out-Null
    }

    $excludedDirectories = @(
        "node_modules",
        ".git",
        ".expo",
        ".autobackups",
        "backups",
        ".workflow",
        "android\app\build",
        "android\app\.cxx",
        "android\.gradle"
    )

    $excludedExtensions = @(
        ".log",
        ".o",
        ".obj",
        ".class",
        ".dex",
        ".apk",
        ".aab",
        ".so"
    )

    $files = @()

    Get-ChildItem -Path $Root -File -Recurse -ErrorAction SilentlyContinue |
        ForEach-Object {

            $fullFilePath = $_.FullName

            $excluded = $false

            foreach ($excludedDir in $excludedDirectories) {
                $excludedPath = Join-Path $Root $excludedDir

                if (
                    $fullFilePath.StartsWith(
                        $excludedPath,
                        [System.StringComparison]::OrdinalIgnoreCase
                    )
                ) {
                    $excluded = $true
                    break
                }
            }

            if ($excluded) {
                return
            }

            if ($excludedExtensions -contains $_.Extension.ToLowerInvariant()) {
                return
            }

            $relativePath = $fullFilePath.Substring($Root.Length).TrimStart('\')

            $extension = $_.Extension.ToLowerInvariant()

            $category = "Other"

            if ($relativePath -match '^(App\.tsx|index\.ts)$') {
                $category = "App"
            }
            elseif ($relativePath -match '^screens\\') {
                $category = "Screens"
            }
            elseif ($relativePath -match '^components\\') {
                if ($relativePath -match 'Gift|gift') {
                    $category = "GiftEngine"
                }
                else {
                    $category = "Components"
                }
            }
            elseif ($relativePath -match 'PK|Battle|pk|battle') {
                $category = "PKBattle"
            }
            elseif ($relativePath -match 'Live|live|Sfu|Room|room') {
                $category = "Live"
            }
            elseif ($relativePath -match 'supabase|backend|api|server|database') {
                $category = "Backend"
            }
            elseif ($relativePath -match '^admin\\|Admin') {
                $category = "Admin"
            }
            elseif ($relativePath -match '^assets\\') {
                $category = "Assets"
            }
            elseif ($relativePath -match '^android\\') {
                $category = "Android"
            }
            elseif ($relativePath -match 'package\.json|app\.json|tsconfig|babel|metro') {
                $category = "Config"
            }
            elseif ($relativePath -match '^tools\\') {
                $category = "Tools"
            }

            $files += [PSCustomObject]@{
                path = $relativePath
                category = $category
                extension = $extension
                name = $_.Name
                size = $_.Length
            }
        }

    $files = @(
        $files |
        Sort-Object path
    )

    $categories = [ordered]@{}

    foreach ($file in $files) {
        if (-not $categories.Contains($file.category)) {
            $categories[$file.category] = @()
        }

        $categories[$file.category] += $file.path
    }

    $dependencies = [ordered]@{}

    $packagePath = Join-Path $Root "package.json"

    if (Test-Path $packagePath) {
        $package = Get-Content $packagePath -Raw | ConvertFrom-Json

        if ($package.dependencies) {
            $dependencies["dependencies"] = [ordered]@{}

            foreach ($property in $package.dependencies.PSObject.Properties) {
                $dependencies["dependencies"][$property.Name] = $property.Value
            }
        }

        if ($package.devDependencies) {
            $dependencies["devDependencies"] = [ordered]@{}

            foreach ($property in $package.devDependencies.PSObject.Properties) {
                $dependencies["devDependencies"][$property.Name] = $property.Value
            }
        }
    }

    $map = [ordered]@{
        generatedAt = (Get-Date).ToString("o")
        project = "Live Social"
        root = $Root
        fileCount = $files.Count
        files = @($files)
        categories = $categories
        dependencies = $dependencies
    }

    $jsonPath = Join-Path $workflowDir "project-map.json"
    $txtPath = Join-Path $workflowDir "project-map.txt"

    $map |
        ConvertTo-Json -Depth 12 |
        Set-Content $jsonPath -Encoding UTF8

    @(
        "LIVE SOCIAL PROJECT MAP V2"
        "=========================="
        ""
        "Generated : $($map.generatedAt)"
        "Files     : $($files.Count)"
        ""
        "CATEGORIES"
        "----------"
    ) | Set-Content $txtPath -Encoding UTF8

    foreach ($category in $categories.Keys) {
        Add-Content $txtPath ""
        Add-Content $txtPath "[$category]"

        foreach ($filePath in $categories[$category]) {
            Add-Content $txtPath "  $filePath"
        }
    }

    Write-Host ""
    Write-Host "========================================" -ForegroundColor Cyan
    Write-Host " PROJECT MAP V2 COMPLETE" -ForegroundColor Green
    Write-Host "========================================" -ForegroundColor Cyan
    Write-Host "Files indexed : $($files.Count)"
    Write-Host "JSON map      : $jsonPath"
    Write-Host "Text map      : $txtPath"
    Write-Host ""
    Write-Host "Categories:" -ForegroundColor Yellow

    foreach ($category in $categories.Keys) {
        Write-Host ("  {0,-12} {1}" -f $category, $categories[$category].Count)
    }
}
function Show-Status {
    Write-Host "PROJECT STATUS" -ForegroundColor Green
    Write-Host "Root       : $Root"
    Write-Host "Workflow   : $WorkflowRoot"
    Write-Host "Backups    : $BackupRoot"

    if (Test-Path $WorkflowRoot) {
        Write-Host "Workflow V1: READY" -ForegroundColor Green
    }
    else {
        Write-Host "Workflow V1: NOT INITIALIZED" -ForegroundColor Yellow
    }

    if (Test-Path (Join-Path $WorkflowRoot "project-map.txt")) {
        Write-Host "Project Map: READY" -ForegroundColor Green
    }
    else {
        Write-Host "Project Map: NOT GENERATED" -ForegroundColor Yellow
    }

    if (Test-Path $BackupRoot) {
        $count = @(Get-ChildItem $BackupRoot -Directory -ErrorAction SilentlyContinue).Count
        Write-Host "Checkpoints: $count"
    }
}

function New-Checkpoint {
    $timestamp = Get-Date -Format "yyyyMMdd-HHmmss"
    $destination = Join-Path $BackupRoot "workflow-checkpoint-$timestamp"

    New-Item -ItemType Directory -Path $destination -Force | Out-Null

    robocopy $Root $destination /E `
        /XD node_modules .expo .git .autobackups backups `
        /XF *.log `
        /R:1 /W:1 | Out-Null

    if ($LASTEXITCODE -gt 7) {
        throw "CHECKPOINT FAILED: robocopy exit code $LASTEXITCODE"
    }

    Write-Host "CHECKPOINT CREATED" -ForegroundColor Green
    Write-Host "Location: $destination"
}

function Invoke-TaskPlan {
    if ([string]::IsNullOrWhiteSpace($Task)) {
        throw "TASK PLAN STOPPED: Provide -Task with the requested task."
    }

    $mapPath = Join-Path $Root ".workflow\project-map.json"

    if (-not (Test-Path $mapPath)) {
        throw "TASK PLAN STOPPED: Project map not found. Run scan first."
    }

    $map = Get-Content $mapPath -Raw | ConvertFrom-Json
    $taskText = $Task.ToLowerInvariant()

    $concepts = @{}

    foreach ($word in ($taskText -split '[^a-z0-9]+')) {
        if ($word.Length -ge 3) {
            $concepts[$word] = $true
        }
    }

    $conceptGroups = @{
        rose = @("rose","gift","gifting","giftengine","livegift")
        gift = @("gift","gifting","giftengine","livegift","recipient","combo")
        pk = @("pk","battle","pkbattle","score","scoring","recipient")
        battle = @("battle","pk","score","scoring","winner")
        score = @("score","scoring","points","pk")
        recipient = @("recipient","host","guest","sender")
        live = @("live","room","stream","gift","comment")
        combo = @("combo","quantity","count","gift")
    }

    foreach ($concept in $conceptGroups.Keys) {
        if ($taskText.Contains($concept)) {
            foreach ($term in $conceptGroups[$concept]) {
                $concepts[$term] = $true
            }
        }
    }

    $sourceExtensions = @(".ts",".tsx",".js",".jsx")
    $candidateMatches = @()

    foreach ($file in $map.files) {
        $relativePath = [string]$file.path
        $extension = [System.IO.Path]::GetExtension($relativePath).ToLowerInvariant()

        if ($sourceExtensions -notcontains $extension) {
            continue
        }

        $fileName = [System.IO.Path]::GetFileName($relativePath)
        $lowerPath = $relativePath.ToLowerInvariant()
        $authorityPenalty = 0
        $authorityLabel = "production"

        # Historical / backup sources are never implementation targets.
        if (
            $fileName -match '\.backup-' -or
            $fileName -match '\.before-' -or
            $fileName -match '\.old\.' -or
            $fileName -match '\.bak$' -or
            $fileName -match '\.backup\.' -or
            $fileName -match '\.old$'
        ) {
            continue
        }

        # Legacy SfuLiveRoom is reference-only for the current clean architecture.
        if ($fileName -match '^SfuLiveRoom') {
            $authorityPenalty += 40
            $authorityLabel = "legacy-reference"
        }

        # Known production entry points receive authority priority.
        $authorityBoost = 0

        switch ($lowerPath) {
            "app.tsx" {
                $authorityBoost += 30
            }
            "pkbattlescreen.tsx" {
                $authorityBoost += 35
            }
            "components\livegiftengine.ts" {
                $authorityBoost += 35
            }
            "components\livebottomcontrols.tsx" {
                $authorityBoost += 35
            }
        }

        # Suspicious duplicate filename gets a penalty.
        if (
            $fileName -match '\.tsx\.tsx$' -or
            $fileName -match '\.ts\.ts$'
        ) {
            $authorityPenalty += 25
            $authorityLabel = "duplicate-reference"
        }

        $absolutePath = Join-Path $Root $relativePath

        if (-not (Test-Path $absolutePath)) {
            continue
        }

        try {
            $source = [System.IO.File]::ReadAllText($absolutePath)
        }
        catch {
            continue
        }

        $pathText = $lowerPath
        $category = ([string]$file.category).ToLowerInvariant()
        $sourceText = $source.ToLowerInvariant()

        $score = 0
        $matchedTerms = @()

        foreach ($term in $concepts.Keys) {
            if ($pathText.Contains($term)) {
                $score += 6
                $matchedTerms += "path:$term"
            }

            if ($category.Contains($term)) {
                $score += 4
                $matchedTerms += "category:$term"
            }

            $occurrences = ([regex]::Matches(
                $sourceText,
                [regex]::Escape($term)
            )).Count

            if ($occurrences -gt 0) {
                $score += [Math]::Min($occurrences * 2, 10)
                $matchedTerms += "code:$term"
            }
        }

        $finalScore = $score + $authorityBoost - $authorityPenalty

        if ($finalScore -gt 0) {
            $candidateMatches += [PSCustomObject]@{
                path = $relativePath
                category = [string]$file.category
                score = $finalScore
                authority = $authorityLabel
                matchedTerms = @($matchedTerms | Select-Object -Unique)
            }
        }
    }

    $candidateMatches = @(
        $candidateMatches |
        Sort-Object -Property score -Descending |
        Select-Object -First 20
    )

    $plan = [PSCustomObject]@{
        version = 4
        createdAt = (Get-Date).ToString("o")
        task = $Task
        concepts = @($concepts.Keys | Sort-Object)
        candidateFiles = @($candidateMatches)
        status = "PLANNED"
        codeChanged = $false
        sourceAuthority = "ENABLED"
    }

    $workflowDir = Join-Path $Root ".workflow"
    $jsonPath = Join-Path $workflowDir "task-plan.json"
    $txtPath = Join-Path $workflowDir "task-plan.txt"

    $plan |
        ConvertTo-Json -Depth 10 |
        Set-Content $jsonPath -Encoding UTF8

    @(
        "LIVE SOCIAL TASK PLAN V4"
        "========================="
        ""
        "TASK:"
        $Task
        ""
        "STATUS: PLANNED"
        "CODE CHANGED: NO"
        "SOURCE AUTHORITY: ENABLED"
        "HISTORICAL BACKUPS: EXCLUDED"
        ""
        "CONCEPTS:"
        ($concepts.Keys | Sort-Object) -join ", "
        ""
        "CANDIDATE FILES:"
        ""
    ) | Set-Content $txtPath -Encoding UTF8

    foreach ($candidate in $candidateMatches) {
        "$($candidate.score) | $($candidate.authority) | $($candidate.category) | $($candidate.path) | $($candidate.matchedTerms -join ', ')" |
            Add-Content $txtPath -Encoding UTF8
    }

    Write-Host ""
    Write-Host "========================================" -ForegroundColor Cyan
    Write-Host " SOURCE AUTHORITY V1 COMPLETE" -ForegroundColor Green
    Write-Host "========================================" -ForegroundColor Cyan
    Write-Host "Task       : $Task"
    Write-Host "Candidates : $($candidateMatches.Count)"
    Write-Host "Authority  : ENABLED"
    Write-Host "Code       : NOT CHANGED" -ForegroundColor Yellow
    Write-Host "JSON       : $jsonPath"
    Write-Host "Text       : $txtPath"
}
function Invoke-ImplementationPlan {
    if ([string]::IsNullOrWhiteSpace($Task)) {
        throw "IMPLEMENTATION PLAN STOPPED: Provide -Task."
    }

    $taskPlanPath = Join-Path $Root ".workflow\task-plan.json"

    if (-not (Test-Path $taskPlanPath)) {
        throw "IMPLEMENTATION PLAN STOPPED: task-plan.json not found. Run task first."
    }

    $taskPlan = Get-Content $taskPlanPath -Raw | ConvertFrom-Json

    if (-not $taskPlan.candidateFiles) {
        throw "IMPLEMENTATION PLAN STOPPED: No candidate files found."
    }

    $files = @()

    foreach ($candidate in $taskPlan.candidateFiles) {
        $relativePath = [string]$candidate.path
        $absolutePath = Join-Path $Root $relativePath

        if (-not (Test-Path $absolutePath)) {
            continue
        }

        $name = [System.IO.Path]::GetFileName($relativePath)

        if (
            $name -match '\.backup-' -or
            $name -match '\.before-' -or
            $name -match '\.old\.' -or
            $name -match '\.bak$' -or
            $name -match '\.tsx\.tsx$' -or
            $name -match '\.ts\.ts$' -or
            $relativePath -match '(^|\\)SfuLiveRoom(\.|\\)'
        ) {
            continue
        }

        $source = [System.IO.File]::ReadAllText($absolutePath)

        $functions = @(
            [regex]::Matches(
                $source,
                '(?m)^\s*(?:export\s+)?(?:async\s+)?function\s+([A-Za-z0-9_]+)\s*\('
            ) | ForEach-Object {
                $_.Groups[1].Value
            }
        )

        $components = @(
            [regex]::Matches(
                $source,
                '(?m)^\s*(?:export\s+default\s+)?function\s+([A-Z][A-Za-z0-9_]*)\s*\('
            ) | ForEach-Object {
                $_.Groups[1].Value
            }
        )

        $files += [PSCustomObject]@{
            path = $relativePath
            category = [string]$candidate.category
            score = [int]$candidate.score
            functions = @($functions | Select-Object -Unique)
            components = @($components | Select-Object -Unique)
        }
    }

    # Known current production source used by the shared LIVE bottom controls.
    $liveBottomPath = "components\LiveBottomControls.tsx.tsx"
    $liveBottomAbsolute = Join-Path $Root $liveBottomPath

    if (Test-Path $liveBottomAbsolute) {
        $alreadyIncluded = @(
            $files | Where-Object {
                [string]$_.path -eq $liveBottomPath
            }
        ).Count -gt 0

        if (-not $alreadyIncluded) {
            $source = [System.IO.File]::ReadAllText($liveBottomAbsolute)

            $functions = @(
                [regex]::Matches(
                    $source,
                    '(?m)^\s*(?:export\s+)?(?:async\s+)?function\s+([A-Za-z0-9_]+)\s*\('
                ) | ForEach-Object {
                    $_.Groups[1].Value
                }
            )

            $components = @(
                [regex]::Matches(
                    $source,
                    '(?m)^\s*(?:export\s+default\s+)?function\s+([A-Z][A-Za-z0-9_]*)\s*\('
                ) | ForEach-Object {
                    $_.Groups[1].Value
                }
            )

            $files += [PSCustomObject]@{
                path = $liveBottomPath
                category = "Components"
                score = 120
                functions = @($functions | Select-Object -Unique)
                components = @($components | Select-Object -Unique)
            }
        }
    }

    $files = @(
        $files |
        Sort-Object -Property score -Descending
    )

    if ($files.Count -eq 0) {
        throw "IMPLEMENTATION PLAN STOPPED: No production implementation files found."
    }

    $plan = [PSCustomObject]@{
        version = 1
        createdAt = (Get-Date).ToString("o")
        task = $Task
        status = "READY_FOR_REVIEW"
        codeChanged = $false
        approvalRequired = $true
        files = @($files)
    }

    $workflow = Join-Path $Root ".workflow"

    $plan |
        ConvertTo-Json -Depth 10 |
        Set-Content (Join-Path $workflow "implementation-plan.json") -Encoding UTF8

    @(
        "LIVE SOCIAL IMPLEMENTATION PLAN V1"
        "=================================="
        ""
        "TASK:"
        $Task
        ""
        "STATUS: READY_FOR_REVIEW"
        "CODE CHANGED: NO"
        "APPROVAL REQUIRED: YES"
        ""
        "FILES:"
    ) | Set-Content (Join-Path $workflow "implementation-plan.txt") -Encoding UTF8

    foreach ($file in $files) {
        Add-Content (Join-Path $workflow "implementation-plan.txt") ""
        Add-Content (Join-Path $workflow "implementation-plan.txt") "[$($file.category)] $($file.path)"
        Add-Content (Join-Path $workflow "implementation-plan.txt") "Score: $($file.score)"
        Add-Content (Join-Path $workflow "implementation-plan.txt") "Functions: $($file.functions -join ', ')"
        Add-Content (Join-Path $workflow "implementation-plan.txt") "Components: $($file.components -join ', ')"
    }

    Write-Host ""
    Write-Host "IMPLEMENTATION PLANNER V1 COMPLETE" -ForegroundColor Green
    Write-Host "Files: $($files.Count)"
    Write-Host "Status: READY_FOR_REVIEW"
    Write-Host "Code changed: NO"
    Write-Host "Plan: .workflow\implementation-plan.txt"
}

function Invoke-Rollback {
    if ([string]::IsNullOrWhiteSpace($Checkpoint)) {
        throw "ROLLBACK STOPPED: Provide -Checkpoint with the checkpoint folder name."
    }

    $source = Join-Path $BackupRoot $Checkpoint

    if (-not (Test-Path $source)) {
        throw "ROLLBACK STOPPED: Checkpoint not found: $Checkpoint"
    }

    Write-Host ""
    Write-Host "ROLLBACK TARGET:" -ForegroundColor Yellow
    Write-Host $source
    Write-Host ""

    $confirm = Read-Host "Type ROLLBACK to continue"

    if ($confirm -ne "ROLLBACK") {
        Write-Host "Rollback cancelled. No changes made." -ForegroundColor Yellow
        return
    }

    # Safety snapshot of the current state before restoring.
    $timestamp = Get-Date -Format "yyyyMMdd-HHmmss"
    $safetyName = "pre-rollback-$timestamp"
    $safetyPath = Join-Path $BackupRoot $safetyName

    New-Item -ItemType Directory -Path $safetyPath -Force | Out-Null

    robocopy $Root $safetyPath /E `
        /XD node_modules .expo .git .autobackups backups `
        /XF *.log `
        /R:1 /W:1 | Out-Null

    if ($LASTEXITCODE -gt 7) {
        throw "ROLLBACK STOPPED: Safety snapshot failed. Exit code $LASTEXITCODE"
    }

    Write-Host "Pre-rollback safety snapshot:" -ForegroundColor Cyan
    Write-Host $safetyPath

    # Restore selected checkpoint.
    robocopy $source $Root /E `
        /XD node_modules .expo .git .autobackups backups `
        /XF *.log `
        /R:1 /W:1 | Out-Null

    if ($LASTEXITCODE -gt 7) {
        throw "ROLLBACK FAILED: Restore operation failed. Exit code $LASTEXITCODE"
    }

    # Verify essential project files after restore.
    $requiredPaths = @(
        "App.tsx",
        "package.json",
        "app.json",
        "tools\LiveSocial.ps1"
    )

    foreach ($required in $requiredPaths) {
        $checkPath = Join-Path $Root $required

        if (-not (Test-Path $checkPath)) {
            throw "ROLLBACK VERIFICATION FAILED: Missing $required"
        }
    }

    Write-Host ""
    Write-Host "ROLLBACK COMPLETE" -ForegroundColor Green
    Write-Host "Restored from : $source"
    Write-Host "Safety backup  : $safetyPath"
    Write-Host "Verification   : PASSED" -ForegroundColor Green
}

Show-Header

switch ($Command) {
    "scan"       { Invoke-Scan }
    "status"     { Show-Status }
    "checkpoint" { New-Checkpoint }
    "rollback"   { Invoke-Rollback }
    "task"          { Invoke-TaskPlan }
    "implementation" { Invoke-ImplementationPlan }
}
