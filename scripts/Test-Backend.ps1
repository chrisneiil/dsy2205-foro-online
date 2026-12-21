param(
    [switch]$Sonar,
    [string]$SonarUrl = 'http://localhost:9000'
)

$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path $PSScriptRoot -Parent
$maven = if ($IsWindows -or $env:OS -eq 'Windows_NT') { 'mvn.cmd' } else { 'mvn' }
$services = @('users-service', 'forum-service', 'moderation-service')

if ($Sonar -and [string]::IsNullOrWhiteSpace($env:SONAR_TOKEN)) {
    throw 'Define SONAR_TOKEN antes de solicitar el análisis.'
}

$results = foreach ($service in $services) {
    $pom = Join-Path $projectRoot "$service/pom.xml"
    & $maven -B -ntp -f $pom clean verify | Out-Host
    if ($LASTEXITCODE -ne 0) {
        throw "Fallaron las pruebas o el umbral de cobertura de $service."
    }

    [xml]$report = Get-Content (Join-Path $projectRoot "$service/target/site/jacoco/jacoco.xml") -Raw
    $metrics = @{}
    foreach ($counter in $report.report.counter) {
        $covered = [double]$counter.covered
        $total = $covered + [double]$counter.missed
        $metrics[$counter.type] = if ($total -eq 0) { 100 } else { 100 * $covered / $total }
    }

    if ($Sonar) {
        & $maven -B -ntp -f $pom org.sonarsource.scanner.maven:sonar-maven-plugin:5.5.0.6356:sonar "-Dsonar.host.url=$SonarUrl" | Out-Host
        if ($LASTEXITCODE -ne 0) { throw "No se pudo analizar $service en SonarQube." }
    }

    [pscustomobject]@{
        Servicio = $service
        Lineas = '{0:N2} %' -f $metrics.LINE
        Ramas = '{0:N2} %' -f $metrics.BRANCH
    }
}

$results | Format-Table -AutoSize
