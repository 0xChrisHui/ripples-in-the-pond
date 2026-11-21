$ErrorActionPreference = 'Stop'
. "$PSScriptRoot/../../../ops/hk-edge/rollout/assert-rollout-errors.ps1"

function Test-Sample($Before, $After, [bool]$ShouldThrow, [string]$Name) {
    $failed = $false
    try {
        Assert-P25RolloutErrors -Previous @{Requests=$Before[0]; Errors=$Before[1]} `
            -Current @{Requests=$After[0]; Errors=$After[1]}
    } catch {
        if ($_.Exception.Message -notmatch '^P25 (5xx|counters):') { throw }
        $failed = $true
    }
    if ($failed -ne $ShouldThrow) { throw "未符合预期：$Name" }
    Write-Output "通过：$Name"
}

Test-Sample @(100, 20) @(100, 20) $false '没有新请求，不重算历史错误'
Test-Sample @(100, 20) @(200, 21) $false '单个孤立错误'
Test-Sample @(100, 20) @(200, 23) $false '三个错误但低于 5%'
Test-Sample @(100, 20) @(160, 23) $true '三个错误，恰好 5%'
Test-Sample @(100, 20) @(103, 23) $true '低流量下连续三个请求失败'
Test-Sample @(100, 20) @(8, 0) $true '日志轮转，当前区间未知'
Test-Sample @(100, 20) @(101, 23) $true '计数不一致，当前区间未知'
