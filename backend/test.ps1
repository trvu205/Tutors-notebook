# =============================================================================
# test.ps1 - Test tự động Phase 8 cho Tutor Management API
#
# Chạy: mở PowerShell tại thư mục backend, đảm bảo server đang chạy ở
# localhost:8080, rồi gõ:  .\test.ps1
#
# Script tạo dữ liệu MỚI mỗi lần chạy (email có hậu tố ngẫu nhiên) nên chạy
# lại nhiều lần không bị lỗi "email đã tồn tại".
# =============================================================================

param([string]$BaseUrl = "http://localhost:8080/api")

$ErrorActionPreference = "Stop"
$rand = Get-Random -Maximum 999999

$script:passCount = 0
$script:failCount = 0

function Write-Section($title) {
    Write-Host ""
    Write-Host "=== $title ===" -ForegroundColor Cyan
}

# Gọi API, KHÔNG ném exception khi status lỗi (4xx/5xx) -- tự bắt để so sánh status mong đợi.
function Invoke-Api {
    param(
        [string]$Method,
        [string]$Path,
        [string]$Token = $null,
        $Body = $null
    )
    $uri = "$baseUrl$Path"
    $headers = @{}
    if ($Token) { $headers["Authorization"] = "Bearer $Token" }

    try {
        if ($null -ne $Body) {
            $json = $Body | ConvertTo-Json -Depth 5
            $resp = Invoke-WebRequest -Uri $uri -Method $Method -Headers $headers `
                -ContentType "application/json" -Body $json -UseBasicParsing
        } else {
            $resp = Invoke-WebRequest -Uri $uri -Method $Method -Headers $headers -UseBasicParsing
        }
        $parsed = $null
        if ($resp.Content) { try { $parsed = $resp.Content | ConvertFrom-Json } catch {} }
        return [PSCustomObject]@{ Status = [int]$resp.StatusCode; Data = $parsed }
    } catch {
        $status = 0
        if ($_.Exception.Response) { $status = [int]$_.Exception.Response.StatusCode }
        $errBody = $null
        if ($_.ErrorDetails.Message) { try { $errBody = $_.ErrorDetails.Message | ConvertFrom-Json } catch {} }
        return [PSCustomObject]@{ Status = $status; Data = $errBody }
    }
}

# Upload file (multipart) bằng HttpClient .NET -- Invoke-WebRequest bản Windows PowerShell 5.1
# không có tham số -Form nên phải tự dựng multipart request.
function Invoke-FileUpload {
    param(
        [string]$Path,
        [string]$Token,
        [string]$FilePath,
        [string]$Content = $null
    )
    Add-Type -AssemblyName System.Net.Http
    $client = New-Object System.Net.Http.HttpClient
    $client.DefaultRequestHeaders.Authorization =
        New-Object System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", $Token)

    $form = New-Object System.Net.Http.MultipartFormDataContent
    $fileBytes = [System.IO.File]::ReadAllBytes($FilePath)
    $fileContent = New-Object System.Net.Http.ByteArrayContent(, $fileBytes)
    $fileContent.Headers.ContentType =
        [System.Net.Http.Headers.MediaTypeHeaderValue]::Parse("application/octet-stream")
    $form.Add($fileContent, "file", [System.IO.Path]::GetFileName($FilePath))
    if ($Content) {
        $form.Add((New-Object System.Net.Http.StringContent($Content)), "content")
    }

    $result = $null
    $status = 0
    $bodyText = $null
    try {
        $result = $client.PostAsync("$baseUrl$Path", $form).Result
        $bodyText = $result.Content.ReadAsStringAsync().Result
        $status = [int]$result.StatusCode
    } catch {
        # A transport failure is not an HTTP 400 and must not produce a false PASS.
        $status = 0
    } finally {
        if ($result) { $result.Dispose() }
        $form.Dispose()
        $client.Dispose()
    }

    $parsed = $null
    if ($bodyText) { try { $parsed = $bodyText | ConvertFrom-Json } catch {} }
    return [PSCustomObject]@{ Status = $status; Data = $parsed }
}

function Check {
    param([string]$Name, [int]$Expected, [int]$Actual)
    if ($Expected -eq $Actual) {
        Write-Host "  [PASS] $Name" -ForegroundColor Green
        $script:passCount++
    } else {
        Write-Host "  [FAIL] $Name (mong doi $Expected, nhan duoc $Actual)" -ForegroundColor Red
        $script:failCount++
    }
}


# ===================== NHOM A: Dang ky / Dang nhap / Validation =====================
Write-Section "NHOM A: Dang ky / Dang nhap / Validation"

$teacherAEmail = "teacherA_$rand@test.com"
$teacherBEmail = "teacherB_$rand@test.com"
$password = "12345678"

$r = Invoke-Api POST "/auth/register" $null @{ email = $teacherAEmail; password = $password; name = "Nguyen Van A" }
Check "A1. Register Teacher A" 201 $r.Status
$teacherAToken = $r.Data.accessToken

$r = Invoke-Api POST "/auth/register" $null @{ email = $teacherAEmail; password = $password; name = "Trung ten" }
Check "A2. Register trung email -> 409" 409 $r.Status

$r = Invoke-Api POST "/auth/register" $null @{ email = "khong-phai-email"; password = $password; name = "X" }
Check "A3. Register email sai dinh dang -> 400" 400 $r.Status

$r = Invoke-Api POST "/auth/register" $null @{ email = "shortpw_$rand@test.com"; password = "123"; name = "X" }
Check "A4. Register password qua ngan -> 400" 400 $r.Status

$r = Invoke-Api POST "/auth/login" $null @{ email = $teacherAEmail; password = "sai-mat-khau" }
Check "A5. Login sai mat khau -> 401" 401 $r.Status


# ===================== NHOM B: Teacher A - CRUD hoc sinh =====================
Write-Section "NHOM B: Teacher A - CRUD hoc sinh + validation"

$r = Invoke-Api POST "/students" $teacherAToken @{ name = "Hoc Sinh Mot"; phone = "0901234567" }
Check "B1. Tao hoc sinh 1" 201 $r.Status
$student1Id = $r.Data.id

$r = Invoke-Api POST "/students" $teacherAToken @{ name = "" }
Check "B2. Tao hoc sinh ten rong -> 400" 400 $r.Status

$r = Invoke-Api POST "/students" $teacherAToken @{ name = "X"; phone = "abc-khong-phai-so" }
Check "B3. Tao hoc sinh SDT sai -> 400" 400 $r.Status

$r = Invoke-Api POST "/students/$student1Id/account" $teacherAToken $null
Check "B4. Tao tai khoan cho Student 1" 201 $r.Status
$student1Username = $r.Data.username
$student1Password = $r.Data.password

$r = Invoke-Api POST "/students" $teacherAToken @{ name = "Hoc Sinh Hai" }
Check "B5. Tao hoc sinh 2" 201 $r.Status
$student2Id = $r.Data.id


# ===================== NHOM C: Teacher A - buoi hoc / bai tap / nhan xet =====================
Write-Section "NHOM C: Teacher A - buoi hoc / bai tap / nhan xet"

$r = Invoke-Api POST "/students/$student1Id/sessions" $teacherAToken `
    @{ sessionDate = "2026-08-10"; duration = 90; note = "Buoi dau" }
Check "C1. Tao buoi hoc cho Student 1" 201 $r.Status

$r = Invoke-Api POST "/students/$student1Id/assignments" $teacherAToken `
    @{ title = "Bai tap chuong 1"; description = "Lam bai 1-10"; deadline = "2030-01-01T10:00:00" }
Check "C2. Tao bai tap hop le" 201 $r.Status
$assignment1Id = $r.Data.id

$r = Invoke-Api POST "/students/$student1Id/assignments" $teacherAToken `
    @{ title = "Deadline qua khu"; deadline = "2020-01-01T10:00:00" }
Check "C3. Tao bai tap deadline qua khu -> 400" 400 $r.Status

$r = Invoke-Api POST "/students/$student2Id/assignments" $teacherAToken `
    @{ title = "Bai rieng Hoc Sinh Hai"; deadline = "2030-01-01T10:00:00" }
Check "C4. Tao bai tap cho Student 2" 201 $r.Status
$assignment2Id = $r.Data.id

$r = Invoke-Api POST "/students/$student1Id/comments" $teacherAToken `
    @{ content = "Con hoc rat cham chi" }
Check "C5. Viet nhan xet cho Student 1" 201 $r.Status


# ===================== NHOM D: Student 1 - luong chuc nang =====================
Write-Section "NHOM D: Student 1 - luong chuc nang tu phuc vu"

$r = Invoke-Api POST "/auth/login" $null @{ email = $student1Username; password = $student1Password }
Check "D1. Student 1 login" 200 $r.Status
$student1Token = $r.Data.accessToken

$r = Invoke-Api GET "/student/profile" $student1Token
Check "D2. Student 1 xem profile" 200 $r.Status

$r = Invoke-Api GET "/student/dashboard" $student1Token
Check "D3. Student 1 xem dashboard" 200 $r.Status

$r = Invoke-Api GET "/student/assignments" $student1Token
Check "D4. Student 1 xem danh sach bai tap" 200 $r.Status

$r = Invoke-Api GET "/student/assignments/$assignment1Id" $student1Token
Check "D5. Student 1 xem chi tiet bai tap cua minh" 200 $r.Status

# Tao file mau (.pdf) va file sai dinh dang (.exe) de test upload
$pdfPath = Join-Path $env:TEMP "sample-submission-$rand.pdf"
$exePath = Join-Path $env:TEMP "virus-$rand.exe"
[System.IO.File]::WriteAllText($pdfPath, "%PDF-1.4`n% API upload fixture`n%%EOF", [System.Text.Encoding]::ASCII)
"gia lap file thuc thi" | Out-File -FilePath $exePath -Encoding utf8

$r = Invoke-FileUpload "/assignments/$assignment1Id/submissions" $student1Token $pdfPath "Bai lam cua em a"
Check "D6. Student 1 nop bai dung dinh dang" 201 $r.Status
$submission1Id = $r.Data.id

$r = Invoke-FileUpload "/assignments/$assignment1Id/submissions" $student1Token $exePath $null
Check "D7. Student 1 nop file sai dinh dang -> 400" 400 $r.Status

$r = Invoke-Api GET "/student/sessions" $student1Token
Check "D8. Student 1 xem lich su buoi hoc" 200 $r.Status

$r = Invoke-Api GET "/student/comments" $student1Token
Check "D9. Student 1 xem nhan xet" 200 $r.Status

$r = Invoke-Api GET "/student/assignments/$assignment2Id" $student1Token
Check "D10. Student 1 xem bai tap cua Student 2 -> 404" 404 $r.Status

Remove-Item $pdfPath, $exePath -ErrorAction SilentlyContinue


# ===================== NHOM E: Teacher A - cham diem + tai file =====================
Write-Section "NHOM E: Teacher A - cham diem + tai file"

$r = Invoke-Api GET "/assignments/$assignment1Id" $teacherAToken
Check "E1. Teacher A xem chi tiet bai tap" 200 $r.Status

$r = Invoke-Api PATCH "/submissions/$submission1Id/grade" $teacherAToken `
    @{ score = 9; feedback = "Lam tot" }
Check "E2. Teacher A cham diem" 200 $r.Status

$r = Invoke-Api GET "/submissions/$submission1Id/download" $teacherAToken
Check "E3. Teacher A tai file bai nop" 200 $r.Status

$r = Invoke-Api PATCH "/submissions/$submission1Id/grade" $teacherAToken `
    @{ score = 11; feedback = "Diem qua max" }
Check "E4. Cham diem 11 (>10) -> 400" 400 $r.Status

$r = Invoke-Api PATCH "/submissions/$submission1Id/grade" $teacherAToken `
    @{ score = -1; feedback = "Diem am" }
Check "E5. Cham diem -1 (<0) -> 400" 400 $r.Status


# ===================== NHOM F: Ranh gioi vai tro =====================
Write-Section "NHOM F: Ranh gioi vai tro (role boundary)"

$r = Invoke-Api GET "/students" $null
Check "F1. Khong co token -> 401" 401 $r.Status

$r = Invoke-Api GET "/students" $student1Token
Check "F2. Student goi API cua Teacher -> 403" 403 $r.Status

$r = Invoke-Api GET "/dashboard" $student1Token
Check "F3. Student goi dashboard Teacher -> 403" 403 $r.Status

$r = Invoke-Api GET "/student/profile" $teacherAToken
Check "F4. Teacher goi API cua Student -> 403" 403 $r.Status

$r = Invoke-Api GET "/student/dashboard" $teacherAToken
Check "F5. Teacher goi dashboard Student -> 403" 403 $r.Status


# ===================== NHOM G: MULTI-TENANT (Teacher B vs Teacher A) =====================
Write-Section "NHOM G: MULTI-TENANT - Teacher B khong duoc dung du lieu Teacher A"

$r = Invoke-Api POST "/auth/register" $null @{ email = $teacherBEmail; password = $password; name = "Tran Thi B" }
Check "G1. Register Teacher B" 201 $r.Status
$teacherBToken = $r.Data.accessToken

$r = Invoke-Api GET "/students/$student1Id" $teacherBToken
Check "G2. Teacher B xem hoc sinh Teacher A -> 404" 404 $r.Status

$r = Invoke-Api PUT "/students/$student1Id" $teacherBToken @{ name = "Bi doi ten trai phep" }
Check "G3. Teacher B sua hoc sinh Teacher A -> 404" 404 $r.Status

$r = Invoke-Api GET "/students/$student1Id/sessions" $teacherBToken
Check "G4. Teacher B xem buoi hoc cua Teacher A -> 404" 404 $r.Status

$r = Invoke-Api POST "/students/$student1Id/sessions" $teacherBToken @{ sessionDate = "2026-08-10"; duration = 60 }
Check "G5. Teacher B them buoi hoc cho Teacher A -> 404" 404 $r.Status

$r = Invoke-Api GET "/students/$student1Id/assignments" $teacherBToken
Check "G6. Teacher B xem bai tap cua Teacher A -> 404" 404 $r.Status

$r = Invoke-Api GET "/assignments/$assignment1Id" $teacherBToken
Check "G7. Teacher B xem chi tiet bai tap Teacher A -> 404" 404 $r.Status

$r = Invoke-Api PUT "/assignments/$assignment1Id" $teacherBToken @{ title = "Bi sua trai phep"; deadline = "2030-01-01T10:00:00" }
Check "G8. Teacher B sua bai tap Teacher A -> 404" 404 $r.Status

$r = Invoke-Api DELETE "/assignments/$assignment1Id" $teacherBToken
Check "G9. Teacher B xoa bai tap Teacher A -> 404" 404 $r.Status

$r = Invoke-Api GET "/students/$student1Id/comments" $teacherBToken
Check "G10. Teacher B xem nhan xet cua Teacher A -> 404" 404 $r.Status

$r = Invoke-Api POST "/students/$student1Id/comments" $teacherBToken @{ content = "Nhan xet trai phep" }
Check "G11. Teacher B viet nhan xet trai phep -> 404" 404 $r.Status

$r = Invoke-Api GET "/submissions/$submission1Id/download" $teacherBToken
Check "G12. Teacher B tai file bai nop Teacher A -> 404" 404 $r.Status

$r = Invoke-Api PATCH "/submissions/$submission1Id/grade" $teacherBToken @{ score = 1; feedback = "x" }
Check "G13. Teacher B cham diem trai phep -> 404" 404 $r.Status

$r = Invoke-Api DELETE "/students/$student1Id" $teacherBToken
Check "G14. Teacher B xoa hoc sinh Teacher A -> 404" 404 $r.Status

$r = Invoke-Api GET "/students" $teacherBToken
$isEmpty = ($r.Data -is [System.Array] -and $r.Data.Count -eq 0) -or ($null -eq $r.Data)
Check "G15. Teacher B xem danh sach cua minh -> 200" 200 $r.Status
if ($isEmpty) {
    Write-Host "  [PASS] G15b. Danh sach hoc sinh cua Teacher B rong (khong lan Teacher A)" -ForegroundColor Green
    $script:passCount++
} else {
    Write-Host "  [FAIL] G15b. Danh sach hoc sinh cua Teacher B KHONG rong -- co the bi lo du lieu!" -ForegroundColor Red
    $script:failCount++
}


# ===================== NHOM H: MULTI-TENANT GIUA 2 HOC SINH CUNG 1 GIAO VIEN =====================
# Day la truong hop tinh vi hon Nhom G: khac voi Teacher A vs Teacher B (khac chu tai khoan),
# o day Student 1 va Student 2 CUNG thuoc Teacher A -- phai dam bao Student nay khong dung
# duoc du lieu cua Student kia, du gia su co (khong chi dua vao teacher_id ma phai dung studentId).
Write-Section "NHOM H: MULTI-TENANT - Student 1 va Student 2 (cung Teacher A) khong duoc dung du lieu cua nhau"

$r = Invoke-Api POST "/students/$student2Id/account" $teacherAToken $null
Check "H1. Tao tai khoan cho Student 2" 201 $r.Status
$student2Username = $r.Data.username
$student2Password = $r.Data.password

$r = Invoke-Api POST "/auth/login" $null @{ email = $student2Username; password = $student2Password }
Check "H2. Student 2 login" 200 $r.Status
$student2Token = $r.Data.accessToken

$r = Invoke-Api GET "/student/assignments/$assignment1Id" $student2Token
Check "H3. Student 2 xem bai tap cua Student 1 -> 404" 404 $r.Status

$pdfPath2 = Join-Path $env:TEMP "sample-submission2-$rand.pdf"
[System.IO.File]::WriteAllText($pdfPath2, "%PDF-1.4`n% Second API upload fixture`n%%EOF", [System.Text.Encoding]::ASCII)

$r = Invoke-FileUpload "/assignments/$assignment1Id/submissions" $student2Token $pdfPath2 $null
Check "H4. Student 2 nop bai ho Student 1 -> 404" 404 $r.Status

$r = Invoke-Api GET "/submissions/$submission1Id/download" $student2Token
Check "H5. Student 2 tai file bai nop cua Student 1 -> 404" 404 $r.Status

$r = Invoke-Api GET "/student/profile" $student2Token
$isOwnProfile = ($r.Data.id -eq $student2Id)
Check "H6. Student 2 xem profile -> 200" 200 $r.Status
if ($isOwnProfile) {
    Write-Host "  [PASS] H6b. Profile tra ve dung la Student 2, khong phai Student 1" -ForegroundColor Green
    $script:passCount++
} else {
    Write-Host "  [FAIL] H6b. Profile tra ve SAI hoc sinh!" -ForegroundColor Red
    $script:failCount++
}

Remove-Item $pdfPath2 -ErrorAction SilentlyContinue


# ===================== NHOM I: GIOI HAN FILE UPLOAD =====================
Write-Section "NHOM I: Gioi han dung luong file (max 10MB theo application.yml)"

$bigFilePath = Join-Path $env:TEMP "too-big-$rand.pdf"
# Tao file gia ~11MB de vuot qua max-file-size cau hinh trong application.yml
$bytes = New-Object byte[] (11 * 1MB)
[System.IO.File]::WriteAllBytes($bigFilePath, $bytes)

$r = Invoke-FileUpload "/assignments/$assignment1Id/submissions" $student1Token $bigFilePath $null
Check "I1. Nop file 11MB (vuot qua 10MB) -> 400" 400 $r.Status

Remove-Item $bigFilePath -ErrorAction SilentlyContinue


# ===================== TONG KET =====================
Write-Host ""
Write-Host "=============================================" -ForegroundColor Cyan
Write-Host "TONG KET: $script:passCount PASS / $script:failCount FAIL" -ForegroundColor $(if ($script:failCount -eq 0) { "Green" } else { "Red" })
if ($script:failCount -gt 0) { exit 1 }
Write-Host "=============================================" -ForegroundColor Cyan
