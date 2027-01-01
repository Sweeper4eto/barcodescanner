# Builds the 16:9 Expire365 presentation and PDF from current app screenshots.
#   powershell -File scripts/build-marketing-presentation.ps1
#   powershell -File scripts/build-marketing-presentation.ps1 -Locale en
param(
  [ValidateSet("bg", "en")]
  [string]$Locale = "bg"
)

$ErrorActionPreference = "Stop"

$root = "E:\Work_Home\Projects\Expire365"
$en = $Locale -eq "en"
$shots = Join-Path $root $(if ($en) { "assets\demo\shots-en" } else { "assets\demo\shots" })
$outDir = Join-Path $root "assets\offers"
$marketingDir = "E:\Work_Home\Projects\Demo and marketing materials"
$logo = Join-Path $root "public\landing\brand-mark.png"
$pptxName = $(if ($en) { "Expire365_Presentation_EN.pptx" } else { "Expire365_Presentation.pptx" })
$pdfName = $(if ($en) { "Expire365_Presentation_EN.pdf" } else { "Expire365_Presentation.pdf" })
$pptxPath = Join-Path $outDir $pptxName
$pdfPath = Join-Path $outDir $pdfName
$previewDir = Join-Path $root $(if ($en) { "assets\demo\deck-preview-en" } else { "assets\demo\deck-preview" })

New-Item -ItemType Directory -Force -Path $outDir, $previewDir | Out-Null

function RGB([int]$r, [int]$g, [int]$b) {
  return $r + ($g * 256) + ($b * 65536)
}

$bg = RGB 10 10 12
$card = RGB 20 24 28
$green = RGB 52 211 153
$white = RGB 244 244 245
$muted = RGB 161 161 170
$line = RGB 39 39 42

function Add-Rect($slide, $l, $t, $w, $h, $color) {
  $shape = $slide.Shapes.AddShape(1, $l, $t, $w, $h)
  $shape.Fill.ForeColor.RGB = $color
  $shape.Line.Visible = 0
  return $shape
}

function Add-Round($slide, $l, $t, $w, $h, $color) {
  $shape = $slide.Shapes.AddShape(5, $l, $t, $w, $h)
  $shape.Fill.ForeColor.RGB = $color
  $shape.Line.Visible = 0
  $shape.Adjustments.Item(1) = 0.08
  return $shape
}

function Add-Text($slide, $l, $t, $w, $h, $text, $size, $color, $bold = $false) {
  $box = $slide.Shapes.AddTextbox(1, $l, $t, $w, $h)
  $box.TextFrame.WordWrap = -1
  $box.TextFrame.AutoSize = 0
  $range = $box.TextFrame.TextRange
  $range.Text = $text
  $range.Font.Name = "Segoe UI"
  $range.Font.Size = $size
  $range.Font.Bold = $(if ($bold) { -1 } else { 0 })
  $range.Font.Color.RGB = $color
  $box.TextFrame.MarginLeft = 0
  $box.TextFrame.MarginRight = 0
  $box.TextFrame.MarginTop = 0
  $box.TextFrame.MarginBottom = 0
  return $box
}

function Add-Phone($slide, $file, $left, $top, $height) {
  $path = Join-Path $shots $file
  $width = [math]::Round($height * 1082 / 2202, 1)
  $pic = $slide.Shapes.AddPicture($path, 0, -1, $left, $top, $width, $height)
  return $pic
}

function Add-Brand($slide) {
  $null = $slide.Shapes.AddPicture($logo, 0, -1, 36, 22, 28, 28)
  $null = Add-Text $slide 70 24 180 24 "expire365" 16 $white $true
}

function Add-Footer($slide, $n, $total) {
  $null = Add-Text $slide 36 508 200 18 "expire365.com" 10 $muted $false
  $null = Add-Text $slide 860 508 64 18 "$n / $total" 10 $muted $false
}

function New-BlankSlide($pres) {
  $slide = $pres.Slides.Add($pres.Slides.Count + 1, 12)
  $slide.FollowMasterBackground = 0
  $slide.Background.Fill.Solid()
  $slide.Background.Fill.ForeColor.RGB = $bg
  return $slide
}

$ppt = New-Object -ComObject PowerPoint.Application
$ppt.Visible = -1
$pres = $ppt.Presentations.Add()
$pres.PageSetup.SlideWidth = 960
$pres.PageSetup.SlideHeight = 540

$total = 8

