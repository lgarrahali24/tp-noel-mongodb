$ErrorActionPreference = 'Stop'
$uri = 'mongodb://127.0.0.1:27017/?serverSelectionTimeoutMS=5000'
$target = @("--uri=$uri", '--db=noel_solidaire', '--collection=lettres')

function Find-MongoTool([string]$name) {
    $command = Get-Command "$name.exe" -ErrorAction SilentlyContinue
    if ($command) { return $command.Source }
    $path = Join-Path $env:ProgramFiles "MongoDB\Tools\100\bin\$name.exe"
    if (Test-Path -LiteralPath $path) { return $path }
    throw "$name.exe introuvable. Installer MongoDB Database Tools."
}

$mongoimport = Find-MongoTool 'mongoimport'
$mongoexport = Find-MongoTool 'mongoexport'
$files = @(Get-ChildItem -LiteralPath (Join-Path $PSScriptRoot 'lettres') -Filter '*.json' -Recurse -File | Sort-Object FullName)
if ($files.Count -ne 407) { throw "407 fichiers attendus, $($files.Count) trouves." }

# Les sources sont sauvegardees par MongoDB dans leur ordre de champs initial.
# La comparaison ignore uniquement l'identifiant genere par le serveur.
function Get-LetterKey($doc) {
    $doc.PSObject.Properties.Remove('_id')
    return (ConvertTo-Json -InputObject $doc -Compress -Depth 20)
}

$sourceCounts = [Collections.Generic.Dictionary[string,int]]::new([StringComparer]::Ordinal)
$letters = foreach ($file in $files) {
    $obj = Get-Content -LiteralPath $file.FullName -Raw -Encoding UTF8 | ConvertFrom-Json
    $key = Get-LetterKey $obj
    if (-not $sourceCounts.ContainsKey($key)) { $sourceCounts[$key] = 0 }
    $sourceCounts[$key]++
    [pscustomobject]@{ File = $file.FullName; Key = $key }
}
Write-Host '407 fichiers JSON valides.'

function Read-ExistingLetters([string]$temporaryFile) {
    & $mongoexport @target "--out=$temporaryFile" --quiet
    if ($LASTEXITCODE -ne 0) { throw "Connexion ou lecture impossible. Verifier le service MongoDB sur le port 27017." }
    $counts = [Collections.Generic.Dictionary[string,int]]::new([StringComparer]::Ordinal)
    foreach ($line in [IO.File]::ReadAllLines($temporaryFile, [Text.Encoding]::UTF8)) {
        $key = Get-LetterKey (ConvertFrom-Json -InputObject $line)
        if (-not $counts.ContainsKey($key)) { $counts[$key] = 0 }
        $counts[$key]++
        if (-not $sourceCounts.ContainsKey($key) -or $counts[$key] -gt $sourceCounts[$key]) {
            throw 'La collection contient des lettres inattendues ou en double. Import interrompu.'
        }
    }
    return ,$counts
}

$mutex = [Threading.Mutex]::new($false, 'Local\TPNoelSolidaireImport')
$acquired = $false
$tempFile = $null
try {
    try { $acquired = $mutex.WaitOne(0) }
    catch [Threading.AbandonedMutexException] { $acquired = $true }
    if (-not $acquired) { throw 'Un autre import du TP est en cours.' }
    $tempFile = [IO.Path]::GetTempFileName()
    $existing = Read-ExistingLetters $tempFile
    $added = 0
    foreach ($letter in $letters) {
        if ($existing.ContainsKey($letter.Key) -and $existing[$letter.Key] -gt 0) {
            $existing[$letter.Key]--
            continue
        }
        & $mongoimport @target --type=json "--file=$($letter.File)" --stopOnError --quiet
        if ($LASTEXITCODE -ne 0) { throw "Import interrompu sur $($letter.File)." }
        $added++
    }
    $actual = Read-ExistingLetters $tempFile
    foreach ($key in $sourceCounts.Keys) {
        if (-not $actual.ContainsKey($key) -or $actual[$key] -ne $sourceCounts[$key]) {
            throw 'Le contenu de la collection ne correspond pas au jeu source.'
        }
    }
    Write-Host "$added fichiers importes. 407 lettres verifiees dans noel_solidaire.lettres."
}
finally {
    if ($tempFile -and [IO.File]::Exists($tempFile)) { [IO.File]::Delete($tempFile) }
    if ($acquired) { $mutex.ReleaseMutex() }
    $mutex.Dispose()
}
