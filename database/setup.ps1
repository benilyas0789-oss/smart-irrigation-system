# Windows PowerShell, depuis la racine du projet
$ErrorActionPreference = 'Stop'
Push-Location (Split-Path $PSScriptRoot -Parent)
try {
  if (!(Test-Path 'backend/.env')) {
    $secure = Read-Host 'Mot de passe Mosquitto du compte backend_teamA' -AsSecureString
    $mqtt = [Net.NetworkCredential]::new('', $secure).Password
    if ($mqtt -notmatch '^[a-zA-Z0-9_!@#-]{12,100}$') {throw 'Verifier le mot de passe du broker'}
    $jwt = node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
    if ($LASTEXITCODE) {throw 'Node.js indisponible'}
    $text = (Get-Content backend/.env.example -Raw).Replace('JWT_SECRET=',"JWT_SECRET=$jwt").Replace('MQTT_PASSWORD=',"MQTT_PASSWORD='$mqtt'")
    [IO.File]::WriteAllText((Join-Path $PWD 'backend/.env'),$text)
  }
  $env:ADMIN_EMAIL=Read-Host 'E-mail du premier administrateur Irriga'
  $secret=Read-Host 'Nouveau mot de passe Irriga (10 caracteres minimum, different de MQTT)' -AsSecureString
  $env:ADMIN_PASSWORD=[Net.NetworkCredential]::new('', $secret).Password
  if ($mqtt -and $env:ADMIN_PASSWORD -ceq $mqtt) {throw 'Utiliser deux mots de passe differents'}
  node database/seed.js
  if ($LASTEXITCODE) {throw 'Initialisation interrompue. Verifier le compte et MongoDB.'}
} finally {
  $env:ADMIN_EMAIL=$null
  $env:ADMIN_PASSWORD=$null
  $text=$null
  $mqtt=$null
  $jwt=$null
  Pop-Location
}