# 1 Cover
$s = New-BlankSlide $pres
Add-Brand $s
if ($en) {
  $null = Add-Text $s 36 120 560 28 "PRODUCT OVERVIEW" 12 $green $true
  $null = Add-Text $s 36 156 560 90 "Track expiry before it costs you" 32 $white $true
  $null = Add-Text $s 36 260 540 70 "Expiry, team, and HACCP records for stores. Dates for home." 18 $muted $false
  $null = Add-Round $s 36 360 168 36 $card
  $null = Add-Text $s 50 368 140 22 "Mobile app" 12 $green $true
  $null = Add-Round $s 216 360 168 36 $card
  $null = Add-Text $s 230 368 146 22 "Stores and homes" 12 $green $true
} else {
  $null = Add-Text $s 36 120 560 28 "ПРЕДСТАВЯНЕ НА ПРОДУКТА" 12 $green $true
  $null = Add-Text $s 36 156 560 90 "Следи срока, преди да е късно" 34 $white $true
  $null = Add-Text $s 36 260 540 70 "Годност, екип и НАССР записи за магазини. Срокове и за дома." 18 $muted $false
  $null = Add-Round $s 36 360 168 36 $card
  $null = Add-Text $s 50 368 140 22 "Мобилно приложение" 12 $green $true
  $null = Add-Round $s 216 360 150 36 $card
  $null = Add-Text $s 230 368 126 22 "За магазини и дома" 12 $green $true
}
$null = Add-Phone $s "hub.png" 668 36 460
Add-Footer $s 1 $total

# 2 Problem
$s = New-BlankSlide $pres
Add-Brand $s
if ($en) {
  $null = Add-Text $s 36 70 700 36 "The store problem" 28 $white $true
  $null = Add-Text $s 36 112 820 28 "When expiry dates live on paper, a missed line costs stock and time." 16 $muted $false
  $problems = @(
    @{ t = "Notebooks and notes"; d = "Dates are written by hand. A line or a date is easy to miss." },
    @{ t = "Wasted stock"; d = "A missed date means write-off and a loss for the store." },
    @{ t = "Missing records"; d = "An inspection needs temperatures, tasks, and documents in one place." }
  )
} else {
  $null = Add-Text $s 36 70 700 36 "Проблемът в магазина" 28 $white $true
  $null = Add-Text $s 36 112 820 28 "Когато сроковете се водят на хартия, пропускът струва стока и време." 16 $muted $false
  $problems = @(
    @{ t = "Тетрадки и бележки"; d = "Срокът се записва на ръка. Лесно се пропуска ред или дата." },
    @{ t = "Изхвърлена стока"; d = "Пропуснат срок означава брак и загуба за обекта." },
    @{ t = "Липсващи записи"; d = "При проверка трябват температури, задачи и документи на едно място." }
  )
}
for ($i = 0; $i -lt 3; $i++) {
  $left = 36 + ($i * 300)
  $null = Add-Round $s $left 180 284 220 $card
  $null = Add-Text $s ($left + 20) 200 244 20 ("0" + ($i + 1)) 14 $green $true
  $null = Add-Text $s ($left + 20) 232 244 50 $problems[$i].t 18 $white $true
  $null = Add-Text $s ($left + 20) 292 244 80 $problems[$i].d 14 $muted $false
}
Add-Footer $s 2 $total

# 3 Morning
$s = New-BlankSlide $pres
Add-Brand $s
if ($en) {
  $null = Add-Text $s 36 70 560 36 "Daily work" 28 $white $true
  $null = Add-Text $s 36 116 560 48 "The home screen gathers the store modules. The team opens what they need with one tap." 16 $muted $false
  $points = @(
    "Expiry, team, alerts, and tasks",
    "Schedule, support, and AI assistant",
    "Second page: statistics and HACCP records"
  )
} else {
  $null = Add-Text $s 36 70 560 36 "Ежедневната работа" 28 $white $true
  $null = Add-Text $s 36 116 560 48 "Началото събира модулите на обекта. Екипът отваря нужното с едно докосване." 16 $muted $false
  $points = @(
    "Годност, екип, известия и задачи",
    "График, поддръжка и AI асистент",
    "Втора страница: статистика и НАССР записи"
  )
}
for ($i = 0; $i -lt 3; $i++) {
  $top = 190 + ($i * 70)
  $null = Add-Round $s 36 $top 560 58 $card
  $null = Add-Text $s 56 ($top + 16) 520 28 $points[$i] 16 $white $false
}
$null = Add-Phone $s "hub2.png" 668 36 460
Add-Footer $s 3 $total

