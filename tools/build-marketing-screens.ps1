Add-Type -AssemblyName System.Drawing

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$assetRoot = Join-Path $root 'assets'
$assetDir = Join-Path $assetRoot 'product-screenshots'
$logoPath = Join-Path $assetRoot 'autivis-health-logo.png'
New-Item -ItemType Directory -Path $assetDir -Force | Out-Null

$sources = @{
  dashboard = 'C:\Users\marco\AppData\Local\Temp\codex-clipboard-5e2efdb9-ca93-4aa9-8b99-79b9dbc57a6d.png'
  workflow  = 'C:\Users\marco\AppData\Local\Temp\codex-clipboard-f012fd82-113c-4120-96a2-593663787a41.png'
  analysis  = 'C:\Users\marco\AppData\Local\Temp\codex-clipboard-5b9335c1-1199-4a13-b6a8-6f9e44fc98bf.png'
}

$navy = [System.Drawing.ColorTranslator]::FromHtml('#011439')
$blue = [System.Drawing.ColorTranslator]::FromHtml('#0390C9')
$sky = [System.Drawing.ColorTranslator]::FromHtml('#8FCDEA')
$ink = [System.Drawing.ColorTranslator]::FromHtml('#07152F')
$muted = [System.Drawing.ColorTranslator]::FromHtml('#667085')
$paper = [System.Drawing.ColorTranslator]::FromHtml('#F2F7FB')
$white = [System.Drawing.Color]::White
$line = [System.Drawing.ColorTranslator]::FromHtml('#DDE5EC')

function Font([float]$size, [System.Drawing.FontStyle]$style = [System.Drawing.FontStyle]::Regular) {
  return [System.Drawing.Font]::new('Arial', $size, $style, [System.Drawing.GraphicsUnit]::Pixel)
}

function Fill($g, $color, [float]$x, [float]$y, [float]$w, [float]$h) {
  $brush = [System.Drawing.SolidBrush]::new($color)
  $g.FillRectangle($brush, $x, $y, $w, $h)
  $brush.Dispose()
}

function Text($g, [string]$value, $font, $color, [float]$x, [float]$y) {
  $brush = [System.Drawing.SolidBrush]::new($color)
  $g.DrawString($value, $font, $brush, $x, $y)
  $brush.Dispose()
  $font.Dispose()
}

function Line($g, $color, [float]$x1, [float]$y1, [float]$x2, [float]$y2, [float]$width = 1) {
  $pen = [System.Drawing.Pen]::new($color, $width)
  $g.DrawLine($pen, $x1, $y1, $x2, $y2)
  $pen.Dispose()
}

function RoundedRect($g, $color, [float]$x, [float]$y, [float]$w, [float]$h, [float]$r) {
  $path = [System.Drawing.Drawing2D.GraphicsPath]::new()
  $d = $r * 2
  $path.AddArc($x, $y, $d, $d, 180, 90)
  $path.AddArc($x + $w - $d, $y, $d, $d, 270, 90)
  $path.AddArc($x + $w - $d, $y + $h - $d, $d, $d, 0, 90)
  $path.AddArc($x, $y + $h - $d, $d, $d, 90, 90)
  $path.CloseFigure()
  $brush = [System.Drawing.SolidBrush]::new($color)
  $g.FillPath($brush, $path)
  $brush.Dispose(); $path.Dispose()
}

function AddBrand($g) {
  Fill $g $white 58 10 145 48
  $logo = [System.Drawing.Image]::FromFile($logoPath)
  $ratio = $logo.Width / $logo.Height
  $h = 30
  $w = $h * $ratio
  $g.DrawImage($logo, 72, 18, $w, $h)
  $logo.Dispose()
}

function AddDemoAccount($g, [int]$canvasWidth) {
  Fill $g $white ($canvasWidth - 300) 7 275 48
  RoundedRect $g $paper ($canvasWidth - 275) 12 245 38 19
  Text $g 'Ambiente demonstrativo' (Font 15 ([System.Drawing.FontStyle]::Bold)) $navy ($canvasWidth - 252) 21
}

