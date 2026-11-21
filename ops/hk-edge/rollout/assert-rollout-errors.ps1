function Assert-P25RolloutErrors {
    param(
        [Parameter(Mandatory)]$Previous,
        [Parameter(Mandatory)]$Current
    )

    $requests = [long]$Current.Requests - [long]$Previous.Requests
    $errors = [long]$Current.Errors - [long]$Previous.Errors
    # access.log 轮转或数据不一致时，当前采样不能作为健康证据。
    if ($requests -lt 0 -or $errors -lt 0 -or $errors -gt $requests) {
        throw "P25 counters: invalid deltas requests=$requests errors=$errors"
    }
    # 至少三次 5xx 且占新增请求的 5%，避免孤立错误触发回滚。
    if ($errors -ge 3 -and ($errors / $requests) -ge 0.05) {
        throw "P25 5xx: errors=$errors requests=$requests (threshold: 3 errors and 5%)"
    }
}