# 4 Barcode
$s = New-BlankSlide $pres
Add-Brand $s
if ($en) {
  $null = Add-Text $s 36 70 560 36 "Barcode scan" 28 $white $true
  $null = Add-Text $s 36 116 560 56 "Staff point the camera at the barcode, then confirm quantity and expiry." 16 $muted $false
  $scanPoints = @(
    "Barcode from the camera, or type it by hand",
    "Name and photo from the product catalog",
    "The item goes onto the expiry list"
  )
} else {
  $null = Add-Text $s 36 70 560 36 "Сканиране на баркод" 28 $white $true
  $null = Add-Text $s 36 116 560 56 "Служителят насочва камерата към баркода, потвърждава количеството и срока." 16 $muted $false
  $scanPoints = @(
    "Баркод от камерата или ръчно въвеждане",
    "Име и снимка от продуктовата база",
    "Стоката влиза в списъка с годност"
  )
}
for ($i = 0; $i -lt 3; $i++) {
  $top = 200 + ($i * 70)
  $null = Add-Round $s 36 $top 560 58 $card
  $null = Add-Text $s 56 ($top + 16) 520 28 $scanPoints[$i] 16 $white $false
}
$null = Add-Phone $s "scan.png" 668 36 460
Add-Footer $s 4 $total

# 5 Document
$s = New-BlankSlide $pres
Add-Brand $s
if ($en) {
  $null = Add-Text $s 36 70 560 36 "Delivery document" 28 $white $true
  $null = Add-Text $s 36 116 560 72 "Photograph the delivery note, or upload a photo, PDF, or Excel file. Rows are reviewed before saving." 16 $muted $false
  $docPoints = @(
    "Several items from one photo",
    "Quantity, expiry, and lot for review",
    "Suitable for incoming control"
  )
} else {
  $null = Add-Text $s 36 70 560 36 "Документ от доставката" 28 $white $true
  $null = Add-Text $s 36 116 560 56 "Снимате стоковата разписка или качвате снимка, PDF или Excel. Редовете се преглеждат преди запис." 16 $muted $false
  $docPoints = @(
    "Няколко артикула от една снимка",
    "Количество, срок и партида за преглед",
    "Подходящо за входящ контрол"
  )
}
for ($i = 0; $i -lt 3; $i++) {
  $top = 210 + ($i * 70)
  $null = Add-Round $s 36 $top 560 58 $card
  $null = Add-Text $s 56 ($top + 16) 520 28 $docPoints[$i] 16 $white $false
}
$null = Add-Phone $s "document.png" 668 36 460
Add-Footer $s 5 $total

# 6 Expiry
$s = New-BlankSlide $pres
Add-Brand $s
if ($en) {
  $null = Add-Text $s 36 70 560 36 "Expiry list" 28 $white $true
  $null = Add-Text $s 36 116 560 48 "You see what expires today and in the coming days. Color shows urgency." 16 $muted $false
  $expPoints = @(
    "Filters for 7, 14, and 30 days",
    "Reminders: same day, 1, 3, 7, 14, or 21 days",
    "Markdown or write-off before the item expires"
  )
} else {
  $null = Add-Text $s 36 70 560 36 "Списък с годност" 28 $white $true
  $null = Add-Text $s 36 116 560 48 "Виждате какво изтича днес и през следващите дни. Цветът показва спешността." 16 $muted $false
  $expPoints = @(
    "Филтри за 7, 14 и 30 дни",
    "Напомняния: същия ден, 1, 3, 7, 14 или 21 дни",
    "Намалена цена или брак преди стоката да изтече"
  )
}
for ($i = 0; $i -lt 3; $i++) {
  $top = 190 + ($i * 70)
  $null = Add-Round $s 36 $top 560 58 $card
  $null = Add-Text $s 56 ($top + 16) 520 28 $expPoints[$i] 16 $white $false
}
$null = Add-Phone $s "expiry.png" 668 36 460
Add-Footer $s 6 $total