function SaveFlattened($bitmap, [string]$name) {
  $out = Join-Path $assetDir $name
  $flat = [System.Drawing.Bitmap]::new($bitmap.Width, $bitmap.Height, [System.Drawing.Imaging.PixelFormat]::Format24bppRgb)
  $fg = [System.Drawing.Graphics]::FromImage($flat)
  $fg.Clear($white)
  $fg.DrawImageUnscaled($bitmap, 0, 0)
  $fg.Dispose()
  $flat.Save($out, [System.Drawing.Imaging.ImageFormat]::Png)
  $flat.Dispose()
  Write-Output $out
}

function NewCanvas([string]$path) {
  $source = [System.Drawing.Image]::FromFile($path)
  $bitmap = [System.Drawing.Bitmap]::new($source.Width, $source.Height, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($bitmap)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
  $g.DrawImageUnscaled($source, 0, 0)
  $source.Dispose()
  return @($bitmap, $g)
}

function BlankCanvas([int]$width = 2400, [int]$height = 1200) {
  $bitmap = [System.Drawing.Bitmap]::new($width, $height, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($bitmap)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
  $g.Clear($paper)
  return @($bitmap, $g)
}

function DrawShell($g, [string]$active, [string]$pageTitle) {
  Fill $g $white 0 0 292 1200
  Fill $g $white 292 0 2108 70
  Line $g $line 291 0 291 1200
  Line $g $line 292 69 2400 69
  AddBrand $g
  Text $g $pageTitle (Font 15 ([System.Drawing.FontStyle]::Bold)) $navy 315 26
  RoundedRect $g $paper 2100 13 265 42 21
  Text $g 'Ambiente demonstrativo' (Font 14 ([System.Drawing.FontStyle]::Bold)) $navy 2132 25
  $sections = @(
    @{label='PRINCIPAL'; y=110}, @{label='ASSOCIAÇÕES'; y=395},
    @{label='COMUNICAÇÃO'; y=590}, @{label='ADMINISTRAÇÃO'; y=705}
  )
  foreach ($section in $sections) { Text $g $section.label (Font 10 ([System.Drawing.FontStyle]::Bold)) $muted 18 $section.y }
  $items = @(
    @{name='Dashboard'; y=145}, @{name='Cirurgias'; y=190}, @{name='Cirurgias agendadas'; y=235},
    @{name='Autorizações'; y=280}, @{name='Dashboard executivo'; y=325}, @{name='Aprovações'; y=430},
    @{name='Cadastro de médicos'; y=475}, @{name='Configurações do hospital'; y=520},
    @{name='Mensagens'; y=625}, @{name='Hospitais'; y=745}, @{name='Redes hospitalares'; y=790},
    @{name='Usuários'; y=835}, @{name='Integrações HIS'; y=880}, @{name='Auditoria'; y=925}
  )
  foreach ($item in $items) {
    if ($item.name -eq $active) { RoundedRect $g ([System.Drawing.ColorTranslator]::FromHtml('#EAF7FC')) 10 ($item.y - 10) 270 38 9 }
    RoundedRect $g $(if ($item.name -eq $active) {$blue} else {$muted}) 20 ($item.y + 1) 10 10 3
    Text $g $item.name (Font 14 $(if ($item.name -eq $active) {[System.Drawing.FontStyle]::Bold} else {[System.Drawing.FontStyle]::Regular})) $ink 45 ($item.y - 4)
  }
}

# Dashboard, built entirely from synthetic content.
$pair = BlankCanvas; $bmp = $pair[0]; $g = $pair[1]
DrawShell $g 'Dashboard' 'Dashboard'
Text $g 'Dashboard' (Font 30 ([System.Drawing.FontStyle]::Bold)) $navy 330 103
Text $g 'Visão executiva da operação.' (Font 16) $muted 330 143
RoundedRect $g $white 330 180 2015 74 14
Text $g '36' (Font 28 ([System.Drawing.FontStyle]::Bold)) $navy 365 201
Text $g 'solicitações no fluxo demonstrativo' (Font 15) $muted 410 210
$labels = @('Solicitado','Em análise','Analisado por IA','Pendência documental','Em revisão','Autorizado','Agendado','Concluído')
$values = @('5','4','9','2','3','6','4','3')
for ($i=0; $i -lt 8; $i++) {
  $col = $i % 4; $row = [math]::Floor($i / 4)
  $x = 330 + ($col * 505); $y = 285 + ($row * 175)
  RoundedRect $g $white $x $y 485 150 16
  RoundedRect $g ([System.Drawing.ColorTranslator]::FromHtml('#EAF7FC')) ($x + 24) ($y + 22) 34 34 9
  Text $g $values[$i] (Font 25 ([System.Drawing.FontStyle]::Bold)) $navy ($x + 24) ($y + 72)
  Text $g $labels[$i] (Font 14) $muted ($x + 63) ($y + 30)
}
RoundedRect $g $white 330 655 2015 465 16
Text $g 'Solicitações por mês' (Font 18 ([System.Drawing.FontStyle]::Bold)) $navy 365 690
Text $g 'Dados ilustrativos' (Font 12 ([System.Drawing.FontStyle]::Italic)) $muted 2180 695
for ($i=0; $i -lt 4; $i++) { Line $g $line 395 (1025 - $i*75) 2295 (1025 - $i*75) }
$barXs = @(560,710,1010,1160,1460,1610,1910,2060); $barHs = @(120,220,175,275,205,145,255,190)
for ($i=0; $i -lt 8; $i++) { RoundedRect $g $(if ($i%2 -eq 0) {$blue} else {$sky}) $barXs[$i] (1025-$barHs[$i]) 82 $barHs[$i] 8 }
Text $g 'JAN' (Font 12) $muted 620 1045; Text $g 'FEV' (Font 12) $muted 1070 1045; Text $g 'MAR' (Font 12) $muted 1520 1045; Text $g 'ABR' (Font 12) $muted 1970 1045
$g.Dispose(); SaveFlattened $bmp 'dashboard-demo-v2.png'; $bmp.Dispose()

# Workflow list, built entirely from synthetic content.
$pair = BlankCanvas; $bmp = $pair[0]; $g = $pair[1]
DrawShell $g 'Cirurgias' 'Cirurgias'
Text $g 'Solicitações cirúrgicas' (Font 30 ([System.Drawing.FontStyle]::Bold)) $navy 330 103
Text $g 'Acompanhe cada pedido em um único fluxo.' (Font 16) $muted 330 143
RoundedRect $g $blue 2120 102 225 48 10
Text $g '+  Nova solicitação' (Font 15 ([System.Drawing.FontStyle]::Bold)) $white 2150 116
RoundedRect $g $white 330 180 1660 50 10
Text $g 'Buscar por paciente ou procedimento...' (Font 14) $muted 360 194
RoundedRect $g $white 2010 180 335 50 10
Text $g 'Todos os status' (Font 14) $muted 2040 194
$rows = @(
  @{title='Solicitação cirúrgica demonstrativa'; patient='Paciente demonstrativo 01'; date='12/08/2026'; status='Analisado por IA'},
  @{title='Revisão documental em andamento'; patient='Paciente demonstrativo 02'; date='12/08/2026'; status='Em análise'},
  @{title='Documentação complementar solicitada'; patient='Paciente demonstrativo 03'; date='11/08/2026'; status='Pendente'},
  @{title='Solicitação pronta para conferência'; patient='Paciente demonstrativo 04'; date='11/08/2026'; status='Em revisão'},
  @{title='Fluxo concluído para acompanhamento'; patient='Paciente demonstrativo 05'; date='10/08/2026'; status='Concluído'}
)
for ($i=0; $i -lt $rows.Count; $i++) {
  $row = $rows[$i]; $y = 265 + ($i * 170)
  RoundedRect $g $white 330 $y 2015 145 16
  Text $g $row.title (Font 17 ([System.Drawing.FontStyle]::Bold)) $navy 360 ($y + 30)
  RoundedRect $g ([System.Drawing.ColorTranslator]::FromHtml('#EAF7FC')) 1900 ($y + 24) 190 34 17
  Text $g $row.status (Font 12 ([System.Drawing.FontStyle]::Bold)) $blue 1920 ($y + 33)
  Line $g $line 360 ($y + 76) 2310 ($y + 76)
  Text $g $row.patient (Font 13) $muted 360 ($y + 94)
  Text $g ('Criado em ' + $row.date) (Font 13) $muted 660 ($y + 94)
  Text $g 'Equipe AutiVis Demo' (Font 13) $muted 900 ($y + 94)
}
Text $g 'Conteúdo demonstrativo — sem dados pessoais' (Font 12 ([System.Drawing.FontStyle]::Italic)) $muted 2040 1145
$g.Dispose(); SaveFlattened $bmp 'solicitacoes-demo-v2.png'; $bmp.Dispose()

# AI analysis without the unapproved validation block, built entirely from synthetic content.
$pair = BlankCanvas; $bmp = $pair[0]; $g = $pair[1]
DrawShell $g 'Autorizações' 'Análise por IA'
Text $g 'Análise estruturada por IA' (Font 30 ([System.Drawing.FontStyle]::Bold)) $navy 330 103
Text $g 'Organização do pedido para conferência da equipe.' (Font 16) $muted 330 143
RoundedRect $g $white 330 185 2015 900 18
Fill $g $blue 330 185 6 900
Text $g 'Análise concluída' (Font 20 ([System.Drawing.FontStyle]::Bold)) $navy 375 225
Text $g 'Processamento realizado em ambiente demonstrativo' (Font 13) $muted 375 260
RoundedRect $g ([System.Drawing.ColorTranslator]::FromHtml('#EAF7FC')) 2110 218 190 34 17
Text $g 'Apoio à decisão' (Font 12 ([System.Drawing.FontStyle]::Bold)) $blue 2140 227
Line $g $line 370 302 2305 302
Text $g 'Documentos identificados' (Font 18 ([System.Drawing.FontStyle]::Bold)) $navy 375 340
$docs = @('Pedido médico — 2 páginas','Laudo de imagem — 3 páginas','Documento administrativo — 1 página','Páginas não classificadas — nenhuma')
for ($i=0; $i -lt $docs.Count; $i++) { Text $g ('•  ' + $docs[$i]) (Font 15) $ink 395 (385 + $i*43) }
RoundedRect $g $paper 375 575 1890 205 12
Text $g 'Resumo para conferência humana' (Font 18 ([System.Drawing.FontStyle]::Bold)) $navy 405 610
Text $g 'A documentação foi organizada e os principais pontos do pedido foram estruturados para revisão da equipe responsável.' (Font 15) $ink 405 655
Text $g 'Confira os documentos originais antes de registrar qualquer decisão no fluxo.' (Font 15) $ink 405 695
Text $g 'Pontos que merecem atenção' (Font 18 ([System.Drawing.FontStyle]::Bold)) $navy 375 830
Text $g '•  Confirmar se todos os anexos obrigatórios foram recebidos.' (Font 15) $ink 395 875
Text $g '•  Revisar a consistência entre pedido, laudo e procedimento informado.' (Font 15) $ink 395 918
Text $g '•  Registrar a conferência e manter o histórico da decisão.' (Font 15) $ink 395 961
RoundedRect $g $blue 375 1010 235 44 9
Text $g 'Abrir revisão humana' (Font 14 ([System.Drawing.FontStyle]::Bold)) $white 402 1022
Text $g 'Conteúdo demonstrativo — sem dados pessoais' (Font 12 ([System.Drawing.FontStyle]::Italic)) $muted 2020 1040
$g.Dispose(); SaveFlattened $bmp 'analise-ia-demo-v2.png'; $bmp.Dispose()