# 7 HACCP
$s = New-BlankSlide $pres
Add-Brand $s
if ($en) {
  $null = Add-Text $s 36 64 900 32 "HACCP records for inspections" 28 $white $true
  $null = Add-Text $s 36 102 900 28 "The store keeps daily records in the app. Everything needed is in one place." 15 $muted $false
  $haccp = @(
    @{ t = "Temperature log"; d = "Fridge, freezer, and display" },
    @{ t = "Tasks"; d = "Hygiene and daily checks" },
    @{ t = "Health books"; d = "Dates and reminders" },
    @{ t = "Incoming control and pest control"; d = "Documents and treatments" }
  )
} else {
  $null = Add-Text $s 36 64 900 32 "НАССР записи за проверки" 28 $white $true
  $null = Add-Text $s 36 102 900 28 "Обектът води ежедневните записи в приложението. Всичко необходимо е на едно място." 15 $muted $false
  $haccp = @(
    @{ t = "Температури"; d = "Хладилник, фризер и витрина" },
    @{ t = "Задачи"; d = "Хигиена и ежедневни проверки" },
    @{ t = "Здравни книжки"; d = "Срок и напомняне" },
    @{ t = "Входящ контрол и ДДД"; d = "Документи и обработки" }
  )
}
$null = Add-Phone $s "temperature.png" 28 148 300
$null = Add-Phone $s "checklists.png" 186 148 300
$null = Add-Phone $s "health.png" 344 148 300
for ($i = 0; $i -lt 4; $i++) {
  $top = 148 + ($i * 78)
  $null = Add-Round $s 510 $top 414 68 $card
  $null = Add-Text $s 528 ($top + 10) 380 22 $haccp[$i].t 14 $white $true
  $null = Add-Text $s 528 ($top + 34) 380 22 $haccp[$i].d 12 $muted $false
}
Add-Footer $s 7 $total

# 8 Contact
$s = New-BlankSlide $pres
Add-Brand $s
if ($en) {
  $null = Add-Text $s 36 130 880 40 "Want a demo in your store?" 28 $white $true
  $null = Add-Text $s 36 186 820 40 "We will show how expire365 works with your team, dates, and records." 16 $muted $false
  $null = Add-Round $s 36 260 280 120 $card
  $null = Add-Text $s 56 278 240 20 "Website" 12 $green $true
  $null = Add-Text $s 56 304 240 28 "https://expire365.com" 16 $white $true
  $null = Add-Round $s 336 260 280 120 $card
  $null = Add-Text $s 356 278 240 20 "Email" 12 $green $true
  $null = Add-Text $s 356 304 240 28 "expire365@gmail.com" 16 $white $true
  $null = Add-Round $s 636 260 288 120 $card
  $null = Add-Text $s 656 278 248 20 "Phone" 12 $green $true
  $null = Add-Text $s 656 304 248 28 "+359 887 628 654" 16 $white $true
  $null = Add-Text $s 36 410 860 28 "The app is the product. Log in and new accounts are on the website." 14 $muted $false
} else {
  $null = Add-Text $s 36 130 880 40 "Искате демонстрация във вашия магазин?" 28 $white $true
  $null = Add-Text $s 36 186 820 40 "Ще ви покажем как expire365 работи с вашия екип, срокове и записи." 16 $muted $false
  $null = Add-Round $s 36 260 280 120 $card
  $null = Add-Text $s 56 278 240 20 "Сайт" 12 $green $true
  $null = Add-Text $s 56 304 240 28 "https://expire365.com" 16 $white $true
  $null = Add-Round $s 336 260 280 120 $card
  $null = Add-Text $s 356 278 240 20 "Имейл" 12 $green $true
  $null = Add-Text $s 356 304 240 28 "expire365@gmail.com" 16 $white $true
  $null = Add-Round $s 636 260 288 120 $card
  $null = Add-Text $s 656 278 248 20 "Телефон" 12 $green $true
  $null = Add-Text $s 656 304 248 28 "+359 887 628 654" 16 $white $true
  $null = Add-Text $s 36 410 860 28 "Приложението е самият продукт. Вход и нов акаунт са на сайта." 14 $muted $false
}
Add-Footer $s 8 $total

if (Test-Path $pptxPath) { Remove-Item $pptxPath -Force }
if (Test-Path $pdfPath) { Remove-Item $pdfPath -Force }
$pres.SaveAs($pptxPath)
$pres.SaveAs($pdfPath, 32)
$pres.SaveAs($previewDir, 18)
$pres.Close()
$ppt.Quit()
[System.Runtime.Interopservices.Marshal]::ReleaseComObject($pres) | Out-Null
[System.Runtime.Interopservices.Marshal]::ReleaseComObject($ppt) | Out-Null

Copy-Item $pptxPath (Join-Path $marketingDir $pptxName) -Force
Copy-Item $pdfPath (Join-Path $marketingDir $pdfName) -Force

Write-Output "Wrote $pptxPath"
Write-Output "Wrote $pdfPath"
Get-ChildItem $previewDir | Select-Object Name, Length
